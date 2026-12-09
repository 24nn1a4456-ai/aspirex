/* ============================================
   3D Robot Character – Three.js Scene
   ============================================ */
(function () {
  var cv = document.getElementById("scene"),
    wave = null;

  try {
    var r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));

    var sc = new THREE.Scene(),
      cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    cam.position.set(0, 0.4, 11);

    // Lighting
    sc.add(new THREE.AmbientLight(0xffffff, 0.75));
    var L1 = new THREE.DirectionalLight(0xffffff, 0.9);
    L1.position.set(4, 6, 6);
    sc.add(L1);
    var L2 = new THREE.PointLight(0x00d4ff, 1.3, 40);
    L2.position.set(-5, -1, 4);
    sc.add(L2);
    var L3 = new THREE.PointLight(0xff4f9a, 1.1, 40);
    L3.position.set(5, -3, 3);
    sc.add(L3);

    function M(c, m, ro) {
      return new THREE.MeshStandardMaterial({
        color: c,
        metalness: m == null ? 0.3 : m,
        roughness: ro == null ? 0.35 : ro,
      });
    }

    var bot = new THREE.Group(),
      W = M(0xf2f3ff, 0.2, 0.25),
      P = M(0x7c5cff, 0.5, 0.25),
      D = M(0x12122b, 0.4, 0.3);

    // Body
    var body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.8, 1.2, 1, 1, 1), P);
    body.position.y = -0.2;
    bot.add(body);

    var chest = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.1), D);
    chest.position.set(0, -0.1, 0.62);
    bot.add(chest);

    var led = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x3ddc97 })
    );
    led.position.set(0, -0.1, 0.7);
    bot.add(led);

    // Head
    var head = new THREE.Group();
    head.position.y = 1.55;

    var hm = new THREE.Mesh(new THREE.SphereGeometry(1.05, 40, 32), W);
    hm.scale.set(1.15, 0.95, 1);
    head.add(hm);

    var face = new THREE.Mesh(new THREE.SphereGeometry(0.85, 32, 24), D);
    face.scale.set(1.2, 0.85, 0.5);
    face.position.z = 0.7;
    head.add(face);

    // Eyes
    var eyes = [];
    [-0.42, 0.42].forEach(function (x) {
      var e = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 20, 16),
        new THREE.MeshBasicMaterial({ color: 0x00d4ff })
      );
      e.position.set(x, 0.08, 1.05);
      e.scale.z = 0.5;
      head.add(e);
      eyes.push(e);
    });

    // Smile
    var sm = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.04, 8, 24, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xff4f9a })
    );
    sm.rotation.z = Math.PI;
    sm.position.set(0, -0.2, 1.07);
    head.add(sm);

    // Antenna
    var ant = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), W);
    ant.position.y = 1.15;
    head.add(ant);

    var tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xff4f9a })
    );
    tip.position.y = 1.5;
    head.add(tip);

    // Ears
    [-1.25, 1.25].forEach(function (x) {
      var ear = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 20), P);
      ear.rotation.z = Math.PI / 2;
      ear.position.x = x;
      head.add(ear);
    });

    bot.add(head);

    // Arms
    function arm(s) {
      var g = new THREE.Group();
      g.position.set(s * 1.15, 0.5, 0);
      var a = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.1, 16), W);
      a.position.y = -0.55;
      g.add(a);
      var h = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), P);
      h.position.y = -1.15;
      g.add(h);
      bot.add(g);
      return g;
    }
    var aL = arm(-1),
      aR = arm(1);

    // Legs
    [-0.45, 0.45].forEach(function (x) {
      var l = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 16), W);
      l.position.set(x, -1.4, 0);
      bot.add(l);
      var f = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.8), P);
      f.position.set(x, -1.75, 0.1);
      bot.add(f);
    });

    // Floating code symbols
    var syms = [],
      tx = ["</>", "{ }", ";", "( )", "[ ]", "=>", "404", "if"];
    tx.forEach(function (t, i) {
      var c = document.createElement("canvas");
      c.width = c.height = 128;
      var x = c.getContext("2d");
      x.fillStyle = "rgba(124,92,255,.85)";
      x.beginPath();
      x.arc(64, 64, 60, 0, 7);
      x.fill();
      x.fillStyle = "#fff";
      x.font = "bold 44px monospace";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(t, 64, 66);
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
      s.scale.set(0.62, 0.62, 1);
      s.userData = { a: (i / tx.length) * 6.283, r: 2.8 + (i % 3) * 0.4, y: ((i % 4) - 1.5) * 1.1 };
      syms.push(s);
      bot.add(s);
    });

    sc.add(bot);

    // Ring
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(2, 0.03, 8, 80),
      new THREE.MeshBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.3 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -2.5;
    bot.add(ring);

    var mx = 0,
      my = 0,
      t = 0,
      sc1 = 1,
      tgt = { x: 0, y: 0, s: 1 };

    addEventListener("pointermove", function (e) {
      mx = (e.clientX / innerWidth) * 2 - 1;
      my = (e.clientY / innerHeight) * 2 - 1;
    });

    var wv = 0;
    wave = function () { wv = 1; };
    // Expose wave globally for mock test celebrations
    window._robotWave = wave;
    cv.style.pointerEvents = "none";

    function layout() {
      var w = innerWidth,
        wide = w > 820;
      var cur = window._currentTab || "home";
      if (cur === "home") {
        tgt.x = wide ? 3.3 : 0;
        tgt.y = wide ? -0.2 : 2.6;
        tgt.s = wide ? 1 : 0.62;
      } else {
        tgt.x = wide ? 5.4 : 2.6;
        tgt.y = wide ? -2.2 : -4.2;
        tgt.s = wide ? 0.5 : 0.28;
      }
    }

    function rs() {
      r.setSize(innerWidth, innerHeight, false);
      cam.aspect = innerWidth / innerHeight;
      cam.updateProjectionMatrix();
    }
    addEventListener("resize", rs);
    rs();

    var nextBlink = 2;
    (function loop() {
      t += 0.016;
      layout();

      bot.position.x += (tgt.x - bot.position.x) * 0.06;
      bot.position.y += (tgt.y + Math.sin(t * 2) * 0.18 - bot.position.y) * 0.08;
      sc1 += (tgt.s - sc1) * 0.06;
      bot.scale.setScalar(sc1);
      bot.rotation.y += (mx * 0.5 - bot.rotation.y) * 0.06;

      head.rotation.y += (mx * 0.55 - head.rotation.y) * 0.1;
      head.rotation.x += (my * 0.3 - head.rotation.x) * 0.1;

      aR.rotation.z = 2.5 + Math.sin(t * 7) * 0.35;
      aR.rotation.x = 0;
      aL.rotation.z = -0.15 + Math.sin(t * 2) * 0.06;

      tip.scale.setScalar(1 + Math.sin(t * 5) * 0.25);
      led.material.color.setHex(Math.sin(t * 3) > 0 ? 0x3ddc97 : 0x167a52);

      // Blink
      var bl = t > nextBlink && t < nextBlink + 0.15 ? 0.1 : 1;
      eyes.forEach(function (e) { e.scale.y = bl; });
      if (t > nextBlink + 0.2) nextBlink = t + 2 + Math.random() * 3;

      // Floating symbols
      syms.forEach(function (s) {
        var u = s.userData,
          a = u.a + t * 0.5;
        s.position.set(
          Math.cos(a) * u.r,
          u.y + Math.sin(t * 2 + u.a) * 0.2 + 0.3,
          Math.sin(a) * u.r * 0.6
        );
      });

      ring.rotation.z = t;

      var authLocked = document.body.classList.contains("auth-required");
      var cur = window._currentTab || "home";
      var op = (!authLocked && cur === "home") ? Math.max(0, 1 - scrollY / (innerHeight * 0.5)) : 0;
      cv.style.opacity = op;
      cv.style.display = op > 0.005 ? "block" : "none";
      cv.style.visibility = op > 0.005 ? "visible" : "hidden";
      if (op > 0.01) r.render(sc, cam);
      requestAnimationFrame(loop);
    })();
  } catch (e) {
    cv.style.display = "none";
  }
})();
