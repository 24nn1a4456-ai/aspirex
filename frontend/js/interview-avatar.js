(function () {
  "use strict";

  var instances = new WeakMap();

  function buildAvatarSvg(gender, personality) {
    var isMale = gender === "male";
    var uid = (isMale ? "m" : "f") + "_" + Math.random().toString(36).slice(2, 8);
    var skinTop = isMale ? "#f1c7ad" : "#f5cdb8";
    var skinMid = isMale ? "#dfa888" : "#e5b093";
    var skinShade = isMale ? "#c98b6b" : "#cf9476";
    var suitA = isMale ? "#272356" : "#3a2468";
    var suitB = isMale ? "#1b183d" : "#26164a";
    var hairA = isMale ? "#241d2e" : "#271b2e";
    var hairB = isMale ? "#3c2f4b" : "#442b47";
    var lipColor = isMale ? "#a6595d" : "#b84f68";
    var lipShade = isMale ? "#874347" : "#963a52";

    var hairBack = isMale
      ? '<path d="M58 96 C54 58 72 34 110 34 C148 34 166 58 162 96 L154 128 C149 110 146 92 144 77 C138 60 124 54 110 54 C96 54 82 60 76 77 C74 92 71 110 66 128 Z" fill="url(#' + uid + '-hair)"/>'
      : '<path d="M52 104 C44 54 68 28 110 28 C152 28 176 54 168 104 L173 168 C160 176 146 174 140 162 L144 108 C144 74 130 56 110 56 C90 56 76 74 76 108 L80 162 C74 174 60 176 47 168 Z" fill="url(#' + uid + '-hair)"/>';

    var hairFront = isMale
      ? '<path d="M64 82 C66 47 89 35 114 36 C138 37 153 50 156 80 C143 66 130 61 113 64 C96 67 79 68 64 82 Z" fill="url(#' + uid + '-hair)"/>' +
        '<path d="M84 48 Q112 40 140 54" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2" stroke-linecap="round"/>'
      : '<path d="M60 84 C64 46 87 34 112 35 C138 35 156 50 160 84 C146 66 128 58 110 64 C93 58 74 66 60 84 Z" fill="url(#' + uid + '-hair)"/>' +
        '<path d="M76 50 Q110 38 144 54" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="2" stroke-linecap="round"/>';

    var faceContour = isMale
      ? '<path d="M70 86 C70 57 86 48 110 48 C134 48 150 57 150 86 L147 118 C145 135 130 151 110 152 C90 151 75 135 73 118 Z" fill="url(#' + uid + '-skin)"/>'
      : '<path d="M72 86 C72 58 87 49 110 49 C133 49 148 58 148 86 L145 116 C142 134 128 149 110 150 C92 149 78 134 75 116 Z" fill="url(#' + uid + '-skin)"/>';

    var collarTie = isMale
      ? '<path d="M36 220 C42 172 74 162 110 162 C146 162 178 172 184 220 Z" fill="url(#' + uid + '-suit)"/>' +
        '<path d="M84 162 L110 198 L136 162 L127 220 L93 220 Z" fill="#f8fafc"/>' +
        '<path d="M104 176 L116 176 L114 220 L106 220 Z" fill="#6d28d9"/>' +
        '<path d="M84 162 L98 206 L110 198 Z" fill="#e2e8f0"/><path d="M136 162 L122 206 L110 198 Z" fill="#e2e8f0"/>'
      : '<path d="M36 220 C44 173 74 163 110 163 C146 163 176 173 184 220 Z" fill="url(#' + uid + '-suit)"/>' +
        '<path d="M84 163 L110 202 L136 163 L126 220 L94 220 Z" fill="#faf5ff"/>' +
        '<path d="M82 163 L98 214 L110 202 Z" fill="#4c1d95" opacity="0.45"/><path d="M138 163 L122 214 L110 202 Z" fill="#4c1d95" opacity="0.45"/>';

    var beardOrBlush = isMale
      ? '<path d="M74 114 Q110 158 146 114 Q142 141 110 148 Q78 141 74 114 Z" fill="rgba(56, 38, 46, 0.22)"/>'
      : '<ellipse cx="83" cy="113" rx="9" ry="5" fill="rgba(225, 110, 130, 0.16)"/><ellipse cx="137" cy="113" rx="9" ry="5" fill="rgba(225, 110, 130, 0.16)"/>';

    var lashes = isMale
      ? ''
      : '<path d="M79 92 Q90 86 101 92" fill="none" stroke="#1f162b" stroke-width="2.1" stroke-linecap="round"/>' +
        '<path d="M119 92 Q130 86 141 92" fill="none" stroke="#1f162b" stroke-width="2.1" stroke-linecap="round"/>';

    return (
      '<svg class="aspirex-avatar-svg" viewBox="0 0 220 220" role="img" aria-label="' + (isMale ? "Alex Morgan, Male AI Interviewer" : "Jordan Lee, Female AI Interviewer") + '" xmlns="http://www.w3.org/2000/svg">' +
        '<defs>' +
          '<radialGradient id="' + uid + '-bg" cx="50%" cy="40%" r="65%">' +
            '<stop offset="0%" stop-color="#3b2673"/>' +
            '<stop offset="65%" stop-color="#1e163d"/>' +
            '<stop offset="100%" stop-color="#130e29"/>' +
          '</radialGradient>' +
          '<linearGradient id="' + uid + '-skin" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="' + skinTop + '"/>' +
            '<stop offset="60%" stop-color="' + skinMid + '"/>' +
            '<stop offset="100%" stop-color="' + skinShade + '"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + uid + '-hair" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="' + hairB + '"/>' +
            '<stop offset="100%" stop-color="' + hairA + '"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + uid + '-suit" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="' + suitA + '"/>' +
            '<stop offset="100%" stop-color="' + suitB + '"/>' +
          '</linearGradient>' +
          '<clipPath id="' + uid + '-clip"><circle cx="110" cy="110" r="104"/></clipPath>' +
        '</defs>' +
        '<circle cx="110" cy="110" r="106" fill="url(#' + uid + '-bg)"/>' +
        '<g clip-path="url(#' + uid + '-clip)">' +
          '<g class="avatar-torso">' +
            '<rect x="94" y="138" width="32" height="36" rx="12" fill="' + skinShade + '"/>' +
            '<path d="M94 144 Q110 154 126 144 L126 155 Q110 163 94 155 Z" fill="rgba(120,62,48,0.22)"/>' +
            collarTie +
          '</g>' +
          '<g class="avatar-head">' +
            hairBack +
            '<ellipse cx="69" cy="104" rx="6.5" ry="11" fill="' + skinShade + '"/>' +
            '<ellipse cx="151" cy="104" rx="6.5" ry="11" fill="' + skinShade + '"/>' +
            faceContour +
            beardOrBlush +
            hairFront +
            '<g class="avatar-brows">' +
              '<path class="brow-left" d="M78 82 Q90 77 101 81" fill="none" stroke="#2d2038" stroke-width="3.2" stroke-linecap="round"/>' +
              '<path class="brow-right" d="M119 81 Q130 77 142 82" fill="none" stroke="#2d2038" stroke-width="3.2" stroke-linecap="round"/>' +
            '</g>' +
            '<g class="avatar-eyes">' +
              '<ellipse cx="90" cy="95" rx="9.5" ry="6.2" fill="#ffffff"/>' +
              '<ellipse cx="130" cy="95" rx="9.5" ry="6.2" fill="#ffffff"/>' +
              '<g class="avatar-irises">' +
                '<circle cx="90" cy="95" r="4.6" fill="#3a2c4f"/>' +
                '<circle cx="130" cy="95" r="4.6" fill="#3a2c4f"/>' +
                '<circle cx="90" cy="95" r="2.3" fill="#140d1f"/>' +
                '<circle cx="130" cy="95" r="2.3" fill="#140d1f"/>' +
                '<circle cx="91.8" cy="93.2" r="1.4" fill="#ffffff"/>' +
                '<circle cx="131.8" cy="93.2" r="1.4" fill="#ffffff"/>' +
              '</g>' +
              lashes +
            '</g>' +
            '<path d="M110 96 L108 112 Q110 115 114 112" fill="none" stroke="rgba(145, 86, 65, 0.45)" stroke-width="2" stroke-linecap="round"/>' +
            '<g class="avatar-mouth-group">' +
              '<ellipse class="avatar-mouth-cavity" cx="110" cy="126.5" rx="10" ry="1.2" fill="#4f1726"/>' +
              '<path class="avatar-teeth" d="M101 124.5 Q110 125.5 119 124.5 L118 127 Q110 128 102 127 Z" fill="#f8fafc" opacity="0"/>' +
              '<ellipse class="avatar-tongue" cx="110" cy="130" rx="5.5" ry="2.2" fill="#d96b7c" opacity="0"/>' +
              '<path class="avatar-lip-upper" d="M96 125.5 Q104 123 110 124.5 Q116 123 124 125.5 Q116 126.8 110 126.5 Q104 126.8 96 125.5 Z" fill="' + lipColor + '"/>' +
              '<path class="avatar-lip-lower" d="M97 126 Q110 130.5 123 126 Q116 132 110 132 Q104 132 97 126 Z" fill="' + lipShade + '"/>' +
            '</g>' +
          '</g>' +
        '</g>' +
        '<circle cx="110" cy="110" r="105" fill="none" stroke="rgba(167, 139, 250, 0.55)" stroke-width="2.5"/>' +
      '</svg>'
    );
  }

  function render(containerEl, opts) {
    if (!containerEl) return null;
    opts = opts || {};

    var prev = instances.get(containerEl);
    if (prev && prev.destroy) prev.destroy();

    var gender = opts.gender === "male" || opts.avatarId === "male-professional-v1" ? "male" : "female";
    var personality = ["professional", "friendly", "strict-corporate"].indexOf(opts.personality) >= 0
      ? opts.personality
      : "professional";
    var size = opts.size || "large";
    var name = gender === "male" ? "Alex Morgan" : "Jordan Lee";
    var roleTag = gender === "male" ? "Male AI Interviewer" : "Female AI Interviewer";

    containerEl.innerHTML =
      '<div class="aspirex-avatar-stage size-' + size + ' personality-' + personality + ' state-listening" data-gender="' + gender + '">' +
        '<div class="avatar-halo"></div>' +
        buildAvatarSvg(gender, personality) +
        '<div class="avatar-voice-bars" aria-hidden="true">' +
          '<span></span><span></span><span></span><span></span><span></span><span></span><span></span>' +
        '</div>' +
        (opts.showStatusPill !== false
          ? '<div class="avatar-status-chip"><i class="status-dot"></i><span class="avatar-status-text">' + name + ' · Ready</span></div>'
          : '') +
      '</div>';

    var stage = containerEl.querySelector(".aspirex-avatar-stage");
    stage.setAttribute("data-avatar-id", opts.avatarId || (gender === "male" ? "male-professional-v1" : "female-professional-v1"));
    var head = stage.querySelector(".avatar-head");
    var eyes = stage.querySelector(".avatar-eyes");
    var irises = stage.querySelector(".avatar-irises");
    var brows = stage.querySelector(".avatar-brows");
    var cavity = stage.querySelector(".avatar-mouth-cavity");
    var teeth = stage.querySelector(".avatar-teeth");
    var tongue = stage.querySelector(".avatar-tongue");
    var upperLip = stage.querySelector(".avatar-lip-upper");
    var lowerLip = stage.querySelector(".avatar-lip-lower");
    var statusText = stage.querySelector(".avatar-status-text");
    var bars = stage.querySelectorAll(".avatar-voice-bars span");

    var currentState = "listening";
    var destroyed = false;
    var blinkTimer = null;
    var rafId = null;
    var syllableLevel = 0;
    var activeAnalyser = null;
    var timeSamples = null;
    var freqSamples = null;

    function applyMouthShape(openAmt, widthSpread) {
      var o = Math.max(0, Math.min(1, openAmt));
      var w = Math.max(0.75, Math.min(1.25, widthSpread || 1));

      if (cavity) {
        cavity.setAttribute("ry", (1.2 + o * 7.8).toFixed(2));
        cavity.setAttribute("rx", (8.5 * w + o * 2.4).toFixed(2));
        cavity.setAttribute("cy", (126 + o * 2.2).toFixed(2));
      }
      if (teeth) {
        teeth.setAttribute("opacity", o > 0.18 ? Math.min(0.95, (o - 0.12) * 1.4).toFixed(2) : "0");
      }
      if (tongue) {
        tongue.setAttribute("opacity", o > 0.42 ? Math.min(0.85, (o - 0.35) * 1.4).toFixed(2) : "0");
      }
      if (upperLip) {
        var uy = (125.5 - o * 1.6).toFixed(2);
        upperLip.setAttribute("d", "M" + (110 - 14 * w).toFixed(1) + " " + uy + " Q104 " + (123 - o * 1.6).toFixed(1) + " 110 " + (124.5 - o * 1.6).toFixed(1) + " Q116 " + (123 - o * 1.6).toFixed(1) + " " + (110 + 14 * w).toFixed(1) + " " + uy + " Q116 " + (126.8 - o * 1.2).toFixed(1) + " 110 " + (126.5 - o * 1.2).toFixed(1) + " Q104 " + (126.8 - o * 1.2).toFixed(1) + " " + (110 - 14 * w).toFixed(1) + " " + uy + " Z");
      }
      if (lowerLip) {
        var ly = (126 + o * 5.2).toFixed(2);
        var smileLift = personality === "friendly" ? -1.4 : (personality === "strict-corporate" ? 0.8 : -0.3);
        var cornerY = (126 + smileLift + o * 1.2).toFixed(2);
        lowerLip.setAttribute("d", "M" + (110 - 13 * w).toFixed(1) + " " + cornerY + " Q110 " + (130.5 + o * 7.8).toFixed(1) + " " + (110 + 13 * w).toFixed(1) + " " + cornerY + " Q116 " + (132 + o * 8.2).toFixed(1) + " 110 " + (132 + o * 8.5).toFixed(1) + " Q104 " + (132 + o * 8.2).toFixed(1) + " " + (110 - 13 * w).toFixed(1) + " " + cornerY + " Z");
      }

      if (bars && bars.length) {
        for (var i = 0; i < bars.length; i++) {
          var factor = 0.45 + 0.55 * Math.sin(Date.now() * 0.015 + i * 0.9);
          var h = currentState === "speaking" ? Math.round(5 + o * 18 * factor) : 4;
          bars[i].style.height = h + "px";
        }
      }
    }

    function scheduleBlink() {
      if (destroyed) return;
      var nextMs = 2400 + Math.random() * 3200;
      blinkTimer = setTimeout(function () {
        if (destroyed || !eyes) return;
        eyes.style.transition = "transform 0.08s ease-in-out";
        eyes.style.transformOrigin = "110px 95px";
        eyes.style.transform = "scaleY(0.12)";
        setTimeout(function () {
          if (destroyed || !eyes) return;
          eyes.style.transform = "scaleY(1)";
          scheduleBlink();
        }, 125);
      }, nextMs);
    }
    scheduleBlink();

    function tickAnimation() {
      if (destroyed) return;
      var t = Date.now() * 0.001;

      if (activeAnalyser && currentState === "speaking") {
        if (!timeSamples || timeSamples.length !== activeAnalyser.fftSize) {
          timeSamples = new Float32Array(activeAnalyser.fftSize);
          freqSamples = new Uint8Array(activeAnalyser.frequencyBinCount);
        }
        activeAnalyser.getFloatTimeDomainData(timeSamples);
        activeAnalyser.getByteFrequencyData(freqSamples);
        var sumSq = 0;
        for (var i = 0; i < timeSamples.length; i++) sumSq += timeSamples[i] * timeSamples[i];
        var rms = Math.sqrt(sumSq / timeSamples.length);
        var lowBand = 0;
        var midBand = 0;
        var half = Math.min(24, freqSamples.length);
        for (var j = 1; j < half; j++) {
          if (j < 8) lowBand += freqSamples[j];
          else midBand += freqSamples[j];
        }
        var openAmt = Math.min(1, rms * 6.2);
        var spread = 0.92 + Math.min(0.28, (midBand - lowBand * 0.4) / 1400);
        applyMouthShape(openAmt, spread);

        if (head) {
          var nodY = Math.sin(t * 2.2) * 1.4 - openAmt * 1.8;
          var tilt = Math.sin(t * 1.3) * 1.1;
          head.style.transform = "translateY(" + nodY.toFixed(2) + "px) rotate(" + tilt.toFixed(2) + "deg)";
          head.style.transformOrigin = "110px 150px";
        }
        if (brows) {
          var browLift = personality === "friendly" ? -1.4 : (personality === "strict-corporate" ? 0.6 : -0.4);
          brows.style.transform = "translateY(" + (browLift - openAmt * 1.8).toFixed(2) + "px)";
        }
      } else if (currentState === "speaking") {
        // Browser speechSynthesis boundary-driven syllable envelope
        syllableLevel *= 0.87;
        var spreadSynth = 0.94 + Math.sin(t * 9) * 0.08;
        applyMouthShape(syllableLevel, spreadSynth);
        if (head) {
          head.style.transform = "translateY(" + (Math.sin(t * 2.4) * 1.3).toFixed(2) + "px) rotate(" + (Math.sin(t * 1.5) * 1.0).toFixed(2) + "deg)";
          head.style.transformOrigin = "110px 150px";
        }
      } else if (currentState === "thinking") {
        applyMouthShape(0.03, 0.96);
        if (head) {
          head.style.transform = "translateY(-1px) rotate(" + (Math.sin(t * 0.9) * 1.6 - 1.2).toFixed(2) + "deg)";
          head.style.transformOrigin = "110px 150px";
        }
        if (irises) irises.style.transform = "translate(1.8px, -1.5px)";
        if (brows) brows.style.transform = "translateY(-1.5px)";
      } else {
        // Listening or paused: subtle breathing & attentive posture
        applyMouthShape(0.02, personality === "friendly" ? 1.06 : 1.0);
        if (head) {
          head.style.transform = "translateY(" + (Math.sin(t * 1.2) * 1.0).toFixed(2) + "px) rotate(" + (Math.sin(t * 0.6) * 0.5).toFixed(2) + "deg)";
          head.style.transformOrigin = "110px 150px";
        }
        if (irises) irises.style.transform = "translate(0px, 0px)";
        if (brows) {
          var restBrow = personality === "friendly" ? -0.8 : (personality === "strict-corporate" ? 1.0 : 0);
          brows.style.transform = "translateY(" + restBrow + "px)";
        }
      }

      rafId = requestAnimationFrame(tickAnimation);
    }
    rafId = requestAnimationFrame(tickAnimation);

    function setState(nextState) {
      currentState = nextState || "listening";
      stage.classList.remove("state-speaking", "state-listening", "state-thinking", "state-paused");
      stage.classList.add("state-" + currentState);
      if (statusText) {
        if (currentState === "speaking") statusText.textContent = name + " · Speaking";
        else if (currentState === "thinking") statusText.textContent = name + " · Thinking...";
        else if (currentState === "paused") statusText.textContent = name + " · Paused";
        else statusText.textContent = name + " · Listening";
      }
      if (currentState !== "speaking") {
        syllableLevel = 0;
      }
    }

    function setPersonality(nextP) {
      personality = ["professional", "friendly", "strict-corporate"].indexOf(nextP) >= 0 ? nextP : "professional";
      stage.classList.remove("personality-professional", "personality-friendly", "personality-strict-corporate");
      stage.classList.add("personality-" + personality);
    }

    function startAnalyserSync(analyserNode) {
      activeAnalyser = analyserNode || null;
    }

    function stopAnalyserSync() {
      activeAnalyser = null;
      syllableLevel = 0;
      applyMouthShape(0, 1);
    }

    function pulseSyllable(intensity) {
      syllableLevel = Math.max(syllableLevel, Math.min(0.95, intensity || 0.72));
    }

    function destroy() {
      destroyed = true;
      activeAnalyser = null;
      if (blinkTimer) clearTimeout(blinkTimer);
      if (rafId) cancelAnimationFrame(rafId);
      instances.delete(containerEl);
    }

    var ctrl = {
      name: name,
      roleTag: roleTag,
      gender: gender,
      setState: setState,
      setPersonality: setPersonality,
      startAnalyserSync: startAnalyserSync,
      stopAnalyserSync: stopAnalyserSync,
      pulseSyllable: pulseSyllable,
      destroy: destroy
    };

    instances.set(containerEl, ctrl);
    return ctrl;
  }

  window.AspirexAvatar = {
    render: render
  };
})();
