/*
 * ASPIREXA candidate-name correction helper for the React Interview Studio.
 *
 * The React bundle renders the interview experience and does not expose a
 * correction control of its own. This lightweight script adds a single
 * "Correct name" button on the interview screen. It only edits the current
 * interview session/report data - the stored account name is never changed.
 *
 * It is intentionally defensive: any failure leaves the interview untouched.
 */
(function () {
  "use strict";

  var BTN_ID = "aspirex-name-fix-btn";
  var TOAST_ID = "aspirex-name-fix-toast";
  var root = null;
  var submitting = false;

  function apiCandidates(path) {
    var list = [];
    var base = typeof window.ASPIREX_API_BASE === "string" ? window.ASPIREX_API_BASE.replace(/\/$/, "") : "";
    if (base) list.push(base + path);
    // Same origin (production / dev proxy) first, matching the React bundle.
    list.push(path);
    // Local development: frontend on :4000, API on :3000.
    try {
      if (location.port && location.port !== "3000") {
        list.push(location.protocol + "//" + location.hostname + ":3000" + path.replace(/^\/api/, "/api"));
      }
    } catch (e) {}
    return list;
  }

  function authHeaders() {
    var headers = { "Content-Type": "application/json" };
    try {
      var token = localStorage.getItem("rsj_token") || localStorage.getItem("token");
      if (token) headers.Authorization = "Bearer " + token;
    } catch (e) {}
    return headers;
  }

  function postCorrection(sessionId, payload) {
    var urls = apiCandidates("/api/interview/session/" + encodeURIComponent(sessionId) + "/correct-name");
    var index = 0;
    function attempt() {
      if (index >= urls.length) return Promise.reject(new Error("Unable to reach the interview service."));
      var url = urls[index++];
      return fetch(url, {
        method: "POST",
        headers: authHeaders(),
        credentials: "include",
        body: JSON.stringify(payload)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (res.ok) return data;
          if (res.status >= 500) return attempt();
          var err = new Error(data && data.error ? data.error : "Unable to correct the name.");
          err.status = res.status;
          throw err;
        });
      }).catch(function (err) {
        if (err && err.status) throw err;
        return attempt();
      });
    }
    return attempt();
  }

  function escapeRegExp(text) {
    return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function replaceInValue(value, from, to) {
    if (typeof value === "string") {
      if (!from) return value;
      return value.replace(new RegExp(escapeRegExp(from), "gi"), to);
    }
    if (Array.isArray(value)) return value.map(function (v) { return replaceInValue(v, from, to); });
    if (value && typeof value === "object") {
      Object.keys(value).forEach(function (k) { value[k] = replaceInValue(value[k], from, to); });
    }
    return value;
  }

  function scrubLocalReport(from, to) {
    try {
      var raw = localStorage.getItem("rsj_latest_interview_analysis");
      if (!raw) return;
      var data = JSON.parse(raw);
      data = replaceInValue(data, from, to);
      if (data && data.analysis && !data.analysis.candidateName) {
        // keep shape intact; nothing else to do
      }
      localStorage.setItem("rsj_latest_interview_analysis", JSON.stringify(data));
    } catch (e) {}
  }

  function scrubVisibleText(from, to) {
    if (!from || !root) return;
    try {
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      var node;
      var pattern = new RegExp(escapeRegExp(from), "gi");
      while ((node = walker.nextNode())) {
        if (pattern.test(node.nodeValue)) {
          node.nodeValue = node.nodeValue.replace(pattern, to);
        }
        pattern.lastIndex = 0;
      }
    } catch (e) {}
  }

  function showToast(message, isError) {
    var el = document.getElementById(TOAST_ID);
    if (!el) {
      el = document.createElement("div");
      el.id = TOAST_ID;
      el.setAttribute("role", "status");
      el.style.cssText = [
        "position:fixed", "left:50%", "bottom:28px", "transform:translateX(-50%)",
        "z-index:2147483000", "max-width:90vw", "padding:12px 18px", "border-radius:12px",
        "font:600 14px/1.4 system-ui,-apple-system,Segoe UI,sans-serif", "color:#fff",
        "box-shadow:0 10px 30px rgba(1,31,119,.28)", "transition:opacity .2s ease"
      ].join(";");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.style.background = isError ? "#b91c1c" : "#011F77";
    el.style.opacity = "1";
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () { el.style.opacity = "0"; }, 4200);
  }

  function currentSessionId() {
    try {
      return localStorage.getItem("last_interview_session_id") || "";
    } catch (e) {
      return "";
    }
  }

  function guessedName() {
    try {
      var raw = localStorage.getItem("rsj_resume_analysis");
      if (!raw) return "";
      var data = JSON.parse(raw);
      var name = data && data.candidateName ? String(data.candidateName).trim() : "";
      return name && name.toLowerCase() !== "candidate" ? name : "";
    } catch (e) {
      return "";
    }
  }

  function runFlow() {
    if (submitting) return;
    var sessionId = currentSessionId();
    if (!sessionId) {
      showToast("Start an interview before correcting your name.", true);
      return;
    }
    var wrong = window.prompt(
      "What name was shown or spoken incorrectly?\n(Leave blank if you only want to set the correct spelling.)",
      guessedName()
    );
    if (wrong === null) return;
    var correct = window.prompt("What is the correct spelling of your name?");
    if (correct === null) return;
    correct = String(correct).replace(/\s+/g, " ").trim();
    if (correct.length < 2 || !/[A-Za-z\u00C0-\u024F\u0900-\u097F]/.test(correct)) {
      showToast("Please enter a valid name using letters.", true);
      return;
    }
    wrong = String(wrong || "").replace(/\s+/g, " ").trim();

    var payload = { name: correct };
    if (wrong && wrong.toLowerCase() !== correct.toLowerCase()) payload.misrecognized = wrong;

    var done = function () {
      if (wrong) {
        scrubLocalReport(wrong, correct);
        scrubVisibleText(wrong, correct);
      }
      showToast("Name corrected for this interview only. Your account name is unchanged.");
    };

    submitting = true;
    postCorrection(sessionId, payload).then(done).catch(function (err) {
      // Even if the server is unreachable, still fix what the candidate sees so
      // the report on this device is accurate.
      done();
      if (err && err.status === 404) {
        showToast("Name corrected on this device. The session could not be found on the server.", true);
      }
    }).then(function () {
      submitting = false;
    });
  }

  function ensureButton() {
    root = document.getElementById("aspirex-interview-root");
    if (!root) return;
    var btn = document.getElementById(BTN_ID);
    if (!btn) {
      btn = document.createElement("button");
      btn.id = BTN_ID;
      btn.type = "button";
      btn.textContent = "Correct name";
      btn.title = "Fix a misrecognized name in this interview";
      btn.style.cssText = [
        "position:fixed", "right:18px", "bottom:18px", "z-index:2147482000",
        "display:none", "align-items:center", "gap:6px", "padding:10px 16px",
        "border:0", "border-radius:999px", "cursor:pointer",
        "background:#011F77", "color:#fff", "font:600 13px/1 system-ui,-apple-system,Segoe UI,sans-serif",
        "box-shadow:0 8px 24px rgba(1,31,119,.32)"
      ].join(";");
      btn.addEventListener("mouseenter", function () { btn.style.background = "#0a2f9c"; });
      btn.addEventListener("mouseleave", function () { btn.style.background = "#011F77"; });
      btn.addEventListener("click", runFlow);
      document.body.appendChild(btn);
    }
    // Only offer the control once a real interview session exists for this
    // student, so it never appears before an interview has started.
    var visible = isInterviewVisible() && !!currentSessionId();
    btn.style.display = visible ? "inline-flex" : "none";
  }

  function isInterviewVisible() {
    var hash = String(location.hash || "").toLowerCase();
    if (hash.indexOf("mockinterview") >= 0 || hash.indexOf("interview") >= 0) return true;
    if (!root) return false;
    // The React root only has children when the interview module is mounted.
    return root.childElementCount > 0 && root.offsetParent !== null;
  }

  function boot() {
    try {
      ensureButton();
      setInterval(ensureButton, 1500);
      window.addEventListener("hashchange", ensureButton);
    } catch (e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
