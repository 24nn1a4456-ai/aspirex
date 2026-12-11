/* ============================================================
   ASPIREX – Cross-browser microphone compatibility layer
   ------------------------------------------------------------
   Loaded before every other script so that the AI Interview UI
   (including the pre-built interview bundle) talks to a single,
   serialized getUserMedia implementation.

   Responsibilities:
   • Detect secure-context / mediaDevices support up-front.
   • Serialize getUserMedia calls so Chrome/Edge never abort each
     other when the camera preview and the mic recorder start at
     the same time (the classic "AbortError" -> "The microphone
     could not be started" failure).
   • Retry once on transient AbortError.
   • Track every stream we hand out and release it on page hide.
   • Map browser errors to clear, actionable instructions.
   • Provide a small on-page "Mic check" panel with a live level
     meter and permission state so candidates can verify the
     microphone before/while starting an interview.
   ============================================================ */
(function () {
  "use strict";
  if (window.AspirexMic && window.AspirexMic.__installed) return;

  var LOG = "[AspirexMic]";

  var state = {
    supported: false,
    secure: false,
    permission: "unknown", // granted | denied | prompt | unknown
    devices: [],
    lastError: null,
    testing: false,
    level: 0
  };

  var listeners = [];
  var trackedStreams = [];
  var testStream = null;
  var testCtx = null;
  var testAnalyser = null;
  var testSource = null;
  var testRaf = null;

  function emit() {
    var snapshot = {
      supported: state.supported,
      secure: state.secure,
      permission: state.permission,
      devices: state.devices.slice(),
      lastError: state.lastError,
      testing: state.testing,
      level: state.level
    };
    listeners.slice().forEach(function (fn) {
      try { fn(snapshot); } catch (e) { /* listener errors must never break the app */ }
    });
    render();
  }

  function onState(fn) {
    if (typeof fn !== "function") return function () {};
    listeners.push(fn);
    fn({
      supported: state.supported,
      secure: state.secure,
      permission: state.permission,
      devices: state.devices.slice(),
      lastError: state.lastError,
      testing: state.testing,
      level: state.level
    });
    return function () {
      var i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  function hasMediaDevices() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  function isSecure() {
    // localhost is treated as a secure context by Chromium, so trust the flag.
    if (typeof window.isSecureContext === "boolean") return window.isSecureContext;
    var h = location.hostname;
    return location.protocol === "https:" || h === "localhost" || h === "127.0.0.1" || h === "[::1]";
  }

  function errorMessage(err) {
    var name = (err && err.name) || "";
    var msg = (err && err.message) || "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
      return "Microphone access is blocked. Click the padlock / site-settings icon in Chrome or Edge's address bar, set Microphone to \"Allow\", then click Enable again.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "No microphone was found. Connect a microphone or headset, then click Enable again.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "The microphone is busy in another app or tab. Close the other app/tab that is using it, then retry.";
    }
    if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
      return "The selected microphone does not support the requested settings. Try another device.";
    }
    if (name === "AbortError") {
      return "The microphone request was interrupted. Click Enable again (only one AI Interview tab should be open).";
    }
    if (name === "TypeError" || /mediaDevices|getUserMedia/i.test(msg)) {
      return "Microphone access requires Chrome or Edge on https:// or http://localhost. Open the site at http://localhost:4000 (not a network IP address).";
    }
    return msg || "The microphone could not be started. Please retry.";
  }

  function classify(err) {
    return {
      name: (err && err.name) || "Error",
      message: errorMessage(err),
      raw: (err && err.message) || ""
    };
  }

  /* ---------- single, serialized getUserMedia gateway ---------- */
  var nativeGetUserMedia = null;
  var queue = Promise.resolve();
  var installed = false;

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function track(stream) {
    if (!stream) return;
    trackedStreams.push(stream);
    stream.getAudioTracks().forEach(function (track) {
      track.addEventListener("ended", function () {
        var i = trackedStreams.indexOf(stream);
        if (i >= 0) trackedStreams.splice(i, 1);
      });
    });
  }

  function stopTracked() {
    var streams = trackedStreams.splice(0, trackedStreams.length);
    streams.forEach(function (s) {
      try { s.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
    });
  }

  function installGateway() {
    if (installed || !hasMediaDevices()) return;
    installed = true;
    nativeGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);

    function serialized(constraints) {
      var run = function () {
        return nativeGetUserMedia(constraints).catch(function (err) {
          // A concurrent request (camera preview + recorder) can abort one
          // another in Chromium. Retry the aborted request once the queue
          // has drained.
          if (err && err.name === "AbortError") {
            return delay(180).then(function () { return nativeGetUserMedia(constraints); });
          }
          throw err;
        });
      };
      var p = queue.then(run, run);
      queue = p.then(function () {}, function () {});
      return p.then(function (stream) {
        track(stream);
        refreshPermission();
        return stream;
      }, function (err) {
        state.lastError = classify(err);
        if (state.lastError.name === "NotAllowedError" || state.lastError.name === "PermissionDeniedError") {
          state.permission = "denied";
          openPanel(true);
        } else if (state.permission !== "granted") {
          openPanel(true);
        }
        emit();
        throw err;
      });
    }

    try {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        writable: true,
        value: serialized
      });
    } catch (e) {
      try { navigator.mediaDevices.getUserMedia = serialized; } catch (e2) {}
    }
  }

  /* ---------- permission + device helpers ---------- */
  function queryPermission() {
    if (navigator.permissions && navigator.permissions.query) {
      return navigator.permissions.query({ name: "microphone" }).then(function (status) {
        state.permission = status.state || "unknown";
        status.onchange = function () {
          state.permission = status.state || "unknown";
          if (state.permission === "granted") state.lastError = null;
          emit();
        };
        emit();
        return state.permission;
      }).catch(function () {
        state.permission = "unknown";
        emit();
        return state.permission;
      });
    }
    state.permission = "unknown";
    emit();
    return Promise.resolve(state.permission);
  }

  function listDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      state.devices = [];
      emit();
      return Promise.resolve([]);
    }
    return navigator.mediaDevices.enumerateDevices().then(function (devices) {
      state.devices = devices.filter(function (d) { return d.kind === "audioinput"; }).map(function (d, i) {
        return { deviceId: d.deviceId, label: d.label || ("Microphone " + (i + 1)) };
      });
      emit();
      return state.devices;
    }).catch(function () {
      state.devices = [];
      emit();
      return state.devices;
    });
  }

  function refreshPermission() {
    return Promise.all([queryPermission(), listDevices()]);
  }

  /* ---------- preflight / test API ---------- */
  function requestMic(options) {
    options = options || {};
    if (!hasMediaDevices()) {
      var e = new Error(errorMessage({ name: "TypeError" }));
      e.name = "NotSupportedError";
      return Promise.reject(e);
    }
    return navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1
      },
      video: false
    }).then(function (stream) {
      state.permission = "granted";
      state.lastError = null;
      emit();
      if (options.keepStream) return stream;
      stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      return true;
    });
  }

  function startTest() {
    if (state.testing) return Promise.resolve(true);
    return requestMic({ keepStream: true }).then(function (stream) {
      testStream = stream;
      state.testing = true;
      if (window.AudioContext || window.webkitAudioContext) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        testCtx = new Ctx();
        testSource = testCtx.createMediaStreamSource(stream);
        testAnalyser = testCtx.createAnalyser();
        testAnalyser.fftSize = 256;
        testSource.connect(testAnalyser);
        var data = new Uint8Array(testAnalyser.frequencyBinCount);
        var tick = function () {
          if (!state.testing || !testAnalyser) return;
          testAnalyser.getByteFrequencyData(data);
          var sum = 0;
          for (var i = 0; i < data.length; i++) sum += data[i];
          state.level = Math.min(100, Math.round((sum / data.length) * 1.4));
          emit();
          testRaf = requestAnimationFrame(tick);
        };
        tick();
      }
      emit();
      return true;
    }).catch(function (err) {
      state.lastError = classify(err);
      state.testing = false;
      openPanel(true);
      emit();
      throw err;
    });
  }

  function stopTest() {
    state.testing = false;
    state.level = 0;
    if (testRaf) { cancelAnimationFrame(testRaf); testRaf = null; }
    if (testSource) { try { testSource.disconnect(); } catch (e) {} testSource = null; }
    if (testAnalyser) { try { testAnalyser.disconnect(); } catch (e) {} testAnalyser = null; }
    if (testCtx) { try { testCtx.close(); } catch (e) {} testCtx = null; }
    if (testStream) {
      try { testStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      testStream = null;
    }
    emit();
  }

  /* ---------- small on-page UI ---------- */
  var panel = null;
  var fab = null;
  var panelOpen = false;

  function ensureUi() {
    if (panel || !document.body) return;

    var style = document.createElement("style");
    style.id = "aspirex-mic-styles";
    style.textContent = [
      ".ax-mic-fab{position:fixed;right:18px;bottom:18px;z-index:9999;display:none;align-items:center;gap:8px;padding:10px 14px;border-radius:999px;border:1px solid rgba(124,92,255,.45);background:#111827;color:#fff;font:600 13px/1 'Plus Jakarta Sans',system-ui,sans-serif;cursor:pointer;box-shadow:0 12px 30px rgba(15,23,42,.35)}",
      ".ax-mic-fab.is-visible{display:inline-flex}",
      ".ax-mic-fab .dot{width:9px;height:9px;border-radius:50%;background:#f59e0b}",
      ".ax-mic-fab[data-state='granted'] .dot{background:#10b981}",
      ".ax-mic-fab[data-state='denied'] .dot{background:#ef4444}",
      ".ax-mic-panel{position:fixed;right:18px;bottom:70px;z-index:10000;display:none;width:min(340px,calc(100vw - 36px));padding:14px;border-radius:16px;border:1px solid rgba(148,163,184,.35);background:#0f172a;color:#e2e8f0;font:500 13px/1.45 'Plus Jakarta Sans',system-ui,sans-serif;box-shadow:0 24px 60px rgba(2,6,23,.55)}",
      ".ax-mic-panel.is-open{display:block}",
      ".ax-mic-panel h4{display:flex;align-items:center;justify-content:space-between;margin:0 0 6px;font-size:13px;letter-spacing:.02em}",
      ".ax-mic-panel p{margin:0 0 10px;color:#cbd5e1;font-size:12px}",
      ".ax-mic-panel .row{display:flex;gap:8px;flex-wrap:wrap}",
      ".ax-mic-panel button{border:1px solid rgba(148,163,184,.4);background:#1e293b;color:#f8fafc;border-radius:9px;padding:7px 11px;font:700 12px/1 inherit;cursor:pointer}",
      ".ax-mic-panel button.primary{background:#6d5dfc;border-color:#6d5dfc}",
      ".ax-mic-panel button.ghost{background:transparent}",
      ".ax-mic-meter{height:8px;border-radius:999px;background:#1e293b;overflow:hidden;margin:2px 0 10px}",
      ".ax-mic-meter i{display:block;height:100%;width:0;background:linear-gradient(90deg,#10b981,#22d3ee);transition:width .08s linear}",
      ".ax-mic-help{display:none;margin-top:8px;padding:9px 10px;border-radius:9px;background:#1e293b;color:#cbd5e1;font-size:11.5px}",
      ".ax-mic-help.is-open{display:block}",
      ".ax-mic-help code{background:#0b1220;padding:0 4px;border-radius:4px;color:#e2e8f0}"
    ].join("");
    document.head.appendChild(style);

    fab = document.createElement("button");
    fab.type = "button";
    fab.className = "ax-mic-fab";
    fab.setAttribute("aria-label", "Check microphone");
    fab.innerHTML = '<span class="dot"></span><span>Mic check</span>';
    fab.addEventListener("click", function () { openPanel(!panelOpen); });
    document.body.appendChild(fab);

    panel = document.createElement("div");
    panel.className = "ax-mic-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Microphone check");
    panel.innerHTML =
      '<h4><span>🎙️ Microphone check</span><button type="button" class="ghost" data-mic-close aria-label="Close">✕</button></h4>' +
      '<p data-mic-msg>Checking microphone permission…</p>' +
      '<div class="ax-mic-meter"><i data-mic-fill></i></div>' +
      '<div class="row">' +
      '<button type="button" class="primary" data-mic-enable>Enable & test</button>' +
      '<button type="button" data-mic-help-toggle>How to allow</button>' +
      '</div>' +
      '<div class="ax-mic-help" data-mic-help>' +
      'Chrome / Edge: click the <b>padlock</b> or <b>site-settings</b> icon in the address bar → <b>Microphone</b> → <b>Allow</b> → reload. ' +
      'Open the site on <code>http://localhost:4000</code> or an <code>https://</code> address — browsers block the microphone on plain network IPs.' +
      '</div>';
    document.body.appendChild(panel);

    panel.querySelector("[data-mic-close]").addEventListener("click", function () { openPanel(false); });
    panel.querySelector("[data-mic-enable]").addEventListener("click", function () {
      if (state.testing) { stopTest(); return; }
      startTest().then(function () {
        if (fab) fab.dataset.state = "granted";
      }).catch(function () {});
    });
    panel.querySelector("[data-mic-help-toggle]").addEventListener("click", function () {
      var help = panel.querySelector("[data-mic-help]");
      help.classList.toggle("is-open");
    });

    render();
  }

  function openPanel(open) {
    ensureUi();
    panelOpen = !!open;
    if (panel) panel.classList.toggle("is-open", panelOpen);
  }

  function showFab() {
    ensureUi();
    if (!fab) return;
    var onInterview = /^#?mockinterview/i.test(location.hash || "");
    fab.classList.toggle("is-visible", onInterview);
  }

  function render() {
    if (!fab) return;
    fab.dataset.state = state.permission === "granted" ? "granted" : (state.permission === "denied" ? "denied" : "prompt");
    var enabled = panel && panel.querySelector("[data-mic-enable]");
    if (enabled) enabled.textContent = state.testing ? "Stop test" : "Enable & test";
    var fill = panel && panel.querySelector("[data-mic-fill]");
    if (fill) fill.style.width = (state.testing ? state.level : 0) + "%";
    var msg = panel && panel.querySelector("[data-mic-msg]");
    if (!msg) return;
    if (!state.supported) {
      msg.textContent = "This browser/page cannot access the microphone. Use Chrome or Edge on https:// or http://localhost.";
    } else if (!state.secure) {
      msg.textContent = "Microphone is blocked because the page is not secure. Open the site at http://localhost:4000 or over https://.";
    } else if (state.lastError) {
      msg.textContent = state.lastError.message;
    } else if (state.permission === "denied") {
      msg.textContent = "Microphone permission is denied. Use \"How to allow\" below, then click Enable again.";
    } else if (state.testing) {
      msg.textContent = "Listening… speak normally. Move the green bar with your voice.";
    } else if (state.permission === "granted") {
      msg.textContent = "Microphone is ready. You can start the AI interview.";
    } else {
      msg.textContent = "Click Enable & test to grant microphone access before starting the interview.";
    }
  }

  /* ---------- lifecycle ---------- */
  function cleanup() {
    stopTest();
    stopTracked();
  }

  state.supported = hasMediaDevices();
  state.secure = isSecure();

  // Wrap even if unsupported, so we can surface a precise message.
  installGateway();
  state.supported = hasMediaDevices();

  function boot() {
    ensureUi();
    showFab();
    if (!state.supported || !state.secure) openPanel(true);
    refreshPermission().catch(function () {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.addEventListener("hashchange", showFab);
  window.addEventListener("pagehide", cleanup);
  window.addEventListener("beforeunload", cleanup);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      stopTest();
    } else {
      refreshPermission().catch(function () {});
    }
  });

  window.AspirexMic = {
    __installed: true,
    isSupported: function () { return state.supported && state.secure; },
    getState: function () {
      return {
        supported: state.supported,
        secure: state.secure,
        permission: state.permission,
        devices: state.devices.slice(),
        lastError: state.lastError,
        testing: state.testing,
        level: state.level
      };
    },
    onState: onState,
    refresh: refreshPermission,
    request: requestMic,
    startTest: startTest,
    stopTest: stopTest,
    openPanel: openPanel,
    describeError: function (err) { return errorMessage(err); },
    cleanup: cleanup
  };

  console.info(LOG, "compatibility layer installed", {
    supported: state.supported,
    secure: state.secure
  });
})();
