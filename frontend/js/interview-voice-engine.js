(function () {
  "use strict";

  function createVoiceEngine(callbacks) {
    callbacks = callbacks || {};

    var mediaStream = null;
    var micAudioCtx = null;
    var micAnalyser = null;
    var micSource = null;
    var micRaf = null;

    var playbackAudioCtx = null;
    var playbackSource = null;
    var playbackAnalyser = null;
    var speechAbortCtrl = null;
    var speechGenId = 0;

    var peerConnection = null;
    var dataChannel = null;
    var remoteAudioEl = null;
    var remoteAudioSource = null;
    var remoteAnalyser = null;

    var recognition = null;
    var recognitionActive = false;
    var shouldKeepListening = false;
    var finalBuffer = "";
    var interimBuffer = "";

    var isMicEnabled = true;
    var isCamEnabled = true;
    var isPaused = false;
    var isAISpeaking = false;
    var isDisposed = false;
    var holdAutoCommit = false;
    var recognitionLang = "en-US";
    var speechProgressRaf = null;
    var voiceMode = "voice"; // 'voice' | 'hybrid' | 'text'
    var activeUtterances = [];
    var chunkWatchdogTimer = null;
    var speechKeepAliveTimer = null;
    var resumeListenTimer = null;
    var speechStartDelayTimer = null;

    var LANG_MAP = {
      en: "en-US",
      hi: "hi-IN",
      es: "es-ES",
      fr: "fr-FR",
      de: "de-DE",
      ja: "ja-JP",
      pt: "pt-BR",
      it: "it-IT",
      ko: "ko-KR"
    };

    // Calibrated VAD state
    var noiseFloor = 0.012;
    var speechStartAt = 0;
    var lastVoiceAt = 0;
    var bargeInTriggered = false;
    var endOfTurnTimer = null;
    var responseTimeoutTimer = null;
    var responseTimeoutStage = 0;

    function getAudioCtx(existing) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!existing || existing.state === "closed") {
        existing = new Ctx();
      }
      if (existing.state === "suspended") {
        existing.resume().catch(function () {});
      }
      return existing;
    }

    function clearEndOfTurnTimer() {
      if (endOfTurnTimer) {
        clearTimeout(endOfTurnTimer);
        endOfTurnTimer = null;
      }
    }

    function clearResponseTimeout() {
      if (responseTimeoutTimer) {
        clearTimeout(responseTimeoutTimer);
        responseTimeoutTimer = null;
      }
      responseTimeoutStage = 0;
    }

    function scheduleResponseTimeout() {
      clearResponseTimeout();
      if (isDisposed || isPaused || isAISpeaking || voiceMode === "text") return;
      responseTimeoutTimer = setTimeout(function () {
        if (isDisposed || isPaused || isAISpeaking) return;
        if ((finalBuffer + interimBuffer).trim().length > 0) return;
        responseTimeoutStage += 1;
        if (callbacks.onResponseTimeout) {
          callbacks.onResponseTimeout(responseTimeoutStage);
        }
      }, 25000);
    }

    function commitCurrentSpeech() {
      clearEndOfTurnTimer();
      var text = (finalBuffer + " " + interimBuffer).replace(/\s+/g, " ").trim();
      finalBuffer = "";
      interimBuffer = "";
      if (callbacks.onInterimTranscript) callbacks.onInterimTranscript("");
      if (text && callbacks.onTurnReady) {
        clearResponseTimeout();
        callbacks.onTurnReady(text);
      }
      return text;
    }

    function scheduleEndOfTurn() {
      clearEndOfTurnTimer();
      if (isDisposed || isPaused || holdAutoCommit || voiceMode !== "voice") return;
      var candidate = (finalBuffer + " " + interimBuffer).trim();
      if (!candidate || candidate.length < 2) return;
      endOfTurnTimer = setTimeout(function () {
        if (isDisposed || isPaused || isAISpeaking || holdAutoCommit) return;
        // Wait if user is still actively vocalizing
        if (Date.now() - lastVoiceAt < 950) {
          scheduleEndOfTurn();
          return;
        }
        commitCurrentSpeech();
      }, 2100);
    }

    function startMicVadLoop() {
      if (!mediaStream) return;
      var audioTracks = mediaStream.getAudioTracks();
      if (!audioTracks.length) return;

      micAudioCtx = getAudioCtx(micAudioCtx);
      if (!micAudioCtx) return;

      try {
        if (micSource) micSource.disconnect();
        if (micAnalyser) micAnalyser.disconnect();
        micSource = micAudioCtx.createMediaStreamSource(mediaStream);
        micAnalyser = micAudioCtx.createAnalyser();
        micAnalyser.fftSize = 512;
        micSource.connect(micAnalyser);
      } catch (e) {
        return;
      }

      var samples = new Float32Array(micAnalyser.fftSize);
      function tick() {
        if (isDisposed || !micAnalyser || !mediaStream) return;
        micAnalyser.getFloatTimeDomainData(samples);
        var sumSq = 0;
        for (var i = 0; i < samples.length; i++) sumSq += samples[i] * samples[i];
        var rms = Math.sqrt(sumSq / samples.length);

        var levelPct = !isMicEnabled || isPaused ? 0 : Math.min(100, Math.round(rms * 550));
        var threshold = isAISpeaking
          ? Math.max(noiseFloor * 3.1, 0.055)
          : Math.max(noiseFloor * 2.4, 0.03);

        var activeSpeech = false;
        if (isMicEnabled && !isPaused && !isAISpeaking) {
          if (rms > threshold) {
            if (!speechStartAt) speechStartAt = Date.now();
            var sustainedMs = Date.now() - speechStartAt;
            if (sustainedMs >= 200) {
              activeSpeech = true;
              lastVoiceAt = Date.now();
              clearResponseTimeout();
            }
          } else {
            speechStartAt = 0;
            bargeInTriggered = false;
            // Adaptive noise floor calibration during quiet intervals
            noiseFloor = Math.min(0.035, Math.max(0.004, noiseFloor * 0.96 + rms * 0.04));
          }
        } else {
          speechStartAt = 0;
          bargeInTriggered = false;
        }

        if (callbacks.onMicLevel) {
          callbacks.onMicLevel(levelPct, activeSpeech);
        }

        micRaf = requestAnimationFrame(tick);
      }
      if (micRaf) cancelAnimationFrame(micRaf);
      micRaf = requestAnimationFrame(tick);
    }

    function handleBargeIn() {
      stopAISpeech(true);
      if (dataChannel && dataChannel.readyState === "open") {
        try {
          dataChannel.send(JSON.stringify({ type: "response.cancel" }));
        } catch (e) {}
      }
      if (callbacks.onBargeIn) callbacks.onBargeIn();
      if (shouldKeepListening && !recognitionActive) {
        startRecognition();
      }
    }

    function startRecognition() {
      if (isDisposed || isPaused || !isMicEnabled || voiceMode === "text") return false;
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        if (callbacks.onSpeechUnsupported) callbacks.onSpeechUnsupported();
        return false;
      }
      if (recognitionActive) return true;

      try {
        recognition = new SR();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = recognitionLang;

        recognition.onstart = function () {
          recognitionActive = true;
          if (callbacks.onListeningChange) callbacks.onListeningChange(true);
        };

        recognition.onresult = function (event) {
          if (isPaused || !isMicEnabled || isAISpeaking) return;
          var chunkInterim = "";
          var chunkFinal = "";
          for (var i = event.resultIndex; i < event.results.length; i++) {
            var t = event.results[i][0].transcript;
            if (event.results[i].isFinal) chunkFinal += t + " ";
            else chunkInterim += t;
          }

          if (chunkFinal) finalBuffer = (finalBuffer + " " + chunkFinal).replace(/\s+/g, " ").trim();
          interimBuffer = chunkInterim.trim();

          var fullDisplay = (finalBuffer + (interimBuffer ? " " + interimBuffer : "")).trim();
          if (callbacks.onInterimTranscript) callbacks.onInterimTranscript(fullDisplay);
          if (fullDisplay) {
            lastVoiceAt = Date.now();
            clearResponseTimeout();
            if (voiceMode === "voice") {
              scheduleEndOfTurn();
            }
          }
        };

<<<<<<< HEAD
        var serverRecorder = null;
        var serverChunks = [];
        function startServerAudioFallback() {
          if (!mediaStream || typeof MediaRecorder === "undefined") return false;
          if (serverRecorder && serverRecorder.state === "recording") return true;
          try {
            serverChunks = [];
            serverRecorder = new MediaRecorder(mediaStream);
            serverRecorder.ondataavailable = function (e) {
              if (e.data && e.data.size > 0) serverChunks.push(e.data);
            };
            serverRecorder.start(500);
            if (callbacks.onListeningChange) callbacks.onListeningChange(true);
            return true;
          } catch (e) {
            return false;
          }
        }

        recognition.onerror = function (ev) {
          recognitionActive = false;
          var errCode = ev && ev.error ? ev.error : "";
          if (errCode === "not-allowed" || errCode === "service-not-allowed") {
            shouldKeepListening = false;
            if (!startServerAudioFallback() && callbacks.onError) {
              callbacks.onError("Speech recognition is blocked or denied by this browser. Use Chrome/Edge for live voice-to-text, or type your answer below.");
            }
          } else if (errCode === "network") {
            shouldKeepListening = false;
            if (!startServerAudioFallback() && callbacks.onError) {
              callbacks.onError("Speech recognition network error. Use Chrome/Edge for voice-to-text, or type your answer below.");
            }
          } else if (errCode === "audio-capture" && callbacks.onError) {
            callbacks.onError("No microphone was detected for speech recognition.");
=======
        recognition.onerror = function (ev) {
          recognitionActive = false;
          if (ev && ev.error === "not-allowed" && callbacks.onError) {
            callbacks.onError("Microphone permission denied for speech recognition.");
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
          }
        };

        recognition.onend = function () {
          recognitionActive = false;
          if (callbacks.onListeningChange) callbacks.onListeningChange(false);
          if (shouldKeepListening && !isDisposed && !isPaused && isMicEnabled && !isAISpeaking && voiceMode !== "text") {
            setTimeout(function () {
              if (shouldKeepListening && !isDisposed && !isPaused && isMicEnabled && !isAISpeaking) {
                startRecognition();
              }
            }, 260);
          }
        };

        recognition.start();
        return true;
      } catch (e) {
        recognitionActive = false;
        return false;
      }
    }

    function stopRecognition() {
      shouldKeepListening = false;
      clearEndOfTurnTimer();
      if (recognition) {
        try { recognition.onend = null; } catch (e) {}
        try { recognition.stop(); } catch (e) {}
        recognition = null;
      }
      recognitionActive = false;
      if (callbacks.onListeningChange) callbacks.onListeningChange(false);
    }

    function pauseRecognitionOnly() {
      clearEndOfTurnTimer();
      if (recognition) {
        try { recognition.onend = null; } catch (e) {}
        try { recognition.stop(); } catch (e) {}
        recognition = null;
      }
      recognitionActive = false;
    }

    function clearSpeechTimers() {
      if (chunkWatchdogTimer) {
        clearTimeout(chunkWatchdogTimer);
        chunkWatchdogTimer = null;
      }
      if (speechKeepAliveTimer) {
        clearInterval(speechKeepAliveTimer);
        speechKeepAliveTimer = null;
      }
      if (resumeListenTimer) {
        clearTimeout(resumeListenTimer);
        resumeListenTimer = null;
      }
      if (speechStartDelayTimer) {
        clearTimeout(speechStartDelayTimer);
        speechStartDelayTimer = null;
      }
    }

    function stopAISpeech(bargeIn) {
      speechGenId += 1;
      isAISpeaking = false;
      clearSpeechTimers();
      activeUtterances = [];
      if (speechProgressRaf) {
        cancelAnimationFrame(speechProgressRaf);
        speechProgressRaf = null;
      }
      if (speechAbortCtrl) {
        speechAbortCtrl.abort();
        speechAbortCtrl = null;
      }
      if ("speechSynthesis" in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      if (playbackSource) {
        playbackSource.onended = null;
        try { playbackSource.stop(); } catch (e) {}
        try { playbackSource.disconnect(); } catch (e) {}
        playbackSource = null;
      }
      if (playbackAnalyser) {
        try { playbackAnalyser.disconnect(); } catch (e) {}
        playbackAnalyser = null;
      }
      if (callbacks.avatarCtrl) {
        callbacks.avatarCtrl.stopAnalyserSync();
        if (!bargeIn && !isPaused) callbacks.avatarCtrl.setState("listening");
      }
    }

    function speakText(text, settings, onComplete) {
      if (isDisposed || !text) {
        if (onComplete) onComplete();
        return;
      }
      stopAISpeech(false);
      var myGen = speechGenId;
      settings = settings || {};
      var avatarCtrl = callbacks.avatarCtrl;

      // Pause recognition while AI speaks so speaker audio cannot echo back
      shouldKeepListening = false;
      pauseRecognitionOnly();

      if (avatarCtrl) avatarCtrl.setState("thinking");

      function finish() {
        if (myGen !== speechGenId || isDisposed) return;
        clearSpeechTimers();
        activeUtterances = [];
        isAISpeaking = false;
        if (avatarCtrl) {
          avatarCtrl.stopAnalyserSync();
          avatarCtrl.setState(isPaused ? "paused" : "listening");
        }
        if (!isPaused && isMicEnabled && voiceMode !== "text") {
          resumeListenTimer = setTimeout(function () {
            resumeListenTimer = null;
            if (myGen !== speechGenId || isDisposed || isPaused || !isMicEnabled || isAISpeaking || voiceMode === "text") return;
            shouldKeepListening = true;
            startRecognition();
            scheduleResponseTimeout();
          }, 280);
        }
        if (onComplete) onComplete();
      }

      function runBrowserSpeech() {
        if (myGen !== speechGenId || isDisposed) return;
        if (!("speechSynthesis" in window)) {
          finish();
          return;
        }
        try {
          window.speechSynthesis.cancel();
          if (window.speechSynthesis.paused) window.speechSynthesis.resume();
          var utter = new SpeechSynthesisUtterance(String(text));
          var gender = settings.interviewerGender === "male" || settings.interviewerVoiceId === "Puck" ? "male" : "female";
          utter.rate = Math.min(1.2, Math.max(0.8, Number(settings.speakingSpeed) || 1));
          if (settings.spokenLanguage && LANG_MAP[settings.spokenLanguage]) {
            recognitionLang = LANG_MAP[settings.spokenLanguage];
            utter.lang = recognitionLang;
          }
          var pPitch = settings.interviewerPersonality === "friendly" ? 0.08 : (settings.interviewerPersonality === "strict-corporate" ? -0.06 : 0);
          utter.pitch = Math.min(2, Math.max(0.5, (gender === "male" ? 0.88 : 1.08) + pPitch));

          var voices = window.speechSynthesis.getVoices() || [];
          var langPrefix = (recognitionLang || "en").split("-")[0];
          var wantRx = gender === "male"
            ? /male|david|mark|guy|daniel|alex|aaron|fred|jorge|tom|rishi|prabhat/i
            : /female|zira|samantha|victoria|karen|susan|ava|jenny|aria|serena|neerja|swara|google.*us english/i;
          var oppRx = gender === "male"
            ? /female|zira|samantha|victoria|karen|susan|ava|jenny|aria|serena|neerja|swara/i
            : /male|david|mark|guy|daniel|aaron|fred|jorge|tom|rishi|prabhat/i;
          var langRx = new RegExp("^" + langPrefix, "i");
          var chosen = voices.find(function (v) { return langRx.test(v.lang) && wantRx.test(v.name); }) ||
            voices.find(function (v) { return langRx.test(v.lang) && !oppRx.test(v.name); }) ||
            voices.find(function (v) { return langRx.test(v.lang); }) ||
            voices.find(function (v) { return /en/i.test(v.lang) && wantRx.test(v.name); });
          if (chosen) utter.voice = chosen;

          var fullText = String(text);
          var parts = fullText.length <= 160 ? [fullText] : (fullText.match(/[^.!?]+[.!?]*\s*/g) || [fullText]);
          var chunks = [];
          var off = 0;
          var acc = "";
          var accStart = 0;
          for (var ci = 0; ci < parts.length; ci++) {
            var p = parts[ci];
            if (acc && (acc.length + p.length) > 160) {
              chunks.push({ text: acc.trim(), offset: accStart });
              acc = p;
              accStart = off;
            } else {
              if (!acc) accStart = off;
              acc += p;
            }
            off += p.length;
          }
          if (acc.trim()) chunks.push({ text: acc.trim(), offset: accStart });
          if (!chunks.length) chunks.push({ text: fullText, offset: 0 });

          var started = false;
          var idx = 0;

          speechKeepAliveTimer = setInterval(function () {
            if (myGen !== speechGenId || isDisposed) {
              clearSpeechTimers();
              return;
            }
            try {
              if (window.speechSynthesis.paused) window.speechSynthesis.resume();
            } catch (e) {}
          }, 3000);

          function speakNextChunk() {
            if (chunkWatchdogTimer) {
              clearTimeout(chunkWatchdogTimer);
              chunkWatchdogTimer = null;
            }
            if (myGen !== speechGenId || isDisposed) return;
            if (idx >= chunks.length) {
              if (callbacks.onSpeechProgress) callbacks.onSpeechProgress(fullText.length, 0, fullText);
              finish();
              return;
            }
            var chunk = chunks[idx++];
            var chunkUtter = new SpeechSynthesisUtterance(chunk.text);
            chunkUtter.rate = utter.rate;
            chunkUtter.pitch = utter.pitch;
            chunkUtter.lang = utter.lang || "en-US";
            if (chosen) chunkUtter.voice = chosen;
            activeUtterances.push(chunkUtter);

            var chunkSettled = false;
            var lastBoundaryAt = 0;
            var fallbackCharTimer = null;
            var estMsPerChar = Math.max(36, Math.round(64 / (utter.rate || 1)));
            var simPos = 0;
            var wordEndPos = 0;
            var maxChunkMs = Math.max(4500, Math.round((chunk.text.length * 95) / (utter.rate || 1)) + 3000);

            function settleChunk() {
              if (chunkSettled) return;
              chunkSettled = true;
              if (fallbackCharTimer) {
                clearInterval(fallbackCharTimer);
                fallbackCharTimer = null;
              }
              if (chunkWatchdogTimer) {
                clearTimeout(chunkWatchdogTimer);
                chunkWatchdogTimer = null;
              }
              if (!started) {
                started = true;
                if (callbacks.onSpeechStart) callbacks.onSpeechStart(fullText);
              }
              var uPos = activeUtterances.indexOf(chunkUtter);
              if (uPos !== -1) activeUtterances.splice(uPos, 1);
              if (myGen === speechGenId && !isDisposed) {
                speakNextChunk();
              }
            }

            chunkUtter.onstart = function () {
              if (myGen !== speechGenId || chunkSettled) return;
              isAISpeaking = true;
              if (avatarCtrl) avatarCtrl.setState("speaking");
              if (!started) {
                started = true;
                if (callbacks.onSpeechStart) callbacks.onSpeechStart(fullText);
              }
              fallbackCharTimer = setInterval(function () {
                if (myGen !== speechGenId || isDisposed || !isAISpeaking || chunkSettled) {
                  clearInterval(fallbackCharTimer);
                  return;
                }
                // Articulate multi-syllable characters inside current word between onboundary events, or full text if silent
                var withinWord = wordEndPos > 0 && simPos < wordEndPos;
                var noBoundaryFallback = Date.now() - lastBoundaryAt > 180 && simPos < chunk.text.length;
                if (withinWord || noBoundaryFallback) {
                  var ch = chunk.text[simPos] || "a";
                  simPos += withinWord ? 1 : 2;
                  if (/[,.;!?]/.test(ch)) {
                    if (avatarCtrl) avatarCtrl.pulseSyllable(0.15, "m");
                  } else if (/[a-z]/i.test(ch)) {
                    var isVowel = /[aeiou]/i.test(ch);
                    if (avatarCtrl) avatarCtrl.pulseSyllable(isVowel ? 0.86 : 0.44, ch);
                  }
                  if (callbacks.onSpeechProgress) {
                    callbacks.onSpeechProgress(chunk.offset + Math.min(chunk.text.length - 1, simPos), 2, fullText);
                  }
                }
              }, Math.max(58, Math.round(68 / (utter.rate || 1))));
            };

            chunkUtter.onboundary = function (evt) {
              if (myGen !== speechGenId || chunkSettled) return;
              lastBoundaryAt = Date.now();
              var localIdx = evt.charIndex || 0;
              var wordTail = chunk.text.slice(localIdx).match(/^\S+/);
              var chLen = evt.charLength || (wordTail ? wordTail[0].length : 3);
              simPos = localIdx + 1;
              wordEndPos = Math.min(chunk.text.length, localIdx + Math.max(2, chLen));
              var ch = chunk.text.slice(localIdx, localIdx + chLen);
              var vowelMatch = ch.match(/[aeiou]/i);
              var visemeChar = vowelMatch ? vowelMatch[0] : (ch[0] || "a");
              if (avatarCtrl) avatarCtrl.pulseSyllable(vowelMatch ? 0.88 : 0.52, visemeChar);
              if (callbacks.onSpeechProgress) callbacks.onSpeechProgress(chunk.offset + localIdx, chLen, fullText);
            };

            chunkUtter.onend = settleChunk;
            chunkUtter.onerror = settleChunk;

            chunkWatchdogTimer = setTimeout(function () {
              if (!chunkSettled && myGen === speechGenId && !isDisposed) {
                try { window.speechSynthesis.cancel(); } catch (e) {}
                settleChunk();
              }
            }, maxChunkMs);

            if (!started) {
              isAISpeaking = true;
              if (avatarCtrl) avatarCtrl.setState("speaking");
            }
            window.speechSynthesis.speak(chunkUtter);
          }

          speechStartDelayTimer = setTimeout(function () {
            speechStartDelayTimer = null;
            if (myGen !== speechGenId || isDisposed) return;
            speakNextChunk();
          }, 70);
        } catch (e) {
          finish();
        }
      }

      if (!settings.useServerTTS) {
        runBrowserSpeech();
        return;
      }

      speechAbortCtrl = new AbortController();
      playbackAudioCtx = getAudioCtx(playbackAudioCtx);

      fetch("/api/ai/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: speechAbortCtrl.signal,
        body: JSON.stringify({
          text: String(text),
          voice: settings.interviewerVoiceId || (settings.interviewerGender === "male" ? "Puck" : "Kore"),
          personality: settings.interviewerPersonality || "professional",
          speed: settings.speakingSpeed || 1
        })
      })
        .then(function (r) {
          return r.json().then(function (d) {
            if (!r.ok || !d || !d.success || !d.audio) throw new Error((d && d.error) || "TTS unavailable");
            return d;
          });
        })
        .then(function (body) {
          if (myGen !== speechGenId || isDisposed) return;
          speechAbortCtrl = null;
          playbackAudioCtx = getAudioCtx(playbackAudioCtx);
          if (!playbackAudioCtx) {
            runBrowserSpeech();
            return;
          }
          var bin = window.atob(body.audio);
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return playbackAudioCtx.decodeAudioData(bytes.buffer).then(function (audioBuf) {
            if (myGen !== speechGenId || isDisposed) return;
            var src = playbackAudioCtx.createBufferSource();
            var analyser = playbackAudioCtx.createAnalyser();
            analyser.fftSize = 512;
            src.buffer = audioBuf;
            src.connect(analyser);
            analyser.connect(playbackAudioCtx.destination);
            playbackSource = src;
            playbackAnalyser = analyser;
            isAISpeaking = true;
            if (avatarCtrl) {
              avatarCtrl.setState("speaking");
              avatarCtrl.startAnalyserSync(analyser);
            }
            if (callbacks.onSpeechStart) callbacks.onSpeechStart(String(text));
            var startedAt = playbackAudioCtx.currentTime;
            var totalDur = Math.max(0.4, audioBuf.duration || 1);
            var fullStr = String(text);
            function syncAudioSubtitles() {
              if (myGen !== speechGenId || isDisposed || !isAISpeaking || !playbackAudioCtx) return;
              var elapsed = Math.max(0, playbackAudioCtx.currentTime - startedAt);
              var pct = Math.min(1, elapsed / totalDur);
              var charIdx = Math.floor(pct * fullStr.length);
              if (callbacks.onSpeechProgress) callbacks.onSpeechProgress(charIdx, 1, fullStr);
              if (pct < 1) speechProgressRaf = requestAnimationFrame(syncAudioSubtitles);
            }
            speechProgressRaf = requestAnimationFrame(syncAudioSubtitles);
            src.onended = function () {
              if (speechProgressRaf) {
                cancelAnimationFrame(speechProgressRaf);
                speechProgressRaf = null;
              }
              if (callbacks.onSpeechProgress) callbacks.onSpeechProgress(fullStr.length, 0, fullStr);
              finish();
            };
            src.start(0);
          });
        })
        .catch(function (err) {
          if (myGen !== speechGenId || isDisposed || (err && err.name === "AbortError")) return;
          speechAbortCtrl = null;
          runBrowserSpeech();
        });
    }

    function connectOpenAIRealtime(sessionId, settings) {
      return fetch("/api/interview/realtime-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sessionId })
      })
        .then(function (r) {
          return r.json().then(function (d) {
            if (!r.ok || !d || !d.success || !d.clientSecret) {
              throw new Error((d && d.error) || "Realtime token unavailable");
            }
            return d;
          });
        })
        .then(function (tokenData) {
          if (isDisposed || !mediaStream) throw new Error("Media stream not ready");
          var pc = new RTCPeerConnection();
          peerConnection = pc;

          var audioTracks = mediaStream.getAudioTracks();
          if (audioTracks.length) {
            pc.addTrack(audioTracks[0], mediaStream);
          }

          remoteAudioEl = document.createElement("audio");
          remoteAudioEl.autoplay = true;
          remoteAudioEl.playsInline = true;

          pc.ontrack = function (evt) {
            var stream = evt.streams && evt.streams[0];
            if (!stream) return;
            remoteAudioEl.srcObject = stream;
            try {
              playbackAudioCtx = getAudioCtx(playbackAudioCtx);
              if (playbackAudioCtx) {
                remoteAudioSource = playbackAudioCtx.createMediaStreamSource(stream);
                remoteAnalyser = playbackAudioCtx.createAnalyser();
                remoteAnalyser.fftSize = 512;
                remoteAudioSource.connect(remoteAnalyser);
                if (callbacks.avatarCtrl) {
                  callbacks.avatarCtrl.startAnalyserSync(remoteAnalyser);
                }
              }
            } catch (e) {}
          };

          var dc = pc.createDataChannel("oai-events");
          dataChannel = dc;
          var aiTextAcc = "";

          dc.onopen = function () {
            // Trigger initial interviewer greeting
            dc.send(JSON.stringify({
              type: "response.create",
              response: {
                modalities: ["audio", "text"],
                instructions: "Greet the candidate warmly according to your persona, state what interview this is, and ask if they are ready to begin."
              }
            }));
          };

          dc.onmessage = function (evt) {
            if (isDisposed) return;
            var msg;
            try { msg = JSON.parse(evt.data); } catch (e) { return; }

            if (msg.type === "output_audio_buffer.started" || msg.type === "response.audio.delta") {
              isAISpeaking = true;
              if (callbacks.avatarCtrl) callbacks.avatarCtrl.setState("speaking");
            } else if (msg.type === "response.audio_transcript.delta" && msg.delta) {
              aiTextAcc += msg.delta;
            } else if (msg.type === "response.audio_transcript.done" || msg.type === "response.done") {
              if (aiTextAcc.trim()) {
                var spoken = aiTextAcc.trim();
                aiTextAcc = "";
                if (callbacks.onRealtimeTurn) callbacks.onRealtimeTurn("interviewer", spoken);
              }
              if (msg.type === "response.done") {
                isAISpeaking = false;
                if (callbacks.avatarCtrl) callbacks.avatarCtrl.setState(isPaused ? "paused" : "listening");
              }
            } else if (msg.type === "input_audio_buffer.speech_started") {
              isAISpeaking = false;
              if (callbacks.avatarCtrl) callbacks.avatarCtrl.setState("listening");
              if (callbacks.onBargeIn) callbacks.onBargeIn();
            } else if (msg.type === "conversation.item.input_audio_transcription.completed" && msg.transcript) {
              if (callbacks.onRealtimeTurn) callbacks.onRealtimeTurn("candidate", String(msg.transcript).trim());
            }
          };

          return pc.createOffer()
            .then(function (offer) {
              return pc.setLocalDescription(offer).then(function () { return offer; });
            })
            .then(function (offer) {
              return fetch("https://api.openai.com/v1/realtime?model=" + encodeURIComponent(tokenData.model), {
                method: "POST",
                headers: {
                  Authorization: "Bearer " + tokenData.clientSecret,
                  "Content-Type": "application/sdp"
                },
                body: offer.sdp
              });
            })
            .then(function (sdpRes) {
              if (!sdpRes.ok) throw new Error("WebRTC SDP handshake failed");
              return sdpRes.text();
            })
            .then(function (answerSdp) {
              return pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
            })
            .then(function () {
              return { connected: true, model: tokenData.model };
            });
        });
    }

    function startMedia(opts) {
      opts = opts || {};
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return Promise.reject(new Error("Camera and microphone access requires a modern browser on localhost or HTTPS."));
      }
      isDisposed = false;
      return navigator.mediaDevices.getUserMedia({
        audio: opts.audio === false ? false : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: opts.video === false ? false : { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }
      }).then(function (stream) {
        if (isDisposed) {
          stream.getTracks().forEach(function (t) { t.stop(); });
          return null;
        }
        mediaStream = stream;
        isMicEnabled = opts.audio !== false;
        isCamEnabled = opts.video !== false;
        stream.getTracks().forEach(function (track) {
          track.onended = function () {
            if (!isDisposed && callbacks.onTrackEnded) callbacks.onTrackEnded(track.kind);
          };
        });
        startMicVadLoop();
        return stream;
      });
    }

    function setMicEnabled(enabled) {
      isMicEnabled = Boolean(enabled);
      if (mediaStream) {
        mediaStream.getAudioTracks().forEach(function (t) { t.enabled = isMicEnabled; });
      }
      if (!isMicEnabled) {
        pauseRecognitionOnly();
        clearResponseTimeout();
      } else if (!isPaused && !isAISpeaking && voiceMode !== "text") {
        shouldKeepListening = true;
        startRecognition();
        scheduleResponseTimeout();
      }
      if (peerConnection) {
        peerConnection.getSenders().forEach(function (s) {
          if (s.track && s.track.kind === "audio") s.track.enabled = isMicEnabled;
        });
      }
      return isMicEnabled;
    }

    function setCamEnabled(enabled) {
      isCamEnabled = Boolean(enabled);
      if (mediaStream) {
        mediaStream.getVideoTracks().forEach(function (t) { t.enabled = isCamEnabled; });
      }
      return isCamEnabled;
    }

    function setPaused(paused) {
      isPaused = Boolean(paused);
      if (isPaused) {
        stopAISpeech(false);
        pauseRecognitionOnly();
        clearResponseTimeout();
        if (callbacks.avatarCtrl) callbacks.avatarCtrl.setState("paused");
      } else {
        if (callbacks.avatarCtrl) callbacks.avatarCtrl.setState("listening");
        if (isMicEnabled && voiceMode !== "text") {
          shouldKeepListening = true;
          startRecognition();
          scheduleResponseTimeout();
        }
      }
    }

    function setVoiceMode(mode) {
      if (mode && mode.toLowerCase().indexOf("text") === 0) voiceMode = "text";
      else if (mode && mode.toLowerCase().indexOf("hybrid") >= 0) voiceMode = "hybrid";
      else voiceMode = "voice";
      if (voiceMode === "text") pauseRecognitionOnly();
    }

    function unlockAudio() {
      try {
        playbackAudioCtx = getAudioCtx(playbackAudioCtx);
        if (playbackAudioCtx && playbackAudioCtx.state === "suspended") {
          playbackAudioCtx.resume();
        }
      } catch (e) {}
      if ("speechSynthesis" in window) {
        try {
          window.speechSynthesis.getVoices();
          var silent = new SpeechSynthesisUtterance(" ");
          silent.volume = 0;
          silent.rate = 10;
          window.speechSynthesis.speak(silent);
        } catch (e) {}
      }
    }

    function cleanupAll() {
      isDisposed = true;
      shouldKeepListening = false;
      clearEndOfTurnTimer();
      clearResponseTimeout();
      clearSpeechTimers();
      activeUtterances = [];
      stopAISpeech(false);
      stopRecognition();

      if (micRaf) {
        cancelAnimationFrame(micRaf);
        micRaf = null;
      }
      if (micSource) {
        try { micSource.disconnect(); } catch (e) {}
        micSource = null;
      }
      if (micAnalyser) {
        try { micAnalyser.disconnect(); } catch (e) {}
        micAnalyser = null;
      }
      if (micAudioCtx) {
        try { micAudioCtx.close(); } catch (e) {}
        micAudioCtx = null;
      }
      if (remoteAudioSource) {
        try { remoteAudioSource.disconnect(); } catch (e) {}
        remoteAudioSource = null;
      }
      if (remoteAnalyser) {
        try { remoteAnalyser.disconnect(); } catch (e) {}
        remoteAnalyser = null;
      }
      if (remoteAudioEl) {
        try { remoteAudioEl.pause(); } catch (e) {}
        remoteAudioEl.srcObject = null;
        remoteAudioEl = null;
      }
      if (dataChannel) {
        try { dataChannel.close(); } catch (e) {}
        dataChannel = null;
      }
      if (peerConnection) {
        try { peerConnection.close(); } catch (e) {}
        peerConnection = null;
      }
      if (playbackAudioCtx) {
        try { playbackAudioCtx.close(); } catch (e) {}
        playbackAudioCtx = null;
      }

      var stoppedCount = 0;
      var allEnded = true;
      if (mediaStream) {
        var tracks = mediaStream.getTracks();
        tracks.forEach(function (track) {
          track.onended = null;
          try { track.stop(); } catch (e) {}
          stoppedCount += 1;
          if (track.readyState !== "ended") allEnded = false;
        });
        mediaStream = null;
      }

      document.querySelectorAll("#candidate-camera-preview").forEach(function (video) {
        try { video.pause(); } catch (e) {}
        video.srcObject = null;
      });

      return { stoppedTracksCount: stoppedCount, allTracksEnded: allEnded };
    }

    return {
      startMedia: startMedia,
      getStream: function () { return mediaStream; },
      speakText: speakText,
      stopAISpeech: stopAISpeech,
      unlockAudio: unlockAudio,
      startListening: function () {
        shouldKeepListening = true;
        return startRecognition();
      },
      stopListening: stopRecognition,
      commitCurrentSpeech: commitCurrentSpeech,
      connectOpenAIRealtime: connectOpenAIRealtime,
      setMicEnabled: setMicEnabled,
      setCamEnabled: setCamEnabled,
      setPaused: setPaused,
      setVoiceMode: setVoiceMode,
      setHoldAutoCommit: function (hold) {
        holdAutoCommit = Boolean(hold);
        if (holdAutoCommit) clearEndOfTurnTimer();
        else if ((finalBuffer + interimBuffer).trim()) scheduleEndOfTurn();
      },
      setSpokenLanguage: function (langCode) {
        if (langCode && LANG_MAP[langCode]) recognitionLang = LANG_MAP[langCode];
      },
      getMicAnalyser: function () { return micAnalyser; },
      getPlaybackAnalyser: function () { return playbackAnalyser || remoteAnalyser; },
      getCurrentDraftTranscript: function () {
        return (finalBuffer + (interimBuffer ? " " + interimBuffer : "")).trim();
      },
      clearDraftTranscript: function () {
        finalBuffer = "";
        interimBuffer = "";
        clearEndOfTurnTimer();
        if (callbacks.onInterimTranscript) callbacks.onInterimTranscript("");
      },
      isMicEnabled: function () { return isMicEnabled; },
      isCamEnabled: function () { return isCamEnabled; },
      isPaused: function () { return isPaused; },
      isAISpeaking: function () { return isAISpeaking; },
      cleanupAll: cleanupAll
    };
  }

  window.AspirexVoiceEngine = {
    create: createVoiceEngine
  };
})();
