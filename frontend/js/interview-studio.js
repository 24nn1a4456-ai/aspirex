(function () {
  "use strict";

  var studioState = {
    session: null,
    config: null,
    interviewer: null,
    aiStatus: null,
    track: null,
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
    secondsRemaining: 0,
    totalSeconds: 0,
    isStarted: false,
    isPaused: false,
    isEnded: false,
    isProcessingTurn: false,
    integrityCount: 0,
    integrityWarningActive: false,
    useRealtimeWebRTC: false,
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
  }

  function cleanup(skipProviderStop) {
    if (studioState.timerInterval) {
      clearInterval(studioState.timerInterval);
      studioState.timerInterval = null;
    }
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
      }).then(function (response) {
        if (!response.ok) console.error("The backend could not stop the LiveAvatar session.");
      }).catch(function (error) {
        console.error("LiveAvatar server cleanup request failed:", error);
      });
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
      video.srcObject = null;
    });

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }

    studioState.isStarted = false;
    studioState.isPaused = false;
    studioState.isProcessingTurn = false;
    studioState.useRealtimeWebRTC = false;
  }

  function attachCameraStream(stream) {
    var video = $("candidate-camera-preview");
    var frame = video && video.closest(".interview-camera-frame");
    if (video && stream) {
      if (frame) frame.classList.add("is-active");
      video.srcObject = stream;
      var p = video.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    }
    updateDeviceStatusLabels();
  }

  function createStudioVoiceEngine() {
    return window.AspirexVoiceEngine.create({
      onTrackEnded: function (kind) {
        if (studioState.isStarted && !studioState.isEnded) {
          notify((kind === "video" ? "Camera" : "Media device") + " disconnected. Ending session safely.");
          endInterview();
        }
      }
    });
  }

  function updateDeviceStatusLabels() {
    var camSt = $("interview-camera-status");
    var micSt = $("interview-microphone-status");
    var stream = studioState.voiceEngine ? studioState.voiceEngine.getStream() : null;
    var camOn = Boolean(stream && studioState.voiceEngine.isCamEnabled() &&
      stream.getVideoTracks().some(function (t) { return t.readyState === "live"; }));
    var micOn = Boolean(studioState.liveAvatarSession && !studioState.liveAvatarSession.voiceChat.isMuted);
    if (camSt) camSt.textContent = camOn ? "Camera On · Live Preview" : "Camera Off (Paused)";
    if (micSt) micSt.textContent = micOn ? "Microphone On · Push to Talk" : "Microphone Muted";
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
        : (t.type === "followup" ? '<span class="turn-tag">Follow-up</span>' : "");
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

    var total = Math.max(1, Number(sess.targetQuestions) || 4);
    var current = Number(sess.questionNumber) || 0;
    var pct = Math.min(100, Math.round((current / total) * 100));

    if (qNumEl) {
      qNumEl.textContent = current === 0
        ? "Introduction"
        : ("Q " + current + " of " + total + (sess.currentQuestion && sess.currentQuestion.isFollowUp ? " · Follow-up" : ""));
    }
    if (topicEl) topicEl.textContent = sess.currentTopic || sess.track;
    if (diffEl) diffEl.textContent = (sess.currentQuestion && sess.currentQuestion.difficulty) || sess.difficulty || "Medium";
    if (progTextEl) progTextEl.textContent = pct + "% Complete";
    if (progBarEl) progBarEl.style.width = pct + "%";
    if (integrityEl) integrityEl.textContent = studioState.integrityCount + " event(s)";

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
    if (qCardText) {
      if (sess.currentQuestion && sess.currentQuestion.text) {
        qCardText.textContent = sess.currentQuestion.text;
        if (qCardTag) {
          qCardTag.textContent = sess.currentQuestion.isFollowUp
            ? ("Follow-Up · " + (sess.currentQuestion.topic || sess.track))
            : ("Question " + current + " · " + (sess.currentQuestion.topic || sess.track));
        }
      } else {
        qCardText.textContent = "Say \"I am ready\" when you're ready to begin the first question.";
        if (qCardTag) qCardTag.textContent = "Interviewer Introduction";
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
      if (document.hidden && studioState.config.autoPauseOnTabSwitch && !studioState.isPaused) {
        studioState.integrityCount += 1;
        studioState.integrityWarningActive = true;
        pauseInterview(true, {
          type: "tab_hidden",
          detail: "Interview tab became hidden while session was active."
        });
      }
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
        cleanup();
        e.preventDefault();
        e.returnValue = "";
      }
    };

    studioState._onPageHide = function () {
      if (studioState.isStarted && !studioState.isEnded) cleanup();
    };

    document.addEventListener("visibilitychange", studioState._onVisibility);
    document.addEventListener("fullscreenchange", studioState._onFullscreen);
    window.addEventListener("beforeunload", studioState._onBeforeUnload);
    window.addEventListener("pagehide", studioState._onPageHide);
  }

  function pauseInterview(isIntegrityEvent, integrityEventObj) {
    if (!studioState.isStarted || studioState.isEnded || studioState.isPaused) return;
    studioState.isPaused = true;
    if (studioState.voiceEngine) studioState.voiceEngine.setPaused(true);
    if (studioState.liveAvatarSession) {
      if (studioState.isCandidateAnswerOpen) {
        studioState.liveAvatarSession.voiceChat.stopPushToTalk().catch(function (error) {
          console.error("Could not stop LiveAvatar push-to-talk while pausing:", error);
        });
        studioState.isCandidateAnswerOpen = false;
        setCandidateAnswerButton(false);
      }
      studioState.isAwaitingCandidateTranscription = false;
      studioState.liveAvatarSession.voiceChat.mute().catch(function (error) {
        console.error("Could not mute LiveAvatar voice chat while pausing:", error);
      });
    }

    var pauseBtn = $("btn-pause-resume");
    if (pauseBtn) pauseBtn.innerHTML = "▶ Resume";

    updateStudioStatus(isIntegrityEvent ? "Integrity Pause" : "Paused", "paused");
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

  function speakInterviewerLine(text, onDone) {
    if (!studioState.liveAvatarSession || studioState.isEnded || studioState.isPaused) {
      if (onDone) onDone();
      return;
    }
    updateStudioStatus("AI Speaking", "speaking");
    try {
      var commandId = studioState.liveAvatarSession.repeat(String(text || ""));
      if (onDone) {
        studioState.avatarSpeechCallbacks[commandId] = onDone;
        studioState.avatarSpeechQueue.push(commandId);
      }
    } catch (error) {
      updateStudioStatus("Avatar Speech Failed", "warning");
      notify("The LiveAvatar could not speak this response: " + (error.message || "session unavailable."));
      if (onDone) onDone();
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

  function setCandidateAnswerButton(isOpen) {
    var button = $("btn-commit-speech");
    if (button) button.textContent = isOpen ? "Finish Answer ↵" : "🎙️ Start Answer";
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
        notify("Could not finish voice capture: " + (error.message || "LiveAvatar voice chat failed."));
      });
  }

  function startCandidateAnswer() {
    if (!studioState.liveAvatarSession || studioState.isEnded || studioState.isPaused || studioState.isProcessingTurn) return;
    if (studioState.isCandidateAnswerOpen) {
      finishCandidateAnswer();
      return;
    }
    var session = studioState.liveAvatarSession;
    if (session.voiceChat.state !== "ACTIVE") {
      updateStudioStatus("Microphone Unavailable", "warning");
      notify("LiveAvatar could not access your microphone. Check browser permissions or submit a typed answer.");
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
        notify("Could not start voice capture: " + (error.message || "LiveAvatar voice chat failed."));
      });
  }

  function bindLiveAvatarEvents(session, sdk) {
    session.on(sdk.SessionEvent.SESSION_STREAM_READY, function () {
      if (studioState.liveAvatarSession !== session) return;
      var video = $("liveavatar-video");
      if (video) {
        session.attach(video);
        var placeholder = $("liveavatar-stream-placeholder");
        if (placeholder) placeholder.style.display = "none";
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
        var status = $("liveavatar-stream-status");
        if (status) status.textContent = "Listening";
      }
    });
    session.on(sdk.AgentEventsEnum.USER_TRANSCRIPTION_CHUNK, function (event) {
      if (studioState.liveAvatarSession !== session || !studioState.isCandidateAnswerOpen || !event || !event.text) return;
      var caption = $("studio-interim-caption");
      if (caption) caption.textContent = "You: " + event.text;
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
          .catch(function (error) { console.error("Could not close LiveAvatar voice capture:", error); });
      }
      submitTurn(event.text);
    });
    session.on(sdk.SessionEvent.SESSION_DISCONNECTED, function (reason) {
      if (!studioState.isStarted || studioState.isEnded || studioState.liveAvatarSession !== session) return;
      console.error("LiveAvatar session disconnected:", reason);
      notify("The LiveAvatar connection was lost. Ending the interview and releasing your devices.");
      endInterview();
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
          throw new Error("The LiveAvatar browser module did not expose its session API.");
        }
        window.LiveAvatarSDK = sdk;
        return sdk;
      })
      .catch(function (error) {
        console.error("LiveAvatar SDK module load failed:", error);
        throw new Error("The LiveAvatar SDK could not load. Check your connection and refresh the page.");
      });
  }

  function submitTurn(transcriptText) {
    if (!studioState.session || studioState.isEnded || studioState.isPaused || studioState.isProcessingTurn) return;
    var text = String(transcriptText || "").trim();
    var codeEl = $("code-editor-input");
    var codeText = codeEl ? codeEl.value : "";

    if (!text && !codeText.trim()) return;

    studioState.isProcessingTurn = true;
    updateStudioStatus("Thinking...", "thinking");
    if (studioState.avatarCtrl) studioState.avatarCtrl.setState("thinking");

    var sendBtn = $("btn-send-typed");
    if (sendBtn) sendBtn.disabled = true;

    fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/turn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript: text,
        code: studioState.track && studioState.track.isCoding ? codeText : "",
        remainingSeconds: studioState.secondsRemaining
      })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        studioState.isProcessingTurn = false;
        if (sendBtn) sendBtn.disabled = false;

        if (!res.ok || !res.data || !res.data.success) {
          updateStudioStatus("Listening", "listening");
          if (studioState.avatarCtrl) studioState.avatarCtrl.setState("listening");
          notify((res.data && res.data.error) || "Could not process response.");
          return;
        }

        studioState.session = res.data.sessionState;
        renderTranscriptFeed();
        updateRightPanel();

        if (res.data.action === "conclude" && res.data.report) {
          speakInterviewerLine(res.data.spokenText, function () {
            renderReport(res.data.report, null);
          });
          return;
        }

        speakInterviewerLine(res.data.spokenText);
      })
      .catch(function () {
        studioState.isProcessingTurn = false;
        if (sendBtn) sendBtn.disabled = false;
        updateStudioStatus("Listening", "listening");
        if (studioState.avatarCtrl) studioState.avatarCtrl.setState("listening");
        notify("Network error sending turn. Please speak or submit again.");
      });
  }

  function handleRepeatQuestion() {
    if (!studioState.session || !studioState.isStarted || studioState.isEnded || studioState.isPaused) return;
    if (studioState.liveAvatarSession) {
      try { studioState.liveAvatarSession.interrupt(); } catch (error) {
        console.error("Could not interrupt the LiveAvatar before repeating:", error);
      }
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
          : "Are you ready to begin the interview?";
        speakInterviewerLine(fallback);
      });
  }

  function endInterview() {
    if (!studioState.session || studioState.isEnded) return;
    studioState.isEnded = true;
    var sessionId = studioState.session.id;
    var remaining = studioState.secondsRemaining;

    cleanup(true);

    var stage = $("interview-stage");
    if (stage) {
      stage.innerHTML =
        '<div class="scorecard-card fade-up">' +
          '<div class="ic" style="font-size:2.2rem">📊</div>' +
          '<h3>Compiling Your Interview Report...</h3>' +
          '<p style="color:var(--mut);margin-top:6px">Camera and microphone tracks have been stopped. Analyzing topic performance and detailed explanations...</p>' +
        '</div>';
    }

    fetch("/api/interview/sessions/" + encodeURIComponent(sessionId) + "/end", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ remainingSeconds: remaining })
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

  function startConversation() {
    var startBtn = $("btn-start-live-interview");
    if (!startBtn || studioState.isStarted || !studioState.session) return;

    startBtn.disabled = true;
    startBtn.textContent = "Requesting camera access...";

    var isTextOnly = studioState.config.mode === "Text Mode";
    var mediaPromise = isTextOnly
      ? Promise.resolve(null)
      : studioState.voiceEngine.startMedia({ video: true, audio: false });

    mediaPromise
      .then(function (stream) {
        if (stream) attachCameraStream(stream);
        studioState.isStarted = true;
        studioState.isPaused = false;
        studioState.isEnded = false;
        setupIntegrityMonitoring();
        updateStudioStatus("Connecting LiveAvatar...", "thinking");
        return loadLiveAvatarSdk().then(function (sdk) {
          return fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/liveavatar-token", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({})
        })
          .then(function (response) {
            return response.json().then(function (data) {
              if (!response.ok || !data || !data.success || !data.sessionToken) {
                throw new Error((data && data.error) || "Unable to create the LiveAvatar session.");
              }
              return data;
            });
          })
          .then(function (data) {
            var liveAvatar = new sdk.LiveAvatarSession(data.sessionToken, {
              autoKeepAlive: true,
              voiceChat: {
                defaultMuted: true,
                mode: sdk.SessionInteractivityMode.PUSH_TO_TALK
              }
            });
            studioState.liveAvatarSession = liveAvatar;
            bindLiveAvatarEvents(liveAvatar, sdk);
            return liveAvatar.start();
          })
          .then(function () {
            var liveAvatar = studioState.liveAvatarSession;
            if (!liveAvatar || !liveAvatar.sessionId) {
              throw new Error("LiveAvatar connected without returning a session ID.");
            }
            studioState.liveAvatarProviderSessionId = liveAvatar.sessionId;
            return fetch("/api/interview/sessions/" + encodeURIComponent(studioState.session.id) + "/liveavatar-register", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ providerSessionId: liveAvatar.sessionId })
            }).then(function (response) {
              return response.json().then(function (data) {
                if (!response.ok || !data || !data.success) {
                  throw new Error((data && data.error) || "Could not register the LiveAvatar session.");
                }
                return data;
              });
            });
            });
          })
          .then(function () {
            if (studioState.config.requestFullscreen && document.documentElement.requestFullscreen) {
              document.documentElement.requestFullscreen().catch(function () {});
            }
            startTimer();
            var preStartBar = $("studio-prestart-bar");
            var activeBar = $("studio-active-controls");
            if (preStartBar) preStartBar.style.display = "none";
            if (activeBar) activeBar.style.display = "flex";
            var composer = $("studio-composer-wrap");
            if (composer) composer.style.display = "block";
            var cameraButton = $("btn-toggle-cam");
            if (cameraButton && stream) {
              cameraButton.classList.add("active");
              cameraButton.textContent = "📷 Camera: On";
            }
            var badge = $("studio-provider-badge");
            if (badge) badge.textContent = "HeyGen LiveAvatar · Live video";
            updateStudioStatus("Connected · Ready", "listening");
            updateDeviceStatusLabels();
            var greeting = (studioState.session.transcript[0] && studioState.session.transcript[0].text) ||
              "Welcome! Are you ready to begin?";
            speakInterviewerLine(greeting);
          });
      })
      .catch(function (err) {
        var message = err && err.message ? err.message : "Unable to connect to the interview session.";
        cleanup();
        studioState.voiceEngine = createStudioVoiceEngine();
        startBtn.disabled = false;
        startBtn.textContent = "🎙️ Start Interview & Enable Camera/Mic";
        updateStudioStatus("Connection Failed", "warning");
        updateDeviceStatusLabels();
        notify(message);
      });
  }

  function renderStudioMarkup(session, track, config, aiStatus) {
    var isCoding = Boolean(track && track.isCoding);
    var selectedLang = (config && config.language) || "JavaScript";
    var starterMap = (track && track.starterTemplates) || {};
    var defaultStarter = starterMap[selectedLang] || (track && track.starterCode) || "// Write your solution here\n";
    var textMode = config.mode === "Text Mode";

    return (
      '<div class="studio-shell">' +
        '<div id="studio-integrity-banner" class="studio-integrity-banner" style="display:none">' +
          '<div>' +
            '<b>⚠️ Integrity Pause Triggered</b>' +
            '<p id="studio-integrity-msg">Tab visibility changed during the interview.</p>' +
          '</div>' +
          '<button type="button" class="btn" id="btn-integrity-resume">Resume Interview ▶</button>' +
        '</div>' +

        '<div class="studio-grid">' +
          // ── MAIN INTERVIEW AREA ──
          '<div class="studio-main">' +
            '<div class="studio-hero-card">' +
              '<div class="studio-avatar-panel">' +
                '<div class="liveavatar-video-frame">' +
                  '<video id="liveavatar-video" autoplay playsinline></video>' +
                  '<div id="liveavatar-stream-placeholder">Live interviewer video connects when you start.</div>' +
                  '<span class="liveavatar-stream-status" id="liveavatar-stream-status">Awaiting connection</span>' +
                '</div>' +
                '<div class="studio-interviewer-meta">' +
                  '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
                    '<h3>' + esc(session.avatar.interviewerName) + '</h3>' +
                    '<span class="studio-status-pill listening" id="studio-ai-status-pill">Ready to Start</span>' +
                  '</div>' +
                  '<p>' + esc(track ? track.title : session.track) + ' · ' + esc(session.avatar.interviewerPersonality.replace(/-/g, " ")) + ' style</p>' +
                  '<div class="studio-vad-row">' +
                    '<span class="tech-tag" id="studio-provider-badge">🎥 HeyGen LiveAvatar</span>' +
                    '<div class="vad-meter-wrap" title="Voice Activity Indicator">' +
                      '<span class="vad-label" id="studio-vad-label">Mic Idle</span>' +
                      '<div class="vad-meter-track"><div class="vad-meter-fill" id="studio-vad-fill"></div></div>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="studio-camera-card">' +
                '<div class="interview-camera-frame">' +
                  '<video id="candidate-camera-preview" autoplay muted playsinline></video>' +
                  '<span class="camera-placeholder">Camera preview starts after you click Start</span>' +
                  '<span class="camera-live-indicator"><i></i> LIVE</span>' +
                '</div>' +
                '<div class="studio-device-pills">' +
                  '<span id="interview-camera-status">Camera awaiting permission</span>' +
                  '<span id="interview-microphone-status">Mic awaiting permission</span>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="question-card studio-question-card">' +
              '<div class="q-tag-row">' +
                '<span class="q-tag" id="studio-current-q-tag">Interviewer Introduction</span>' +
                '<span class="tech-tag" style="font-size:0.74rem">🔒 Strict Mode · No Hints</span>' +
              '</div>' +
              '<div class="q-text" id="studio-current-question">Click "Start Interview" to begin your real-time voice interview.</div>' +
            '</div>' +

            (isCoding
              ? '<div class="code-editor-wrap">' +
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
                '</div>'
              : '') +

            '<div class="studio-transcript-card">' +
              '<div class="studio-transcript-head">' +
                '<b>💬 Live Conversation Transcript</b>' +
                '<span class="interim-caption" id="studio-interim-caption"></span>' +
              '</div>' +
              '<div class="studio-transcript-feed" id="studio-transcript-feed"></div>' +
            '</div>' +

            '<div class="studio-controls-bar" id="studio-prestart-bar">' +
              '<button type="button" class="btn g" id="btn-studio-back">← Change Config</button>' +
              '<button type="button" class="btn" id="btn-start-live-interview" style="padding:12px 26px">🎙️ Start Interview &amp; Enable Camera/Mic</button>' +
            '</div>' +

            '<div class="studio-controls-bar" id="studio-active-controls" style="display:none">' +
              '<button type="button" class="icon-btn" id="btn-toggle-mic" style="' + (textMode ? "display:none" : "") + '">🔇 Mic: Off</button>' +
              '<button type="button" class="icon-btn" id="btn-toggle-cam" style="' + (textMode ? "display:none" : "") + '">📷 Camera: Off</button>' +
              '<button type="button" class="icon-btn" id="btn-repeat-q">🔊 Repeat Question</button>' +
              '<button type="button" class="icon-btn" id="btn-pause-resume">⏸ Pause</button>' +
              '<button type="button" class="btn g" id="btn-commit-speech" style="padding:8px 14px;font-size:0.84rem;' + (textMode ? "display:none" : "") + '">🎙️ Start Answer</button>' +
              '<button type="button" class="icon-btn" id="btn-end-live" style="color:var(--bad);margin-left:auto">⏹ End Interview</button>' +
            '</div>' +

            '<div class="studio-composer-wrap" id="studio-composer-wrap" style="display:none">' +
              '<div class="studio-composer-row">' +
                '<textarea id="studio-typed-input" rows="2" placeholder="' + (config.mode === "Text Mode" ? "Type your interview response here..." : "Optional: type or supplement your spoken response here...") + '"></textarea>' +
                '<button type="button" class="btn" id="btn-send-typed">Send ↗</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          // ── RIGHT PANEL ──
          '<aside class="studio-right-panel">' +
            '<div class="panel-card">' +
              '<div class="panel-timer-box">' +
                '<small>Remaining Time</small>' +
                '<div class="panel-timer-val">⏱ <span id="interview-room-timer">' + formatTime(session.remainingSeconds) + '</span></div>' +
              '</div>' +
              '<div class="panel-stat-row"><span>Interview Status</span><b id="panel-interview-status" class="panel-status-value listening">Awaiting Start</b></div>' +
              '<div class="panel-stat-row"><span>Question</span><b id="panel-question-num">Introduction</b></div>' +
              '<div class="panel-stat-row"><span>Current Topic</span><b id="panel-current-topic">' + esc(session.currentTopic) + '</b></div>' +
              '<div class="panel-stat-row"><span>Difficulty</span><b id="panel-current-diff">' + esc(session.difficulty) + '</b></div>' +
              '<div class="panel-progress-block">' +
                '<div style="display:flex;justify-content:space-between;font-size:0.8rem"><span>Interview Progress</span><b id="panel-progress-text">0% Complete</b></div>' +
                '<div class="bar" style="margin:6px 0 0"><i id="panel-progress-bar" style="width:0%"></i></div>' +
              '</div>' +
            '</div>' +

            '<div class="panel-card">' +
              '<h4>Topics Covered &amp; Queue</h4>' +
              '<ul class="topics-checklist" id="panel-topics-list"></ul>' +
            '</div>' +

            '<div class="panel-card">' +
              '<h4>🛡️ Integrity &amp; Privacy</h4>' +
              '<div class="panel-stat-row"><span>Tab / Focus Events</span><b id="panel-integrity-count">0 event(s)</b></div>' +
              '<p style="font-size:0.78rem;color:var(--mut);margin-top:8px;line-height:1.45">Strict interview mode active: no hints or scores are shown until completion. Raw video/audio is never saved.</p>' +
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

  function renderReport(report, savedRecord) {
    cleanup();
    var stage = $("interview-stage");
    if (!stage || !report) return;

    if (savedRecord && studioState.handlers.onRecordSaved) {
      studioState.handlers.onRecordSaved(savedRecord);
    }

    var score100 = Number(report.overallScore100 || 0);
    var tech100 = Number(report.technicalKnowledgeScore || 0);
    var comm100 = Number(report.communicationScore || 0);
    var dims = report.dimensions || {};

    var recs = studioState.handlers.recommendResources
      ? studioState.handlers.recommendResources(report.track, (report.questionByQuestion || []).map(function (q) {
          return {
            technicalScore: q.technicalCorrectness,
            communicationScore: q.communicationClarity,
            problemSolvingScore: q.logicalExplanation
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
      return (
        '<div class="eval-card report-q-item">' +
          '<div class="eval-top">' +
            '<div><span class="q-tag">' + esc(item.topic || report.track) + '</span> <span class="verdict-pill ' + badgeCls + '">' + badgeLabel + '</span>' +
            '<h4 style="margin-top:8px">Q' + (idx + 1) + ': ' + esc(item.question) + '</h4></div>' +
            '<span class="score-pill">' + item.score100 + ' / 100</span>' +
          '</div>' +
          '<p style="font-size:0.88rem;color:var(--mut);margin-bottom:10px"><b>Your Answer:</b> ' + esc(item.candidateAnswer || "(No answer recorded)") + '</p>' +
          '<div class="eval-section"><h5>💡 Detailed Explanation &amp; Ideal Answer</h5><div class="model-answer">' + esc(item.explanation || item.idealAnswer) + '</div></div>' +
          (item.strengths && item.strengths.length ? '<div class="eval-section"><h5 style="color:var(--ok)">🟢 Strengths</h5><ul>' + item.strengths.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ul></div>' : '') +
          (item.weaknesses && item.weaknesses.length ? '<div class="eval-section"><h5 style="color:#ffb347">🟡 Areas to Improve</h5><ul>' + item.weaknesses.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join("") + '</ul></div>' : '') +
        '</div>'
      );
    }).join("");

    stage.innerHTML =
      '<div class="scorecard-card fade-up" style="text-align:left">' +
        '<div style="text-align:center;margin-bottom:24px">' +
          '<span class="chip">Interview Complete · Media Devices Released</span>' +
          '<h2 style="margin-top:10px">Comprehensive Interview Report</h2>' +
          '<p style="color:var(--mut)">' + esc(report.track) + ' · ' + esc(report.role) + ' · Conducted by ' + esc(report.interviewerName) + '</p>' +
          '<div class="scorecard-badge">' + score100 + ' / 100</div>' +
          '<div class="scorecard-grade">' + esc(report.grade) + '</div>' +
        '</div>' +

        '<div class="score-metrics">' +
          '<div class="metric-box"><small>Overall Score</small><div class="metric-val">' + score100 + ' / 100</div></div>' +
          '<div class="metric-box"><small>Technical Knowledge</small><div class="metric-val">' + tech100 + ' / 100</div></div>' +
          '<div class="metric-box"><small>Communication</small><div class="metric-val">' + comm100 + ' / 100</div></div>' +
          '<div class="metric-box"><small>Correct Answers</small><div class="metric-val" style="color:var(--ok)">' + (report.counts ? report.counts.correct : 0) + '</div></div>' +
          '<div class="metric-box"><small>Partially Correct</small><div class="metric-val" style="color:#ffb347">' + (report.counts ? report.counts.partiallyCorrect : 0) + '</div></div>' +
          '<div class="metric-box"><small>Incorrect Answers</small><div class="metric-val" style="color:var(--bad)">' + (report.counts ? report.counts.incorrect : 0) + '</div></div>' +
        '</div>' +

        '<div id="studio-perf-radar-mount" style="margin:20px 0"></div>' +

        (topicCardsHtml ? '<h3 style="margin:22px 0 10px">Topic-Wise Performance</h3><div class="score-metrics">' + topicCardsHtml + '</div>' : '') +

        '<div class="report-summary-grid">' +
          '<div class="card"><h4>🟢 Overall Strengths</h4><ul>' + (report.strengths && report.strengths.length ? report.strengths.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") : '<li>Completed interactive interview session.</li>') + '</ul></div>' +
          '<div class="card"><h4>🟡 Weaknesses &amp; Gaps</h4><ul>' + (report.weaknesses && report.weaknesses.length ? report.weaknesses.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join("") : '<li>Keep practicing advanced edge cases.</li>') + '</ul></div>' +
          '<div class="card"><h4>🎯 Suggested Improvements</h4><ul>' + (report.suggestedImprovements && report.suggestedImprovements.length ? report.suggestedImprovements.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join("") : '<li>Explain trade-offs with concrete examples.</li>') + '</ul></div>' +
          '<div class="card"><h4>📚 Recommended Learning Topics</h4><div class="tech-tags" style="margin-top:8px">' + (report.recommendedLearningTopics && report.recommendedLearningTopics.length ? report.recommendedLearningTopics.map(function (t) { return '<span class="tech-tag">' + esc(t) + '</span>'; }).join("") : '<span class="tech-tag">' + esc(report.track) + '</span>') + '</div></div>' +
        '</div>' +

        '<h3 style="margin:26px 0 12px">Question-by-Question Evaluations &amp; Explanations</h3>' +
        (qBreakdownHtml || '<p style="color:var(--mut)">No questions were evaluated during this session.</p>') +

        (recCardsHtml ? '<div class="recommendation-shelf"><h3>Personalized ASPIREX Learning Plan</h3><div class="recommendation-grid">' + recCardsHtml + '</div></div>' : '') +

        '<div style="margin-top:26px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">' +
          '<button type="button" class="btn" id="btn-report-retake">Practice Another Interview 🔄</button>' +
          '<a class="btn g" href="#dashboard">View Dashboard 👤</a>' +
        '</div>' +
      '</div>';

    if (window.AspirexInterviewUI && window.AspirexInterviewUI.renderPerformanceReport) {
      window.AspirexInterviewUI.renderPerformanceReport($("studio-perf-radar-mount"), {
        overallScore: report.overallScore10,
        role: report.role,
        competencies: {
          communication: dims.communicationClarity || 7,
          roleFit: dims.relevance || 7,
          interaction: dims.logicalExplanation || 7,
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
    studioState.config = opts.config;
    var sessionAvatar = opts.session && opts.session.avatar ? opts.session.avatar : {};
    studioState.interviewer = Object.assign({}, opts.interviewer || {}, {
      interviewerGender: sessionAvatar.interviewerGender || (opts.interviewer && opts.interviewer.interviewerGender),
      interviewerAvatarId: sessionAvatar.interviewerAvatarId || (opts.interviewer && opts.interviewer.interviewerAvatarId),
      interviewerVoiceId: sessionAvatar.interviewerVoiceId || (opts.interviewer && opts.interviewer.interviewerVoiceId),
      interviewerPersonality: sessionAvatar.interviewerPersonality || (opts.interviewer && opts.interviewer.interviewerPersonality),
      speakingSpeed: sessionAvatar.speakingSpeed || (opts.interviewer && opts.interviewer.speakingSpeed)
    });
    studioState.aiStatus = opts.aiStatus;
    studioState.track = opts.track;
    studioState.handlers = opts.handlers || {};
    studioState.totalSeconds = Number(opts.session.durationSeconds) || 900;
    studioState.secondsRemaining = Number(opts.session.remainingSeconds) || studioState.totalSeconds;
    studioState.isStarted = false;
    studioState.isPaused = false;
    studioState.isEnded = false;
    studioState.integrityCount = 0;

    var dashView = $("interview-dashboard-view");
    var configView = $("interview-config-view");
    var roomView = $("interview-room-view");
    var stage = $("interview-stage");
    if (!dashView || !configView || !roomView || !stage) return;

    dashView.style.display = "none";
    configView.style.display = "none";
    roomView.style.display = "block";

    stage.innerHTML = renderStudioMarkup(studioState.session, studioState.track, studioState.config, studioState.aiStatus);

    studioState.avatarCtrl = null;
    studioState.voiceEngine = createStudioVoiceEngine();

    renderTranscriptFeed();
    updateRightPanel();
    wireCodingEditor(studioState.track);

    $("btn-studio-back").onclick = function () {
      cleanup();
      if (studioState.handlers.onBackToConfig) studioState.handlers.onBackToConfig();
    };
    $("btn-start-live-interview").onclick = startConversation;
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

    $("btn-toggle-mic").onclick = function () {
      if (!studioState.liveAvatarSession) return;
      var button = this;
      var voiceChat = studioState.liveAvatarSession.voiceChat;
      var nextMuted = !voiceChat.isMuted;
      if (studioState.isCandidateAnswerOpen) {
        finishCandidateAnswer();
        button.classList.remove("active");
        button.textContent = "🔇 Mic: Off";
        return;
      }
      (nextMuted ? voiceChat.mute() : voiceChat.unmute()).then(function () {
        button.classList.toggle("active", !voiceChat.isMuted);
        button.textContent = voiceChat.isMuted ? "🔇 Mic: Off" : "🎙️ Mic: On";
        updateDeviceStatusLabels();
      }).catch(function (error) {
        notify("Could not change microphone state: " + (error.message || "LiveAvatar voice chat failed."));
      });
    };

    $("btn-toggle-cam").onclick = function () {
      if (!studioState.voiceEngine) return;
      var next = !studioState.voiceEngine.isCamEnabled();
      studioState.voiceEngine.setCamEnabled(next);
      this.classList.toggle("active", next);
      this.textContent = next ? "📷 Camera: On" : "📷 Camera: Off";
      updateDeviceStatusLabels();
    };

    $("btn-commit-speech").onclick = function () {
      if (studioState.isCandidateAnswerOpen) finishCandidateAnswer();
      else startCandidateAnswer();
    };

    $("btn-send-typed").onclick = function () {
      var inp = $("studio-typed-input");
      if (!inp) return;
      var val = inp.value.trim();
      var codeEl = $("code-editor-input");
      if (!val && !(codeEl && codeEl.value.trim())) {
        notify("Please enter your response or speak into your microphone.");
        return;
      }
      inp.value = "";
      submitTurn(val || "Please review my submitted code solution.");
    };
  }

  window.AspirexInterviewStudio = {
    enterRoom: enterRoom,
    cleanup: cleanup
  };
})();
