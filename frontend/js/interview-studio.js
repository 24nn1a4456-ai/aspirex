(function () {
  "use strict";

  var studioState = {
    session: null,
    config: null,
    interviewer: null,
    aiStatus: null,
    track: null,
    openingText: "",
    voiceEngine: null,
    liveAvatarSession: null,
    liveAvatarProviderSessionId: null,
    avatarSpeechCallbacks: {},
    avatarSpeechQueue: [],
    isCandidateAnswerOpen: false,
    isAwaitingCandidateTranscription: false,
    candidateTranscriptionTimer: null,
    avatarCtrl: null,
    timerInterval: null,
    waveformRaf: null,
    secondsRemaining: 0,
    totalSeconds: 0,
    isStarted: false,
    isPaused: false,
    isEnded: false,
    isProcessingTurn: false,
    holdAutoCommit: false,
    integrityCount: 0,
    integrityWarningActive: false,
    proctorArmedAt: 0,
    blurCheckTimer: null,
    terminationReason: "",
    useLiveAvatarVideo: false,
    useRealtimeWebRTC: false,
    pendingTurnPayload: null,
    retryCount: 0,
    retryTimer: null,
    mediaChoice: "camera-mic", // 'camera-mic' | 'mic-only' | 'text-only'
    handlers: {}
  };

  function $(id) { return document.getElementById(id); }

  function esc(x) {
    return String(x == null ? "" : x).replace(/[\u0026\u003c\u003e\"']/g, function (c) {
      return "\u0026#" + c.charCodeAt(0) + ";";
    });
  }

  function formatTime(totalSec) {
    var sec = Math.max(0, Math.floor(Number(totalSec) || 0));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" + m : "" + m) + ":" + (s < 10 ? "0" + s : "" + s);
  }

  function notify(msg) {
    if (studioState.handlers.toast) studioState.handlers.toast(msg);
  }

  function removeIntegrityListeners() {
    if (studioState._onVisibility) {
      document.removeEventListener("visibilitychange", studioState._onVisibility);
      if (studioState._onCopyPaste) {
        document.removeEventListener("copy", studioState._onCopyPaste);
        document.removeEventListener("paste", studioState._onCopyPaste);
      }
      studioState._onVisibility = null;
    }
    if (studioState._onFullscreen) {
      document.removeEventListener("fullscreenchange", studioState._onFullscreen);
      studioState._onFullscreen = null;
    }
    if (studioState._onBeforeUnload) {
      window.removeEventListener("beforeunload", studioState._onBeforeUnload);
      studioState._onBeforeUnload = null;
    }
    if (studioState._onPageHide) {
      window.removeEventListener("pagehide", studioState._onPageHide);
      studioState._onPageHide = null;
    }
    if (studioState._onWindowBlur) {
      window.removeEventListener("blur", studioState._onWindowBlur);
      studioState._onWindowBlur = null;
    }
    if (studioState._onWindowFocus) {
      window.removeEventListener("focus", studioState._onWindowFocus);
      studioState._onWindowFocus = null;
    }
    if (studioState._onHashChange) {
      window.removeEventListener("hashchange", studioState._onHashChange);
      studioState._onHashChange = null;
    }
    if (studioState._onNavLinkClick) {
      document.removeEventListener("click", studioState._onNavLinkClick, true);
      studioState._onNavLinkClick = null;
    }
    if (studioState.blurCheckTimer) {
      clearTimeout(studioState.blurCheckTimer);
      studioState.blurCheckTimer = null;
    }
    if (studioState._onOnline) {
      window.removeEventListener("online", studioState._onOnline);
      studioState._onOnline = null;
    }
    if (studioState._onOffline) {
      window.removeEventListener("offline", studioState._onOffline);
      studioState._onOffline = null;
    }
  }

  function stopWaveformLoop() {
    if (studioState.waveformRaf) {
      cancelAnimationFrame(studioState.waveformRaf);
      studioState.waveformRaf = null;
    }
  }

  function cleanup(skipProviderStop) {
    if (studioState.timerInterval) {
      clearInterval(studioState.timerInterval);
      studioState.timerInterval = null;
    }
    if (studioState.retryTimer) {
      clearTimeout(studioState.retryTimer);
      studioState.retryTimer = null;
    }
    stopWaveformLoop();
    removeIntegrityListeners();

    if (studioState.voiceEngine) {
      try {
        var check = studioState.voiceEngine.cleanupAll();
        if (check && check.allTracksEnded === false) {
          console.warn("Some media tracks reported non-ended state during cleanup.");
        }
      } catch (e) {}
      studioState.voiceEngine = null;
    }

    if (studioState.liveAvatarSession) {
      var liveAvatarSession = studioState.liveAvatarSession;
      studioState.liveAvatarSession = null;
      liveAvatarSession.stop().catch(function (error) {
        console.error("LiveAvatar session stop failed:", error);
      });
    }

    if (!skipProviderStop && studioState.liveAvatarProviderSessionId && studioState.session) {
      fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/liveavatar-stop", {
        method: "POST",
        credentials: "same-origin",
        keepalive: true
      }).catch(function () {});
    }

    studioState.liveAvatarProviderSessionId = null;
    studioState.avatarSpeechCallbacks = {};
    studioState.avatarSpeechQueue = [];
    studioState.isCandidateAnswerOpen = false;
    studioState.isAwaitingCandidateTranscription = false;
    if (studioState.candidateTranscriptionTimer) {
      clearTimeout(studioState.candidateTranscriptionTimer);
      studioState.candidateTranscriptionTimer = null;
    }

    if (studioState.avatarCtrl) {
      try { studioState.avatarCtrl.destroy(); } catch (e) {}
      studioState.avatarCtrl = null;
    }

    document.querySelectorAll("#candidate-camera-preview").forEach(function (video) {
      try { video.pause(); } catch (e) {}
      if (video.srcObject && video.srcObject.getTracks) {
        video.srcObject.getTracks().forEach(function (t) {
          try { t.stop(); } catch (e) {}
        });
      }
      video.srcObject = null;
    });

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }

    studioState.isStarted = false;
    studioState.isPaused = false;
    studioState.isProcessingTurn = false;
    studioState.useRealtimeWebRTC = false;
    studioState.useLiveAvatarVideo = false;
    studioState.pendingTurnPayload = null;
  }

  function updateSubtitleBar(speakerLabel, fullText, activeCharIndex, activeCharLen, isLiveStt) {
    var box = $("studio-live-subtitles");
    var speakerEl = $("subtitle-speaker-badge");
    var textEl = $("subtitle-text-line");
    if (!box || !textEl) return;

    var clean = String(fullText || "").trim();
    if (!clean) {
      if (speakerEl) speakerEl.textContent = "Subtitles Ready";
      textEl.innerHTML = '<span class="sub-dim">Live synchronized captions will appear here as the interviewer speaks or you answer.</span>';
      return;
    }

    if (speakerEl) {
      speakerEl.textContent = speakerLabel;
      speakerEl.className = "subtitle-speaker-badge " + (isLiveStt ? "candidate" : "interviewer");
    }

    if (!isLiveStt && typeof activeCharIndex === "number" && activeCharIndex >= 0 && activeCharIndex < clean.length) {
      var wordStart = activeCharIndex;
      while (wordStart > 0 && !/\s/.test(clean[wordStart - 1])) wordStart--;
      var wordEnd = Math.min(clean.length, activeCharIndex + Math.max(1, activeCharLen || 1));
      while (wordEnd < clean.length && !/\s/.test(clean[wordEnd])) wordEnd++;

      var spokenPart = clean.slice(0, wordStart);
      var activeWord = clean.slice(wordStart, wordEnd);
      var upcomingPart = clean.slice(wordEnd);
      textEl.innerHTML =
        '<span class="sub-spoken">' + esc(spokenPart) + '</span>' +
        '<span class="sub-active">' + esc(activeWord) + '</span>' +
        '<span class="sub-upcoming">' + esc(upcomingPart) + '</span>';
    } else {
      textEl.innerHTML = '<span class="sub-spoken">' + esc(clean) + '</span>';
    }
  }

  function startWaveformLoop() {
    stopWaveformLoop();
    var canvas = $("studio-audio-waveform");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var buf = new Uint8Array(64);

    function draw() {
      if (studioState.isEnded) return;
      var w = canvas.width;
      var h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      var engine = studioState.voiceEngine;
      var aiSpeaking = engine && engine.isAISpeaking();
      var analyser = engine
        ? (aiSpeaking ? engine.getPlaybackAnalyser() : engine.getMicAnalyser())
        : null;

      var barCount = 28;
      var barW = Math.max(3, Math.floor((w - (barCount - 1) * 3) / barCount));
      var gap = 3;

      if (analyser && !studioState.isPaused) {
        if (buf.length !== analyser.frequencyBinCount) {
          buf = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(buf);
        for (var i = 0; i < barCount; i++) {
          var binIdx = Math.min(buf.length - 1, Math.floor((i * buf.length) / (barCount * 1.4)));
          var norm = buf[binIdx] / 255;
          var bh = Math.max(4, Math.round(norm * (h - 6)));
          var x = i * (barW + gap);
          var y = Math.round((h - bh) / 2);
          ctx.fillStyle = aiSpeaking ? "#8b5cf6" : (studioState.isStarted && engine.isMicEnabled() ? "#10b981" : "#64748b");
          ctx.fillRect(x, y, barW, bh);
        }
      } else {
        var t = Date.now() * 0.006;
        for (var j = 0; j < barCount; j++) {
          var idleH = aiSpeaking
            ? Math.round(8 + Math.abs(Math.sin(t + j * 0.55)) * (h - 14))
            : 4;
          var x2 = j * (barW + gap);
          var y2 = Math.round((h - idleH) / 2);
          ctx.fillStyle = aiSpeaking ? "#8b5cf6" : "rgba(148, 163, 184, 0.45)";
          ctx.fillRect(x2, y2, barW, idleH);
        }
      }

      studioState.waveformRaf = requestAnimationFrame(draw);
    }
    studioState.waveformRaf = requestAnimationFrame(draw);
  }

  function attachCameraStream(stream) {
    var video = $("candidate-camera-preview");
    var frame = video && video.closest(".interview-camera-frame");
    var hasVideo = Boolean(stream && stream.getVideoTracks && stream.getVideoTracks().length > 0);
    if (video && stream && hasVideo) {
      if (frame) frame.classList.add("is-active");
      video.srcObject = stream;
      var p = video.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } else if (frame) {
      frame.classList.remove("is-active");
    }
    updateDeviceStatusLabels();
  }

  function updateRecordingIndicator(isListening) {
    var recEl = $("studio-rec-indicator");
    var vadLabel = $("studio-vad-label");
    if (!recEl) return;
    var micActive = Boolean(
      studioState.isStarted &&
      !studioState.isPaused &&
      !studioState.isEnded &&
      studioState.config &&
      studioState.config.mode !== "Text Mode" &&
      studioState.mediaChoice !== "text-only" &&
      (studioState.useLiveAvatarVideo
        ? (studioState.liveAvatarSession && studioState.isCandidateAnswerOpen)
        : (studioState.voiceEngine && studioState.voiceEngine.isMicEnabled()))
    );

    if (micActive && isListening) {
      recEl.className = "rec-indicator is-recording";
      recEl.innerHTML = '<i class="rec-dot"></i> REC · Listening';
      if (vadLabel) vadLabel.textContent = "Listening";
    } else if (micActive) {
      recEl.className = "rec-indicator is-standby";
      recEl.innerHTML = '<i class="rec-dot"></i> Mic Ready';
      if (vadLabel) vadLabel.textContent = "Mic Ready";
    } else {
      recEl.className = "rec-indicator is-muted";
      recEl.innerHTML = '<i class="rec-dot"></i> Mic Muted / Off';
      if (vadLabel) vadLabel.textContent = "Mic Muted";
    }
  }

  function updateDeviceStatusLabels() {
    var camSt = $("interview-camera-status");
    var micSt = $("interview-microphone-status");
    var stream = studioState.voiceEngine ? studioState.voiceEngine.getStream() : null;
    var camOn = Boolean(
      stream &&
      studioState.voiceEngine.isCamEnabled() &&
      stream.getVideoTracks().some(function (t) { return t.readyState === "live" && t.enabled; })
    );
    var micOn = studioState.useLiveAvatarVideo
      ? Boolean(studioState.liveAvatarSession && !studioState.liveAvatarSession.voiceChat.isMuted)
      : Boolean(
          stream &&
          studioState.voiceEngine &&
          studioState.voiceEngine.isMicEnabled() &&
          stream.getAudioTracks().some(function (t) { return t.readyState === "live"; })
        );

    if (camSt) camSt.textContent = camOn ? "Camera On · Live Preview" : "Camera Off";
    if (micSt) {
      micSt.textContent = micOn
        ? (studioState.useLiveAvatarVideo ? "Microphone On · Push to Talk" : "Microphone On · Real-Time STT")
        : "Microphone Muted / Off";
    }

    var micBtn = $("btn-toggle-mic");
    if (micBtn) {
      micBtn.classList.toggle("active", micOn);
      micBtn.textContent = micOn ? "🎙️ Mic: On" : "🔇 Mic: Muted";
    }
    var camBtn = $("btn-toggle-cam");
    if (camBtn) {
      camBtn.classList.toggle("active", camOn);
      camBtn.textContent = camOn ? "📷 Camera: On" : "📷 Camera: Off";
    }
    var frame = $("candidate-camera-preview") && $("candidate-camera-preview").closest(".interview-camera-frame");
    if (frame) frame.classList.toggle("is-active", camOn);

    updateRecordingIndicator(micOn && !(studioState.voiceEngine && studioState.voiceEngine.isAISpeaking()));
  }

  function updateStudioStatus(label, cssKind) {
    var pill = $("studio-ai-status-pill");
    var panelStatus = $("panel-interview-status");
    if (pill) {
      pill.textContent = label;
      pill.className = "studio-status-pill " + (cssKind || "listening");
    }
    if (panelStatus) {
      panelStatus.textContent = label;
      panelStatus.className = "panel-status-value " + (cssKind || "listening");
    }
  }

  function setConnectionBanner(state, message) {
    var banner = $("studio-network-banner");
    var pill = $("panel-network-status");
    if (pill) {
      pill.textContent = state === "online" ? "🟢 Connected" : (state === "reconnecting" ? "🟡 Reconnecting..." : "🔴 Offline");
    }
    if (!banner) return;
    if (state === "online") {
      banner.style.display = "none";
      return;
    }
    banner.style.display = "flex";
    var msgEl = $("studio-network-msg");
    if (msgEl) msgEl.textContent = message || "Network connection interrupted. Your session and draft answer are safely preserved.";
  }

  function createStudioVoiceEngine() {
    var interviewerName = (studioState.session && studioState.session.avatar && studioState.session.avatar.interviewerName) || "AI Interviewer";
    var engine = window.AspirexVoiceEngine.create({
      avatarCtrl: studioState.avatarCtrl,
      onTrackEnded: function (kind) {
        if (studioState.isStarted && !studioState.isEnded) {
          notify((kind === "video" ? "Camera" : "Microphone") + " disconnected. Switched safely—check device controls.");
          updateDeviceStatusLabels();
        }
      },
      onMicLevel: function (levelPct, activeSpeech) {
        var fill = $("studio-vad-fill");
        var label = $("studio-vad-label");
        if (fill) fill.style.width = Math.min(100, levelPct) + "%";
        if (label && studioState.isStarted && !studioState.isPaused) {
          label.textContent = activeSpeech ? "Speaking Detected" : (engine.isMicEnabled() ? "Listening" : "Mic Muted");
        }
      },
      onListeningChange: function (listening) {
        updateRecordingIndicator(listening);
      },
      onSpeechStart: function (spokenText) {
        updateStudioStatus("AI Speaking", "speaking");
        updateRecordingIndicator(false);
        updateSubtitleBar(interviewerName, spokenText, 0, 1, false);
        var intBtn = $("btn-interrupt-ai");
        if (intBtn) intBtn.style.display = "inline-flex";
      },
      onSpeechProgress: function (charIdx, charLen, fullText) {
        updateSubtitleBar(interviewerName, fullText, charIdx, charLen, false);
      },
      onInterimTranscript: function (fullText) {
        var caption = $("studio-interim-caption");
        if (caption) caption.textContent = fullText ? ("Live STT: " + fullText) : "";
        if (fullText) {
          updateSubtitleBar("You (Live STT)", fullText, -1, 0, true);
        }
        var typedBox = $("studio-typed-input");
        if (typedBox && studioState.config && studioState.config.mode === "Hybrid (Voice + Text)" && fullText) {
          typedBox.value = fullText;
        }
      },
      onTurnReady: function (finalText) {
        if (!studioState.isStarted || studioState.isPaused || studioState.isEnded) return;
        submitTurn(finalText);
      },
      onBargeIn: function () {
        updateStudioStatus("Interrupted · Listening", "listening");
        var intBtn = $("btn-interrupt-ai");
        if (intBtn) intBtn.style.display = "none";
        updateRecordingIndicator(true);
      },
      onResponseTimeout: function (stage) {
        if (studioState.isStarted && !studioState.isPaused && !studioState.isEnded && stage === 1) {
          notify("Take your time—speak whenever ready, or type your response below.");
        }
      },
      onSpeechUnsupported: function () {
        notify("Live speech-to-text requires Chrome/Edge. You can type your answers in the response box below.");
      },
      onError: function (msg) {
        notify(msg);
      }
    });
    return engine;
  }

  function renderTranscriptFeed() {
    var feed = $("studio-transcript-feed");
    if (!feed || !studioState.session) return;
    var turns = studioState.session.transcript || [];
    var interviewerName = studioState.session.avatar.interviewerName || "AI Interviewer";

    feed.innerHTML = turns.map(function (t) {
      var isAI = t.speaker === "interviewer";
      var label = isAI ? interviewerName : "You (Candidate)";
      var tag = t.type === "no-hint"
        ? '<span class="turn-tag warn">Strict Mode</span>'
        : (t.type === "followup"
          ? '<span class="turn-tag">Follow-up</span>'
          : (t.type === "repeat"
            ? '<span class="turn-tag">Repeated</span>'
            : (t.type === "clarify" ? '<span class="turn-tag">Clarification</span>' : "")));
      return (
        '<div class="transcript-msg ' + (isAI ? "ai" : "user") + '">' +
          '<div class="transcript-meta"><b>' + esc(label) + '</b>' + tag + '</div>' +
          '<div class="transcript-body">' + esc(t.text) + '</div>' +
        '</div>'
      );
    }).join("");
    feed.scrollTop = feed.scrollHeight;
  }

  function updateRightPanel() {
    var sess = studioState.session;
    if (!sess) return;

    var qNumEl = $("panel-question-num");
    var topicEl = $("panel-current-topic");
    var diffEl = $("panel-current-diff");
    var progTextEl = $("panel-progress-text");
    var progBarEl = $("panel-progress-bar");
    var topicsListEl = $("panel-topics-list");
    var integrityEl = $("panel-integrity-count");
    var stepDotsEl = $("panel-step-dots");

    var total = Math.max(1, Number(sess.targetQuestions) || 4);
    var current = Number(sess.questionNumber) || 0;
    var pct = Math.min(100, Math.round((current / total) * 100));

    if (qNumEl) {
      qNumEl.textContent = current === 0
        ? "Introduction"
        : ("Q " + current + " of " + total + (sess.currentQuestion && sess.currentQuestion.isFollowUp ? " · Follow-up" : ""));
    }
    if (topicEl) topicEl.textContent = sess.currentTopic || sess.track;
    if (diffEl) {
      var curD = (sess.currentQuestion && sess.currentQuestion.difficulty) || sess.currentDifficulty || sess.difficulty || "Medium";
      var startD = sess.difficulty || "Medium";
      diffEl.textContent = curD !== startD ? (curD + " (Adapted from " + startD + ")") : curD;
    }
    if (progTextEl) progTextEl.textContent = pct + "% Complete";
    if (progBarEl) progBarEl.style.width = pct + "%";
    if (integrityEl) integrityEl.textContent = studioState.integrityCount + " event(s)";

    if (stepDotsEl) {
      var dots = [];
      for (var d = 1; d <= total; d++) {
        var cls = d < current ? "done" : (d === current ? "active" : "");
        dots.push('<span class="progress-step-dot ' + cls + '" title="Question ' + d + '">' + d + '</span>');
      }
      stepDotsEl.innerHTML = dots.join("");
    }

    if (topicsListEl) {
      var covered = sess.topicsCovered || [];
      var pending = sess.pendingTopics || [];
      var html = covered.map(function (t) {
        var isCur = t === sess.currentTopic;
        return '<li class="topic-item ' + (isCur ? "current" : "covered") + '"><span>' + (isCur ? "●" : "✓") + '</span> ' + esc(t) + '</li>';
      }).join("") + pending.map(function (t) {
        return '<li class="topic-item pending"><span>○</span> ' + esc(t) + '</li>';
      }).join("");
      topicsListEl.innerHTML = html || '<li class="topic-item current"><span>●</span> ' + esc(sess.track) + '</li>';
    }

    var qCardText = $("studio-current-question");
    var qCardTag = $("studio-current-q-tag");
    var qDiffPill = $("studio-current-diff-pill");
    if (qCardText) {
      if (sess.currentQuestion && sess.currentQuestion.text) {
        qCardText.textContent = sess.currentQuestion.text;
        if (qCardTag) {
          qCardTag.textContent = sess.currentQuestion.isFollowUp
            ? ("Follow-Up · " + (sess.currentQuestion.topic || sess.track))
            : ("Question " + current + " of " + total + " · " + (sess.currentQuestion.topic || sess.track));
        }
        if (qDiffPill) qDiffPill.textContent = sess.currentQuestion.difficulty || sess.currentDifficulty || "Medium";
      } else {
        qCardText.textContent = "Preparing your first interview question...";
        if (qCardTag) qCardTag.textContent = "Interviewer Introduction";
        if (qDiffPill) qDiffPill.textContent = sess.difficulty || "Medium";
      }
    }

    var readyBtn = $("btn-confirm-ready");
    if (readyBtn) {
      readyBtn.style.display = "none";
    }

    // Show/hide coding editor dynamically for Coding or Mixed interviews
    var codeWrap = $("studio-coding-wrap");
    if (codeWrap) {
      var showCode = Boolean(
        (studioState.track && studioState.track.isCoding) ||
        sess.interviewType === "Coding" ||
        (sess.currentQuestion && sess.currentQuestion.isCoding)
      );
      codeWrap.style.display = showCode ? "block" : "none";
      if (showCode && sess.currentQuestion && sess.currentQuestion.starterCode) {
        var codeArea = $("code-editor-input");
        if (codeArea && (!codeArea.dataset.qId || codeArea.dataset.qId !== sess.currentQuestion.id)) {
          codeArea.value = sess.currentQuestion.starterCode;
          codeArea.dataset.qId = sess.currentQuestion.id;
        }
      }
    }
  }

  function startTimer() {
    if (studioState.timerInterval) clearInterval(studioState.timerInterval);
    studioState.timerInterval = setInterval(function () {
      if (!studioState.isStarted || studioState.isPaused || studioState.isEnded) return;
      studioState.secondsRemaining = Math.max(0, studioState.secondsRemaining - 1);
      var timerEl = $("interview-room-timer");
      if (timerEl) {
        timerEl.textContent = formatTime(studioState.secondsRemaining);
        if (studioState.secondsRemaining <= 120) {
          timerEl.parentElement.classList.add("is-low");
        }
      }
      if (studioState.secondsRemaining <= 0) {
        notify("⏱️ Interview time expired! Generating your detailed interview report.");
        endInterview();
      }
    }, 1000);
  }

  function setupIntegrityMonitoring() {
    removeIntegrityListeners();

    studioState._onVisibility = function () {
      if (!studioState.isStarted || studioState.isEnded) return;
      if (document.hidden && Date.now() >= studioState.proctorArmedAt) {
        studioState.integrityCount += 1;
        studioState.integrityWarningActive = true;
        terminateForNavigation("Session ended automatically: switched tabs or opened another website/application during the active interview.");
      }
    };

    studioState._onWindowBlur = function () {
      if (!studioState.isStarted || studioState.isEnded) return;
      if (Date.now() < studioState.proctorArmedAt) return;
      if (studioState.blurCheckTimer) clearTimeout(studioState.blurCheckTimer);
      studioState.blurCheckTimer = setTimeout(function () {
        studioState.blurCheckTimer = null;
        if (!studioState.isStarted || studioState.isEnded) return;
        if (document.hidden || !document.hasFocus()) {
          studioState.integrityCount += 1;
          studioState.integrityWarningActive = true;
          terminateForNavigation("Session ended automatically: opened another window, website, or external app during the active interview.");
        }
      }, 400);
    };

    studioState._onWindowFocus = function () {
      if (studioState.blurCheckTimer) {
        clearTimeout(studioState.blurCheckTimer);
        studioState.blurCheckTimer = null;
      }
    };

    studioState._onHashChange = function () {
      if (!studioState.isStarted || studioState.isEnded) return;
      var h = String(location.hash || "");
      if (h !== "#interviews" && h.indexOf("#interviews?") !== 0) {
        try { history.replaceState(null, "", "#interviews"); } catch (e) {}
        terminateForNavigation("Session ended automatically: attempted to open another page (" + (h || "#home") + ") while the interview was active.");
      }
    };

    studioState._onNavLinkClick = function (e) {
      if (!studioState.isStarted || studioState.isEnded) return;
      var link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!link) return;
      var href = String(link.getAttribute("href") || "");
      if (!href || href === "#" || href === "#interviews" || href.indexOf("#interviews?") === 0) return;
      e.preventDefault();
      e.stopPropagation();
      terminateForNavigation("Session ended automatically: attempted to navigate to another page or external link during the active interview.");
    };

    studioState._onFullscreen = function () {
      if (!studioState.isStarted || studioState.isEnded) return;
      if (studioState.config.requestFullscreen && !document.fullscreenElement && !studioState.isPaused) {
        studioState.integrityCount += 1;
        studioState.integrityWarningActive = true;
        pauseInterview(true, {
          type: "fullscreen_exit",
          detail: "Exited fullscreen mode during active interview."
        });
      }
    };

    studioState._onBeforeUnload = function (e) {
      if (studioState.isStarted && !studioState.isEnded) {
        e.preventDefault();
        e.returnValue = "An active interview is in progress. Leaving or opening another website will end this session.";
      }
    };

    studioState._onPageHide = function () {
      if (studioState.isStarted && !studioState.isEnded) {
        var sid = studioState.session && studioState.session.id;
        var rem = studioState.secondsRemaining;
        studioState.isEnded = true;
        cleanup(false);
        if (sid) {
          try {
            fetch("/api/interview/sessions/" + encodeURIComponent(sid) + "/end", {
              method: "POST",
              credentials: "same-origin",
              keepalive: true,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                remainingSeconds: rem,
                terminatedByProctor: true,
                terminationReason: "Session ended automatically: opened another website or left the interview page."
              })
            }).catch(function () {});
          } catch (err) {}
        }
      }
    };

    studioState._onOffline = function () {
      setConnectionBanner("offline", "You appear to be offline. Waiting for connection to resume safely...");
    };

    studioState._onOnline = function () {
      setConnectionBanner("reconnecting", "Connection restored. Re-syncing interview session...");
      reconnectSession();
    };

    studioState._onCopyPaste = function (e) {
      if (!studioState.session) return;
      e.preventDefault();
      studioState.tabSwitchCount = (studioState.tabSwitchCount || 0) + 1;
      notify("Warning: Copying or pasting is disabled during the interview and has been flagged.");
    };

    document.addEventListener("visibilitychange", studioState._onVisibility);
    document.addEventListener("copy", studioState._onCopyPaste);
    document.addEventListener("paste", studioState._onCopyPaste);
    window.addEventListener("blur", studioState._onWindowBlur);
    window.addEventListener("focus", studioState._onWindowFocus);
    window.addEventListener("hashchange", studioState._onHashChange);
    document.addEventListener("click", studioState._onNavLinkClick, true);
    document.addEventListener("fullscreenchange", studioState._onFullscreen);
    window.addEventListener("beforeunload", studioState._onBeforeUnload);
    window.addEventListener("pagehide", studioState._onPageHide);
    window.addEventListener("offline", studioState._onOffline);
    window.addEventListener("online", studioState._onOnline);
  }

  function reconnectSession() {
    if (!studioState.session || studioState.isEnded) return;
    fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id))
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (res.ok && res.data && res.data.success && res.data.sessionState) {
          studioState.session = res.data.sessionState;
          renderTranscriptFeed();
          updateRightPanel();
          setConnectionBanner("online");
          if (studioState.pendingTurnPayload) {
            var pending = studioState.pendingTurnPayload;
            studioState.pendingTurnPayload = null;
            submitTurn(pending.transcript, pending.code);
          } else {
            notify("Reconnected safely to interview session.");
          }
        } else {
          setConnectionBanner("offline", "Could not re-sync session. Click Retry Connection to try again.");
        }
      })
      .catch(function () {
        setConnectionBanner("offline", "Still offline or server unreachable. Your answer draft is preserved.");
      });
  }

  function pauseInterview(isIntegrityEvent, integrityEventObj) {
    if (!studioState.isStarted || studioState.isEnded || studioState.isPaused) return;
    studioState.isPaused = true;
    if (studioState.voiceEngine) studioState.voiceEngine.setPaused(true);
    if (studioState.liveAvatarSession) {
      if (studioState.isCandidateAnswerOpen) {
        studioState.liveAvatarSession.voiceChat.stopPushToTalk().catch(function () {});
        studioState.isCandidateAnswerOpen = false;
      }
      studioState.isAwaitingCandidateTranscription = false;
      studioState.liveAvatarSession.voiceChat.mute().catch(function () {});
    }

    var pauseBtn = $("btn-pause-resume");
    if (pauseBtn) pauseBtn.innerHTML = "▶ Resume";

    updateStudioStatus(isIntegrityEvent ? "Integrity Pause" : "Paused", "paused");
    updateRecordingIndicator(false);
    updateRightPanel();

    var overlay = $("studio-integrity-banner");
    if (overlay && isIntegrityEvent) {
      overlay.style.display = "flex";
      var msgEl = $("studio-integrity-msg");
      if (msgEl) {
        msgEl.textContent = integrityEventObj && integrityEventObj.type === "fullscreen_exit"
          ? "Fullscreen mode was exited. The interview and timer have been paused."
          : "You switched away from the interview tab. The interviewer speech and timer have been paused.";
      }
    }

    if (studioState.session) {
      fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/pause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paused: true,
          remainingSeconds: studioState.secondsRemaining,
          integrityEvent: integrityEventObj || null
        })
      }).catch(function () {});
    }
  }

  function resumeInterview() {
    if (!studioState.isStarted || studioState.isEnded || !studioState.isPaused) return;
    studioState.isPaused = false;
    studioState.integrityWarningActive = false;

    var overlay = $("studio-integrity-banner");
    if (overlay) overlay.style.display = "none";

    if (studioState.config.requestFullscreen && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(function () {});
    }

    if (studioState.voiceEngine) studioState.voiceEngine.setPaused(false);
    var pauseBtn = $("btn-pause-resume");
    if (pauseBtn) pauseBtn.innerHTML = "⏸ Pause";
    updateStudioStatus("Listening", "listening");
    updateDeviceStatusLabels();

    if (studioState.session) {
      fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/pause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paused: false,
          remainingSeconds: studioState.secondsRemaining
        })
      }).catch(function () {});
    }
  }

  function resolveAvatarSpeech(event) {
    var commandId = event && event.source_event_id;
    var callback = commandId && studioState.avatarSpeechCallbacks[commandId];
    if (callback) {
      delete studioState.avatarSpeechCallbacks[commandId];
      studioState.avatarSpeechQueue = studioState.avatarSpeechQueue.filter(function (id) { return id !== commandId; });
      callback();
      return;
    }
    var nextId = studioState.avatarSpeechQueue.shift();
    if (nextId) {
      callback = studioState.avatarSpeechCallbacks[nextId];
      delete studioState.avatarSpeechCallbacks[nextId];
      if (callback) callback();
    }
  }

  function formatSpeechText(raw) {
    return String(raw || "")
      .replace(/\s*\/\s*/g, ", ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function speakInterviewerLine(text, onDone) {
    if (studioState.isEnded || studioState.isPaused) {
      if (onDone) onDone();
      return;
    }

    text = formatSpeechText(text);

    var interviewerName = (studioState.session && studioState.session.avatar && studioState.session.avatar.interviewerName) || "AI Interviewer";
    updateSubtitleBar(interviewerName, text, 0, 1, false);

    if (studioState.useLiveAvatarVideo && studioState.liveAvatarSession) {
      updateStudioStatus("AI Speaking", "speaking");
      try {
        var commandId = studioState.liveAvatarSession.repeat(String(text || ""));
        if (onDone) {
          studioState.avatarSpeechCallbacks[commandId] = onDone;
          studioState.avatarSpeechQueue.push(commandId);
        }
      } catch (error) {
        updateStudioStatus("Avatar Speech Fallback", "warning");
        fallbackSpeakWithEngine(text, onDone);
      }
      return;
    }

    fallbackSpeakWithEngine(text, onDone);
  }

  function fallbackSpeakWithEngine(text, onDone) {
    if (!studioState.voiceEngine || studioState.isEnded || studioState.isPaused) {
      if (onDone) onDone();
      return;
    }
    var useServerTts = Boolean(studioState.aiStatus && studioState.aiStatus.geminiConfigured);
    var settings = Object.assign({}, studioState.interviewer || {}, {
      useServerTTS: useServerTts
    });
    studioState.voiceEngine.speakText(String(text || ""), settings, function () {
      var intBtn = $("btn-interrupt-ai");
      if (intBtn) intBtn.style.display = "none";
      if (!studioState.isPaused && !studioState.isEnded) {
        updateStudioStatus("Listening", "listening");
        updateDeviceStatusLabels();
      }
      if (onDone) onDone();
    });
  }

  function setCandidateAnswerButton(isOpen) {
    var button = $("btn-commit-speech");
    if (!button) return;
    if (studioState.useLiveAvatarVideo) {
      button.textContent = isOpen ? "Finish Answer ↵" : "🎙️ Start Answer";
    } else {
      button.textContent = "Send Spoken Answer ↵";
    }
  }

  function finishCandidateAnswer() {
    if (!studioState.liveAvatarSession || !studioState.isCandidateAnswerOpen) return;
    studioState.isCandidateAnswerOpen = false;
    studioState.isAwaitingCandidateTranscription = true;
    var session = studioState.liveAvatarSession;
    var button = $("btn-commit-speech");
    if (button) button.disabled = true;
    setCandidateAnswerButton(false);
    session.voiceChat.stopPushToTalk()
      .then(function () { return session.voiceChat.mute(); })
      .then(function () {
        if (button) button.disabled = false;
        updateDeviceStatusLabels();
        studioState.candidateTranscriptionTimer = setTimeout(function () {
          studioState.candidateTranscriptionTimer = null;
          if (!studioState.isAwaitingCandidateTranscription || studioState.isEnded) return;
          studioState.isAwaitingCandidateTranscription = false;
          var caption = $("studio-interim-caption");
          if (caption) caption.textContent = "";
          updateStudioStatus("Listening", "listening");
          notify("No speech transcription arrived. Please try again or type your answer.");
        }, 5000);
      })
      .catch(function (error) {
        if (button) button.disabled = false;
        studioState.isAwaitingCandidateTranscription = false;
        updateStudioStatus("Microphone Error", "warning");
        notify("Could not finish voice capture: " + (error.message || "Voice chat failed."));
      });
  }

  function startCandidateAnswer() {
    if (studioState.isEnded || studioState.isPaused || studioState.isProcessingTurn) return;
    if (!studioState.useLiveAvatarVideo) {
      if (studioState.voiceEngine) {
        var committed = studioState.voiceEngine.commitCurrentSpeech();
        if (!committed) {
          if (!studioState.voiceEngine.isMicEnabled()) {
            studioState.voiceEngine.setMicEnabled(true);
            updateDeviceStatusLabels();
          }
          notify("Listening for your spoken answer...");
        }
      }
      return;
    }

    if (!studioState.liveAvatarSession) return;
    if (studioState.isCandidateAnswerOpen) {
      finishCandidateAnswer();
      return;
    }
    var session = studioState.liveAvatarSession;
    if (session.voiceChat.state !== "ACTIVE") {
      updateStudioStatus("Microphone Unavailable", "warning");
      notify("Microphone unavailable. Check browser permissions or submit a typed answer.");
      return;
    }
    var button = $("btn-commit-speech");
    if (button) button.disabled = true;
    var ready = session.voiceChat.isMuted ? Promise.resolve() : session.voiceChat.mute();
    ready.then(function () { return session.voiceChat.startPushToTalk(); })
      .then(function () {
        if (studioState.isEnded || studioState.isPaused || studioState.liveAvatarSession !== session) {
          if (button) button.disabled = false;
          return session.voiceChat.stopPushToTalk();
        }
        studioState.isCandidateAnswerOpen = true;
        studioState.isAwaitingCandidateTranscription = false;
        if (button) button.disabled = false;
        setCandidateAnswerButton(true);
        updateStudioStatus("Listening to Your Answer", "listening");
        updateDeviceStatusLabels();
      })
      .catch(function (error) {
        if (button) button.disabled = false;
        updateStudioStatus("Microphone Error", "warning");
        notify("Could not start voice capture: " + (error.message || "Voice chat failed."));
      });
  }

  function bindLiveAvatarEvents(session, sdk) {
    session.on(sdk.SessionEvent.SESSION_STREAM_READY, function () {
      if (studioState.liveAvatarSession !== session) return;
      var video = $("liveavatar-video");
      if (video) {
        video.style.display = "block";
        session.attach(video);
        var builtInMount = $("studio-builtin-avatar-mount");
        if (builtInMount) builtInMount.style.display = "none";
      }
      updateStudioStatus("Connected · Ready", "listening");
    });

    session.on(sdk.AgentEventsEnum.AVATAR_SPEAK_STARTED, function () {
      if (studioState.liveAvatarSession !== session) return;
      updateStudioStatus("AI Speaking", "speaking");
      var status = $("liveavatar-stream-status");
      if (status) status.textContent = "Interviewer speaking";
    });
    session.on(sdk.AgentEventsEnum.AVATAR_SPEAK_ENDED, function (event) {
      if (studioState.liveAvatarSession !== session) return;
      resolveAvatarSpeech(event);
      if (!studioState.isPaused && !studioState.isEnded) {
        updateStudioStatus("Listening", "listening");
        var status = $("liveavatar-stream-status");
        if (status) status.textContent = "Interviewer ready";
      }
    });
    session.on(sdk.AgentEventsEnum.USER_SPEAK_STARTED, function () {
      if (studioState.liveAvatarSession !== session) return;
      if (!studioState.isPaused && !studioState.isEnded) {
        updateStudioStatus("Listening to Candidate", "listening");
      }
    });
    session.on(sdk.AgentEventsEnum.USER_TRANSCRIPTION_CHUNK, function (event) {
      if (studioState.liveAvatarSession !== session || !studioState.isCandidateAnswerOpen || !event || !event.text) return;
      var caption = $("studio-interim-caption");
      if (caption) caption.textContent = "You: " + event.text;
      updateSubtitleBar("You (Live STT)", event.text, -1, 0, true);
    });
    session.on(sdk.AgentEventsEnum.USER_TRANSCRIPTION, function (event) {
      if (studioState.liveAvatarSession !== session) return;
      if (!studioState.isCandidateAnswerOpen && !studioState.isAwaitingCandidateTranscription) return;
      if (!event || !String(event.text || "").trim()) return;
      var wasAnswerOpen = studioState.isCandidateAnswerOpen;
      studioState.isCandidateAnswerOpen = false;
      studioState.isAwaitingCandidateTranscription = false;
      if (studioState.candidateTranscriptionTimer) {
        clearTimeout(studioState.candidateTranscriptionTimer);
        studioState.candidateTranscriptionTimer = null;
      }
      setCandidateAnswerButton(false);
      var caption = $("studio-interim-caption");
      if (caption) caption.textContent = "";
      if (wasAnswerOpen) {
        session.voiceChat.stopPushToTalk()
          .then(function () { return session.voiceChat.mute(); })
          .catch(function () {});
      }
      submitTurn(event.text);
    });
    session.on(sdk.SessionEvent.SESSION_DISCONNECTED, function () {
      if (!studioState.isStarted || studioState.isEnded || studioState.liveAvatarSession !== session) return;
      studioState.useLiveAvatarVideo = false;
      studioState.liveAvatarSession = null;
      var builtInMount = $("studio-builtin-avatar-mount");
      if (builtInMount) builtInMount.style.display = "flex";
      var video = $("liveavatar-video");
      if (video) video.style.display = "none";
      notify("LiveAvatar video stream disconnected. Continuing seamlessly with built-in AI voice avatar.");
    });
  }

  function loadLiveAvatarSdk() {
    var existing = window.LiveAvatarSDK;
    if (existing && typeof existing.LiveAvatarSession === "function") {
      return Promise.resolve(existing);
    }
    return import("https://esm.sh/@heygen/liveavatar-web-sdk@0.0.20?bundle")
      .then(function (sdk) {
        if (!sdk || typeof sdk.LiveAvatarSession !== "function") {
          throw new Error("LiveAvatar SDK unavailable.");
        }
        window.LiveAvatarSDK = sdk;
        return sdk;
      });
  }

  function submitTurn(transcriptText, explicitCode) {
    if (!studioState.session || studioState.isEnded || studioState.isPaused || studioState.isProcessingTurn) return;
    var text = String(transcriptText || "").trim();
    var codeEl = $("code-editor-input");
    var codeText = explicitCode !== undefined ? String(explicitCode || "") : (codeEl ? codeEl.value : "");
    var isCodingQuestion = Boolean(
      (studioState.track && studioState.track.isCoding) ||
      (studioState.session && studioState.session.interviewType === "Coding") ||
      (studioState.session && studioState.session.currentQuestion && studioState.session.currentQuestion.isCoding)
    );

    if (!text && !codeText.trim()) return;

    if (studioState.liveAvatarSession) {
      try { studioState.liveAvatarSession.interrupt(); } catch (e) {}
    }
    if (studioState.voiceEngine) {
      studioState.voiceEngine.stopAISpeech(false);
      studioState.voiceEngine.clearDraftTranscript();
    }

    studioState.isProcessingTurn = true;
    studioState.pendingTurnPayload = {
      transcript: text,
      code: isCodingQuestion ? codeText : ""
    };
    updateStudioStatus("Evaluating & Thinking...", "thinking");
    if (studioState.avatarCtrl) studioState.avatarCtrl.setState("thinking");

    var sendBtn = $("btn-send-typed");
    if (sendBtn) sendBtn.disabled = true;

    var turnController = typeof AbortController !== "undefined" ? new AbortController() : null;
    var turnTimeoutId = turnController
      ? setTimeout(function () {
          try { turnController.abort(); } catch (e) {}
        }, 20000)
      : null;

    fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/turn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: turnController ? turnController.signal : undefined,
      body: JSON.stringify({
        transcript: text,
        code: isCodingQuestion ? codeText : "",
        remainingSeconds: studioState.secondsRemaining
      })
    })
      .then(function (r) {
        if (turnTimeoutId) clearTimeout(turnTimeoutId);
        return r.json().then(function (d) { return { ok: r.ok, data: d }; });
      })
      .then(function (res) {
        studioState.isProcessingTurn = false;
        if (sendBtn) sendBtn.disabled = false;

        if (!res.ok || !res.data || !res.data.success) {
          studioState.pendingTurnPayload = null;
          updateStudioStatus("Listening", "listening");
          if (studioState.avatarCtrl) studioState.avatarCtrl.setState("listening");
          notify((res.data && res.data.error) || "Could not process response.");
          return;
        }

        studioState.pendingTurnPayload = null;
        studioState.retryCount = 0;
        setConnectionBanner("online");

        studioState.session = res.data.sessionState;
        renderTranscriptFeed();
        updateRightPanel();

        if (res.data.reactionSentiment && studioState.avatarCtrl && studioState.avatarCtrl.triggerReaction) {
          studioState.avatarCtrl.triggerReaction(res.data.reactionSentiment);
        }

        if (res.data.action === "conclude" && res.data.report) {
          speakInterviewerLine(res.data.spokenText, function () {
            renderReport(res.data.report, res.data.savedRecord || null);
          });
          return;
        }

        speakInterviewerLine(res.data.spokenText);
      })
      .catch(function () {
        if (turnTimeoutId) clearTimeout(turnTimeoutId);
        studioState.isProcessingTurn = false;
        if (sendBtn) sendBtn.disabled = false;
        updateStudioStatus("Connection Issue", "warning");
        if (studioState.avatarCtrl) studioState.avatarCtrl.setState("listening");

        if (studioState.retryCount < 2 && studioState.pendingTurnPayload && !studioState.isEnded) {
          studioState.retryCount += 1;
          var delayMs = studioState.retryCount * 2000;
          setConnectionBanner("reconnecting", "Network interruption detected. Retrying safely in " + (delayMs / 1000) + "s...");
          var payloadCopy = studioState.pendingTurnPayload;
          studioState.retryTimer = setTimeout(function () {
            studioState.retryTimer = null;
            if (!studioState.isEnded && studioState.pendingTurnPayload) {
              submitTurn(payloadCopy.transcript, payloadCopy.code);
            }
          }, delayMs);
        } else {
          setConnectionBanner("offline", "Could not reach server. Your response is saved—click Retry Connection when ready.");
          notify("Network error sending turn. Use Retry Connection to submit safely.");
        }
      });
  }

  function correctCandidateNameFlow() {
    if (!studioState.session || studioState.isEnded) return;
    var current = String((studioState.session && studioState.session.candidateName) || "");
    var corrected = window.prompt(
      "Correct the spelling of your name for this interview. This does not change your account name.",
      current
    );
    if (corrected == null) return;
    corrected = String(corrected).trim();
    if (corrected.length < 2) {
      notify("Please enter your name using at least two letters.");
      return;
    }
    var wrong = window.prompt(
      "Optional: type the incorrect spelling exactly as it appeared in the transcript so it can be replaced. Leave blank to skip.",
      ""
    );
    fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/correct-name", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: corrected, misrecognized: wrong == null ? "" : String(wrong).trim() })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok || !res.data || !res.data.success) {
          notify((res.data && res.data.error) || "Could not save the corrected name.");
          return;
        }
        studioState.session = res.data.sessionState;
        renderTranscriptFeed();
        notify("Name corrected for this interview.");
      })
      .catch(function () {
        notify("Network error saving the corrected name. Please retry.");
      });
  }

  function handleRepeatQuestion() {
    if (!studioState.session || !studioState.isStarted || studioState.isEnded || studioState.isPaused) return;
    if (studioState.liveAvatarSession) {
      try { studioState.liveAvatarSession.interrupt(); } catch (e) {}
    }
    if (studioState.voiceEngine) {
      studioState.voiceEngine.stopAISpeech(false);
    }

    fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/repeat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.success) {
          studioState.session = data.sessionState;
          renderTranscriptFeed();
          speakInterviewerLine(data.spokenText);
        }
      })
      .catch(function () {
        var fallback = studioState.session.currentQuestion
          ? ("Here is the question again: " + studioState.session.currentQuestion.text)
          : "The interview is ready to continue. Please answer the current question.";
        speakInterviewerLine(fallback);
      });
  }

  function terminateForNavigation(reason) {
    if (!studioState.session || !studioState.isStarted || studioState.isEnded) return;
    var msg = reason || "Session ended automatically: opening other websites or pages is not allowed during an active interview.";
    studioState.terminationReason = msg;
    notify("🚫 " + msg);
    endInterview(msg);
  }

  function endInterview(terminationReason) {
    if (!studioState.session || studioState.isEnded) return;
    studioState.isEnded = true;
    var reasonText = terminationReason || studioState.terminationReason || "";
    var sessionId = studioState.session.id;
    var remaining = studioState.secondsRemaining;

    cleanup(true);

    var stage = $("interview-stage");
    if (stage) {
      stage.innerHTML =
        '<div class="scorecard-card fade-up">' +
          '<div class="ic" style="font-size:2.2rem">' + (reasonText ? '🚫' : '📊') + '</div>' +
          '<h3>' + (reasonText ? 'Interview Session Ended (Tab / Page Lock)' : 'Compiling Your Interview Report...') + '</h3>' +
          (reasonText ? '<p style="color:#ff6b8a;font-weight:600;margin-top:8px">' + esc(reasonText) + '</p>' : '') +
          '<p style="color:var(--mut);margin-top:6px">Camera, microphone, and speech synthesis have been stopped and released. Building your personalized practice roadmap...</p>' +
        '</div>';
    }

    fetch("/api/interview/sessions/" + encodeURIComponent(sessionId) + "/end", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        remainingSeconds: remaining,
        terminatedByProctor: Boolean(reasonText),
        terminationReason: reasonText
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.success && data.report) {
          renderReport(data.report, data.savedRecord || null);
        } else {
          notify((data && data.error) || "Unable to load interview report.");
          if (studioState.handlers.onBackToTracks) studioState.handlers.onBackToTracks();
        }
      })
      .catch(function () {
        notify("Network error finalizing interview report.");
        if (studioState.handlers.onBackToTracks) studioState.handlers.onBackToTracks();
      });
  }

  function beginActiveSession(stream, tryLiveAvatar) {
    if (stream) attachCameraStream(stream);
    studioState.isStarted = true;
    studioState.isPaused = false;
    studioState.isEnded = false;
    studioState.terminationReason = "";
    studioState.proctorArmedAt = Date.now() + 900;
    setupIntegrityMonitoring();

    var permModal = $("studio-permission-card");
    if (permModal) permModal.style.display = "none";

    var preStartBar = $("studio-prestart-bar");
    var activeBar = $("studio-active-controls");
    var composer = $("studio-composer-wrap");
    if (preStartBar) preStartBar.style.display = "none";
    if (activeBar) activeBar.style.display = "flex";
    if (composer) composer.style.display = "block";

    var isTextOnly = studioState.mediaChoice === "text-only" || (studioState.config && studioState.config.mode === "Text Mode");
    if (studioState.voiceEngine) {
      studioState.voiceEngine.setVoiceMode(isTextOnly ? "Text Mode" : studioState.config.mode);
      if (studioState.interviewer && studioState.interviewer.spokenLanguage) {
        studioState.voiceEngine.setSpokenLanguage(studioState.interviewer.spokenLanguage);
      }
    }

    if (studioState.config.requestFullscreen && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(function () {});
    }

    startTimer();
    startWaveformLoop();
    updateDeviceStatusLabels();

    var greeting = studioState.openingText;
    if (!greeting) {
      var openingTurns = studioState.session.transcript || [];
      var greetingTurn = openingTurns.find(function (t) { return t.type === "greeting"; }) || openingTurns[0];
      var questionTurn = openingTurns.find(function (t) { return t.type === "question"; });
      greeting = [greetingTurn && greetingTurn.text, questionTurn && questionTurn.text]
        .filter(Boolean)
        .join(" ");
    }
    if (!greeting) greeting = "Welcome! Let's begin your interview.";

    if (tryLiveAvatar && studioState.aiStatus && studioState.aiStatus.liveAvatarConfigured) {
      updateStudioStatus("Connecting LiveAvatar...", "thinking");
      loadLiveAvatarSdk()
        .then(function (sdk) {
          return fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/liveavatar-token", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({})
          })
            .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
            .then(function (res) {
              if (!res.ok || !res.data || !res.data.success || !res.data.sessionToken) {
                throw new Error((res.data && res.data.error) || "LiveAvatar token failed");
              }
              var liveAvatar = new sdk.LiveAvatarSession(res.data.sessionToken, {
                autoKeepAlive: true,
                voiceChat: {
                  defaultMuted: true,
                  mode: sdk.SessionInteractivityMode.PUSH_TO_TALK
                }
              });
              studioState.liveAvatarSession = liveAvatar;
              studioState.useLiveAvatarVideo = true;
              bindLiveAvatarEvents(liveAvatar, sdk);
              return liveAvatar.start().then(function () {
                if (liveAvatar.sessionId) {
                  studioState.liveAvatarProviderSessionId = liveAvatar.sessionId;
                  fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/liveavatar-register", {
                    method: "POST",
                    credentials: "same-origin",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ providerSessionId: liveAvatar.sessionId })
                  }).catch(function () {});
                }
              });
            });
        })
        .then(function () {
          var badge = $("studio-provider-badge");
          if (badge) badge.textContent = "🎥 HeyGen LiveAvatar · Live Video";
          setCandidateAnswerButton(false);
          updateStudioStatus("Connected · Ready", "listening");
          speakInterviewerLine(greeting);
        })
        .catch(function () {
          // Gracefully fall back to built-in interactive SVG talking avatar + voice engine
          studioState.useLiveAvatarVideo = false;
          studioState.liveAvatarSession = null;
          var badge = $("studio-provider-badge");
          if (badge) badge.textContent = "🗣️ ASPIREX Interactive Voice Avatar";
          setCandidateAnswerButton(false);
          updateStudioStatus("Connected · Ready", "listening");
          speakInterviewerLine(greeting);
        });
    } else {
      var badge = $("studio-provider-badge");
      if (badge) {
        var modeTag = (studioState.avatarCtrl && studioState.avatarCtrl.is3D) ? "🎥 ASPIREX Studio Avatar" : "🗣️ Interactive Avatar";
        badge.textContent = (studioState.aiStatus && studioState.aiStatus.geminiConfigured)
          ? modeTag + " · Neural Voice"
          : modeTag + " · Natural Speech";
      }
      var streamSt = $("liveavatar-stream-status");
      if (streamSt) streamSt.textContent = (studioState.avatarCtrl && studioState.avatarCtrl.is3D) ? "AI Interviewer Live" : "Avatar Live";
      setCandidateAnswerButton(false);
      updateStudioStatus("Connected · Ready", "listening");
      speakInterviewerLine(greeting);
    }
  }

  function requestMediaAndStart(choice) {
    studioState.mediaChoice = choice;
    if (studioState.voiceEngine && studioState.voiceEngine.unlockAudio) {
      studioState.voiceEngine.unlockAudio();
    }
    var permError = $("studio-permission-error");
    if (permError) permError.style.display = "none";

    var camBtn = $("btn-perm-cam-mic");
    var micBtn = $("btn-perm-mic-only");
    var txtBtn = $("btn-perm-text-only");
    [camBtn, micBtn, txtBtn].forEach(function (b) { if (b) b.disabled = true; });

    var isTextOnly = choice === "text-only" || (studioState.config && studioState.config.mode === "Text Mode");
    if (isTextOnly) {
      beginActiveSession(null, false);
      return;
    }

    var wantVideo = choice === "camera-mic";
    studioState.voiceEngine.startMedia({ video: wantVideo, audio: true })
      .then(function (stream) {
        beginActiveSession(stream, Boolean(studioState.aiStatus && studioState.aiStatus.liveAvatarConfigured));
      })
      .catch(function (err) {
        [camBtn, micBtn, txtBtn].forEach(function (b) { if (b) b.disabled = false; });
        var msg = (err && err.name === "NotAllowedError")
          ? "Browser permission was denied for camera/microphone. You can grant permission in your browser bar and retry, or continue in Text Mode."
          : ((err && err.message) || "Unable to access camera or microphone.");
        if (permError) {
          permError.textContent = msg;
          permError.style.display = "block";
        }
        notify(msg);
      });
  }

  function renderStudioMarkup(session, track, config) {
    var isCoding = Boolean(track && track.isCoding) || session.interviewType === "Coding";
    var selectedLang = (config && config.language) || "JavaScript";
    var starterMap = (track && track.starterTemplates) || {};
    var defaultStarter = starterMap[selectedLang] || (track && track.starterCode) || "// Write your solution here\n";
    var textMode = config.mode === "Text Mode";

    return (
      '<div class="studio-shell">' +
        '<div id="studio-network-banner" class="studio-network-banner" style="display:none">' +
          '<div><b>📡 Connection Interrupted</b><p id="studio-network-msg">Reconnecting safely...</p></div>' +
          '<button type="button" class="btn g" id="btn-retry-connection" style="padding:6px 14px;font-size:0.82rem">Retry Connection ↻</button>' +
        '</div>' +

        '<div id="studio-integrity-banner" class="studio-integrity-banner" style="display:none">' +
          '<div>' +
            '<b>⚠️ Integrity Pause Triggered</b>' +
            '<p id="studio-integrity-msg">Tab visibility changed during the interview.</p>' +
          '</div>' +
          '<button type="button" class="btn" id="btn-integrity-resume">Resume Interview ▶</button>' +
        '</div>' +

        '<div class="studio-proctor-strip" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 14px;margin-bottom:12px;border-radius:10px;background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.28);font-size:0.8rem;color:var(--txt)">' +
          '<span>🔒 <b>Strict Interview Lock Active:</b> Do not open other websites, tabs, or ASPIREX pages while the interview is running — doing so will automatically end your session.</span>' +
        '</div>' +

        '<div class="studio-grid">' +
          '<div class="studio-main">' +
            '<div class="studio-hero-card">' +
              '<div class="studio-avatar-panel">' +
                '<div class="liveavatar-video-frame">' +
                  '<video id="liveavatar-video" autoplay playsinline style="display:none"></video>' +
                  '<div id="studio-builtin-avatar-mount" class="studio-builtin-avatar-mount"></div>' +
                  '<span class="liveavatar-stream-status" id="liveavatar-stream-status">Awaiting Start</span>' +
                '</div>' +

                '<div class="studio-subtitle-banner" id="studio-live-subtitles" aria-live="polite">' +
                  '<span class="subtitle-speaker-badge" id="subtitle-speaker-badge">Subtitles Ready</span>' +
                  '<p class="subtitle-text-line" id="subtitle-text-line"><span class="sub-dim">Synchronized captions will appear here as the interviewer speaks or you answer.</span></p>' +
                '</div>' +

                '<div class="studio-interviewer-meta">' +
                  '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
                    '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
                      '<h3>' + esc(session.avatar.interviewerName) + '</h3>' +
                      '<span class="studio-status-pill listening" id="studio-ai-status-pill">Awaiting Permission</span>' +
                    '</div>' +
                    '<span class="rec-indicator is-muted" id="studio-rec-indicator"><i class="rec-dot"></i> Mic Standby</span>' +
                  '</div>' +
                  '<p>' + esc(session.interviewType || "Technical") + ' · ' + esc(session.role) + ' · ' + esc(session.avatar.interviewerPersonality.replace(/-/g, " ")) + ' style</p>' +
                  '<div class="studio-vad-row">' +
                    '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
                      '<span class="tech-tag" id="studio-provider-badge">🗣️ ASPIREX Voice Avatar</span>' +
                      '<div class="vad-meter-wrap" title="Voice Activity Indicator">' +
                        '<span class="vad-label" id="studio-vad-label">Mic Idle</span>' +
                        '<div class="vad-meter-track"><div class="vad-meter-fill" id="studio-vad-fill"></div></div>' +
                      '</div>' +
                    '</div>' +
                    '<div class="studio-waveform-wrap">' +
                      '<canvas id="studio-audio-waveform" width="320" height="36" aria-label="Live audio waveform"></canvas>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="studio-camera-card">' +
                '<div class="interview-camera-frame">' +
                  '<video id="candidate-camera-preview" autoplay muted playsinline></video>' +
                  '<span class="camera-placeholder">Camera starts only after you grant permission</span>' +
                  '<span class="camera-live-indicator"><i></i> LIVE</span>' +
                '</div>' +
                '<div class="studio-device-pills">' +
                  '<span id="interview-camera-status">Camera awaiting permission</span>' +
                  '<span id="interview-microphone-status">Mic awaiting permission</span>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="permission-prompt-box" id="studio-permission-card">' +
              '<h4>🎙️ Camera &amp; Microphone Permission</h4>' +
              '<p style="color:var(--mut);font-size:0.86rem;margin:6px 0 12px;line-height:1.5">' +
                'Before starting, choose how you want to participate. ASPIREX requests your camera and microphone only after you click below, and releases all devices immediately when the interview ends or you leave.' +
              '</p>' +
              '<p id="studio-permission-error" class="validation-error-msg" style="margin-bottom:10px"></p>' +
              '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
                (textMode ? '' :
                  '<button type="button" class="btn" id="btn-perm-cam-mic">Allow Camera &amp; Mic →</button>' +
                  '<button type="button" class="btn g lb" id="btn-perm-mic-only">Mic Only (No Camera)</button>') +
                '<button type="button" class="btn g" id="btn-perm-text-only">Continue in Text Mode</button>' +
              '</div>' +
            '</div>' +

            '<div class="question-card studio-question-card">' +
              '<div class="q-tag-row">' +
                '<span class="q-tag" id="studio-current-q-tag">Interviewer Introduction</span>' +
                '<span class="tech-tag" id="studio-current-diff-pill">' + esc(session.difficulty) + '</span>' +
                '<span class="tech-tag" style="font-size:0.74rem">🔒 Adaptive · Strict Mode</span>' +
              '</div>' +
              '<div class="q-text" id="studio-current-question">Grant device access above to begin your live AI interview.</div>' +
              '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">' +
                '<button type="button" class="btn g" id="btn-interrupt-ai" style="display:none;padding:6px 14px;font-size:0.82rem">✋ Interrupt &amp; Speak</button>' +
              '</div>' +
            '</div>' +

            '<div class="code-editor-wrap" id="studio-coding-wrap" style="' + (isCoding ? "" : "display:none") + '">' +
              '<div class="code-editor-header">' +
                '<span>💻 Live Code Editor</span>' +
                '<div class="code-toolbar-btns">' +
                  '<select id="code-lang-select">' +
                    ["JavaScript", "Python", "Java", "C++"].map(function (l) {
                      return '<option value="' + l + '"' + (l === selectedLang ? " selected" : "") + '>' + l + '</option>';
                    }).join("") +
                  '</select>' +
                  '<button type="button" id="btn-reset-code">Reset</button>' +
                  '<button type="button" id="btn-run-js" style="' + (selectedLang === "JavaScript" ? "" : "display:none") + '">▶ Run JS</button>' +
                '</div>' +
              '</div>' +
              '<textarea class="code-editor-area" id="code-editor-input" spellcheck="false">' + esc(defaultStarter) + '</textarea>' +
              '<div class="code-console-out" id="code-console-out" style="display:none"></div>' +
            '</div>' +

            '<div class="studio-transcript-card">' +
              '<div class="studio-transcript-head">' +
                '<button type="button" class="icon-btn" id="btn-correct-name" title="Fix a name that was recognized incorrectly" style="font-size:0.74rem;padding:4px 10px">Correct name</button>' +
                '<b>💬 Live Conversation Transcript</b>' +
                '<span class="interim-caption" id="studio-interim-caption"></span>' +
              '</div>' +
              '<div class="studio-transcript-feed" id="studio-transcript-feed"></div>' +
            '</div>' +

            '<div class="studio-controls-bar" id="studio-prestart-bar">' +
              '<button type="button" class="btn g" id="btn-studio-back">← Change Config</button>' +
            '</div>' +

            '<div class="studio-controls-bar" id="studio-active-controls" style="display:none">' +
              '<button type="button" class="icon-btn" id="btn-toggle-mic" style="' + (textMode ? "display:none" : "") + '">🎙️ Mic: On</button>' +
              '<button type="button" class="icon-btn" id="btn-toggle-cam" style="' + (textMode ? "display:none" : "") + '">📷 Camera: On</button>' +
              '<button type="button" class="icon-btn" id="btn-repeat-q">🔊 Repeat Question</button>' +
              '<button type="button" class="icon-btn" id="btn-hold-thought" title="Pause auto-submit while you think" style="' + (textMode ? "display:none" : "") + '">💭 Hold Thought</button>' +
              '<button type="button" class="icon-btn" id="btn-pause-resume">⏸ Pause</button>' +
              '<button type="button" class="btn g" id="btn-commit-speech" style="padding:8px 14px;font-size:0.84rem;' + (textMode ? "display:none" : "") + '">Send Spoken Answer ↵</button>' +
              '<button type="button" class="icon-btn" id="btn-end-live" style="color:var(--bad);margin-left:auto">⏹ End Interview</button>' +
            '</div>' +

            '<div class="studio-composer-wrap" id="studio-composer-wrap" style="display:none">' +
              '<div class="studio-composer-row">' +
                '<textarea id="studio-typed-input" rows="2" placeholder="' + (config.mode === "Text Mode" ? "Type your interview response here..." : "Optional: type or refine your spoken response here...") + '"></textarea>' +
                '<button type="button" class="btn" id="btn-send-typed">Send ↗</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<aside class="studio-right-panel">' +
            '<div class="panel-card">' +
              '<div class="panel-timer-box">' +
                '<small>Remaining Time</small>' +
                '<div class="panel-timer-val">⏱ <span id="interview-room-timer">' + formatTime(session.remainingSeconds) + '</span></div>' +
              '</div>' +
              '<div class="panel-stat-row"><span>Connection</span><b id="panel-network-status">🟢 Connected</b></div>' +
              '<div class="panel-stat-row"><span>Interview Status</span><b id="panel-interview-status" class="panel-status-value listening">Awaiting Start</b></div>' +
              '<div class="panel-stat-row"><span>Question</span><b id="panel-question-num">Introduction</b></div>' +
              '<div class="panel-stat-row"><span>Current Topic</span><b id="panel-current-topic">' + esc(session.currentTopic) + '</b></div>' +
              '<div class="panel-stat-row"><span>Difficulty</span><b id="panel-current-diff">' + esc(session.difficulty) + '</b></div>' +
              '<div class="panel-progress-block">' +
                '<div style="display:flex;justify-content:space-between;font-size:0.8rem"><span>Interview Progress</span><b id="panel-progress-text">0% Complete</b></div>' +
                '<div class="bar" style="margin:6px 0 8px"><i id="panel-progress-bar" style="width:0%"></i></div>' +
                '<div class="progress-step-dots" id="panel-step-dots"></div>' +
              '</div>' +
            '</div>' +

            '<div class="panel-card">' +
              '<h4>Topics Covered &amp; Queue</h4>' +
              '<ul class="topics-checklist" id="panel-topics-list"></ul>' +
            '</div>' +

            '<div class="panel-card">' +
              '<h4>🛡️ Integrity &amp; Privacy</h4>' +
              '<div class="panel-stat-row"><span>Tab / Focus Events</span><b id="panel-integrity-count">0 event(s)</b></div>' +
              '<p style="font-size:0.78rem;color:var(--mut);margin-top:8px;line-height:1.45">Strict mode: no hints or scores are shown until completion. Raw video/audio is never saved and devices stop immediately on exit.</p>' +
            '</div>' +
          '</aside>' +
        '</div>' +
      '</div>'
    );
  }

  function wireCodingEditor(track) {
    var codeArea = $("code-editor-input");
    if (!codeArea) return;
    codeArea.addEventListener("keydown", function (e) {
      if (e.key === "Tab") {
        e.preventDefault();
        var s = this.selectionStart;
        var end = this.selectionEnd;
        this.value = this.value.substring(0, s) + "  " + this.value.substring(end);
        this.selectionStart = this.selectionEnd = s + 2;
      }
    });
    var langSel = $("code-lang-select");
    var runBtn = $("btn-run-js");
    var out = $("code-console-out");
    if (langSel) {
      langSel.onchange = function () {
        var tmpl = (track && track.starterTemplates && track.starterTemplates[langSel.value]) || "// Write your solution\n";
        codeArea.value = tmpl;
        if (runBtn) runBtn.style.display = langSel.value === "JavaScript" ? "inline-block" : "none";
        if (out) out.style.display = "none";
      };
    }
    var resetBtn = $("btn-reset-code");
    if (resetBtn && langSel) {
      resetBtn.onclick = function () {
        codeArea.value = (track && track.starterTemplates && track.starterTemplates[langSel.value]) || "// Write your solution\n";
      };
    }
    if (runBtn) {
      runBtn.onclick = function () {
        out.style.display = "block";
        var logs = [];
        var fakeConsole = {
          log: function () {
            logs.push([].slice.call(arguments).map(function (a) {
              try { return typeof a === "object" ? JSON.stringify(a) : String(a); } catch (e) { return String(a); }
            }).join(" "));
          }
        };
        try {
          var fn = new Function("console", codeArea.value);
          fn(fakeConsole);
          out.textContent = logs.length ? "▶ Output:\n" + logs.join("\n") : "✓ Syntax OK (no console.log output)";
          out.style.color = "#38ef7d";
        } catch (err) {
          out.textContent = "✖ Error:\n" + err.message;
          out.style.color = "#ff6b8a";
        }
      };
    }
  }

  function drawSessionProgressionChart(canvas, items) {
    if (!canvas || !canvas.getContext || !items || !items.length) return;
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    var padL = 38;
    var padR = 18;
    var padT = 20;
    var padB = 34;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    ctx.clearRect(0, 0, w, h);

    // Horizontal grid lines
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 10px sans-serif";
    ctx.textAlign = "right";
    [0, 25, 50, 75, 100].forEach(function (val) {
      var y = padT + plotH - (val / 100) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(String(val), padL - 6, y + 3);
    });

    var n = items.length;
    var stepX = n > 1 ? plotW / (n - 1) : plotW / 2;
    var pts = items.map(function (it, idx) {
      var s = Math.max(0, Math.min(100, Number(it.score100 || (it.score10 ? it.score10 * 10 : 0))));
      return {
        x: n > 1 ? padL + idx * stepX : padL + plotW / 2,
        y: padT + plotH - (s / 100) * plotH,
        score: s,
        diff: (it.difficulty || "M").slice(0, 1).toUpperCase(),
        label: "Q" + (idx + 1)
      };
    });

    // Area fill
    if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, padT + plotH);
      pts.forEach(function (p) { ctx.lineTo(p.x, p.y); });
      ctx.lineTo(pts[pts.length - 1].x, padT + plotH);
      ctx.closePath();
      ctx.fillStyle = "rgba(124, 92, 255, 0.16)";
      ctx.fill();

      ctx.beginPath();
      pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.strokeStyle = "#7c5cff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.textAlign = "center";
    pts.forEach(function (p) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = p.score >= 72 ? "#10b981" : (p.score >= 50 ? "#f59e0b" : "#ef4444");
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 10px sans-serif";
      ctx.fillText(p.label + " (" + p.diff + ")", p.x, h - 10);
    });
  }

  function renderReport(report, savedRecord, targetStageEl) {
    if (!targetStageEl) cleanup();
    var stage = targetStageEl || $("interview-stage");
    if (!stage || !report) return;

    if (savedRecord && studioState.handlers.onRecordSaved) {
      studioState.handlers.onRecordSaved(savedRecord);
    }

    var score100 = Number(report.overallScore100 || 0);
    var tech100 = Number(report.technicalKnowledgeScore || 0);
    var comm100 = Number(report.communicationScore || 0);
    var dims = report.dimensions || {};
    var catPerf = report.categoryWisePerformance || {};

    var categoryOrder = [
      ["technicalCorrectness", "Technical Correctness"],
      ["conceptualUnderstanding", "Conceptual Understanding"],
      ["communicationClarity", "Communication Clarity"],
      ["relevance", "Relevance"],
      ["problemSolvingAbility", "Problem-Solving Ability"],
      ["completeness", "Completeness"]
    ];

    var categoryBarsHtml = categoryOrder.map(function (entry) {
      var key = entry[0];
      var fallbackLabel = entry[1];
      var cat = catPerf[key] || {
        label: fallbackLabel,
        score100: Math.round((Number(dims[key] || 0)) * 10),
        status: "Developing"
      };
      return (
        '<div class="rubric-card">' +
          '<div class="rubric-label"><span>' + esc(cat.label) + '</span><b>' + cat.score100 + ' / 100</b></div>' +
          '<div class="rubric-bar"><i style="width:' + Math.min(100, Math.max(0, cat.score100)) + '%"></i></div>' +
          '<small style="color:var(--mut);font-size:0.74rem;display:block;margin-top:4px">' + esc(cat.status) + '</small>' +
        '</div>'
      );
    }).join("");

    var recs = studioState.handlers.recommendResources
      ? studioState.handlers.recommendResources(report.track, (report.questionByQuestion || []).map(function (q) {
          return {
            technicalScore: q.technicalCorrectness,
            communicationScore: q.communicationClarity,
            problemSolvingScore: q.problemSolvingAbility || q.logicalExplanation
          };
        }))
      : { courses: [], roadmaps: [], notes: [], practices: [] };

    var data = studioState.handlers.DATA || {};
    var recCardsHtml =
      (recs.courses || []).map(function (c) {
        return '<div class="recommendation-card"><div><span class="chip" style="font-size:0.75rem">Course</span><h4 style="margin:8px 0 4px">' + (c.icon || "📘") + ' ' + esc(c.title) + '</h4><p style="color:var(--mut);font-size:0.84rem">' + esc(c.shortDesc) + '</p></div><div style="margin-top:12px"><a class="btn lb" href="#course-detail?id=' + encodeURIComponent(c.id) + '" style="font-size:0.82rem;padding:6px 14px">Open Course ↗</a></div></div>';
      }).join("") +
      (recs.roadmaps || []).map(function (rKey) {
        var r = (data.ROADMAPS && data.ROADMAPS[rKey]) || {};
        return '<div class="recommendation-card"><div><span class="chip" style="font-size:0.75rem">Roadmap</span><h4 style="margin:8px 0 4px">' + (r.icon || "🗺️") + ' ' + esc(rKey) + '</h4><p style="color:var(--mut);font-size:0.84rem">' + esc(r.desc || "") + '</p></div><div style="margin-top:12px"><a class="btn lb" href="#roadmap-detail?id=' + encodeURIComponent(rKey) + '" style="font-size:0.82rem;padding:6px 14px">Open Roadmap ↗</a></div></div>';
      }).join("") +
      (recs.notes || []).map(function (n) {
        return '<div class="recommendation-card"><div><span class="chip" style="font-size:0.75rem">Notes</span><h4 style="margin:8px 0 4px">✍️ ' + esc(n.title) + '</h4><p style="color:var(--mut);font-size:0.84rem">' + esc(n.pages) + ' · ' + esc(n.subject) + '</p></div><div style="margin-top:12px"><a class="btn lb" href="#notes" style="font-size:0.82rem;padding:6px 14px">Revise Notes ↗</a></div></div>';
      }).join("") +
      (recs.practices || []).map(function (pKey) {
        return '<div class="recommendation-card"><div><span class="chip" style="font-size:0.75rem">Practice</span><h4 style="margin:8px 0 4px">⚡ ' + esc(pKey) + '</h4><p style="color:var(--mut);font-size:0.84rem">Curated DSA &amp; interview problems.</p></div><div style="margin-top:12px"><a class="btn lb" href="#practice" style="font-size:0.82rem;padding:6px 14px">Solve Problems ↗</a></div></div>';
      }).join("");

    var topicCardsHtml = (report.topicWisePerformance || []).map(function (tp) {
      return '<div class="metric-box"><small>' + esc(tp.topic) + '</small><div class="metric-val">' + tp.score100 + ' / 100</div><span class="tech-tag" style="margin-top:4px;display:inline-block">' + esc(tp.status) + '</span></div>';
    }).join("");

    var qBreakdownHtml = (report.questionByQuestion || []).map(function (item, idx) {
      var badgeCls = item.verdict === "correct" ? "verdict-correct" : (item.verdict === "incorrect" ? "verdict-incorrect" : "verdict-partial");
      var badgeLabel = item.verdict === "correct" ? "Correct" : (item.verdict === "incorrect" ? "Incorrect" : "Partially Correct");
      var improvedAns = item.suggestedImprovedAnswer || item.idealAnswer || "";
      return (
        '<div class="eval-card report-q-item">' +
          '<div class="eval-top">' +
            '<div><span class="q-tag">' + esc(item.topic || report.track) + '</span> ' +
            '<span class="tech-tag" style="font-size:0.72rem">' + esc(item.difficulty || report.difficulty) + '</span> ' +
            '<span class="verdict-pill ' + badgeCls + '">' + badgeLabel + '</span>' +
            '<h4 style="margin-top:8px">Q' + (idx + 1) + ': ' + esc(item.question) + '</h4></div>' +
            '<span class="score-pill">' + item.score100 + ' / 100</span>' +
          '</div>' +
          '<div class="history-mini-rubric" style="margin-bottom:10px">' +
            '<span>Tech: <b>' + (item.technicalCorrectness || "-") + '</b></span>' +
            '<span>Concept: <b>' + (item.conceptualUnderstanding || "-") + '</b></span>' +
            '<span>Clarity: <b>' + (item.communicationClarity || "-") + '</b></span>' +
            '<span>Relevance: <b>' + (item.relevance || "-") + '</b></span>' +
            '<span>Problem-Solving: <b>' + (item.problemSolvingAbility || item.logicalExplanation || "-") + '</b></span>' +
            '<span>Completeness: <b>' + (item.completeness || "-") + '</b></span>' +
          '</div>' +
          '<p style="font-size:0.88rem;color:var(--mut);margin-bottom:10px"><b>Your Answer:</b> ' + esc(item.candidateAnswer || "(No answer recorded)") + '</p>' +
          '<div class="eval-section"><h5>💡 Suggested Improved Answer</h5><div class="model-answer">' + esc(improvedAns) + '</div></div>' +
          (item.strengths && item.strengths.length ? '<div class="eval-section"><h5 style="color:var(--ok)">🟢 Strengths</h5><ul>' + item.strengths.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ul></div>' : '') +
          (item.weaknesses && item.weaknesses.length ? '<div class="eval-section"><h5 style="color:#ffb347">🟡 Weaknesses &amp; Gaps</h5><ul>' + item.weaknesses.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join("") + '</ul></div>' : '') +
        '</div>'
      );
    }).join("");

    var roadmap = report.practiceRoadmap || null;
    var roadmapHtml = roadmap && Array.isArray(roadmap.phases)
      ? '<div class="recommendation-shelf" style="margin-top:24px">' +
          '<h3>🗺️ Personalized Practice Roadmap</h3>' +
          '<p style="color:var(--mut);font-size:0.88rem;margin-top:4px">' + esc(roadmap.focusSummary || "") + '</p>' +
          '<div class="roadmap-phases-grid">' +
            roadmap.phases.map(function (p) {
              return (
                '<div class="roadmap-phase-card">' +
                  '<span class="chip" style="font-size:0.72rem">' + esc(p.phase) + '</span>' +
                  '<h4 style="margin:8px 0 4px">' + esc(p.title) + '</h4>' +
                  '<small style="color:var(--a);font-weight:600;display:block;margin-bottom:8px">Goal: ' + esc(p.goal) + '</small>' +
                  '<ul>' + (p.tasks || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul>' +
                '</div>'
              );
            }).join("") +
          '</div>' +
        '</div>'
      : "";

    var pred = report.predictions || null;
    var tierFit = (pred && pred.companyTierFit) || {};
    var predictionsHtml = pred
      ? '<div class="prediction-analytics-card">' +
          '<div class="prediction-header">' +
            '<div>' +
              '<span class="chip" style="font-size:0.74rem">🎯 AI Readiness Prediction</span>' +
              '<h3 style="margin:6px 0 2px">' + esc(pred.readinessVerdict) + '</h3>' +
              '<small style="color:var(--mut)">Confidence: <b>' + esc(pred.confidenceLevel) + '</b> · Session Trend: <b>' + esc(pred.trendSlope) + '</b></small>' +
            '</div>' +
            '<div class="prediction-gauge-box">' +
              '<div class="prediction-pct">' + Number(pred.hiringReadinessPct || 0) + '%</div>' +
              '<small>Hiring Readiness</small>' +
            '</div>' +
          '</div>' +
          '<div class="prediction-tiers-grid">' +
            '<div class="tier-bar-item"><div class="rubric-label"><span>Campus &amp; Service Drives</span><b>' + (tierFit.campusAndServicePct || 0) + '%</b></div><div class="rubric-bar"><i style="width:' + (tierFit.campusAndServicePct || 0) + '%"></i></div></div>' +
            '<div class="tier-bar-item"><div class="rubric-label"><span>Startups &amp; Mid-Market</span><b>' + (tierFit.startupAndMidMarketPct || 0) + '%</b></div><div class="rubric-bar"><i style="width:' + (tierFit.startupAndMidMarketPct || 0) + '%"></i></div></div>' +
            '<div class="tier-bar-item"><div class="rubric-label"><span>Product &amp; Tier-1</span><b>' + (tierFit.productAndFaangPct || 0) + '%</b></div><div class="rubric-bar"><i style="width:' + (tierFit.productAndFaangPct || 0) + '%"></i></div></div>' +
          '</div>' +
          '<div class="prediction-insights-row">' +
            (pred.strongestCategory ? '<span class="tech-tag" style="color:var(--ok);border-color:var(--ok)">Top Strength: ' + esc(pred.strongestCategory.label) + ' (' + pred.strongestCategory.score100 + '/100)</span>' : '') +
            (pred.focusPriorityCategory ? '<span class="tech-tag" style="color:#f59e0b;border-color:#f59e0b">Priority Focus: ' + esc(pred.focusPriorityCategory.label) + ' (' + pred.focusPriorityCategory.score100 + '/100)</span>' : '') +
            '<span class="tech-tag">Projected Next Score: <b>' + Number(pred.projectedNextScore100 || 0) + ' / 100</b></span>' +
          '</div>' +
        '</div>'
      : '';

    var delivery = report.deliveryCoaching || null;
    var deliveryDims = (delivery && delivery.dimensions) || {};
    var deliveryOrder = [
      ["answerStructure", "Way of Answering & Structure"],
      ["clarity", "Communication Clarity"],
      ["confidence", "Confidence & Assertiveness"],
      ["behavior", "Interview Behavior & Composure"]
    ];
    var deliveryHtml = delivery
      ? '<div class="prediction-analytics-card" style="margin-top:20px">' +
          '<div class="prediction-header">' +
            '<div>' +
              '<span class="chip" style="font-size:0.74rem">🗣️ Delivery, Clarity, Behavior &amp; Confidence</span>' +
              '<h3 style="margin:6px 0 4px">How You Answered &amp; Next-Interview Coaching</h3>' +
              '<p style="color:var(--mut);font-size:0.86rem;margin:0">' + esc(delivery.summary || "") + '</p>' +
            '</div>' +
            '<div class="prediction-gauge-box">' +
              '<div class="prediction-pct">' + Number(delivery.overallDeliveryScore100 || 0) + '%</div>' +
              '<small>Delivery Score</small>' +
            '</div>' +
          '</div>' +
          '<div class="prediction-tiers-grid">' +
            deliveryOrder.map(function (entry) {
              var k = entry[0];
              var fallbackLbl = entry[1];
              var item = deliveryDims[k] || { label: fallbackLbl, score100: 0, status: "Not Assessed", observation: "", improvement: "" };
              return (
                '<div class="tier-bar-item">' +
                  '<div class="rubric-label"><span>' + esc(item.label) + '</span><b>' + Number(item.score100 || 0) + ' / 100</b></div>' +
                  '<div class="rubric-bar"><i style="width:' + Math.min(100, Math.max(0, Number(item.score100 || 0))) + '%"></i></div>' +
                  '<small style="color:var(--a);font-weight:600;display:block;margin-top:6px">' + esc(item.status || "") + '</small>' +
                  (item.observation ? '<p style="font-size:0.8rem;color:var(--mut);margin:6px 0 4px;line-height:1.4"><b>Observed:</b> ' + esc(item.observation) + '</p>' : '') +
                  (item.improvement ? '<p style="font-size:0.8rem;margin:4px 0 0;line-height:1.4"><b>Next Interview:</b> ' + esc(item.improvement) + '</p>' : '') +
                '</div>'
              );
            }).join("") +
          '</div>' +
          (delivery.nextInterviewImprovements && delivery.nextInterviewImprovements.length
            ? '<div class="card" style="margin-top:12px;padding:14px 16px">' +
                '<h4 style="margin:0 0 8px">🚀 Priority Improvements for Your Next Interview</h4>' +
                '<ul style="margin:0;padding-left:18px;font-size:0.86rem;color:var(--mut);line-height:1.55">' +
                  delivery.nextInterviewImprovements.map(function (tip) { return '<li>' + esc(tip) + '</li>'; }).join("") +
                '</ul>' +
              '</div>'
            : '') +
        '</div>'
      : '';

    var proctorBannerHtml = (report.terminatedByProctor || report.terminationReason)
      ? '<div style="margin-bottom:18px;padding:12px 16px;border-radius:12px;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.45);color:#fca5a5;text-align:left">' +
          '<b>🚫 Session Ended Automatically (Proctoring Lock)</b>' +
          '<p style="margin:4px 0 0;font-size:0.86rem;color:var(--txt)">' + esc(report.terminationReason || "Opening another website, tab, or page during an active interview is not permitted.") + '</p>' +
        '</div>'
      : '';

    stage.innerHTML =
      '<div class="scorecard-card fade-up" style="text-align:left">' +
        proctorBannerHtml +
        '<div style="text-align:center;margin-bottom:24px">' +
          '<span class="chip">Interview Complete · Camera &amp; Mic Released</span>' +
          '<h2 style="margin-top:10px">Comprehensive Interview Analytics &amp; Report</h2>' +
          '<p style="color:var(--mut)">' + esc(report.interviewType || report.track) + ' · ' + esc(report.role) + ' (' + esc(report.technology || "General") + ') · Conducted by ' + esc(report.interviewerName) + '</p>' +
          '<div class="scorecard-badge">' + score100 + ' / 100</div>' +
          '<div class="scorecard-grade">' + esc(report.grade) + '</div>' +
        '</div>' +

        predictionsHtml +

        '<div class="score-metrics">' +
          '<div class="metric-box"><small>Overall Score</small><div class="metric-val">' + score100 + ' / 100</div></div>' +
          '<div class="metric-box"><small>Technical &amp; Concepts</small><div class="metric-val">' + tech100 + ' / 100</div></div>' +
          '<div class="metric-box"><small>Communication &amp; Relevance</small><div class="metric-val">' + comm100 + ' / 100</div></div>' +
          '<div class="metric-box"><small>Correct</small><div class="metric-val" style="color:var(--ok)">' + (report.counts ? report.counts.correct : 0) + '</div></div>' +
          '<div class="metric-box"><small>Partially Correct</small><div class="metric-val" style="color:#ffb347">' + (report.counts ? report.counts.partiallyCorrect : 0) + '</div></div>' +
          '<div class="metric-box"><small>Incorrect</small><div class="metric-val" style="color:var(--bad)">' + (report.counts ? report.counts.incorrect : 0) + '</div></div>' +
        '</div>' +

        '<div class="analytics-chart-card">' +
          '<h3>Question-by-Question Score &amp; Adaptive Difficulty Progression</h3>' +
          '<canvas id="studio-progression-canvas" width="640" height="190" style="width:100%;max-width:680px;height:190px"></canvas>' +
        '</div>' +

        '<h3 style="margin:22px 0 8px">Category-Wise Performance (6 Evaluation Dimensions)</h3>' +
        '<div class="rubric-grid">' + categoryBarsHtml + '</div>' +

        deliveryHtml +

        '<div id="studio-perf-radar-mount" style="margin:20px 0"></div>' +

        (topicCardsHtml ? '<h3 style="margin:22px 0 10px">Topic-Wise Performance</h3><div class="score-metrics">' + topicCardsHtml + '</div>' : '') +

        '<div class="report-summary-grid">' +
          '<div class="card"><h4>🟢 Overall Strengths</h4><ul>' + (report.strengths && report.strengths.length ? report.strengths.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") : '<li>Completed interactive interview session.</li>') + '</ul></div>' +
          '<div class="card"><h4>🟡 Weaknesses &amp; Gaps</h4><ul>' + (report.weaknesses && report.weaknesses.length ? report.weaknesses.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join("") : '<li>Keep practicing advanced edge cases.</li>') + '</ul></div>' +
          '<div class="card"><h4>🎯 Suggested Improvements</h4><ul>' + (report.suggestedImprovements && report.suggestedImprovements.length ? report.suggestedImprovements.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join("") : '<li>Explain trade-offs with concrete examples.</li>') + '</ul></div>' +
          '<div class="card"><h4>📚 Recommended Learning Topics</h4><div class="tech-tags" style="margin-top:8px">' + (report.recommendedLearningTopics && report.recommendedLearningTopics.length ? report.recommendedLearningTopics.map(function (t) { return '<span class="tech-tag">' + esc(t) + '</span>'; }).join("") : '<span class="tech-tag">' + esc(report.track) + '</span>') + '</div></div>' +
        '</div>' +

        roadmapHtml +

        '<h3 style="margin:26px 0 12px">Question-Wise Evaluation &amp; Suggested Improved Answers</h3>' +
        (qBreakdownHtml || '<p style="color:var(--mut)">No questions were evaluated during this session.</p>') +

        (recCardsHtml ? '<div class="recommendation-shelf"><h3>Personalized ASPIREX Learning Plan</h3><div class="recommendation-grid">' + recCardsHtml + '</div></div>' : '') +

        '<div style="margin-top:26px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">' +
          '<button type="button" class="btn" id="btn-report-retake">Practice Another Interview 🔄</button>' +
          '<a class="btn g" href="#dashboard">Open Analytics Dashboard 📊</a>' +
        '</div>' +
      '</div>';

    drawSessionProgressionChart($("studio-progression-canvas"), report.questionByQuestion || []);

    if (window.AspirexInterviewUI && window.AspirexInterviewUI.renderPerformanceReport) {
      window.AspirexInterviewUI.renderPerformanceReport($("studio-perf-radar-mount"), {
        overallScore: report.overallScore10,
        role: report.role,
        competencies: {
          communication: dims.communicationClarity || 7,
          roleFit: dims.relevance || 7,
          interaction: dims.conceptualUnderstanding || 7,
          pacing: dims.completeness || 7,
          technical: dims.technicalCorrectness || 7
        },
        evaluations: []
      });
    }

    var retakeBtn = $("btn-report-retake");
    if (retakeBtn) {
      retakeBtn.onclick = function () {
        if (studioState.handlers.onBackToTracks) studioState.handlers.onBackToTracks();
      };
    }
  }

  function enterRoom(opts) {
    cleanup();
    opts = opts || {};

    studioState.session = opts.session;
    studioState.openingText = String(opts.openingText || "");
    studioState.config = opts.config;
    var sessionAvatar = opts.session && opts.session.avatar ? opts.session.avatar : {};
    studioState.interviewer = Object.assign({}, opts.interviewer || {}, {
      interviewerGender: sessionAvatar.interviewerGender || (opts.interviewer && opts.interviewer.interviewerGender),
      interviewerAvatarId: sessionAvatar.interviewerAvatarId || (opts.interviewer && opts.interviewer.interviewerAvatarId),
      interviewerVoiceId: sessionAvatar.interviewerVoiceId || (opts.interviewer && opts.interviewer.interviewerVoiceId),
      interviewerPersonality: sessionAvatar.interviewerPersonality || (opts.interviewer && opts.interviewer.interviewerPersonality),
      speakingSpeed: sessionAvatar.speakingSpeed || (opts.interviewer && opts.interviewer.speakingSpeed),
      spokenLanguage: (opts.session && opts.session.spokenLanguage) || (opts.interviewer && opts.interviewer.spokenLanguage) || "en"
    });
    studioState.aiStatus = opts.aiStatus;
    studioState.track = opts.track;
    studioState.handlers = opts.handlers || {};
    studioState.totalSeconds = Number(opts.session.durationSeconds) || 900;
    studioState.secondsRemaining = Number(opts.session.remainingSeconds) || studioState.totalSeconds;
    studioState.isStarted = false;
    studioState.isPaused = false;
    studioState.isEnded = false;
    studioState.holdAutoCommit = false;
    studioState.integrityCount = 0;

    var dashView = $("interview-dashboard-view");
    var configView = $("interview-config-view");
    var roomView = $("interview-room-view");
    var stage = $("interview-stage");
    if (!dashView || !configView || !roomView || !stage) return;

    dashView.style.display = "none";
    configView.style.display = "none";
    roomView.style.display = "block";

    stage.innerHTML = renderStudioMarkup(studioState.session, studioState.track, studioState.config);

    // Mount built-in lip-synced interactive avatar immediately
    var avatarMount = $("studio-builtin-avatar-mount");
    if (avatarMount && window.AspirexAvatar && window.AspirexAvatar.render) {
      studioState.avatarCtrl = window.AspirexAvatar.render(avatarMount, {
        gender: studioState.interviewer.interviewerGender,
        avatarId: studioState.interviewer.interviewerAvatarId,
        personality: studioState.interviewer.interviewerPersonality,
        size: "large",
        showStatusPill: true
      });
    }

    studioState.voiceEngine = createStudioVoiceEngine();

    renderTranscriptFeed();
    updateRightPanel();
    wireCodingEditor(studioState.track);

    $("btn-studio-back").onclick = function () {
      cleanup();
      if (studioState.handlers.onBackToConfig) studioState.handlers.onBackToConfig();
    };
    if ($("btn-perm-cam-mic")) $("btn-perm-cam-mic").onclick = function () { requestMediaAndStart("camera-mic"); };
    if ($("btn-perm-mic-only")) $("btn-perm-mic-only").onclick = function () { requestMediaAndStart("mic-only"); };
    if ($("btn-perm-text-only")) $("btn-perm-text-only").onclick = function () { requestMediaAndStart("text-only"); };

    if ($("btn-correct-name")) {
      $("btn-correct-name").onclick = correctCandidateNameFlow;
    }
    if ($("btn-interrupt-ai")) {
      $("btn-interrupt-ai").onclick = function () {
        if (studioState.liveAvatarSession) {
          try { studioState.liveAvatarSession.interrupt(); } catch (e) {}
        }
        if (studioState.voiceEngine) {
          studioState.voiceEngine.stopAISpeech(true);
          studioState.voiceEngine.startListening();
        }
        this.style.display = "none";
        updateStudioStatus("Listening", "listening");
        updateRecordingIndicator(true);
      };
    }

    if ($("btn-retry-connection")) {
      $("btn-retry-connection").onclick = reconnectSession;
    }

    $("btn-repeat-q").onclick = handleRepeatQuestion;
    $("btn-end-live").onclick = function () {
      if (confirm("End this interview now and generate your comprehensive report?")) {
        endInterview();
      }
    };
    $("btn-pause-resume").onclick = function () {
      if (studioState.isPaused) resumeInterview();
      else pauseInterview(false, null);
    };
    $("btn-integrity-resume").onclick = resumeInterview;

    if ($("btn-hold-thought")) {
      $("btn-hold-thought").onclick = function () {
        studioState.holdAutoCommit = !studioState.holdAutoCommit;
        if (studioState.voiceEngine) studioState.voiceEngine.setHoldAutoCommit(studioState.holdAutoCommit);
        this.classList.toggle("active", studioState.holdAutoCommit);
        this.textContent = studioState.holdAutoCommit ? "💭 Holding Thought (Manual Send)" : "💭 Hold Thought";
        notify(studioState.holdAutoCommit ? "Auto-send paused while you think. Click Send when finished." : "Natural pause detection resumed.");
      };
    }

    $("btn-toggle-mic").onclick = function () {
      if (studioState.useLiveAvatarVideo && studioState.liveAvatarSession) {
        var button = this;
        var voiceChat = studioState.liveAvatarSession.voiceChat;
        var nextMuted = !voiceChat.isMuted;
        if (studioState.isCandidateAnswerOpen) {
          finishCandidateAnswer();
          return;
        }
        (nextMuted ? voiceChat.mute() : voiceChat.unmute()).then(function () {
          updateDeviceStatusLabels();
        }).catch(function (error) {
          notify("Could not change microphone state: " + (error.message || "Voice chat failed."));
        });
        return;
      }
      if (!studioState.voiceEngine) return;
      var nextMic = !studioState.voiceEngine.isMicEnabled();
      studioState.voiceEngine.setMicEnabled(nextMic);
      updateDeviceStatusLabels();
    };

    $("btn-toggle-cam").onclick = function () {
      if (!studioState.voiceEngine) return;
      var stream = studioState.voiceEngine.getStream();
      if (!stream || !stream.getVideoTracks().length) {
        notify("Camera was not enabled for this session.");
        return;
      }
      var next = !studioState.voiceEngine.isCamEnabled();
      studioState.voiceEngine.setCamEnabled(next);
      updateDeviceStatusLabels();
    };

    $("btn-commit-speech").onclick = function () {
      if (studioState.useLiveAvatarVideo && studioState.isCandidateAnswerOpen) {
        finishCandidateAnswer();
      } else {
        startCandidateAnswer();
      }
    };

    function sendTypedOrDraft() {
      var inp = $("studio-typed-input");
      if (!inp) return;
      var val = inp.value.trim();
      var draftVoice = studioState.voiceEngine ? studioState.voiceEngine.getCurrentDraftTranscript() : "";
      var finalAnswer = val || draftVoice;
      var codeEl = $("code-editor-input");
      var hasCode = Boolean(codeEl && codeEl.value.trim());
      if (!finalAnswer && !hasCode) {
        notify("Please enter your response or speak into your microphone.");
        return;
      }
      inp.value = "";
      submitTurn(finalAnswer || "Please review my submitted code solution.");
    }

    $("btn-send-typed").onclick = sendTypedOrDraft;
    var typedInp = $("studio-typed-input");
    if (typedInp) {
      typedInp.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          sendTypedOrDraft();
        }
      });
    }
  }

  window.AspirexInterviewStudio = {
    enterRoom: enterRoom,
    cleanup: cleanup,
    isSessionActive: function () {
      return Boolean(studioState.session && studioState.isStarted && !studioState.isEnded);
    },
    terminateForNavigation: terminateForNavigation,
    renderSavedReport: function (containerEl, report) {
      renderReport(report, null, containerEl);
    }
  };
})();
