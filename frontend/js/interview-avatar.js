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
      ? '<path d="M64 82 C66 47 89 35 114 36 C138 37 153 50 156 80 C143 66 130 61 113 64 C96 67 79 68 64 82 Z" fill="url(#' + uid + '-hair)"/>'
      : '<path d="M60 84 C64 46 87 34 112 35 C138 35 156 50 160 84 C146 66 128 58 110 64 C93 58 74 66 60 84 Z" fill="url(#' + uid + '-hair)"/>';

    var faceContour = isMale
      ? '<path d="M70 86 C70 57 86 48 110 48 C134 48 150 57 150 86 L147 118 C145 135 130 151 110 152 C90 151 75 135 73 118 Z" fill="url(#' + uid + '-skin)"/>'
      : '<path d="M72 86 C72 58 87 49 110 49 C133 49 148 58 148 86 L145 116 C142 134 128 149 110 150 C92 149 78 134 75 116 Z" fill="url(#' + uid + '-skin)"/>';

    var collarTie = isMale
      ? '<path d="M36 220 C42 172 74 162 110 162 C146 162 178 172 184 220 Z" fill="url(#' + uid + '-suit)"/>' +
        '<path d="M84 162 L110 198 L136 162 L127 220 L93 220 Z" fill="#f8fafc"/>' +
        '<path d="M104 176 L116 176 L114 220 L106 220 Z" fill="#6d28d9"/>'
      : '<path d="M36 220 C44 173 74 163 110 163 C146 163 176 173 184 220 Z" fill="url(#' + uid + '-suit)"/>' +
        '<path d="M84 163 L110 202 L136 163 L126 220 L94 220 Z" fill="#faf5ff"/>';

    return (
      '<svg class="aspirex-avatar-svg" viewBox="0 0 220 220" role="img" aria-label="' + (isMale ? "Alex Morgan, Male AI Interviewer" : "Jordan Lee, Female AI Interviewer") + '" xmlns="http://www.w3.org/2000/svg">' +
        '<defs>' +
          '<radialGradient id="' + uid + '-bg" cx="50%" cy="40%" r="65%">' +
            '<stop offset="0%" stop-color="#3b2673"/><stop offset="100%" stop-color="#130e29"/>' +
          '</radialGradient>' +
          '<linearGradient id="' + uid + '-skin" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="' + skinTop + '"/><stop offset="60%" stop-color="' + skinMid + '"/><stop offset="100%" stop-color="' + skinShade + '"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + uid + '-hair" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="' + hairB + '"/><stop offset="100%" stop-color="' + hairA + '"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + uid + '-suit" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="' + suitA + '"/><stop offset="100%" stop-color="' + suitB + '"/>' +
          '</linearGradient>' +
          '<clipPath id="' + uid + '-clip"><circle cx="110" cy="110" r="104"/></clipPath>' +
        '</defs>' +
        '<circle cx="110" cy="110" r="106" fill="url(#' + uid + '-bg)"/>' +
        '<g clip-path="url(#' + uid + '-clip)">' +
          '<g class="avatar-torso"><rect x="94" y="138" width="32" height="36" rx="12" fill="' + skinShade + '"/>' + collarTie + '</g>' +
          '<g class="avatar-head">' +
            hairBack + faceContour + hairFront +
            '<g class="avatar-brows"><path d="M78 82 Q90 77 101 81" fill="none" stroke="#2d2038" stroke-width="3.2" stroke-linecap="round"/><path d="M119 81 Q130 77 142 82" fill="none" stroke="#2d2038" stroke-width="3.2" stroke-linecap="round"/></g>' +
            '<g class="avatar-eyes"><ellipse cx="90" cy="95" rx="9.5" ry="6.2" fill="#fff"/><ellipse cx="130" cy="95" rx="9.5" ry="6.2" fill="#fff"/>' +
            '<g class="avatar-irises"><circle cx="90" cy="95" r="4.5" fill="#3a2c4f"/><circle cx="130" cy="95" r="4.5" fill="#3a2c4f"/><circle cx="90" cy="95" r="2.2" fill="#140d1f"/><circle cx="130" cy="95" r="2.2" fill="#140d1f"/></g></g>' +
            '<g class="avatar-mouth-group">' +
              '<ellipse class="avatar-mouth-cavity" cx="110" cy="126.5" rx="10" ry="1.2" fill="#4f1726"/>' +
              '<path class="avatar-teeth" d="M101 124.5 Q110 125.5 119 124.5 L118 127 Q110 128 102 127 Z" fill="#f8fafc" opacity="0"/>' +
              '<ellipse class="avatar-tongue" cx="110" cy="130" rx="5.5" ry="2.2" fill="#d96b7c" opacity="0"/>' +
              '<path class="avatar-lip-upper" d="M96 125.5 Q110 124.5 124 125.5 Q110 126.5 96 125.5 Z" fill="' + lipColor + '"/>' +
              '<path class="avatar-lip-lower" d="M97 126 Q110 130.5 123 126 Q110 132 97 126 Z" fill="' + lipShade + '"/>' +
            '</g>' +
          '</g>' +
        '</g>' +
        '<circle cx="110" cy="110" r="105" fill="none" stroke="rgba(167, 139, 250, 0.55)" stroke-width="2.5"/>' +
      '</svg>'
    );
  }

  function mapCharToViseme(ch) {
    var c = String(ch || "").toLowerCase();
    if (!c) return { open: 0.45, spread: 1.0, round: 0.1 };
    if ("a".indexOf(c) >= 0) return { open: 0.88, spread: 1.04, round: 0.15 };
    if ("e".indexOf(c) >= 0) return { open: 0.56, spread: 1.18, round: 0.0 };
    if ("i".indexOf(c) >= 0) return { open: 0.42, spread: 1.22, round: 0.0 };
    if ("o".indexOf(c) >= 0) return { open: 0.72, spread: 0.78, round: 0.85 };
    if ("uw".indexOf(c) >= 0) return { open: 0.48, spread: 0.72, round: 0.95 };
    if ("mbp".indexOf(c) >= 0) return { open: 0.04, spread: 0.96, round: 0.05 };
    if ("fv".indexOf(c) >= 0) return { open: 0.16, spread: 1.06, round: 0.0 };
    if ("sztdnlr".indexOf(c) >= 0) return { open: 0.28, spread: 1.08, round: 0.08 };
    return { open: 0.52, spread: 1.0, round: 0.12 };
  }

  var STUDIO_AVATARS = {
    female: {
      src: "assets/avatars/aspirex-interviewer-female.jpg",
      mouthX: 490,
      mouthY: 212,
      mouthTilt: 0.04,
      mouthBoxX: 435,
      mouthSpanX: 456,
      mouthSpanW: 68,
      upperLipY: 204,
      lowerLipY: 215,
      eyes: [
        { x: 454, y: 142, sx: 440, sy: 129, sh: 9 },
        { x: 524, y: 146, sx: 510, sy: 133, sh: 9 }
      ]
    },
    male: {
      src: "assets/avatars/aspirex-interviewer-male.jpg",
      mouthX: 496,
      mouthY: 192,
      mouthTilt: 0.02,
      mouthBoxX: 442,
      mouthSpanX: 465,
      mouthSpanW: 64,
      upperLipY: 185,
      lowerLipY: 195,
      eyes: [
        { x: 466, y: 132, sx: 452, sy: 122, sh: 6 },
        { x: 532, y: 133, sx: 518, sy: 123, sh: 6 }
      ]
    }
  };

  function createStudioPhotoAvatar(canvasEl, stage, gender, personality, name, statusText, bars) {
    if (!canvasEl || !canvasEl.getContext || typeof Image === "undefined") return null;
    var ctx = canvasEl.getContext("2d");
    if (!ctx) return null;

    var anchor = STUDIO_AVATARS[gender === "male" ? "male" : "female"] || STUDIO_AVATARS.female;

    canvasEl.width = 1024;
    canvasEl.height = 576;

    var WARP_W = 130;
    var WARP_H = 90;
    var MX = 65;
    var MY = 22;
    var patchX = anchor.mouthX - MX;
    var patchY = anchor.mouthY - MY;

    var img = new Image();
    var imgLoaded = false;
    var destroyed = false;
    var jawBuf = document.createElement("canvas");
    jawBuf.width = WARP_W;
    jawBuf.height = WARP_H;
    var jawCtx = jawBuf.getContext("2d");
    var outBuf = document.createElement("canvas");
    outBuf.width = WARP_W;
    outBuf.height = WARP_H;
    var outCtx = outBuf.getContext("2d");
    var srcPixels = null;
    var warpImgData = outCtx ? outCtx.createImageData(WARP_W, WARP_H) : null;

    img.onload = function () {
      imgLoaded = true;
      if (jawCtx && outCtx) {
        try {
          jawCtx.clearRect(0, 0, WARP_W, WARP_H);
          jawCtx.drawImage(img, patchX, patchY, WARP_W, WARP_H, 0, 0, WARP_W, WARP_H);
          srcPixels = jawCtx.getImageData(0, 0, WARP_W, WARP_H).data;
        } catch (e) {
          srcPixels = null;
        }
      }
    };
    img.src = anchor.src;

    var currentState = "listening";
    var rafId = null;
    var activeAnalyser = null;
    var timeSamples = null;
    var freqSamples = null;

    var targetOpen = 0;
    var targetSpread = 1;
    var targetRound = 0;
    var curOpen = 0;
    var curSpread = 1;
    var curRound = 0;
    var lastSyllablePulseAt = 0;

    var blinkAmt = 0;
    var nextBlinkAt = Date.now() + 2600;
    var reactionType = null;
    var reactionUntil = 0;

    function updateBars(openAmt) {
      if (!bars || !bars.length) return;
      for (var i = 0; i < bars.length; i++) {
        var factor = 0.45 + 0.55 * Math.sin(Date.now() * 0.016 + i * 0.9);
        bars[i].style.height = (currentState === "speaking" ? Math.round(5 + openAmt * 18 * factor) : 4) + "px";
      }
    }

    function drawFrame() {
      if (destroyed) return;
      var now = Date.now();
      var t = now * 0.001;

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

        targetOpen = Math.min(1, rms * 6.5);
        targetSpread = 0.92 + Math.min(0.28, Math.max(-0.18, (midBand - lowBand * 0.45) / 1350));
        targetRound = Math.max(0, Math.min(0.85, (lowBand - midBand * 0.6) / 950));
      } else if (currentState === "speaking") {
        if (now - lastSyllablePulseAt > 190) {
          // Natural speech cadence with micro-pauses between phrases
          var phrasePause = Math.sin(t * 2.1) > 0.86 ? 0.18 : 1.0;
          targetOpen = (0.14 + 0.56 * Math.abs(Math.sin(t * 9.4) * Math.cos(t * 4.1))) * phrasePause;
          targetSpread = 0.94 + Math.sin(t * 6.5) * 0.14;
          targetRound = Math.max(0, Math.cos(t * 4.6) * 0.42);
        } else {
          targetOpen *= 0.88;
        }
      } else {
        targetOpen = 0.0;
        targetSpread = 1.0;
        targetRound = 0;
      }

      // Fast attack on open vowels, smooth natural release on closures
      var openRate = targetOpen > curOpen ? 0.48 : 0.30;
      curOpen += (targetOpen - curOpen) * openRate;
      curSpread += (targetSpread - curSpread) * 0.28;
      curRound += (targetRound - curRound) * 0.28;
      updateBars(curOpen);

      // Blink timing
      if (now >= nextBlinkAt) {
        blinkAmt = 1;
        nextBlinkAt = now + 2600 + Math.random() * 3400;
      }
      blinkAmt = Math.max(0, blinkAmt - 0.16);

      if (imgLoaded) {
        ctx.clearRect(0, 0, 1024, 576);
        ctx.drawImage(img, 0, 0, 1024, 576);

        // 1. Continuous Bilinear Jaw & Lip Deformation on the 1024x576 Studio Portrait
        var signedDrop = 0;
        if (currentState === "speaking" || curOpen > 0.03) {
          signedDrop = curOpen < 0.09
            ? -((0.09 - curOpen) / 0.09) * 2.8 // Bilabial (M/B/P) gentle closure
            : Math.min(8.8, (curOpen - 0.07) * 9.6); // Smooth vowel jaw drop
        }

        if (srcPixels && warpImgData && outCtx && (Math.abs(signedDrop) > 0.18 || curRound > 0.15)) {
          var dst = warpImgData.data;
          var tilt = anchor.mouthTilt || 0;
          var hScale = curRound * 0.14 - (curSpread - 1) * 0.08;
          var cavHalfW = 24 * (1 - curRound * 0.22);
          var maxW = WARP_W - 2;
          var maxH = WARP_H - 2;

          for (var py = 0; py < WARP_H; py++) {
            var rowOff = py * WARP_W;
            for (var px = 0; px < WARP_W; px++) {
              var outIdx = (rowOff + px) * 4;
              var dx = px - MX;
              var dy = (py - MY) - dx * tilt;

              var nx = dx / 46;
              var ny = dy < 0 ? (dy / 11) : (dy / 54);
              var r2 = nx * nx + ny * ny;

              if (r2 >= 1 || dy <= -11) {
                dst[outIdx] = srcPixels[outIdx];
                dst[outIdx + 1] = srcPixels[outIdx + 1];
                dst[outIdx + 2] = srcPixels[outIdx + 2];
                dst[outIdx + 3] = 255;
                continue;
              }

              var r = Math.sqrt(r2);
              var env = Math.cos(r * 1.5707963);
              env = env * env;

              var dispY = 0;
              if (dy > -3) {
                var ramp = dy >= 6 ? 1 : (dy + 3) / 9;
                ramp = ramp * ramp * (3 - 2 * ramp);
                dispY = signedDrop * env * ramp;
              }

              var cornerMask = Math.exp(-(dy * dy) / 220) * env;
              var dispX = -dx * hScale * cornerMask;

              var sx = px - dispX;
              var sy = py - dispY;
              if (sx < 0) sx = 0; else if (sx > maxW) sx = maxW;
              if (sy < 0) sy = 0; else if (sy > maxH) sy = maxH;

              var ix = sx | 0;
              var iy = sy | 0;
              var fx = sx - ix;
              var fy = sy - iy;
              var p00 = (iy * WARP_W + ix) * 4;
              var p10 = p00 + 4;
              var p01 = p00 + WARP_W * 4;
              var p11 = p01 + 4;
              var w00 = (1 - fx) * (1 - fy);
              var w10 = fx * (1 - fy);
              var w01 = (1 - fx) * fy;
              var w11 = fx * fy;

              var rr = srcPixels[p00] * w00 + srcPixels[p10] * w10 + srcPixels[p01] * w01 + srcPixels[p11] * w11;
              var gg = srcPixels[p00 + 1] * w00 + srcPixels[p10 + 1] * w10 + srcPixels[p01 + 1] * w01 + srcPixels[p11 + 1] * w11;
              var bb = srcPixels[p00 + 2] * w00 + srcPixels[p10 + 2] * w10 + srcPixels[p01 + 2] * w01 + srcPixels[p11 + 2] * w11;

              // Subtle oral cavity depth strictly in the newly opened gap below upper teeth
              if (signedDrop > 0.9 && dy > 1.0 && sy < MY + 1.5) {
                var cavX = dx / cavHalfW;
                if (cavX > -1 && cavX < 1) {
                  var edgeFade = 1 - cavX * cavX;
                  var topFade = Math.min(1, (dy - 1.0) / 2.2);
                  var gapFade = Math.min(1, (MY + 1.5 - sy) / 2.8);
                  var openFade = Math.min(0.92, signedDrop / 3.8);
                  var tCav = edgeFade * topFade * gapFade * openFade;
                  rr = rr + (38 - rr) * tCav;
                  gg = gg + (12 - gg) * tCav;
                  bb = bb + (18 - bb) * tCav;
                }
              }

              dst[outIdx] = rr;
              dst[outIdx + 1] = gg;
              dst[outIdx + 2] = bb;
              dst[outIdx + 3] = 255;
            }
          }

          outCtx.putImageData(warpImgData, 0, 0);
          ctx.drawImage(outBuf, patchX, patchY);
        }

        // 2. Natural Eye Blinking (sampled skin lid over portrait eye coordinates)
        if (blinkAmt > 0.05) {
          var alpha = Math.min(0.95, blinkAmt);
          var eyeCoords = anchor.eyes;
          for (var e = 0; e < eyeCoords.length; e++) {
            var ec = eyeCoords[e];
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.ellipse(ec.x, ec.y, 15, 7.5 * blinkAmt, anchor.mouthTilt, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(img, ec.sx, ec.sy, 28, ec.sh || 9, ec.x - 14, ec.y - 5, 28, 11);
            ctx.restore();
          }
        }
      }

      // 3. Subtle 3D Perspective Head Motion + Emotional Reactions
      var rxDeg = 0;
      var ryDeg = 0;
      var rzDeg = 0;
      var tyPx = Math.sin(t * 1.5) * 1.4;
      var sc = 1.015;

      if (reactionType && now < reactionUntil) {
        var rProg = 1 - (reactionUntil - now) / 1400;
        var env = Math.sin(rProg * Math.PI);
        if (reactionType === "positive") {
          rxDeg = Math.sin(rProg * Math.PI * 3) * 2.8;
          tyPx -= env * 2.5;
          sc = 1.022;
        } else if (reactionType === "probing") {
          rzDeg = env * 1.8;
          ryDeg = env * -2.2;
          rxDeg = env * -1.0;
        } else if (reactionType === "supportive") {
          rxDeg = Math.sin(rProg * Math.PI * 2) * 2.0;
          rzDeg = env * -1.0;
        }
      } else {
        reactionType = null;
        if (currentState === "speaking") {
          ryDeg = Math.sin(t * 1.2) * 1.4;
          rxDeg = Math.sin(t * 2.1) * 0.9 - curOpen * 1.2;
          rzDeg = Math.sin(t * 0.8) * 0.6;
        } else if (currentState === "thinking") {
          ryDeg = -1.8;
          rzDeg = 1.2;
          rxDeg = -1.0;
        } else if (currentState === "listening") {
          ryDeg = Math.sin(t * 0.6) * 0.7;
          rxDeg = Math.sin(t * 1.1) * 0.5;
        }
      }

      canvasEl.style.transform =
        "perspective(1000px) translateY(" + tyPx.toFixed(2) + "px) rotateX(" + rxDeg.toFixed(2) + "deg) rotateY(" + ryDeg.toFixed(2) + "deg) rotate(" + rzDeg.toFixed(2) + "deg) scale(" + sc + ")";

      rafId = requestAnimationFrame(drawFrame);
    }
    rafId = requestAnimationFrame(drawFrame);

    return {
      is3D: true,
      isPhotoAvatar: true,
      setState: function (nextState) {
        currentState = nextState || "listening";
        if (currentState !== "speaking") targetOpen = 0.02;
      },
      setPersonality: function (nextP) {
        personality = nextP;
      },
      startAnalyserSync: function (analyserNode) {
        activeAnalyser = analyserNode || null;
      },
      stopAnalyserSync: function () {
        activeAnalyser = null;
        targetOpen = 0.02;
      },
      pulseSyllable: function (intensity, charHint) {
        var v = mapCharToViseme(charHint);
        var scale = Math.max(0.25, Math.min(1.1, intensity || 0.72));
        targetOpen = Math.min(1, v.open * scale);
        targetSpread = v.spread;
        targetRound = v.round;
        lastSyllablePulseAt = Date.now();
      },
      triggerReaction: function (sentiment) {
        reactionType = sentiment || "positive";
        reactionUntil = Date.now() + 1400;
      },
      destroy: function () {
        destroyed = true;
        activeAnalyser = null;
        if (rafId) cancelAnimationFrame(rafId);
      }
    };
  }

  function createThreeAvatar(canvasEl, stage, gender, personality, name, statusText, bars) {
    var THREE = window.THREE;
    if (!THREE || !canvasEl) return null;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvasEl, alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch (e) {
      return null;
    }

    var isMale = gender === "male";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 50);
    camera.position.set(0, 0.28, 3.65);

    // Studio 3-point lighting
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.8));

    var keyLight = new THREE.DirectionalLight(0xfff5eb, 1.15);
    keyLight.position.set(2.2, 2.8, 3.4);
    scene.add(keyLight);

    var fillLight = new THREE.DirectionalLight(0xa5b4fc, 0.55);
    fillLight.position.set(-2.5, 1.2, 2.2);
    scene.add(fillLight);

    var rimLight = new THREE.PointLight(0x8b5cf6, 1.35, 12);
    rimLight.position.set(-1.6, 1.4, -1.8);
    scene.add(rimLight);

    var accentLight = new THREE.PointLight(0x06b6d4, 0.95, 10);
    accentLight.position.set(1.8, -0.5, 1.5);
    scene.add(accentLight);

    // Subtle studio halo ring behind avatar
    var haloMat = new THREE.MeshBasicMaterial({
      color: 0x7c5cff,
      transparent: true,
      opacity: 0.22
    });
    var haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.028, 12, 64), haloMat);
    haloRing.position.set(0, 0.28, -0.95);
    scene.add(haloRing);

    var root = new THREE.Group();
    scene.add(root);

    function mat(color, roughness, metalness) {
      return new THREE.MeshStandardMaterial({
        color: color,
        roughness: roughness == null ? 0.55 : roughness,
        metalness: metalness == null ? 0.05 : metalness
      });
    }

    var skinMat = mat(isMale ? 0xe5b193 : 0xf0bfa6, 0.58, 0.02);
    var skinShadowMat = mat(isMale ? 0xd29778 : 0xdda286, 0.62, 0.02);
    var suitMat = mat(isMale ? 0x1e2547 : 0x331f5c, 0.68, 0.12);
    var lapelMat = mat(isMale ? 0x141933 : 0x241445, 0.62, 0.14);
    var shirtMat = mat(0xf8fafc, 0.5, 0.02);
    var tieMat = mat(isMale ? 0x7c3aed : 0xa855f7, 0.45, 0.18);
    var hairMat = mat(isMale ? 0x1f1928 : 0x261a2d, 0.72, 0.08);
    var lipMat = mat(isMale ? 0xa8585d : 0xc04f6b, 0.36, 0.04);
    var cavityMat = new THREE.MeshBasicMaterial({ color: 0x360d18 });
    var teethMat = mat(0xf8fafc, 0.25, 0.05);
    var tongueMat = mat(0xd46377, 0.5, 0.02);
    var eyeWhiteMat = mat(0xffffff, 0.18, 0.02);
    var irisMat = mat(isMale ? 0x2d436e : 0x452d63, 0.22, 0.1);
    var pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0a14 });
    var browMat = mat(0x211829, 0.75, 0.05);

    // Torso / Shoulders
    var torso = new THREE.Group();
    torso.position.set(0, -0.92, 0);
    root.add(torso);

    var shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.86, 1.05, 28), suitMat);
    shoulders.scale.set(1.22, 1.0, 0.64);
    torso.add(shoulders);

    var shirtV = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.68, 16), shirtMat);
    shirtV.rotation.x = Math.PI;
    shirtV.position.set(0, 0.26, 0.36);
    shirtV.scale.set(1.0, 1.0, 0.38);
    torso.add(shirtV);

    if (isMale) {
      var tie = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.05), tieMat);
      tie.position.set(0, 0.18, 0.46);
      torso.add(tie);
      var tieKnot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), tieMat);
      tieKnot.position.set(0, 0.43, 0.46);
      torso.add(tieKnot);
    } else {
      var necklace = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 10, 28, Math.PI), mat(0xe2e8f0, 0.2, 0.6));
      necklace.rotation.z = Math.PI;
      necklace.rotation.x = 0.35;
      necklace.position.set(0, 0.48, 0.31);
      torso.add(necklace);
    }

    [-1, 1].forEach(function (side) {
      var lapel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.08), lapelMat);
      lapel.position.set(side * 0.24, 0.26, 0.44);
      lapel.rotation.z = side * -0.28;
      lapel.rotation.y = side * 0.2;
      torso.add(lapel);
    });

    // Neck
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.21, 0.45, 20), skinShadowMat);
    neck.position.set(0, -0.3, 0.02);
    root.add(neck);

    // Head Group
    var head = new THREE.Group();
    head.position.set(0, 0.38, 0);
    root.add(head);

    var cranium = new THREE.Mesh(new THREE.SphereGeometry(0.55, 36, 32), skinMat);
    cranium.scale.set(isMale ? 0.94 : 0.9, 1.12, 0.98);
    head.add(cranium);

    // Ears
    [-1, 1].forEach(function (side) {
      var ear = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 16), skinShadowMat);
      ear.scale.set(0.45, 1.0, 0.72);
      ear.position.set(side * 0.51, -0.02, -0.03);
      head.add(ear);
    });

    // Hair
    if (isMale) {
      var hairTopM = new THREE.Mesh(new THREE.SphereGeometry(0.57, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
      hairTopM.scale.set(0.96, 1.05, 1.02);
      hairTopM.position.set(0, 0.07, -0.03);
      hairTopM.rotation.x = -0.18;
      head.add(hairTopM);

      var quiff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), hairMat);
      quiff.scale.set(1.35, 0.52, 0.85);
      quiff.position.set(0.05, 0.52, 0.22);
      quiff.rotation.z = -0.14;
      head.add(quiff);
    } else {
      var hairCrownF = new THREE.Mesh(new THREE.SphereGeometry(0.585, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
      hairCrownF.scale.set(0.95, 1.08, 1.03);
      hairCrownF.position.set(0, 0.06, -0.04);
      hairCrownF.rotation.x = -0.12;
      head.add(hairCrownF);

      var hairBackF = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 0.98, 24, 1, true, Math.PI * 0.65, Math.PI * 1.7), hairMat);
      hairBackF.position.set(0, -0.3, -0.12);
      hairBackF.material.side = THREE.DoubleSide;
      head.add(hairBackF);

      [-1, 1].forEach(function (side) {
        var sideLock = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 18), hairMat);
        sideLock.scale.set(0.65, 2.35, 0.95);
        sideLock.position.set(side * 0.45, -0.18, 0.07);
        sideLock.rotation.z = side * 0.1;
        head.add(sideLock);
      });
    }

    // Nose
    var nose = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.19, 14), skinShadowMat);
    nose.position.set(0, -0.02, 0.54);
    nose.rotation.x = 0.25;
    nose.scale.set(0.85, 1.0, 0.85);
    head.add(nose);

    // Eyes + Eyelids
    var irises = [];
    var eyelids = [];
    [-1, 1].forEach(function (side) {
      var eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.195, 0.11, 0.465);

      var sclera = new THREE.Mesh(new THREE.SphereGeometry(0.078, 20, 16), eyeWhiteMat);
      sclera.scale.set(1.12, 0.82, 0.68);
      eyeGroup.add(sclera);

      var irisGroup = new THREE.Group();
      irisGroup.position.set(0, 0, 0.042);
      var iris = new THREE.Mesh(new THREE.SphereGeometry(0.039, 16, 16), irisMat);
      iris.scale.set(1, 1, 0.45);
      irisGroup.add(iris);
      var pupil = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 12), pupilMat);
      pupil.position.z = 0.013;
      pupil.scale.set(1, 1, 0.4);
      irisGroup.add(pupil);
      var catchLight = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), eyeWhiteMat);
      catchLight.position.set(0.012, 0.012, 0.018);
      irisGroup.add(catchLight);
      eyeGroup.add(irisGroup);
      irises.push(irisGroup);

      var lid = new THREE.Mesh(new THREE.SphereGeometry(0.082, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), skinShadowMat);
      lid.scale.set(1.15, 0.88, 0.72);
      lid.rotation.x = -0.85;
      eyeGroup.add(lid);
      eyelids.push(lid);

      head.add(eyeGroup);
    });

    // Eyebrows
    var brows = [];
    [-1, 1].forEach(function (side) {
      var brow = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.028, 0.032), browMat);
      brow.position.set(side * 0.195, 0.225, 0.505);
      brow.rotation.z = side * -0.06;
      head.add(brow);
      brows.push(brow);
    });

    // ── Articulated 3D Mouth & Jaw Rig for Lip Movement ──
    var mouthAnchor = new THREE.Group();
    mouthAnchor.position.set(0, -0.23, 0.475);
    head.add(mouthAnchor);

    var mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), cavityMat);
    mouthCavity.scale.set(1.15, 0.25, 0.55);
    mouthCavity.position.set(0, -0.01, -0.01);
    mouthAnchor.add(mouthCavity);

    var upperTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.028, 0.04), teethMat);
    upperTeeth.position.set(0, 0.014, 0.025);
    mouthAnchor.add(upperTeeth);

    var upperLip = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.022, 10, 24, Math.PI), lipMat);
    upperLip.position.set(0, 0.008, 0.042);
    upperLip.scale.set(1.22, 0.42, 0.8);
    mouthAnchor.add(upperLip);

    var jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.012, 0);
    mouthAnchor.add(jawGroup);

    var lowerTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.022, 0.035), teethMat);
    lowerTeeth.position.set(0, -0.018, 0.022);
    jawGroup.add(lowerTeeth);

    var tongue = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), tongueMat);
    tongue.scale.set(1.1, 0.36, 0.9);
    tongue.position.set(0, -0.024, 0.012);
    jawGroup.add(tongue);

    var lowerLip = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.024, 10, 24, Math.PI), lipMat);
    lowerLip.rotation.z = Math.PI;
    lowerLip.position.set(0, -0.006, 0.042);
    lowerLip.scale.set(1.16, 0.46, 0.85);
    jawGroup.add(lowerLip);

    // Chin contour attached to jaw so lower face moves slightly with speech
    var chin = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16), skinMat);
    chin.scale.set(1.05, 0.68, 0.85);
    chin.position.set(0, -0.12, -0.08);
    jawGroup.add(chin);

    function resize() {
      var w = Math.max(180, stage.clientWidth || 320);
      var h = Math.max(160, stage.clientHeight || 220);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();

    var resizeObs = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (resizeObs) resizeObs.observe(stage);

    var currentState = "listening";
    var destroyed = false;
    var rafId = null;
    var activeAnalyser = null;
    var timeSamples = null;
    var freqSamples = null;

    var targetOpen = 0;
    var targetSpread = 1;
    var targetRound = 0;
    var curOpen = 0;
    var curSpread = 1;
    var curRound = 0;
    var lastSyllablePulseAt = 0;
    var blinkAmt = 0;
    var nextBlinkAt = Date.now() + 2500;

    function updateMouthRig(openAmt, spreadAmt, roundAmt) {
      var o = Math.max(0, Math.min(1, openAmt));
      var w = Math.max(0.7, Math.min(1.25, spreadAmt || 1));
      var r = Math.max(0, Math.min(1, roundAmt || 0));

      var widthFactor = w * (1 - r * 0.28);
      jawGroup.position.y = -0.012 - o * 0.088;
      jawGroup.rotation.x = o * 0.18;

      upperLip.position.y = 0.008 + o * 0.018;
      upperLip.scale.set(1.22 * widthFactor, 0.42 + o * 0.16, 0.8 + r * 0.45);
      lowerLip.scale.set(1.16 * widthFactor, 0.46 + o * 0.22, 0.85 + r * 0.45);

      mouthCavity.scale.set(1.12 * widthFactor, 0.22 + o * 0.92, 0.55);
      mouthCavity.position.y = -0.01 - o * 0.032;

      upperTeeth.visible = o > 0.12;
      lowerTeeth.visible = o > 0.22;
      tongue.visible = o > 0.34;

      if (bars && bars.length) {
        for (var i = 0; i < bars.length; i++) {
          var factor = 0.45 + 0.55 * Math.sin(Date.now() * 0.016 + i * 0.9);
          bars[i].style.height = (currentState === "speaking" ? Math.round(5 + o * 18 * factor) : 4) + "px";
        }
      }
    }

    function tick() {
      if (destroyed) return;
      var now = Date.now();
      var t = now * 0.001;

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

        targetOpen = Math.min(1, rms * 6.4);
        targetSpread = 0.92 + Math.min(0.28, Math.max(-0.18, (midBand - lowBand * 0.45) / 1350));
        targetRound = Math.max(0, Math.min(0.85, (lowBand - midBand * 0.6) / 950));
      } else if (currentState === "speaking") {
        // Keep natural conversational cadence even between sparse speechSynthesis boundary events
        if (now - lastSyllablePulseAt > 170) {
          var cadence = 0.32 + 0.42 * Math.abs(Math.sin(t * 11.5) * Math.cos(t * 4.3));
          targetOpen = cadence;
          targetSpread = 0.94 + Math.sin(t * 7.2) * 0.12;
          targetRound = Math.max(0, Math.cos(t * 5.1) * 0.4);
        } else {
          targetOpen *= 0.92;
        }
      } else {
        targetOpen = 0.02;
        targetSpread = personality === "friendly" ? 1.07 : 1.0;
        targetRound = 0;
      }

      // Smooth spring-damped interpolation for natural lip movement
      curOpen += (targetOpen - curOpen) * 0.38;
      curSpread += (targetSpread - curSpread) * 0.25;
      curRound += (targetRound - curRound) * 0.25;
      updateMouthRig(curOpen, curSpread, curRound);

      // Blinking animation
      if (now >= nextBlinkAt) {
        blinkAmt = 1;
        nextBlinkAt = now + 2600 + Math.random() * 3200;
      }
      blinkAmt = Math.max(0, blinkAmt - 0.14);
      var lidAngle = -0.85 + blinkAmt * 0.92;
      for (var b = 0; b < eyelids.length; b++) {
        eyelids[b].rotation.x = lidAngle;
      }

      // Head, gaze & brow expressiveness
      if (currentState === "speaking") {
        head.rotation.y = Math.sin(t * 1.15) * 0.07;
        head.rotation.x = Math.sin(t * 2.1) * 0.035 - curOpen * 0.04;
        head.rotation.z = Math.sin(t * 0.85) * 0.025;
        haloMat.color.setHex(0x8b5cf6);
        haloMat.opacity = 0.34 + curOpen * 0.24;
      } else if (currentState === "thinking") {
        head.rotation.y = -0.11 + Math.sin(t * 0.8) * 0.03;
        head.rotation.x = -0.05;
        head.rotation.z = 0.04;
        for (var k = 0; k < irises.length; k++) irises[k].position.set(0.015, 0.012, 0.042);
        haloMat.color.setHex(0xf59e0b);
        haloMat.opacity = 0.28 + Math.sin(t * 3) * 0.08;
      } else if (currentState === "paused") {
        head.rotation.y = 0;
        head.rotation.x = 0.04;
        head.rotation.z = 0;
        haloMat.color.setHex(0xef4444);
        haloMat.opacity = 0.16;
      } else {
        head.rotation.y = Math.sin(t * 0.55) * 0.035;
        head.rotation.x = Math.sin(t * 1.0) * 0.02;
        head.rotation.z = 0;
        for (var m = 0; m < irises.length; m++) irises[m].position.set(0, 0, 0.042);
        haloMat.color.setHex(0x10b981);
        haloMat.opacity = 0.22;
      }

      var browBaseY = personality === "friendly" ? 0.236 : (personality === "strict-corporate" ? 0.214 : 0.225);
      var browLift = currentState === "speaking" ? curOpen * 0.018 : (currentState === "thinking" ? 0.012 : 0);
      brows[0].position.y = browBaseY + browLift;
      brows[1].position.y = browBaseY + browLift;

      // Subtle breathing
      root.position.y = Math.sin(t * 1.4) * 0.018;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);

    return {
      setState: function (nextState) {
        currentState = nextState || "listening";
        if (currentState !== "speaking") {
          targetOpen = 0.02;
        }
      },
      setPersonality: function (nextP) {
        personality = nextP;
      },
      startAnalyserSync: function (analyserNode) {
        activeAnalyser = analyserNode || null;
      },
      stopAnalyserSync: function () {
        activeAnalyser = null;
        targetOpen = 0.02;
      },
      pulseSyllable: function (intensity, charHint) {
        var v = mapCharToViseme(charHint);
        var scale = Math.max(0.25, Math.min(1.1, intensity || 0.72));
        targetOpen = Math.min(1, v.open * scale);
        targetSpread = v.spread;
        targetRound = v.round;
        lastSyllablePulseAt = Date.now();
      },
      destroy: function () {
        destroyed = true;
        activeAnalyser = null;
        if (rafId) cancelAnimationFrame(rafId);
        if (resizeObs) resizeObs.disconnect();
        scene.traverse(function (obj) {
          if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach(function (m) { if (m.dispose) m.dispose(); });
            else if (obj.material.dispose) obj.material.dispose();
          }
        });
        try { renderer.dispose(); } catch (e) {}
      }
    };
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
    var roleTag = gender === "male" ? "Male 3D AI Interviewer" : "Female 3D AI Interviewer";

    var photoCfg = STUDIO_AVATARS[gender] || STUDIO_AVATARS.female;
    var usePhotoStudio = size !== "small" && typeof document !== "undefined";
    var use3D = !usePhotoStudio && size !== "small" && typeof window.THREE !== "undefined";

    containerEl.innerHTML =
      '<div class="aspirex-avatar-stage size-' + size + ' personality-' + personality + ' state-listening" data-gender="' + gender + '">' +
        (usePhotoStudio
          ? '<canvas class="aspirex-studio-photo-canvas" aria-label="' + name + ' ASPIREX AI Interviewer"></canvas>'
          : (use3D
            ? '<canvas class="aspirex-3d-avatar-canvas" aria-label="' + name + ' 3D AI Interviewer"></canvas>'
            : (size === "small"
              ? '<img class="aspirex-avatar-thumb" src="' + photoCfg.src + '" alt="' + name + '">'
              : '<div class="avatar-halo"></div>' + buildAvatarSvg(gender, personality)))) +
        '<div class="avatar-voice-bars" aria-hidden="true">' +
          '<span></span><span></span><span></span><span></span><span></span><span></span><span></span>' +
        '</div>' +
        (opts.showStatusPill !== false
          ? '<div class="avatar-status-chip"><i class="status-dot"></i><span class="avatar-status-text">' + name + ' · AI Studio Ready</span></div>'
          : '') +
      '</div>';

    var stage = containerEl.querySelector(".aspirex-avatar-stage");
    stage.setAttribute("data-avatar-id", opts.avatarId || (gender === "male" ? "male-professional-v1" : "female-professional-v1"));
    var statusText = stage.querySelector(".avatar-status-text");
    var bars = stage.querySelectorAll(".avatar-voice-bars span");

    var engine3d = null;
    if (usePhotoStudio) {
      var photoCanvas = stage.querySelector(".aspirex-studio-photo-canvas");
      engine3d = createStudioPhotoAvatar(photoCanvas, stage, gender, personality, name, statusText, bars);
    } else if (use3D) {
      var canvasEl = stage.querySelector(".aspirex-3d-avatar-canvas");
      engine3d = createThreeAvatar(canvasEl, stage, gender, personality, name, statusText, bars);
    }
    if ((usePhotoStudio || use3D) && !engine3d) {
      stage.innerHTML =
        '<div class="avatar-halo"></div>' +
        buildAvatarSvg(gender, personality) +
        '<div class="avatar-voice-bars" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>' +
        (opts.showStatusPill !== false
          ? '<div class="avatar-status-chip"><i class="status-dot"></i><span class="avatar-status-text">' + name + ' · Ready</span></div>'
          : '');
      statusText = stage.querySelector(".avatar-status-text");
      bars = stage.querySelectorAll(".avatar-voice-bars span");
    }

    var currentState = "listening";
    var destroyed = false;
    var rafId = null;
    var syllableLevel = 0;

    // Lightweight 2D fallback loop if 3D is not active
    if (!engine3d) {
      var cavity = stage.querySelector(".avatar-mouth-cavity");
      var teeth = stage.querySelector(".avatar-teeth");
      var tongue = stage.querySelector(".avatar-tongue");
      var upperLip = stage.querySelector(".avatar-lip-upper");
      var lowerLip = stage.querySelector(".avatar-lip-lower");

      function apply2DMouth(openAmt) {
        var o = Math.max(0, Math.min(1, openAmt));
        if (cavity) {
          cavity.setAttribute("ry", (1.2 + o * 7.8).toFixed(2));
          cavity.setAttribute("cy", (126 + o * 2.2).toFixed(2));
        }
        if (teeth) teeth.setAttribute("opacity", o > 0.18 ? "0.9" : "0");
        if (tongue) tongue.setAttribute("opacity", o > 0.4 ? "0.8" : "0");
        if (upperLip) upperLip.setAttribute("transform", "translate(0," + (-o * 1.5).toFixed(2) + ")");
        if (lowerLip) lowerLip.setAttribute("transform", "translate(0," + (o * 4.5).toFixed(2) + ")");
        if (bars && bars.length) {
          for (var i = 0; i < bars.length; i++) {
            var factor = 0.45 + 0.55 * Math.sin(Date.now() * 0.015 + i * 0.9);
            bars[i].style.height = (currentState === "speaking" ? Math.round(5 + o * 18 * factor) : 4) + "px";
          }
        }
      }

      function tick2D() {
        if (destroyed) return;
        if (currentState === "speaking") {
          syllableLevel = Math.max(syllableLevel * 0.87, 0.25 + 0.4 * Math.abs(Math.sin(Date.now() * 0.012)));
          apply2DMouth(syllableLevel);
        } else {
          syllableLevel = 0;
          apply2DMouth(0);
        }
        rafId = requestAnimationFrame(tick2D);
      }
      rafId = requestAnimationFrame(tick2D);
    }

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
      if (engine3d) engine3d.setState(currentState);
    }

    function setPersonality(nextP) {
      personality = ["professional", "friendly", "strict-corporate"].indexOf(nextP) >= 0 ? nextP : "professional";
      stage.classList.remove("personality-professional", "personality-friendly", "personality-strict-corporate");
      stage.classList.add("personality-" + personality);
      if (engine3d) engine3d.setPersonality(personality);
    }

    function startAnalyserSync(analyserNode) {
      if (engine3d) engine3d.startAnalyserSync(analyserNode);
    }

    function stopAnalyserSync() {
      syllableLevel = 0;
      if (engine3d) engine3d.stopAnalyserSync();
    }

    function pulseSyllable(intensity, charHint) {
      syllableLevel = Math.max(syllableLevel, Math.min(0.95, intensity || 0.72));
      if (engine3d) engine3d.pulseSyllable(intensity, charHint);
    }

    function destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (engine3d) engine3d.destroy();
      instances.delete(containerEl);
    }

    var ctrl = {
      name: name,
      roleTag: roleTag,
      gender: gender,
      is3D: Boolean(engine3d),
      setState: setState,
      setPersonality: setPersonality,
      startAnalyserSync: startAnalyserSync,
      stopAnalyserSync: stopAnalyserSync,
      pulseSyllable: pulseSyllable,
      triggerReaction: function (sentiment) {
        if (engine3d && engine3d.triggerReaction) engine3d.triggerReaction(sentiment);
      },
      destroy: destroy
    };

    instances.set(containerEl, ctrl);
    return ctrl;
  }

  window.AspirexAvatar = {
    render: render
  };
})();
