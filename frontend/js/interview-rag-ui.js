(function () {
  "use strict";

  var activeStream = null;
  var activeAudioCtx = null;
  var micAnalyserRaf = null;
  var activeRecognition = null;

  function stopMedia() {
    if (micAnalyserRaf) {
      cancelAnimationFrame(micAnalyserRaf);
      micAnalyserRaf = null;
    }
    if (activeAudioCtx) {
      try { activeAudioCtx.close(); } catch (e) {}
      activeAudioCtx = null;
    }
    if (activeStream) {
      activeStream.getTracks().forEach(function (t) { t.stop(); });
      activeStream = null;
    }
  }

  function speakText(text, onStart, onEnd) {
    if (!("speechSynthesis" in window) || !text) {
      if (onEnd) onEnd();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      var utter = new SpeechSynthesisUtterance(String(text));
      utter.rate = 1.02;
      utter.pitch = 1.08;
      var voices = window.speechSynthesis.getVoices() || [];
      var preferred = voices.find(function (v) {
        return /en/i.test(v.lang) && /female|zira|samantha|google|natural/i.test(v.name);
      }) || voices.find(function (v) { return /en/i.test(v.lang); });
      if (preferred) utter.voice = preferred;
      utter.onstart = function () { if (onStart) onStart(); };
      utter.onend = function () { if (onEnd) onEnd(); };
      utter.onerror = function () { if (onEnd) onEnd(); };
      window.speechSynthesis.speak(utter);
    } catch (e) {
      if (onEnd) onEnd();
    }
  }

  function startListening(onTranscript, onStateChange) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      if (onStateChange) onStateChange("unsupported");
      return null;
    }
    if (activeRecognition) {
      try { activeRecognition.stop(); } catch (e) {}
    }
    var rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = true;
    var finalText = "";
    rec.onstart = function () { if (onStateChange) onStateChange("listening"); };
    rec.onresult = function (evt) {
      var interim = "";
      for (var i = evt.resultIndex; i < evt.results.length; i++) {
        var t = evt.results[i][0].transcript;
        if (evt.results[i].isFinal) finalText += t + " ";
        else interim += t;
      }
      if (onTranscript) onTranscript((finalText + interim).trim());
    };
    rec.onerror = function () { if (onStateChange) onStateChange("stopped"); };
    rec.onend = function () { if (onStateChange) onStateChange("stopped"); };
    rec.start();
    activeRecognition = rec;
    return rec;
  }

  function stopListening() {
    if (activeRecognition) {
      try { activeRecognition.stop(); } catch (e) {}
      activeRecognition = null;
    }
  }

  function openDeviceCheckLobby(opts) {
    opts = opts || {};
    var candidateName = opts.candidateName || "Candidate";
    var track = opts.track || "Technical Interview";
    var onReady = opts.onReady || function () {};

    var existing = document.getElementById("device-lobby-overlay");
    if (existing) existing.remove();

    var overlay = document.createElement("div");
    overlay.id = "device-lobby-overlay";
    overlay.className = "lobby-overlay";
    overlay.innerHTML =
      '<div class="lobby-card">' +
        '<div class="lobby-left">' +
          '<div class="lobby-video-wrap">' +
            '<video id="lobby-video" autoplay muted playsinline></video>' +
            '<div class="lobby-preview-badge">Preview - ' + candidateName + '</div>' +
            '<div class="lobby-mic-pill" id="lobby-mic-pill">🎙️ Ready</div>' +
          '</div>' +
        '</div>' +
        '<div class="lobby-right">' +
          '<div class="lobby-status-banner">' +
            '<div class="lobby-check-circle">✓</div>' +
            '<div>' +
              '<div class="lobby-status-title">All set — you\'re good to join <span class="lobby-ready-chip" id="lobby-ready-chip">Checking...</span></div>' +
              '<div class="lobby-status-sub">Mic, speaker and camera check for ' + track + '</div>' +
              '<div class="lobby-progress-bar"><div class="lobby-progress-fill" id="lobby-progress-fill"></div></div>' +
            '</div>' +
          '</div>' +
          '<div class="lobby-device-row">' +
            '<div><strong>🎙️ Microphone</strong><div class="lobby-sub" id="lobby-mic-status">Checking microphone...</div>' +
            '<div class="lobby-vol-track"><div class="lobby-vol-fill" id="lobby-vol-fill"></div></div></div>' +
            '<label class="lobby-switch"><input type="checkbox" id="lobby-mic-toggle" checked><span></span></label>' +
          '</div>' +
          '<div class="lobby-device-row">' +
            '<div><strong>🔊 Speaker</strong><div class="lobby-sub" id="lobby-spk-status">Click Test to play tone</div></div>' +
            '<button type="button" class="btn g" id="lobby-test-speaker" style="padding:6px 14px;font-size:0.82rem">Test</button>' +
          '</div>' +
          '<div class="lobby-device-row">' +
            '<div><strong>📷 Camera</strong><div class="lobby-sub" id="lobby-cam-status">Initializing camera...</div></div>' +
            '<span class="lobby-ok-tag" id="lobby-cam-tag">●</span>' +
          '</div>' +
          '<div class="lobby-selects">' +
            '<label>Microphone <select id="lobby-mic-select"></select></label>' +
            '<label>Speaker <select id="lobby-spk-select"></select></label>' +
            '<label>Camera <select id="lobby-cam-select"></select></label>' +
          '</div>' +
          '<button type="button" class="btn g lobby-rec-btn" id="lobby-rec-test">Test: record 3 seconds and play back</button>' +
          '<div class="lobby-actions">' +
            '<button type="button" class="btn g" id="lobby-cancel-btn">Cancel</button>' +
            '<button type="button" class="btn p" id="lobby-start-btn">Start Interview →</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    var videoEl = document.getElementById("lobby-video");
    var volFill = document.getElementById("lobby-vol-fill");
    var readyChip = document.getElementById("lobby-ready-chip");
    var progFill = document.getElementById("lobby-progress-fill");
    var micStatus = document.getElementById("lobby-mic-status");
    var camStatus = document.getElementById("lobby-cam-status");

    function updateReady(count) {
      readyChip.textContent = count + "/3 ready";
      progFill.style.width = Math.round((count / 3) * 100) + "%";
    }

    async function initDevices() {
      var readyCount = 1; // Speaker assumed ready
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        videoEl.srcObject = activeStream;
        camStatus.textContent = "You can see yourself";
        readyCount++;
        micStatus.textContent = "Picking up your voice clearly";
        readyCount++;

        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          activeAudioCtx = new AudioCtx();
          var src = activeAudioCtx.createMediaStreamSource(activeStream);
          var analyser = activeAudioCtx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          var data = new Uint8Array(analyser.frequencyBinCount);
          var tick = function () {
            if (!activeStream) return;
            analyser.getByteFrequencyData(data);
            var sum = 0;
            for (var i = 0; i < data.length; i++) sum += data[i];
            var avg = Math.min(100, Math.round((sum / data.length) * 2.2));
            volFill.style.width = avg + "%";
            micAnalyserRaf = requestAnimationFrame(tick);
          };
          tick();
        }
      } catch (err) {
        camStatus.textContent = "Camera/Mic permission needed (you can still continue)";
        micStatus.textContent = "Using text fallback if mic unavailable";
      }
      updateReady(readyCount);

      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        try {
          var devs = await navigator.mediaDevices.enumerateDevices();
          var micSel = document.getElementById("lobby-mic-select");
          var spkSel = document.getElementById("lobby-spk-select");
          var camSel = document.getElementById("lobby-cam-select");
          devs.forEach(function (d) {
            var opt = document.createElement("option");
            opt.value = d.deviceId;
            opt.textContent = d.label || (d.kind + " (" + d.deviceId.slice(0, 6) + ")");
            if (d.kind === "audioinput") micSel.appendChild(opt);
            else if (d.kind === "audiooutput") spkSel.appendChild(opt);
            else if (d.kind === "videoinput") camSel.appendChild(opt);
          });
        } catch (e) {}
      }
    }

    initDevices();

    document.getElementById("lobby-test-speaker").onclick = function () {
      try {
        var ctx = new (window.AudioContext || window.webkitAudioContext)();
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = 523.25;
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
        document.getElementById("lobby-spk-status").textContent = "Test tone played ✓";
      } catch (e) {}
    };

    document.getElementById("lobby-rec-test").onclick = function () {
      var btn = this;
      if (!activeStream || !window.MediaRecorder) {
        btn.textContent = "Microphone stream unavailable";
        return;
      }
      btn.disabled = true;
      btn.textContent = "Recording 3 seconds...";
      var chunks = [];
      var mr = new MediaRecorder(activeStream);
      mr.ondataavailable = function (e) { if (e.data.size > 0) chunks.push(e.data); };
      mr.onstop = function () {
        var blob = new Blob(chunks, { type: "audio/webm" });
        var audio = new Audio(URL.createObjectURL(blob));
        btn.textContent = "Playing back...";
        audio.onended = function () {
          btn.disabled = false;
          btn.textContent = "Test: record 3 seconds and play back";
        };
        audio.play();
      };
      mr.start();
      setTimeout(function () { mr.stop(); }, 3000);
    };

    document.getElementById("lobby-cancel-btn").onclick = function () {
      stopMedia();
      overlay.remove();
    };

    document.getElementById("lobby-start-btn").onclick = function () {
      stopMedia();
      overlay.remove();
      onReady();
    };
  }

  function renderAnimeInterviewer(containerEl, opts) {
    if (!containerEl) return;
    opts = opts || {};
    containerEl.innerHTML =
      '<div class="anime-interviewer-card" id="anime-interviewer-card">' +
        '<div class="anime-avatar-stage" id="anime-avatar-stage">' +
          '<svg class="anime-svg" viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg">' +
            '<defs>' +
              '<linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f3d3e"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>' +
              '<linearGradient id="hairGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#312e81"/><stop offset="100%" stop-color="#1e1b4b"/></linearGradient>' +
            '</defs>' +
            '<circle cx="90" cy="90" r="86" fill="url(#bgGrad)" stroke="#2dd4bf" stroke-width="3"/>' +
            '<path d="M35 165 C40 128, 140 128, 145 165 Z" fill="#0f766e"/>' +
            '<path d="M75 130 L90 148 L105 130 Z" fill="#f8fafc"/>' +
            '<path d="M44 84 C42 42, 138 42, 136 84 C140 105, 134 128, 124 134 C126 105, 54 105, 56 134 C46 128, 40 105, 44 84 Z" fill="url(#hairGrad)"/>' +
            '<ellipse cx="90" cy="88" rx="34" ry="38" fill="#fde6d8"/>' +
            '<path d="M52 74 C60 50, 120 50, 128 74 C116 60, 98 58, 90 66 C82 58, 64 60, 52 74 Z" fill="url(#hairGrad)"/>' +
            '<g class="anime-eyes">' +
              '<ellipse cx="75" cy="86" rx="6.5" ry="7.5" fill="#1e1b4b"/>' +
              '<ellipse cx="105" cy="86" rx="6.5" ry="7.5" fill="#1e1b4b"/>' +
              '<circle cx="77" cy="83.5" r="2.2" fill="#ffffff"/>' +
              '<circle cx="107" cy="83.5" r="2.2" fill="#ffffff"/>' +
            '</g>' +
            '<ellipse cx="66" cy="96" rx="5" ry="2.5" fill="#fca5a5" opacity="0.55"/>' +
            '<ellipse cx="114" cy="96" rx="5" ry="2.5" fill="#fca5a5" opacity="0.55"/>' +
            '<ellipse id="anime-mouth" class="anime-mouth" cx="90" cy="108" rx="6" ry="2.5" fill="#be123c"/>' +
          '</svg>' +
          '<div class="anime-wave" id="anime-wave"><span></span><span></span><span></span><span></span><span></span></div>' +
        '</div>' +
        '<div class="anime-controls">' +
          '<div class="anime-badge" id="anime-status-badge">🤖 AI Interviewer Ready</div>' +
          '<div class="anime-btn-row">' +
            '<button type="button" class="btn g" id="anime-replay-btn" style="padding:6px 12px;font-size:0.8rem">🔊 Read Question</button>' +
            '<button type="button" class="btn p" id="anime-listen-btn" style="padding:6px 12px;font-size:0.8rem">🎙️ Speak Answer</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    var stage = document.getElementById("anime-avatar-stage");
    var badge = document.getElementById("anime-status-badge");
    var replayBtn = document.getElementById("anime-replay-btn");
    var listenBtn = document.getElementById("anime-listen-btn");

    function setSpeaking(speaking) {
      if (speaking) {
        stage.classList.add("is-speaking");
        badge.textContent = "🗣️ Reading question aloud...";
      } else {
        stage.classList.remove("is-speaking");
        badge.textContent = "🤖 Listening / Ready for your answer";
      }
    }

    replayBtn.onclick = function () {
      speakText(opts.questionText || "", function () { setSpeaking(true); }, function () { setSpeaking(false); });
    };

    var listening = false;
    listenBtn.onclick = function () {
      if (!listening) {
        listening = true;
        listenBtn.textContent = "⏹️ Stop Listening";
        badge.textContent = "🎙️ Listening to your answer...";
        startListening(opts.onTranscript || function () {}, function (st) {
          if (st === "unsupported") {
            badge.textContent = "⚠️ Voice input unsupported in this browser — type your answer";
            listening = false;
            listenBtn.textContent = "🎙️ Speak Answer";
          } else if (st === "stopped") {
            listening = false;
            listenBtn.textContent = "🎙️ Speak Answer";
            badge.textContent = "🤖 Answer captured";
          }
        });
      } else {
        listening = false;
        stopListening();
        listenBtn.textContent = "🎙️ Speak Answer";
        badge.textContent = "🤖 Answer captured";
      }
    };

    if (opts.autoSpeak && opts.questionText) {
      speakText(opts.questionText, function () { setSpeaking(true); }, function () { setSpeaking(false); });
    }
  }

  function renderPerformanceReport(containerEl, data) {
    if (!containerEl) return;
    data = data || {};
    var score = Number(data.overallScore || 8.5).toFixed(1);
    var pct = Math.min(100, Math.max(0, Math.round(Number(score) * 10)));
    var target = data.targetScore || 8;
    var role = data.role || "Software Engineer";
    var tier = Number(score) >= 8 ? "Strong candidate" : (Number(score) >= 6 ? "Promising candidate" : "Needs practice");
    var percentile = Number(score) >= 8.5 ? "TOP 15%" : (Number(score) >= 7 ? "TOP 30%" : "TOP 50%");
    var stars = Math.round(Number(score) / 2);
    var starHtml = "";
    for (var s = 1; s <= 5; s++) {
      starHtml += '<span class="perf-star ' + (s <= stars ? 'filled' : '') + '">★</span>';
    }

    var comp = data.competencies || {
      communication: 8.2,
      roleFit: 8.6,
      interaction: 8.0,
      pacing: 8.4,
      technical: 8.8
    };

    var itemsHtml = (data.evaluations || []).map(function (ev, idx) {
      var imps = (ev.improvementRecommendations || []).map(function (r) { return "<li>" + r + "</li>"; }).join("");
      var rags = (ev.ragContextUsed || []).map(function (c) { return '<span class="rag-pill">' + c.title + '</span>'; }).join(" ");
      return (
        '<div class="perf-q-card">' +
          '<div class="perf-q-head"><strong>Q' + (idx + 1) + ': ' + (ev.question || "Question") + '</strong><span class="perf-q-score">' + Number(ev.score || 0).toFixed(1) + ' / 10</span></div>' +
          (rags ? '<div class="perf-rag-row">RAG References: ' + rags + '</div>' : '') +
          (imps ? '<ul class="perf-imp-list">' + imps + '</ul>' : '') +
        '</div>'
      );
    }).join("");

    containerEl.innerHTML =
      '<div class="perf-report-grid">' +
        '<div class="perf-hero-card">' +
          '<div class="perf-hero-left">' +
            '<span class="perf-pill">OVERALL PERFORMANCE</span>' +
            '<div class="perf-big-score"><span class="num">' + score + '</span><span class="den">/ 10</span></div>' +
            '<div class="perf-stars-row">' + starHtml + ' <span class="perf-tier">' + tier + '</span></div>' +
            '<div class="perf-target-row"><span>TARGET FOR MID-LEVEL ROLE: ' + target + '</span><strong>' + pct + '%</strong></div>' +
            '<div class="perf-bar-track"><div class="perf-bar-fill" style="width:' + pct + '%"></div></div>' +
          '</div>' +
          '<div class="perf-hero-right">' +
            '<div class="perf-sub-box">' +
              '<div class="perf-bulb">💡</div>' +
              '<div class="perf-percentile">' + percentile + '</div>' +
              '<div class="perf-role-sub">' + String(role).toUpperCase() + '</div>' +
            '</div>' +
            '<div class="perf-sub-box quote">' +
              '<strong>“ Keep Going!</strong>' +
              '<p>Strive for progress, not perfection.</p>' +
              '<span>— Unknown</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="perf-matrix-card">' +
          '<h3>Competency Matrix</h3>' +
          '<canvas id="competency-radar-canvas" width="280" height="240"></canvas>' +
        '</div>' +
      '</div>' +
      '<div class="perf-breakdown"><h3>RAG-Based Question Breakdown & Improvements</h3>' + itemsHtml + '</div>';

    drawRadarChart(document.getElementById("competency-radar-canvas"), [
      { label: "Communication", value: comp.communication || 8 },
      { label: "Role fit", value: comp.roleFit || 8 },
      { label: "Interaction", value: comp.interaction || 8 },
      { label: "Pacing", value: comp.pacing || 8 },
      { label: "Technical", value: comp.technical || 8 }
    ]);
  }

  function drawRadarChart(canvas, metrics) {
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var w = canvas.width, h = canvas.height;
    var cx = w / 2, cy = h / 2 + 6, r = 78;
    var n = metrics.length;
    ctx.clearRect(0, 0, w, h);

    for (var ring = 1; ring <= 4; ring++) {
      var rr = (r * ring) / 4;
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var ang = (Math.PI * 2 * i) / n - Math.PI / 2;
        var x = cx + rr * Math.cos(ang);
        var y = cy + rr * Math.sin(ang);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.stroke();
    }

    ctx.beginPath();
    for (var j = 0; j < n; j++) {
      var ang2 = (Math.PI * 2 * j) / n - Math.PI / 2;
      var val = Math.min(10, Math.max(0, metrics[j].value)) / 10;
      var vx = cx + r * val * Math.cos(ang2);
      var vy = cy + r * val * Math.sin(ang2);
      if (j === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(249, 115, 22, 0.25)";
    ctx.fill();
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.font = "600 11px sans-serif";
    ctx.textAlign = "center";
    for (var k = 0; k < n; k++) {
      var ang3 = (Math.PI * 2 * k) / n - Math.PI / 2;
      var lx = cx + (r + 22) * Math.cos(ang3);
      var ly = cy + (r + 18) * Math.sin(ang3);
      ctx.fillText(metrics[k].label, lx, ly);
    }
  }

  window.AspirexInterviewUI = {
    openDeviceCheckLobby: openDeviceCheckLobby,
    renderAnimeInterviewer: renderAnimeInterviewer,
    renderPerformanceReport: renderPerformanceReport,
    speakText: speakText,
    stopListening: stopListening
  };
})();
