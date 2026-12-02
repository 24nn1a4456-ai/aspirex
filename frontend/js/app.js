/* ============================================
   ASPIREX – Master Application Logic
   Navigation, State, Course Detail, Roadmaps,
   Notes, Recordings, Practice, Mock Tests, AI Interview, Dashboard
   ============================================ */
(function () {
  "use strict";

  // ── Tab / Routing Configuration ───────────
  var tabs = [
    "home",
    "courses",
    "course-detail",
    "roadmaps",
    "roadmap-detail",
    "notes",
    "recordings",
    "practice",
    "mocktests",
    "mockinterview",
    "dashboard"
  ];
  var cur = "home";
  window._currentTab = cur;

  // ── Helper Utilities ──────────────────────
  function $(id) { return document.getElementById(id); }
  function E(x) {
    return String(x == null ? "" : x).replace(/[\u0026\u003c\u003e\"']/g, function (c) {
      return "\u0026#" + c.charCodeAt(0) + ";";
    });
  }
  function toast(m) {
    var el = $("toast");
    if (!el) return;
    el.textContent = m;
    el.classList.add("on");
    setTimeout(function () { el.classList.remove("on"); }, 2800);
  }
  function readEnrollmentResponse(response) {
    var contentType = (response.headers.get("content-type") || "").toLowerCase();
    var isJson = contentType.indexOf("application/json") >= 0 || contentType.indexOf("+json") >= 0;
    if (!response.ok) {
      if (!isJson) {
        return response.text().then(function () {
          throw new Error("Enrollment request failed (HTTP " + response.status + ").");
        });
      }
      return response.json().then(function (data) {
        throw new Error((data && data.error) || "Enrollment request failed (HTTP " + response.status + ").");
      });
    }
    if (!isJson) {
      return response.text().then(function () {
        throw new Error("The enrollment service returned an unexpected response. Please try again later.");
      });
    }
    return response.json();
  }

  // ── External links ────────────────────────
  document.querySelectorAll("[data-l]").forEach(function (a) {
    if (DATA.CFG && DATA.CFG[a.dataset.l]) a.href = DATA.CFG[a.dataset.l];
  });

  // ── Persistent Application State (Per-Student Isolated) ──
  var S = {
    user: null,
    enrolled: [],
    scores: {},
    solved: {},
    roadmapProgress: {},
    interviews: [],
    testHistory: []
  };

  var aiBackendStatus = { checked: false, aiConfigured: false, model: null };

  // authReady: true once the initial /api/auth/me check has completed.
  // The route guard only blocks AFTER we know whether the user is logged in.
  var authReady = false;

  function getUserStorageKey(user) {
    return user && user.id ? "cc_u_" + user.id : "cc_guest";
  }

  function loadLocalForUser(user) {
    S.enrolled = [];
    S.scores = {};
    S.solved = {};
    S.roadmapProgress = {};
    S.testHistory = [];

    try {
      var raw = localStorage.getItem(getUserStorageKey(user));
      if (raw) {
        var parsed = JSON.parse(raw);
        S.enrolled = Array.isArray(parsed.enrolled) ? parsed.enrolled : [];
        S.scores = parsed.scores || {};
        S.solved = parsed.solved || {};
        S.roadmapProgress = parsed.roadmapProgress || {};
        S.testHistory = Array.isArray(parsed.testHistory) ? parsed.testHistory : [];
      }
    } catch (e) { }
  }

  function resetStateToGuest() {
    S.user = null;
    document.body.classList.add("auth-required");
    S.enrolled = [];
    S.scores = {};
    S.solved = {};
    S.roadmapProgress = {};
    S.interviews = [];
    S.testHistory = [];
    loadLocalForUser(null);
  }

  loadLocalForUser(null);

  function save() {
    try {
      var payload = {
        enrolled: S.enrolled || [],
        scores: S.scores || {},
        solved: S.solved || {},
        roadmapProgress: S.roadmapProgress || {},
        testHistory: S.testHistory || []
      };
      localStorage.setItem(getUserStorageKey(S.user), JSON.stringify(payload));
    } catch (e) { }

    if (S.user && S.user.id) {
      fetch("/api/student/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          solved: S.solved || {},
          testHistory: S.testHistory || [],
          roadmapProgress: S.roadmapProgress || {}
        })
      })
        .then(function (response) {
          return response.json().then(function (data) {
            if (!response.ok || !data || !data.success) {
              toast((data && data.error) || "Unable to save your progress to the server.");
            }
          }, function () {
            toast("The server returned an invalid response while saving your progress.");
          });
        })
        .catch(function () {
          toast("Unable to save your progress to the server. Check your connection and try again.");
        });
    }
  }

  function applyAuthSession(data) {
    if (data && data.user) {
      S.user = data.user;
      document.body.classList.remove("auth-required");
      loadLocalForUser(S.user);
      if (data.state) {
        if (Array.isArray(data.state.enrolled) && data.state.enrolled.length) S.enrolled = data.state.enrolled;
        if (data.state.solved && Object.keys(data.state.solved).length) S.solved = data.state.solved;
        if (Array.isArray(data.state.testHistory) && data.state.testHistory.length) S.testHistory = data.state.testHistory;
        if (data.state.roadmapProgress && typeof data.state.roadmapProgress === "object") {
          S.roadmapProgress = data.state.roadmapProgress;
        }
      }
      S.interviews = Array.isArray(data.interviews) ? data.interviews : [];
    } else {
      resetStateToGuest();
    }
    navb();
  }

  function fetchAuthAndAiStatus() {
    var pAuth = fetch("/api/auth/me")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        applyAuthSession(d);
      })
      .catch(function () {
        applyAuthSession(null);
      })
      .finally(function () {
        authReady = true;
        show(); // Single entry point: render correct tab now that auth is known
      });

    var pAi = fetch("/api/ai/status")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        aiBackendStatus = {
          checked: true,
          aiConfigured: Boolean(d && d.aiConfigured),
          model: (d && d.model) || null
        };
        if (cur === "mockinterview") renderInterviewStatusBanner();
      })
      .catch(function () {
        aiBackendStatus.checked = true;
      });

    return Promise.all([pAuth, pAi]);
  }

  function verifyAuthSession() {
    if (!authReady || !S.user) return;
    fetch("/api/auth/me")
      .then(function (response) {
        if (!response.ok) throw new Error("Session validation failed (HTTP " + response.status + ").");
        return response.json();
      })
      .then(function (data) {
        if (!data || !data.authenticated || !data.user) {
          resetStateToGuest();
          navb();
          history.replaceState(null, "", location.pathname + "#home");
          show();
        }
      })
      .catch(function (error) {
        console.error("Could not verify the student session:", error);
      });
  }

  setInterval(verifyAuthSession, 60000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) verifyAuthSession();
  });

  // ── Header Navigation State ───────────────
  function navb() {
    var b = $("lg");
    if (!b) return;
    if (S.user) {
      b.textContent = "👤 " + S.user.name.split(" ")[0];
      b.onclick = function () { location.hash = "dashboard"; };
    } else {
      b.textContent = "Login";
      b.onclick = function () { location.hash = "home"; };
    }
  }

  // ── Pill Filter Helper ────────────────────
  function pills(id, items, cb, activeItem) {
    var el = $(id);
    if (!el) return;
    el.innerHTML = "";
    items.forEach(function (k, i) {
      var b = document.createElement("button");
      b.textContent = k;
      if ((activeItem && k === activeItem) || (!activeItem && i === 0)) {
        b.classList.add("on");
      }
      b.onclick = function () {
        [].forEach.call(el.children, function (x) { x.classList.remove("on"); });
        b.classList.add("on");
        cb(k);
      };
      el.appendChild(b);
    });
    // Trigger initial callback
    var initActive = el.querySelector(".on") || el.firstChild;
    if (initActive) cb(initActive.textContent);
  }

  // ── Card Tilt Effect ──────────────────────
  function addTilt() {
    document.querySelectorAll(".card").forEach(function (c) {
      c.addEventListener("pointermove", function (e) {
        var b = c.getBoundingClientRect(),
          x = (e.clientX - b.left) / b.width - 0.5,
          y = (e.clientY - b.top) / b.height - 0.5;
        c.style.transform = "rotateY(" + x * 7 + "deg) rotateX(" + -y * 7 + "deg) translateY(-5px)";
      });
      c.addEventListener("pointerleave", function () { c.style.transform = ""; });
    });
  }

  // ── Scroll Animation Observer ─────────────
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) entry.target.classList.add("visible");
    });
  }, { threshold: 0.1 });

  function observeAll() {
    document.querySelectorAll(".fade-up").forEach(function (el) { observer.observe(el); });
  }

  // ── Protected Routes (require login) ─────
  var PROTECTED_TABS = {
    "home": true,
    "courses": true,
    "course-detail": true,
    "roadmaps": true,
    "roadmap-detail": true,
    "notes": true,
    "recordings": true,
    "practice": true,
    "mocktests": true,
    "mockinterview": true,
    "dashboard": true
  };

  // ── Dedicated Authentication Page ────────
  function showAuthGate() {
    var overlay = $("auth-gate-overlay");
    var cardSlot = $("auth-gate-card-slot");
    if (!overlay || !cardSlot) return;

    var resetToken = new URLSearchParams(location.search).get("reset");
    if (resetToken) document.body.classList.add("auth-required");
    var titleEl = $("auth-gate-title");
    var subEl = $("auth-gate-subtitle");
    if (titleEl) titleEl.textContent = resetToken ? "Choose a new password" : "Welcome to ASPIREX";
    if (subEl) {
      subEl.textContent = resetToken
        ? "Set a new password to securely access your student account."
        : "Sign in or create your free student account to continue.";
    }
    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden", "false");
    renderAuthCard(cardSlot, {
      isPage: true,
      initialMode: resetToken ? "reset" : "login",
      resetToken: resetToken,
      onSuccess: function () {
        overlay.classList.add("hidden");
        history.replaceState(null, "", location.pathname + "#home");
        show();
      }
    });
  }

  // ── Single-Page Application Router ────────
  function show() {
    var rawHash = (location.hash || "#home").slice(1);
    var parts = rawHash.split("?");
    var route = parts[0];
    var queryStr = parts[1] || "";
    var query = {};
    if (queryStr) {
      queryStr.split("\u0026").forEach(function (param) {
        var kv = param.split("=");
        query[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || "");
      });
    }

    cur = tabs.indexOf(route) < 0 ? "home" : route;
    window._currentTab = cur;

    if (new URLSearchParams(location.search).get("reset") && authReady) {
      showAuthGate();
      scrollTo(0, 0);
      return;
    }

    var navMap = {
      "course-detail": "courses",
      "roadmap-detail": "roadmaps"
    };
    var activeNav = navMap[cur] || cur;
    document.querySelectorAll("#nav a").forEach(function (a) {
      var href = a.getAttribute("href");
      a.classList.toggle("on", href === "#" + activeNav);
    });

    // Wait for initial auth check before rendering or gating protected tabs
    if (PROTECTED_TABS[cur] && !authReady) {
      return;
    }

    // ── Route Guard: never render protected content without a session ──
    if (PROTECTED_TABS[cur] && !S.user && authReady) {
      showAuthGate();
      scrollTo(0, 0);
      return;
    }

    // Hide auth gate overlay when viewing public tab or authenticated
    var overlay = $("auth-gate-overlay");
    if (overlay) {
      overlay.classList.add("hidden");
      overlay.setAttribute("aria-hidden", "true");
    }

    // Toggle active section
    tabs.forEach(function (t) {
      var el = $("t-" + t);
      if (el) el.classList.toggle("on", t === cur);
    });

    scrollTo(0, 0);

    if (cur !== "mockinterview") {
      if (typeof stopSpeechAndMic === "function") stopSpeechAndMic();
      if (typeof interviewTimerInterval !== "undefined" && interviewTimerInterval) {
        clearInterval(interviewTimerInterval);
        interviewTimerInterval = null;
      }
    }

    // Route-specific dispatchers
    if (cur === "courses") {
      renderCourses();
    } else if (cur === "course-detail") {
      renderCourseDetail(query.id);
      if (query.enroll === "1") {
        var scannedCourse = DATA.COURSES_DETAILED.find(function (course) {
          return course.id === query.id;
        });
        if (scannedCourse) completeCourseEnrollment(scannedCourse);
      }
    } else if (cur === "roadmaps") {
      renderRoadmapsCatalog();
    } else if (cur === "roadmap-detail") {
      renderRoadmapDetail(query.id);
    } else if (cur === "notes") {
      initNotes();
    } else if (cur === "recordings") {
      initRecordings();
    } else if (cur === "practice") {
      initPractice();
    } else if (cur === "mocktests") {
      initMockTests();
    } else if (cur === "mockinterview") {
      initInterviews();
    } else if (cur === "dashboard") {
      dash();
    }

    setTimeout(observeAll, 60);
  }

  addEventListener("hashchange", show);

  // ═══════════════════════════════════════════
  // 1. COURSES CATALOG & DETAIL VIEW
  // ═══════════════════════════════════════════
  var courseSearchQuery = "";
  var courseSelectedCategory = "All";
  var enrollmentQrModal = $("enrollment-qr-modal");
  var enrollmentQrPreviousFocus = null;

  function closeEnrollmentQr() {
    if (!enrollmentQrModal) return;
    enrollmentQrModal.classList.remove("is-open");
    enrollmentQrModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("enrollment-modal-open");
    if (enrollmentQrPreviousFocus && enrollmentQrPreviousFocus.isConnected) {
      enrollmentQrPreviousFocus.focus();
    }
  }

  if (enrollmentQrModal) {
    enrollmentQrModal.addEventListener("click", function (event) {
      if (event.target === enrollmentQrModal || event.target.id === "enrollment-qr-close") {
        closeEnrollmentQr();
      }
    });
    document.addEventListener("keydown", function (event) {
      if (!enrollmentQrModal.classList.contains("is-open")) return;
      if (event.key === "Escape") {
        closeEnrollmentQr();
      } else if (event.key === "Tab") {
        event.preventDefault();
        $("enrollment-qr-close").focus();
      }
    });
  }

  function openEnrollmentQr(course) {
    if (!S.user) {
      toast("Please sign in first to enroll in courses");
      location.hash = "course-detail?id=" + encodeURIComponent(course.id);
      return;
    }
    if (!enrollmentQrModal) {
      toast("The enrollment QR dialog is unavailable. Please refresh and try again.");
      return;
    }

    var title = $("enrollment-qr-course");
    var image = $("enrollment-qr-image");
    var frame = $("enrollment-qr-frame");
    var status = $("enrollment-qr-status");
    var closeButton = $("enrollment-qr-close");
    title.textContent = course.title;
    frame.hidden = false;
    image.hidden = false;
    status.textContent = "";
    status.classList.remove("error");
    image.onload = function () {
      status.textContent = "";
      status.classList.remove("error");
    };
    image.onerror = function () {
      image.hidden = true;
      frame.hidden = true;
      status.textContent = "The QR code image could not be displayed. Please close this dialog and try again.";
      status.classList.add("error");
    };
    enrollmentQrPreviousFocus = document.activeElement;
    enrollmentQrModal.classList.add("is-open");
    enrollmentQrModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("enrollment-modal-open");
    closeButton.focus();
    if (image.complete) {
      if (image.naturalWidth) image.onload();
      else image.onerror();
    }
  }

  function completeCourseEnrollment(course) {
    if (!S.user || !course) return;
    fetch("/api/student/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: course.id })
    })
      .then(readEnrollmentResponse)
      .then(function (data) {
        if (!data.success) {
          throw new Error(data.error || "Unable to complete enrollment.");
        }
        if (data.courseId !== course.id) {
          throw new Error("The enrollment response did not match the selected course.");
        }
        return data;
      })
      .then(function (data) {
        if (S.enrolled.indexOf(course.id) < 0) S.enrolled.push(course.id);
        save();
        if (data.alreadyEnrolled) {
          toast("You are already enrolled in " + course.title);
        } else {
          toast("Enrollment Successful! You are enrolled in " + course.title);
        }
        if (cur === "courses") renderFilteredCourseCards();
        if (cur === "course-detail") renderCourseDetail(course.id);
      })
      .catch(function (error) {
        toast(error.message || "Enrollment failed. Please try again.");
      });
  }

  function getCourseCategories() {
    var cats = ["All"];
    DATA.COURSES_DETAILED.forEach(function (c) {
      if (cats.indexOf(c.category) < 0) cats.push(c.category);
    });
    return cats;
  }

  function renderCourses() {
    var grid = $("cg");
    if (!grid) return;

    var filterInput = $("course-search-input");
    if (filterInput && !filterInput._initialized) {
      filterInput._initialized = true;
      filterInput.addEventListener("input", function (e) {
        courseSearchQuery = e.target.value.toLowerCase().trim();
        renderFilteredCourseCards();
      });
    }

    var pillsBox = $("course-category-pills");
    if (pillsBox && !pillsBox._initialized) {
      pillsBox._initialized = true;
      pills("course-category-pills", getCourseCategories(), function (cat) {
        courseSelectedCategory = cat;
        renderFilteredCourseCards();
      });
    } else {
      renderFilteredCourseCards();
    }
  }

  function renderFilteredCourseCards() {
    var grid = $("cg");
    if (!grid) return;
    grid.innerHTML = "";

    var filtered = DATA.COURSES_DETAILED.filter(function (c) {
      var matchesCategory = (courseSelectedCategory === "All" || c.category === courseSelectedCategory);
      var matchesSearch = true;
      if (courseSearchQuery) {
        var hay = (c.title + " " + c.shortDesc + " " + c.category + " " + (c.tech || []).join(" ")).toLowerCase();
        matchesSearch = hay.indexOf(courseSearchQuery) >= 0;
      }
      return matchesCategory && matchesSearch;
    });

    if (filtered.length === 0) {
      grid.innerHTML =
        '<div class="card" style="grid-column: 1 / -1; text-align:center; padding: 40px 20px;">' +
        '<h3>No matching courses found</h3>' +
        '<p style="color:var(--mut);margin-top:6px">Try a different search keyword or category filter.</p>' +
        '</div>';
      return;
    }

    filtered.forEach(function (c) {
      var d = document.createElement("div");
      d.className = "card course-card fade-up";
      var isEnrolled = S.enrolled.indexOf(c.title) >= 0 || S.enrolled.indexOf(c.id) >= 0;
      var techBadges = (c.tech || []).slice(0, 4).map(function (t) {
        return '<span class="tech-tag">' + E(t) + '</span>';
      }).join("");

      d.innerHTML =
        '<div class="course-visual-banner" style="background:' + (c.bannerBg || 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)') + ';">' +
        '<span class="course-banner-title">' + E(c.title) + '</span>' +
        '</div>' +
        '<div class="course-card-body" style="padding:18px 20px 8px">' +
        '<h3 style="margin:0;font-size:1.08rem;font-weight:700">' + E(c.title) + '</h3>' +
        '</div>' +
        '<div class="card-actions" style="padding:12px 20px 20px">' +
        '<a class="btn lb" href="#course-detail?id=' + encodeURIComponent(c.id) + '">View Details ↗</a>' +
        '<button class="btn' + (isEnrolled ? " g" : "") + '" id="enroll-' + c.id + '">' +
        (isEnrolled ? "Enrolled ✓" : "Enroll Now") +
        '</button>' +
        '</div>';

      d.querySelector('#enroll-' + c.id).onclick = function () { openEnrollmentQr(c); };
      grid.appendChild(d);
    });

    addTilt();
    observeAll();
  }

  // ── Render Dedicated Course Detail View ──
  function renderCourseDetail(courseId) {
    var container = $("course-detail-container");
    if (!container) return;

    var course = DATA.COURSES_DETAILED.find(function (c) {
      return c.id === courseId || c.title === courseId;
    });

    if (!course) {
      container.innerHTML =
        '<div class="breadcrumb-nav"><a href="#courses">← Back to Course Catalog</a></div>' +
        '<div class="card" style="text-align:center;padding:50px 20px">' +
        '<h3>Course Not Found</h3>' +
        '<p style="color:var(--mut);margin:10px 0 20px">The course you requested does not exist or may have been renamed.</p>' +
        '<a class="btn" href="#courses">Explore All Courses</a>' +
        '</div>';
      return;
    }

    var isEnrolled = S.enrolled.indexOf(course.title) >= 0 || S.enrolled.indexOf(course.id) >= 0;

    // Build outcomes HTML
    var outcomesHtml = (course.learnOutcomes || []).map(function (o) {
      return '<div class="outcome-item"><span class="outcome-icon">✓</span><span>' + E(o) + '</span></div>';
    }).join("");

    // Build prerequisites HTML
    var prereqHtml = (course.prerequisites || []).map(function (p) {
      return '<li>' + E(p) + '</li>';
    }).join("");

    // Build skills chips
    var skillsHtml = (course.skills || course.tech || []).map(function (s) {
      return '<span class="tech-tag" style="font-size:0.85rem;padding:5px 12px">' + E(s) + '</span>';
    }).join("");

    // Build curriculum accordion
    var curriculumHtml = (course.curriculum || []).map(function (m, idx) {
      var lessonsHtml = m.lessons.map(function (lesson, lIdx) {
        return '<div class="lesson-item"><span class="lesson-num">' + (idx + 1) + '.' + (lIdx + 1) + '</span><span>' + E(lesson) + '</span></div>';
      }).join("");

      return (
        '<details class="curriculum-module"' + (idx === 0 ? ' open' : '') + '>' +
        '<summary>' +
        '<span><b>' + E(m.module) + '</b></span>' +
        '</summary>' +
        '<div class="module-lessons">' + lessonsHtml + '</div>' +
        '</details>'
      );
    }).join("");

    // Build related courses
    var related = DATA.COURSES_DETAILED.filter(function (rc) {
      return rc.id !== course.id && rc.category === course.category;
    }).slice(0, 2);

    var relatedHtml = related.map(function (rc) {
      return (
        '<div class="card" style="padding:18px">' +
        '<div class="ic" style="font-size:1.6rem">' + rc.icon + '</div>' +
        '<h4 style="margin:8px 0 4px;font-size:1.05rem">' + E(rc.title) + '</h4>' +
        '<small style="color:var(--mut)">' + E(rc.duration) + ' · ' + E(rc.level) + '</small>' +
        '<div style="margin-top:12px">' +
        '<a class="btn lb" style="font-size:0.82rem;padding:6px 14px" href="#course-detail?id=' + encodeURIComponent(rc.id) + '">View Details ↗</a>' +
        '</div>' +
        '</div>'
      );
    }).join("");

    container.innerHTML =
      // Breadcrumb Navigation
      '<div class="breadcrumb-nav">' +
      '<a href="#home">Home</a>' +
      '<span class="breadcrumb-sep">/</span>' +
      '<a href="#courses">Courses</a>' +
      '<span class="breadcrumb-sep">/</span>' +
      '<span>' + E(course.title) + '</span>' +
      '</div>' +

      // Hero Banner Card
      '<div class="course-detail-hero" style="background-image:' + (course.bannerGradient || "none") + '">' +
      '<div class="badge-row">' +
      '<span class="chip">' + E(course.category) + '</span>' +
      '<span class="badge">' + E(course.category || "Course") + '</span>' +
      '<span class="tech-tag" style="background:var(--card)">📶 ' + E(course.level) + '</span>' +
      '</div>' +
      '<h1>' + course.icon + ' ' + E(course.title) + '</h1>' +
      '<p class="desc-lead">' + E(course.fullDesc || course.shortDesc) + '</p>' +

      '<div class="hero-stats">' +
      '<div class="hero-stat-item"><small>Course Duration</small><b>' + E(course.duration) + '</b></div>' +
      '<div class="hero-stat-item"><small>Learning Format</small><b>Live Interactive Online</b></div>' +
      '<div class="hero-stat-item"><small>Skill Level</small><b>' + E(course.level) + '</b></div>' +
      '<div class="hero-stat-item"><small>Projects</small><b>Project Ideas &amp; Guidance</b></div>' +
      '</div>' +

      '<div class="row" style="margin-top:20px">' +
      '<button class="btn' + (isEnrolled ? " g" : "") + '" id="detail-enroll-btn" style="padding:14px 34px;font-size:1.05rem">' +
      (isEnrolled ? "Enrolled in Course ✓" : "Enroll in this Course 🚀") +
      '</button>' +
      '<a class="btn lb" href="https://chat.whatsapp.com/DncgRApLn1UIwHssRMZnFK" target="_blank" rel="noopener noreferrer">' +
      '💬 Join Course WhatsApp Group' +
      '</a>' +
      '</div>' +
      '</div>' +

      // Split Content Layout
      '<div class="detail-split-grid">' +
      // Left Column (Core Curriculum & Outcomes)
      '<div>' +
      '<div class="card" style="margin-bottom:28px">' +
      '<h3>What You Will Learn 🎯</h3>' +
      '<p style="color:var(--mut);margin-top:4px">Concrete skills and competencies you will develop through hands-on practice.</p>' +
      '<div class="outcomes-grid">' + outcomesHtml + '</div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:28px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">' +
      '<div>' +
      '<h3>Comprehensive Curriculum 📑</h3>' +
      '<p style="color:var(--mut);margin-top:2px">Structured modules designed from basics to real-world production level.</p>' +
      '</div>' +
      '<small style="color:var(--b);font-weight:600">' + (course.curriculum || []).length + ' In-depth Modules</small>' +
      '</div>' +
      '<div class="curriculum-accordion">' + curriculumHtml + '</div>' +
      '</div>' +
      '</div>' +

      // Right Column (Prerequisites, Tools, Related)
      '<div>' +
      '<div class="card" style="margin-bottom:24px">' +
      '<h3>Technologies &amp; Tools 🛠️</h3>' +
      '<div class="course-card" style="margin-top:14px"><div class="tech-tags">' + skillsHtml + '</div></div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:24px">' +
      '<h3>Prerequisites &amp; Requirements 📋</h3>' +
      '<ul class="prereq-list">' + prereqHtml + '</ul>' +
      '</div>' +

      (related.length ?
        '<div class="card" style="margin-bottom:24px">' +
        '<h3>Related Courses</h3>' +
        '<div style="display:flex;flex-direction:column;gap:12px;margin-top:14px">' + relatedHtml + '</div>' +
        '</div>' : '') +

      '<div class="card comm">' +
      '<h4>Need Advice or Doubts?</h4>' +
      '<p style="font-size:0.9rem;margin:8px 0 14px">Speak directly with mentors and peers in our WhatsApp Community.</p>' +
      '<a class="btn" href="https://chat.whatsapp.com/DncgRApLn1UIwHssRMZnFK" target="_blank" rel="noopener noreferrer" style="font-size:0.88rem;padding:8px 16px">' +
      '💬 Join Community' +
      '</a>' +
      '</div>' +
      '</div>' +
      '</div>';

    var enrollBtn = $("detail-enroll-btn");
    if (enrollBtn) {
      enrollBtn.onclick = function () { openEnrollmentQr(course); };
    }

    addTilt();
    observeAll();
  }

  // ═══════════════════════════════════════════
  // 2. ROADMAPS CATALOG & CANDY CRUSH LEVEL SYSTEM
  // ═══════════════════════════════════════════
  function getRoadmapProgress(roadmapKey) {
    if (!S.roadmapProgress || typeof S.roadmapProgress !== "object") S.roadmapProgress = {};
    if (!S.roadmapProgress[roadmapKey]) {
      S.roadmapProgress[roadmapKey] = {
        unlockedLevel: 1,
        currentLevel: 1,
        completedLevels: [],
        levelScores: {},
        levelStars: {},
        completedTopics: {},
        completedProjects: {},
        recommendedNext: {}
      };
    }
    return S.roadmapProgress[roadmapKey];
  }

  function getLevelMeta(roadmapKey, idx) {
    var stage = (DATA.ROADMAPS[roadmapKey] && DATA.ROADMAPS[roadmapKey].stages[idx]) || {};
    var extra = (DATA.ROADMAP_LEVELS && DATA.ROADMAP_LEVELS[roadmapKey] && DATA.ROADMAP_LEVELS[roadmapKey][idx]) || {};
    return {
      level: idx + 1,
      title: stage.title || ("Level " + (idx + 1)),
      timeframe: stage.timeframe || "",
      desc: stage.desc || "",
      icon: extra.icon || "📘",
      difficulty: extra.difficulty || "Intermediate",
      estimatedTime: extra.estimatedTime || stage.timeframe || "30-40 Hours",
      skillsGained: extra.skillsGained || (DATA.ROADMAPS[roadmapKey] ? DATA.ROADMAPS[roadmapKey].skills.slice(0, 4) : []),
      expectedOutcome: extra.expectedOutcome || stage.desc || "",
      whatToLearn: extra.whatToLearn || stage.topics || [],
      learningOrder: extra.learningOrder || (stage.topics || []).map(function (t, i) { return (i + 1) + ". " + t; }),
      resourceLinks: extra.resourceLinks || [{ type: "Notes", title: stage.resources || "ASPIREX Study Resources", url: "#notes" }],
      practiceSuggestions: extra.practiceSuggestions || [{ type: "Coding", title: "Topic Practice Drills", desc: "Practice problems aligned with " + (stage.title || "this level") + "." }],
      miniProjects: extra.miniProjects || [{ title: (stage.title || "Stage") + " Mini Project", desc: "Build a practical project applying this level's core skills.", deliverables: "Working code + README" }],
      assessment: extra.assessment || []
    };
  }

  function renderRoadmapsCatalog() {
    var grid = $("roadmap-catalog-grid");
    if (!grid) return;
    grid.innerHTML = "";

    var pillsBox = $("rp");
    if (pillsBox && !pillsBox._initialized) {
      pillsBox._initialized = true;
      var keys = Object.keys(DATA.ROADMAPS);
      pills("rp", ["All Roadmaps"].concat(keys), function (selected) {
        renderFilteredRoadmaps(selected);
      });
    } else {
      renderFilteredRoadmaps("All Roadmaps");
    }
  }

  function renderFilteredRoadmaps(filterKey) {
    var grid = $("roadmap-catalog-grid");
    if (!grid) return;
    grid.innerHTML = "";

    var keys = Object.keys(DATA.ROADMAPS);
    if (filterKey !== "All Roadmaps") {
      keys = keys.filter(function (k) { return k === filterKey; });
    }

    keys.forEach(function (k) {
      var r = DATA.ROADMAPS[k];
      var rp = getRoadmapProgress(k);
      var totalLvls = (r.stages || []).length;
      var doneCount = (rp.completedLevels || []).length;
      var pct = totalLvls ? Math.round((doneCount / totalLvls) * 100) : 0;
      var totalStars = Object.keys(rp.levelStars || {}).reduce(function (sum, lk) {
        return sum + (Number(rp.levelStars[lk]) || 0);
      }, 0);

      var d = document.createElement("div");
      d.className = "card roadmap-card fade-up";

      var skillsBadges = (r.skills || []).slice(0, 5).map(function (s) {
        return '<span class="tech-tag">' + E(s) + '</span>';
      }).join("");

      var rmImg = (function (key) {
        var t = String(key || '').toLowerCase();
        if (t.indexOf('ai') >= 0 || t.indexOf('data') >= 0) {
          return 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80';
        }
        if (t.indexOf('java') >= 0 || t.indexOf('backend') >= 0) {
          return 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80';
        }
        if (t.indexOf('python') >= 0) {
          return 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80';
        }
        return 'https://images.unsplash.com/photo-1504639725590-34d0984388bd?auto=format&fit=crop&w=800&q=80';
      })(k);

      d.innerHTML =
        '<div>' +
        '<img class="course-thumb" src="' + rmImg + '" alt="' + E(k) + '" loading="lazy">' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
        '<span class="tech-tag" style="color:var(--b);border-color:var(--b)">Progress: ' + totalStars + ' / ' + (totalLvls * 3) + '</span>' +
        '</div>' +
        '<h3 style="margin-top:12px">' + E(k) + '</h3>' +
        '<div class="meta" style="margin:8px 0">' +
        '<span>⏱ ' + E(r.duration || "6-12 Months") + '</span>' +
        '<span>📶 ' + E(r.level || "Beginner to Pro") + '</span>' +
        '<span>🎮 ' + totalLvls + ' Levels</span>' +
        '</div>' +
        '<p style="color:var(--mut);font-size:0.92rem;line-height:1.55">' + E(r.desc) + '</p>' +
        '<div class="skill-chips">' + skillsBadges + '</div>' +
        '<div style="margin:10px 0 14px">' +
        '<div style="display:flex;justify-content:space-between;font-size:0.8rem;color:var(--mut);margin-bottom:4px">' +
        '<span>Level ' + Math.min(totalLvls, rp.unlockedLevel || 1) + ' of ' + totalLvls + ' Unlocked</span>' +
        '<b>' + pct + '%</b>' +
        '</div>' +
        '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
        '</div>' +
        '</div>' +
        '<div style="margin-top:8px">' +
        '<a class="btn" style="width:100%;text-align:center" href="#roadmap-detail?id=' + encodeURIComponent(k) + '">' +
        (doneCount > 0 ? "Continue Level Map 🗺️" : "Open Level Map 🗺️") +
        '</a>' +
        '</div>';

      grid.appendChild(d);
    });

    addTilt();
    observeAll();
  }

  function drawRoadmapMapPath() {
    var canvas = $("cc-map-canvas");
    var svg = $("cc-map-svg");
    if (!canvas || !svg) return;
    var nodes = canvas.querySelectorAll(".cc-level-node");
    if (nodes.length < 2) {
      svg.innerHTML = "";
      return;
    }

    var cRect = canvas.getBoundingClientRect();
    var w = Math.max(1, canvas.scrollWidth);
    var h = Math.max(1, canvas.scrollHeight);
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("width", w);
    svg.setAttribute("height", h);

    var pts = [];
    nodes.forEach(function (node) {
      var r = node.getBoundingClientRect();
      pts.push({
        x: (r.left - cRect.left) + r.width / 2,
        y: (r.top - cRect.top) + r.height / 2,
        completed: node.classList.contains("is-completed")
      });
    });

    var pathsHtml = "";
    for (var i = 0; i < pts.length - 1; i++) {
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var midY = (p1.y + p2.y) / 2;
      var d = "M " + p1.x + " " + p1.y + " C " + p1.x + " " + midY + ", " + p2.x + " " + midY + ", " + p2.x + " " + p2.y;
      var stroke = p1.completed ? "#22c55e" : "rgba(124, 92, 255, 0.45)";
      var dash = p1.completed ? "" : ' stroke-dasharray="10 8"';
      pathsHtml += '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="6" stroke-linecap="round"' + dash + ' />';
    }
    svg.innerHTML = pathsHtml;
  }

  // ── Render Candy Crush-Style Level Map for a Roadmap ──
  function renderRoadmapDetail(roadmapKey) {
    var container = $("roadmap-detail-container");
    if (!container) return;

    var roadmap = DATA.ROADMAPS[roadmapKey];
    if (!roadmap) {
      container.innerHTML =
        '<div class="breadcrumb-nav"><a href="#roadmaps">← Back to Roadmaps Catalog</a></div>' +
        '<div class="card" style="text-align:center;padding:50px 20px">' +
        '<h3>Roadmap Not Found</h3>' +
        '<p style="color:var(--mut);margin:10px 0 20px">The roadmap path you requested does not exist.</p>' +
        '<a class="btn" href="#roadmaps">Browse All Roadmaps</a>' +
        '</div>';
      return;
    }

    var stages = roadmap.stages || [];
    var rp = getRoadmapProgress(roadmapKey);
    var unlockedLevel = rp.unlockedLevel || 1;
    var completedLevels = rp.completedLevels || [];
    var pct = stages.length ? Math.round((completedLevels.length / stages.length) * 100) : 0;
    var totalStars = Object.keys(rp.levelStars || {}).reduce(function (sum, lk) {
      return sum + (Number(rp.levelStars[lk]) || 0);
    }, 0);

    var zigzagPattern = ["pos-left", "pos-center-right", "pos-right", "pos-center-left"];

    var levelsHtml = stages.map(function (stage, idx) {
      var lvl = idx + 1;
      var meta = getLevelMeta(roadmapKey, idx);
      var isCompleted = completedLevels.indexOf(lvl) >= 0;
      var isUnlocked = lvl <= unlockedLevel;
      var isCurrent = isUnlocked && !isCompleted && lvl === unlockedLevel;
      var stateClass = isCompleted ? "is-completed" : (isUnlocked ? "is-current" : "is-locked");
      var posClass = zigzagPattern[idx % zigzagPattern.length];
      var stars = Number((rp.levelStars && rp.levelStars[String(lvl)]) || 0);
      var bestScore = (rp.levelScores && rp.levelScores[String(lvl)]) ? rp.levelScores[String(lvl)] : 0;

      var badgeIcon = isCompleted ? "✓" : (isUnlocked ? "▶" : "🔒");
      var starsHtml = "";
      if (isCompleted) {
        for (var s = 1; s <= 3; s++) {
          starsHtml += s <= stars ? "★" : '<span class="star-empty">★</span>';
        }
      }

      return (
        '<div class="cc-level-row ' + posClass + '">' +
        '<div class="cc-level-node-wrap">' +
        '<div class="cc-level-node ' + stateClass + '" data-lvl="' + lvl + '" role="button" tabindex="0" aria-label="Level ' + lvl + ': ' + E(meta.title) + '">' +
        '<span class="cc-node-badge">' + badgeIcon + '</span>' +
        '<span class="cc-node-icon">' + meta.icon + '</span>' +
        '<span class="cc-node-num">LVL ' + lvl + '</span>' +
        '</div>' +
        (isCompleted ? '<div class="cc-node-stars">' + starsHtml + ' <small style="color:var(--ok);font-weight:700">(' + bestScore + '%)</small></div>' : '') +
        '<div class="cc-node-title">' + E(meta.title) + '</div>' +
        '<div class="cc-node-meta">' + E(meta.timeframe) + ' · ' + E(meta.difficulty) + '</div>' +
        (isCurrent ? '<div class="cc-node-cta">Start Learning ▶</div>' : (!isUnlocked ? '<div class="cc-node-meta" style="opacity:0.75">Complete Level ' + (lvl - 1) + ' to unlock</div>' : '<div class="cc-node-meta" style="color:var(--ok)">Completed · Revisit</div>')) +
        '</div>' +
        '</div>'
      );
    }).join("");

    container.innerHTML =
      '<div class="breadcrumb-nav">' +
      '<a href="#home">Home</a>' +
      '<span class="breadcrumb-sep">/</span>' +
      '<a href="#roadmaps">Roadmaps</a>' +
      '<span class="breadcrumb-sep">/</span>' +
      '<span>' + E(roadmapKey) + '</span>' +
      '</div>' +

      '<div class="card comm" style="margin-bottom:24px">' +
      '<div style="flex:1;min-width:260px">' +
      '<span class="chip">' + (roadmap.icon || "🗺️") + ' ' + E(roadmap.role || roadmapKey) + '</span>' +
      '<h2 style="margin-top:10px">' + E(roadmapKey) + ' · Interactive Level Map</h2>' +
      '<p class="lead" style="max-width:740px">' + E(roadmap.desc) + '</p>' +
      '<div style="margin-top:14px;max-width:520px">' +
      '<div style="display:flex;justify-content:space-between;font-size:0.86rem;margin-bottom:6px">' +
      '<b>' + completedLevels.length + ' / ' + stages.length + ' Levels Completed (' + pct + '%)</b>' +
      '<span style="color:var(--a);font-weight:700">Progress: ' + totalStars + ' / ' + (stages.length * 3) + '</span>' +
      '</div>' +
      '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
      '</div>' +
      '</div>' +
      '<div class="row">' +
      '<a class="btn lb" href="#roadmaps">← All Roadmaps</a>' +
      '</div>' +
      '</div>' +

      '<div class="cc-map-shell">' +
      '<div class="cc-map-legend">' +
      '<span class="cc-legend-item"><i class="cc-legend-dot completed"></i> Completed (Revisit anytime)</span>' +
      '<span class="cc-legend-item"><i class="cc-legend-dot current"></i> Current Unlocked</span>' +
      '<span class="cc-legend-item"><i class="cc-legend-dot locked"></i> Locked</span>' +
      '</div>' +
      '<div class="cc-map-canvas" id="cc-map-canvas">' +
      '<svg class="cc-map-svg" id="cc-map-svg"></svg>' +
      levelsHtml +
      '</div>' +
      '</div>';

    // Bind node clicks
    container.querySelectorAll(".cc-level-node").forEach(function (node) {
      var lvl = parseInt(node.getAttribute("data-lvl"), 10);
      function openOrWarn() {
        if (lvl > unlockedLevel) {
          toast("🔒 Level " + lvl + " is locked! Pass Level " + (lvl - 1) + " assessment (60%+) to unlock.");
          return;
        }
        renderRoadmapLevelDetail(roadmapKey, lvl);
      }
      node.onclick = openOrWarn;
      node.onkeydown = function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openOrWarn();
        }
      };
    });

    requestAnimationFrame(drawRoadmapMapPath);
    if (!window._ccMapResizeBound) {
      window._ccMapResizeBound = true;
      window.addEventListener("resize", function () {
        if (cur === "roadmap-detail") drawRoadmapMapPath();
      });
    }

    observeAll();
  }

  // ── Render Selected Level Details + AI Assistant + Assessment ──
  function renderRoadmapLevelDetail(roadmapKey, levelNum) {
    var container = $("roadmap-detail-container");
    if (!container) return;
    var roadmap = DATA.ROADMAPS[roadmapKey];
    if (!roadmap || !roadmap.stages || !roadmap.stages[levelNum - 1]) return;

    var rp = getRoadmapProgress(roadmapKey);
    var unlockedLevel = rp.unlockedLevel || 1;
    if (levelNum > unlockedLevel) {
      toast("🔒 Complete Level " + (levelNum - 1) + " first to unlock Level " + levelNum + ".");
      renderRoadmapDetail(roadmapKey);
      return;
    }

    var totalLevels = roadmap.stages.length;
    var meta = getLevelMeta(roadmapKey, levelNum - 1);
    var lvlKey = String(levelNum);
    var doneTopics = (rp.completedTopics && Array.isArray(rp.completedTopics[lvlKey])) ? rp.completedTopics[lvlKey] : [];
    var doneProjects = (rp.completedProjects && Array.isArray(rp.completedProjects[lvlKey])) ? rp.completedProjects[lvlKey] : [];
    var isCompleted = (rp.completedLevels || []).indexOf(levelNum) >= 0;
    var bestScore = (rp.levelScores && rp.levelScores[lvlKey]) ? rp.levelScores[lvlKey] : 0;
    var bestStars = (rp.levelStars && rp.levelStars[lvlKey]) ? rp.levelStars[lvlKey] : 0;

    var topicsHtml = meta.whatToLearn.map(function (t, i) {
      var checked = doneTopics.indexOf(t) >= 0;
      return (
        '<label class="cc-topic-check-item' + (checked ? " is-done" : "") + '">' +
        '<input type="checkbox" class="cc-topic-cb" data-topic-idx="' + i + '"' + (checked ? " checked" : "") + '>' +
        '<span>' + E(t) + '</span>' +
        '</label>'
      );
    }).join("");

    var orderHtml = meta.learningOrder.map(function (step) {
      return '<div style="padding:8px 12px;border-left:3px solid var(--a);background:color-mix(in srgb,var(--bg) 50%,transparent);border-radius:0 8px 8px 0;margin-bottom:8px;font-size:0.9rem">' + E(step) + '</div>';
    }).join("");

    var resourcesHtml = meta.resourceLinks.map(function (res) {
      var isExternal = res.url && res.url.indexOf("http") === 0;
      return (
        '<a href="' + E(res.url || "#notes") + '"' + (isExternal ? ' target="_blank" rel="noopener noreferrer"' : '') + ' style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-radius:10px;border:1px solid var(--bd);background:color-mix(in srgb,var(--bg) 55%,transparent);margin-bottom:8px;text-decoration:none;color:var(--tx)">' +
        '<span><span class="tech-tag" style="margin-right:8px">' + E(res.type) + '</span>' + E(res.title) + '</span>' +
        '<span style="color:var(--b);font-weight:700">↗</span>' +
        '</a>'
      );
    }).join("");

    var practiceHtml = meta.practiceSuggestions.map(function (p) {
      return (
        '<div style="padding:10px 12px;border-radius:10px;border:1px solid var(--bd);background:color-mix(in srgb,var(--bg) 55%,transparent);margin-bottom:8px">' +
        '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">' +
        '<span class="tech-tag">' + E(p.type) + '</span>' +
        '<b>' + E(p.title) + '</b>' +
        '</div>' +
        '<small style="color:var(--mut)">' + E(p.desc) + '</small>' +
        '</div>'
      );
    }).join("");

    var projectsHtml = meta.miniProjects.map(function (proj, i) {
      var pDone = doneProjects.indexOf(proj.title) >= 0;
      return (
        '<div style="padding:12px;border-radius:12px;border:1px solid ' + (pDone ? "var(--ok)" : "var(--bd)") + ';background:color-mix(in srgb,var(--bg) 55%,transparent);margin-bottom:10px">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">' +
        '<div><b>🛠️ ' + E(proj.title) + '</b><p style="color:var(--mut);font-size:0.86rem;margin:4px 0">' + E(proj.desc) + '</p><small style="color:var(--b)">Deliverable: ' + E(proj.deliverables || "GitHub repo") + '</small></div>' +
        '<button type="button" class="btn ' + (pDone ? "g" : "lb") + ' cc-proj-btn" data-proj-idx="' + i + '" style="font-size:0.8rem;padding:6px 12px">' + (pDone ? "Completed ✓" : "Mark Complete") + '</button>' +
        '</div>' +
        '</div>'
      );
    }).join("");

    var skillsHtml = meta.skillsGained.map(function (s) {
      return '<span class="tech-tag">' + E(s) + '</span>';
    }).join("");

    var starStr = "";
    for (var s = 1; s <= 3; s++) starStr += s <= bestStars ? "★" : "☆";

    container.innerHTML =
      '<div class="breadcrumb-nav">' +
      '<a href="#roadmaps">Roadmaps</a>' +
      '<span class="breadcrumb-sep">/</span>' +
      '<a href="#roadmap-detail?id=' + encodeURIComponent(roadmapKey) + '" id="cc-back-to-map-link">' + E(roadmapKey) + ' Level Map</a>' +
      '<span class="breadcrumb-sep">/</span>' +
      '<span>Level ' + levelNum + '</span>' +
      '</div>' +

      '<div class="card comm" style="margin-bottom:24px">' +
      '<div style="flex:1">' +
      '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
      '<span class="chip">' + meta.icon + ' ' + E(roadmapKey) + ' · Level ' + levelNum + ' of ' + totalLevels + '</span>' +
      (isCompleted ? '<span class="tech-tag" style="color:var(--ok);border-color:var(--ok)">Completed ✓ · ' + starStr + ' (' + bestScore + '%)</span>' : '<span class="tech-tag" style="color:var(--b);border-color:var(--b)">In Progress</span>') +
      '</div>' +
      '<h2 style="margin-top:10px">' + E(meta.title) + '</h2>' +
      '<p class="lead" style="max-width:740px">' + E(meta.desc) + '</p>' +
      '</div>' +
      '<div class="row">' +
      '<button type="button" class="btn lb" id="cc-btn-back-map">← Back to Level Map</button>' +
      (levelNum < unlockedLevel ? '<button type="button" class="btn" id="cc-btn-next-lvl">Next Level (' + (levelNum + 1) + ') →</button>' : '') +
      '</div>' +
      '</div>' +

      '<div class="cc-level-detail-grid">' +
      '<div>' +
      '<div class="card" style="margin-bottom:20px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
      '<h3>A. What to Learn</h3>' +
      '<small id="cc-topic-counter" style="color:var(--b);font-weight:700">' + doneTopics.length + ' / ' + meta.whatToLearn.length + ' Completed</small>' +
      '</div>' +
      topicsHtml +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3 style="margin-bottom:12px">B. Recommended Learning Order</h3>' +
      orderHtml +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3 style="margin-bottom:12px">C. Recommended Resources</h3>' +
      resourcesHtml +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3 style="margin-bottom:12px">D. Practice Suggestions</h3>' +
      practiceHtml +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3 style="margin-bottom:12px">E. Mini Projects</h3>' +
      projectsHtml +
      '</div>' +
      '</div>' +

      '<div>' +
      '<div class="card cc-ai-assistant-box" style="margin-bottom:20px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<h3 style="margin:0">🤖 AI Learning Assistant</h3>' +
      '<span class="tech-tag" style="color:var(--b);border-color:var(--b)">Context: ' + E(roadmapKey) + ' · Lvl ' + levelNum + '</span>' +
      '</div>' +
      '<p style="color:var(--mut);font-size:0.86rem;margin:8px 0">Tailored specifically to <b>' + E(meta.title) + '</b> and your completed topics.</p>' +
      '<div class="cc-ai-quick-btns">' +
      '<button type="button" class="cc-ai-quick-btn" data-ai-act="what_first">What to learn first?</button>' +
      '<button type="button" class="cc-ai-quick-btn" data-ai-act="what_next">What to study next?</button>' +
      '<button type="button" class="cc-ai-quick-btn" data-ai-act="resources">Best resources</button>' +
      '<button type="button" class="cc-ai-quick-btn" data-ai-act="practice">Practice ideas</button>' +
      '<button type="button" class="cc-ai-quick-btn" data-ai-act="mini_project">Mini project help</button>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px">' +
      '<input type="text" id="cc-ai-question-input" placeholder="Ask about any topic in Level ' + levelNum + '..." style="flex:1;margin:0">' +
      '<button type="button" class="btn" id="cc-ai-ask-btn" style="padding:10px 16px">Ask AI</button>' +
      '</div>' +
      '<div id="cc-ai-output"></div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3>🎯 Level ' + levelNum + ' Assessment</h3>' +
      '<p style="color:var(--mut);font-size:0.88rem;margin:6px 0 14px">Score <b>60% or higher</b> (3/5) to earn 1–3 stars and unlock Level ' + Math.min(totalLevels, levelNum + 1) + '.</p>' +
      '<div id="cc-assessment-box">' +
      '<button type="button" class="btn" id="cc-start-quiz-btn" style="width:100%">' + (isCompleted ? "Retake Level Assessment 🔄" : "Start Level Assessment 🚀") + '</button>' +
      '</div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3 style="margin-bottom:10px">F. Level Completion Requirements</h3>' +
      '<ul class="prereq-list" id="cc-req-list">' +
      '<li>' + (doneTopics.length >= meta.whatToLearn.length ? "✅" : "⬜") + ' Study Level ' + levelNum + ' lessons (' + doneTopics.length + '/' + meta.whatToLearn.length + ')</li>' +
      '<li>' + (doneProjects.length > 0 ? "✅" : "⬜") + ' Complete a mini project (' + doneProjects.length + ' done)</li>' +
      '<li>' + (isCompleted ? "✅" : "⬜") + ' Pass Level ' + levelNum + ' Assessment (&ge; 60%)</li>' +
      '</ul>' +
      '</div>' +

      '<div class="card">' +
      '<h3 style="margin-bottom:10px">G. Learning Information</h3>' +
      '<p style="font-size:0.88rem;margin-bottom:6px"><b>Estimated Time:</b> ' + E(meta.estimatedTime) + '</p>' +
      '<p style="font-size:0.88rem;margin-bottom:6px"><b>Difficulty:</b> ' + E(meta.difficulty) + '</p>' +
      '<p style="font-size:0.88rem;margin-bottom:10px"><b>Expected Outcome:</b> ' + E(meta.expectedOutcome) + '</p>' +
      '<div class="tech-tags">' + skillsHtml + '</div>' +
      '</div>' +
      '</div>' +
      '</div>';

    scrollTo(0, 0);

    // Back & Next buttons
    $("cc-btn-back-map").onclick = function () { renderRoadmapDetail(roadmapKey); };
    $("cc-back-to-map-link").onclick = function (e) { e.preventDefault(); renderRoadmapDetail(roadmapKey); };
    if ($("cc-btn-next-lvl")) {
      $("cc-btn-next-lvl").onclick = function () { renderRoadmapLevelDetail(roadmapKey, levelNum + 1); };
    }

    // Topic checkboxes
    container.querySelectorAll(".cc-topic-cb").forEach(function (cb) {
      cb.onchange = function () {
        var idx = parseInt(cb.getAttribute("data-topic-idx"), 10);
        var topic = meta.whatToLearn[idx];
        var label = cb.closest(".cc-topic-check-item");
        if (label) label.classList.toggle("is-done", cb.checked);

        fetch("/api/roadmaps/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "toggle_topic",
            roadmapKey: roadmapKey,
            level: levelNum,
            totalLevels: totalLevels,
            topic: topic,
            allTopics: meta.whatToLearn
          })
        })
          .then(function (r) { return r.json(); })
          .then(function (res) {
            if (res && res.success && res.progress) {
              S.roadmapProgress[roadmapKey] = res.progress;
              save();
              var updatedDone = (res.progress.completedTopics && res.progress.completedTopics[lvlKey]) || [];
              if ($("cc-topic-counter")) $("cc-topic-counter").textContent = updatedDone.length + " / " + meta.whatToLearn.length + " Completed";
            }
          })
          .catch(function () { });
      };
    });

    // Mini project toggles
    container.querySelectorAll(".cc-proj-btn").forEach(function (btn) {
      btn.onclick = function () {
        var idx = parseInt(btn.getAttribute("data-proj-idx"), 10);
        var proj = meta.miniProjects[idx];
        if (!proj) return;
        fetch("/api/roadmaps/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "toggle_project",
            roadmapKey: roadmapKey,
            level: levelNum,
            totalLevels: totalLevels,
            projectTitle: proj.title
          })
        })
          .then(function (r) { return r.json(); })
          .then(function (res) {
            if (res && res.success && res.progress) {
              S.roadmapProgress[roadmapKey] = res.progress;
              save();
              toast("Project progress saved!");
              renderRoadmapLevelDetail(roadmapKey, levelNum);
            }
          })
          .catch(function () { toast("Failed to save project status."); });
      };
    });

    // AI Learning Assistant
    function askRoadmapAI(actionType, customQuestion) {
      var out = $("cc-ai-output");
      if (!out) return;
      out.innerHTML = '<div class="cc-ai-response">⏳ Thinking in context of <b>' + E(roadmapKey) + ' · Level ' + levelNum + '</b>...</div>';
      var latestRp = getRoadmapProgress(roadmapKey);
      var latestTopics = (latestRp.completedTopics && latestRp.completedTopics[lvlKey]) || [];

      fetch("/api/ai/roadmap-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roadmapKey: roadmapKey,
          level: levelNum,
          levelTitle: meta.title,
          topics: meta.whatToLearn,
          completedTopics: latestTopics,
          resources: meta.resourceLinks,
          miniProjects: meta.miniProjects,
          actionType: actionType,
          question: customQuestion || ""
        })
      })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res || !res.success) {
            out.innerHTML = '<div class="cc-ai-response" style="color:var(--bad)">' + E((res && res.error) || "AI Assistant unavailable.") + '</div>';
            return;
          }
          var stepsHtml = (res.nextSteps || []).map(function (st) {
            return '<li style="margin:4px 0">' + E(st) + '</li>';
          }).join("");
          out.innerHTML =
            '<div class="cc-ai-response">' +
            '<b style="color:var(--b)">' + E(res.title) + '</b>' +
            '<p style="margin:8px 0">' + E(res.reply) + '</p>' +
            (stepsHtml ? '<ul style="padding-left:18px;margin:6px 0 0">' + stepsHtml + '</ul>' : '') +
            '</div>';
        })
        .catch(function () {
          out.innerHTML = '<div class="cc-ai-response" style="color:var(--bad)">Network error reaching AI Learning Assistant.</div>';
        });
    }

    container.querySelectorAll(".cc-ai-quick-btn").forEach(function (btn) {
      btn.onclick = function () {
        askRoadmapAI(btn.getAttribute("data-ai-act"), "");
      };
    });

    var askBtn = $("cc-ai-ask-btn");
    var qInput = $("cc-ai-question-input");
    if (askBtn && qInput) {
      askBtn.onclick = function () {
        var q = qInput.value.trim();
        if (!q) { toast("Type a question about Level " + levelNum + " first."); return; }
        askRoadmapAI("ask", q);
      };
      qInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); askBtn.click(); }
      });
    }

    // Level Assessment Runner
    var startQuizBtn = $("cc-start-quiz-btn");
    if (startQuizBtn) {
      startQuizBtn.onclick = function () {
        startLevelAssessment(roadmapKey, levelNum, totalLevels, meta);
      };
    }
  }

  function startLevelAssessment(roadmapKey, levelNum, totalLevels, meta) {
    var box = $("cc-assessment-box");
    if (!box) return;
    var questions = meta.assessment || [];
    if (!questions.length) {
      toast("No assessment questions configured for this level.");
      return;
    }
    var answers = {};

    function renderQuiz() {
      var html = questions.map(function (item, qIdx) {
        var optsHtml = item.options.map(function (opt, oIdx) {
          var sel = answers[qIdx] === oIdx ? " selected" : "";
          return '<button type="button" class="cc-quiz-option' + sel + '" data-q="' + qIdx + '" data-o="' + oIdx + '">' + E(opt) + '</button>';
        }).join("");
        return (
          '<div style="margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--bd)">' +
          '<p style="font-weight:600;margin-bottom:8px;font-size:0.92rem">' + (qIdx + 1) + '. ' + E(item.q) + '</p>' +
          optsHtml +
          '</div>'
        );
      }).join("");

      box.innerHTML =
        html +
        '<button type="button" class="btn" id="cc-submit-quiz-btn" style="width:100%">Submit Level ' + levelNum + ' Assessment ✓</button>';

      box.querySelectorAll(".cc-quiz-option").forEach(function (btn) {
        btn.onclick = function () {
          var qi = parseInt(btn.getAttribute("data-q"), 10);
          var oi = parseInt(btn.getAttribute("data-o"), 10);
          answers[qi] = oi;
          renderQuiz();
        };
      });

      $("cc-submit-quiz-btn").onclick = function () {
        if (Object.keys(answers).length < questions.length) {
          toast("Please answer all " + questions.length + " questions before submitting.");
          return;
        }
        var score = 0;
        questions.forEach(function (item, idx) {
          if (answers[idx] === item.answer) score++;
        });

        fetch("/api/roadmaps/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "submit_assessment",
            roadmapKey: roadmapKey,
            level: levelNum,
            totalLevels: totalLevels,
            score: score,
            total: questions.length,
            passingScore: 60
          })
        })
          .then(function (r) { return r.json(); })
          .then(function (res) {
            if (!res || !res.success) {
              toast((res && res.error) || "Could not save assessment.");
              return;
            }
            S.roadmapProgress[roadmapKey] = res.progress;
            save();

            var starsText = "";
            for (var s = 1; s <= 3; s++) starsText += s <= res.stars ? "★" : "☆";

            var reviewHtml = questions.map(function (item, idx) {
              var ok = answers[idx] === item.answer;
              return (
                '<div style="font-size:0.82rem;padding:8px;border-radius:8px;background:color-mix(in srgb,var(--bg) 55%,transparent);margin-bottom:6px;border-left:3px solid ' + (ok ? "var(--ok)" : "var(--bad)") + '">' +
                '<b>Q' + (idx + 1) + ':</b> ' + (ok ? "✅ Correct" : "❌ Incorrect") + ' — ' + E(item.explanation || "") +
                '</div>'
              );
            }).join("");

            box.innerHTML =
              '<div style="text-align:center;padding:12px 0">' +
              '<div style="font-size:1.8rem;color:#facc15;letter-spacing:4px">' + starsText + '</div>' +
              '<h4 style="margin:6px 0">' + (res.passed ? "🎉 Level " + levelNum + " Passed!" : "Keep Practicing — Try Again") + '</h4>' +
              '<p style="color:var(--mut);font-size:0.9rem;margin-bottom:12px">Score: <b>' + res.score + ' / ' + res.total + ' (' + res.percentage + '%)</b></p>' +
              (res.unlockedNext ? '<p style="color:var(--ok);font-weight:700;margin-bottom:12px">🔓 Level ' + res.nextLevel + ' is now unlocked!</p>' : '') +
              '</div>' +
              reviewHtml +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
              '<button type="button" class="btn lb" id="cc-retry-quiz-btn" style="flex:1">Retry 🔄</button>' +
              (res.unlockedNext ? '<button type="button" class="btn" id="cc-go-next-btn" style="flex:1">Go to Level ' + res.nextLevel + ' →</button>' : '') +
              '<button type="button" class="btn g" id="cc-go-map-btn" style="flex:1">Level Map 🗺️</button>' +
              '</div>';

            $("cc-retry-quiz-btn").onclick = function () { startLevelAssessment(roadmapKey, levelNum, totalLevels, meta); };
            $("cc-go-map-btn").onclick = function () { renderRoadmapDetail(roadmapKey); };
            if ($("cc-go-next-btn")) {
              $("cc-go-next-btn").onclick = function () { renderRoadmapLevelDetail(roadmapKey, res.nextLevel); };
            }
          })
          .catch(function () { toast("Network error submitting assessment."); });
      };
    }

    renderQuiz();
  }

  // ═══════════════════════════════════════════
  // 3. HANDWRITTEN NOTES (Genuine Notes Only)
  // ═══════════════════════════════════════════
  var notesSearchQuery = "";
  var notesSelectedSubject = "All";

  function getNoteSubjects() {
    var subjects = ["All"];
    DATA.NOTES.forEach(function (n) {
      if (n.subject && subjects.indexOf(n.subject) < 0) subjects.push(n.subject);
    });
    return subjects;
  }

  function initNotes() {
    var filterInput = $("note-search-input");
    if (filterInput && !filterInput._initialized) {
      filterInput._initialized = true;
      filterInput.addEventListener("input", function (e) {
        notesSearchQuery = e.target.value.toLowerCase().trim();
        renderFilteredNotes();
      });
    }

    var pillsBox = $("np");
    if (pillsBox && !pillsBox._initialized) {
      pillsBox._initialized = true;
      pills("np", getNoteSubjects(), function (subj) {
        notesSelectedSubject = subj;
        renderFilteredNotes();
      });
    } else {
      renderFilteredNotes();
    }
  }

  function renderFilteredNotes() {
    var grid = $("ng");
    if (!grid) return;
    grid.innerHTML = "";

    var filtered = DATA.NOTES.filter(function (n) {
      var matchesSubj = (notesSelectedSubject === "All" || n.subject === notesSelectedSubject);
      var matchesSearch = true;
      if (notesSearchQuery) {
        var hay = (n.title + " " + n.desc + " " + n.subject).toLowerCase();
        matchesSearch = hay.indexOf(notesSearchQuery) >= 0;
      }
      return matchesSubj && matchesSearch;
    });

    if (filtered.length === 0) {
      grid.innerHTML =
        '<div class="card" style="grid-column: 1 / -1; text-align:center; padding: 40px 20px">' +
        '<div style="font-size:2.2rem;margin-bottom:10px">📝</div>' +
        '<h3>No matching notes found</h3>' +
        '<p style="color:var(--mut);margin-top:6px">Try a different search term or select another subject category.</p>' +
        '</div>';
      return;
    }

    filtered.forEach(function (n) {
      var d = document.createElement("div");
      d.className = "card note-card-enhanced fade-up";

      var subj = String(n.subject || "").toLowerCase();
      var iconBg = "linear-gradient(135deg, #4f46e5, #06b6d4)";
      var iconSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>';
      if (subj.indexOf("dsa") >= 0) {
        iconBg = "linear-gradient(135deg, #2563eb, #38bdf8)";
        iconSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M12 7.5V12m0 0-4.5 4M12 12l4.5 4"/></svg>';
      } else if (subj.indexOf("computer") >= 0 || subj.indexOf("system") >= 0 || subj.indexOf("network") >= 0) {
        iconBg = "linear-gradient(135deg, #059669, #34d399)";
        iconSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>';
      } else if (subj.indexOf("programming") >= 0 || subj.indexOf("java") >= 0) {
        iconBg = "linear-gradient(135deg, #ea580c, #fb923c)";
        iconSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>';
      } else if (subj.indexOf("database") >= 0 || subj.indexOf("dbms") >= 0) {
        iconBg = "linear-gradient(135deg, #7c3aed, #c084fc)";
        iconSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>';
      }

      d.innerHTML =
        '<div class="note-rect-banner" style="background:' + iconBg + ';color:#fff;padding:18px 14px;border-radius:14px 14px 0 0;display:flex;align-items:center;justify-content:center;gap:10px">' +
        iconSvg +
        '<span style="font-weight:700;font-size:0.9rem">' + E(n.subject) + '</span>' +
        '</div>' +
        '<div style="padding:14px 16px 6px">' +
        '<h3 style="margin:0;font-size:1.02rem;line-height:1.35">' + E(n.title) + '</h3>' +
        '</div>' +
        '<div style="padding:10px 16px 16px">' +
        ((n.url || n.fileUrl) && (n.url || n.fileUrl) !== '#'
          ? '<a class="btn" style="width:100%;text-align:center;padding:9px 14px;display:block;font-size:0.88rem" href="' + E(n.url || n.fileUrl) + '" download target="_blank">Download Handwritten PDF</a>'
          : '<button class="btn g" style="width:100%;text-align:center;padding:9px 14px;opacity:0.75;font-size:0.88rem" disabled title="File not yet uploaded">PDF Unavailable</button>') +
        '</div>';

      if (!n.url || n.url === '#') {
        d.querySelector('button').onclick = function () {
          toast("This PDF resource is not yet available for download.");
        };
      }

      grid.appendChild(d);
    });

    addTilt();
    observeAll();
  }

  // ═══════════════════════════════════════════
  // 4. CLASS RECORDINGS (YouTube Archive)
  // ═══════════════════════════════════════════
  var recordingsSubject = "All";

  function initRecordings() {
    var subjects = ["All"];
    DATA.RECORDINGS.forEach(function (v) {
      if (v.subject && subjects.indexOf(v.subject) < 0) subjects.push(v.subject);
    });

    var pillsBox = $("recording-pills");
    if (pillsBox && !pillsBox._initialized) {
      pillsBox._initialized = true;
      pills("recording-pills", subjects, function (sub) {
        recordingsSubject = sub;
        renderFilteredRecordings();
      });
    } else {
      renderFilteredRecordings();
    }
  }

  function renderFilteredRecordings() {
    var grid = $("vg");
    if (!grid) return;
    grid.innerHTML = "";

    var filtered = DATA.RECORDINGS.filter(function (v) {
      return (recordingsSubject === "All" || v.subject === recordingsSubject);
    });

    filtered.forEach(function (v) {
      var a = document.createElement("a");
      a.className = "card vid fade-up";
      a.style.display = "block";
      a.href = v.link || DATA.CFG.yt;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.innerHTML =
        '<div class="thumb" style="background:linear-gradient(135deg,rgba(124,92,255,0.7),rgba(255,79,154,0.7))">' +
        '🎬<b>▶</b>' +
        '<span style="position:absolute;bottom:8px;right:10px;background:rgba(0,0,0,0.75);color:#fff;padding:2px 8px;border-radius:4px;font-size:0.75rem;font-family:JetBrains Mono">' + E(v.duration) + '</span>' +
        '</div>' +
        '<div class="bd">' +
        '<span class="tech-tag" style="margin-bottom:6px;display:inline-block">' + E(v.course) + '</span>' +
        '<h3>' + E(v.title) + '</h3>' +
        '<small>' + new Date(v.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) + '</small>' +
        '<p style="color:var(--mut);font-size:.9rem;margin-top:6px">' + E(v.desc) + '</p>' +
        '<span class="lv">Watch on YouTube ↗</span>' +
        '</div>';
      grid.appendChild(a);
    });

    addTilt();
    observeAll();
  }

  // ═══════════════════════════════════════════
  // 5. PRACTICE PROBLEM TRACKER
  // ═══════════════════════════════════════════
  var PK = Object.keys(DATA.PRACTICE)[0];

  function prac(k) {
    PK = k;
    var allList = DATA.PRACTICE[k] || [];
    var searchInput = $("practice-search-input");
    var q = searchInput ? searchInput.value.trim().toLowerCase() : "";
    var L = allList;
    if (q) {
      L = allList.filter(function (x) {
        return (x[0] && x[0].toLowerCase().indexOf(q) >= 0) || (x[4] && x[4].toLowerCase().indexOf(q) >= 0);
      });
    }
    var totalAll = allList.length;
    var dn = allList.filter(function (x) { return S.solved[x[1]]; }).length;
    var pp = $("pp");
    if (pp) {
      pp.innerHTML =
        "<b>" + dn + " / " + totalAll + ' solved</b><div class="bar"><i style="width:' + (totalAll ? (dn / totalAll * 100) : 0) + '%"></i></div>';
    }
    var box = $("pl");
    if (box) {
      box.innerHTML = "";
      if (!L.length) {
        box.innerHTML = '<p style="color:var(--mut);padding:24px;text-align:center">No problems matching search criteria.</p>';
      } else {
        L.forEach(function (x) {
          var d = document.createElement("div");
          d.className = "pr";
          d.innerHTML =
            '<input type="checkbox"' + (S.solved[x[1]] ? " checked" : "") + ">" +
            '<a target="_blank" rel="noopener noreferrer" href="https://leetcode.com/problems/' + x[1] + '/">' + E(x[0]) + " ↗</a>" +
            '<span class="df ' + x[2] + '">' + x[2] + "</span>" +
            (x[4] ? '<span class="tech-tag" style="margin-left:auto">' + E(x[4]) + '</span>' : '');
          d.firstChild.onchange = function () {
            if (this.checked) S.solved[x[1]] = 1;
            else delete S.solved[x[1]];
            save();
            prac(PK);
          };
          box.appendChild(d);
        });
      }
    }
  }

  function initPractice() {
    var searchInput = $("practice-search-input");
    if (searchInput && !searchInput._bound) {
      searchInput._bound = true;
      searchInput.oninput = function () {
        prac(PK);
      };
    }
    pills("pk", Object.keys(DATA.PRACTICE), function (k) {
      PK = k;
      prac(k);
    }, PK);
    prac(PK);
  }

  // ═══════════════════════════════════════════
  // 6. MOCK TESTS & ONLINE ASSESSMENTS
  // ═══════════════════════════════════════════
  var mi = 0, ms = 0, mk = "", mqs = [];

  function mock(k) {
    mk = k;
    var testData = (DATA.MOCK_TESTS && DATA.MOCK_TESTS[k]) ? DATA.MOCK_TESTS[k] : ((DATA.MOCKTESTS && DATA.MOCKTESTS[k]) ? DATA.MOCKTESTS[k] : null);
    if (testData && testData.questions) {
      mqs = testData.questions;
    } else if (Array.isArray(testData)) {
      mqs = testData;
    } else {
      mqs = [];
    }
    mi = 0;
    ms = 0;
    mq();
  }

  function mq() {
    var b = $("mb");
    if (!b) return;
    if (mi >= mqs.length) {
      var rec = {
        title: mk,
        score: ms,
        total: mqs.length,
        percentage: Math.round((ms / Math.max(1, mqs.length)) * 100),
        date: new Date().toISOString().slice(0, 10)
      };
      S.scores[mk] = { s: ms, n: mqs.length, d: rec.date };
      if (!S.testHistory) S.testHistory = [];
      S.testHistory.unshift(rec);
      save();

      b.innerHTML =
        '<div class="card" style="text-align:center;padding:32px 20px">' +
        '<span class="chip">Assessment Complete</span>' +
        '<h3 style="margin:14px 0 6px">' + E(mk) + ' Results</h3>' +
        '<p class="stat">' + ms + ' / ' + mqs.length + '</p>' +
        '<p style="color:var(--mut);margin-bottom:18px">' +
        (ms === mqs.length ? 'Perfect Score! Exceptional placement readiness 🎉' : (ms >= mqs.length * 0.7 ? 'Great job! Strong conceptual understanding 👏' : 'Keep practicing, review fundamentals 💪')) +
        '</p>' +
        '<div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">' +
        '<button class="btn" id="btn-retake-mock">Retake Test 🔄</button>' +
        '<a class="btn g" href="#dashboard">View in Dashboard 👤</a>' +
        '</div>' +
        '</div>';

      var retakeBtn = $("btn-retake-mock");
      if (retakeBtn) {
        retakeBtn.onclick = function () { mock(mk); };
      }

      if (window._robotWave && ms >= Math.ceil(mqs.length * 0.7)) {
        window._robotWave();
      }
      return;
    }

    var qItem = mqs[mi];
    var qText = qItem.q || qItem[0] || "";
    var qOpts = qItem.options || qItem[1] || [];
    var qAns = (typeof qItem.answer !== "undefined") ? qItem.answer : qItem[2];
    var qExp = qItem.explanation || "";

    b.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">' +
      '<small style="color:var(--mut)">Question ' + (mi + 1) + ' of ' + mqs.length + '</small>' +
      '<span class="chip" style="font-size:0.75rem">' + E(mk) + '</span>' +
      '</div>' +
      '<h3 style="margin:8px 0 16px;line-height:1.4">' + E(qText) + '</h3>' +
      '<div class="opts"></div>' +
      '<div id="mock-explanation" style="display:none;margin-top:16px;padding:12px 14px;border-radius:10px;background:color-mix(in srgb,var(--bg) 60%,transparent);border:1px solid var(--bd);font-size:0.9rem"></div>';

    var o = b.querySelector(".opts");
    var expBox = $("mock-explanation");
    var dn = false;

    qOpts.forEach(function (x, i) {
      var bt = document.createElement("button");
      bt.textContent = x;
      bt.onclick = function () {
        if (dn) return;
        dn = true;
        if (i === qAns) {
          ms++;
          bt.className = "r";
        } else {
          bt.className = "w";
          if (o.children[qAns]) o.children[qAns].className = "r";
        }
        if (qExp && expBox) {
          expBox.style.display = "block";
          expBox.innerHTML = "<b>Explanation:</b> " + E(qExp);
        }
        setTimeout(function () {
          mi++;
          mq();
        }, qExp ? 1400 : 900);
      };
      o.appendChild(bt);
    });
  }

  function initMockTests() {
    var source = DATA.MOCK_TESTS || DATA.MOCKTESTS || {};
    var testKeys = Object.keys(source);
    if (!testKeys.length) return;
    pills("mp", testKeys, function (k) {
      mock(k);
    });
    mock(testKeys[0]);
  }


  // ═══════════════════════════════════════════
  // 7. COMPLETE AI MOCK INTERVIEW MODULE
  // ═══════════════════════════════════════════
  var activeTrackKey = Object.keys(DATA.INTERVIEWS || {})[0] || "Technical Interview";
  var activeTrackConfig = {
    role: "",
    company: "",
    language: "JavaScript",
    gdFocus: "",
    experience: "Student / Fresher (0-1 Years)",
    difficulty: "Medium",
    numQuestions: 3,
    durationMinutes: 15,
    mode: "Hybrid (Text + Voice)"
  };
  var interviewQuestions = [];
  var currentQIndex = 0;
  var sessionAnswers = [];
  var recognition = null;
  var isRecording = false;
  var micPermissionGranted = false;
  var voiceReadEnabled = true;
  var interviewTimerInterval = null;
  var interviewSecondsRemaining = 0;
  var interviewTotalSeconds = 0;
  var pendingFollowUp = null;
  var activeIntroGreeting = "";
  var sessionResumePayload = null;
  var sessionExtractedMeta = null;

  var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRec) {
    try {
      recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
    } catch (e) {
      recognition = null;
    }
  }

  function formatTime(totalSec) {
    var sec = Math.max(0, Math.floor(Number(totalSec) || 0));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" + m : "" + m) + ":" + (s < 10 ? "0" + s : "" + s);
  }

  function stopSpeechAndMic() {
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) { }
    }
    var avatar = document.querySelector(".interviewer-avatar.speaking");
    if (avatar) avatar.classList.remove("speaking");
    if (isRecording && recognition) {
      try { recognition.stop(); } catch (e) { }
    }
    isRecording = false;
  }

  function readAloud(text) {
    if (!voiceReadEnabled || !("speechSynthesis" in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      var utter = new SpeechSynthesisUtterance(String(text));
      utter.rate = 1.0;
      utter.pitch = 1.0;
      utter.onstart = function () {
        var av = document.querySelector("#interview-stage .interviewer-avatar");
        if (av) av.classList.add("speaking");
      };
      utter.onend = function () {
        var av = document.querySelector("#interview-stage .interviewer-avatar");
        if (av) av.classList.remove("speaking");
      };
      utter.onerror = function () {
        var av = document.querySelector("#interview-stage .interviewer-avatar");
        if (av) av.classList.remove("speaking");
      };
      window.speechSynthesis.speak(utter);
    } catch (e) { }
  }

  function validateAnswerClient(answerText, codeText, isCoding, questionText) {
    var text = String(answerText || "").trim();
    var code = String(codeText || "").trim();
    if (!text && !code) {
      return { valid: false, reason: "Please write or dictate your answer before submitting." };
    }
    var combined = isCoding ? (text + " " + code).trim() : text;
    if (combined.length < 20) {
      return { valid: false, reason: "Your response is too brief (minimum 20 characters). Please explain your reasoning." };
    }
    if (/(.)\1{5,}/i.test(text) || /(.)\1{7,}/i.test(combined)) {
      return { valid: false, reason: "Repeated character sequences are not valid interview responses." };
    }
    var normalized = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    var blocked = ["idk", "i dont know", "dont know", "nothing", "none", "na", "n a", "skip", "pass", "test", "testing", "hello", "hi", "asdf", "qwerty", "xyz", "abc", "no idea", "not sure", "blah", "lorem ipsum"];
    if (!isCoding && blocked.indexOf(normalized) >= 0) {
      return { valid: false, reason: "Placeholder phrases cannot be evaluated. Explain your thinking or click 'Skip Question'." };
    }
    var words = normalized.split(" ").filter(Boolean);
    var meaningful = words.filter(function (w) { return w.length >= 2 && /[a-z]/.test(w); });
    if (!isCoding && meaningful.length < 5) {
      return { valid: false, reason: "Please write or speak at least 5 meaningful words so the AI can evaluate your response." };
    }
    if (isCoding && code.length < 25 && meaningful.length < 5) {
      return { valid: false, reason: "Please provide code in the editor or explain your algorithmic approach in at least 5 words." };
    }
    if (text.length >= 20 && words.length >= 4) {
      var withVowels = words.filter(function (w) { return /[aeiouy]/i.test(w); }).length;
      if (withVowels / words.length < 0.45) {
        return { valid: false, reason: "Your response looks unreadable or gibberish. Please write a clear explanation." };
      }
    }
    var qNorm = String(questionText || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    if (qNorm.length > 25 && normalized === qNorm) {
      return { valid: false, reason: "You repeated the question prompt verbatim. Please answer in your own words." };
    }
    return { valid: true };
  }

  function recommendCampusResources(trackKey, evaluatedItems) {
    var courses = [];
    var roadmaps = [];
    var notes = [];
    var practices = [];

    function addCourseByTitle(titleOrId) {
      if (!titleOrId) return;
      var found = (DATA.COURSES_DETAILED || []).find(function (c) {
        return c.id === titleOrId || c.title.toLowerCase() === String(titleOrId).toLowerCase();
      });
      if (found && !courses.some(function (x) { return x.id === found.id; })) courses.push(found);
    }

    function addRoadmapByKey(key) {
      if (key && DATA.ROADMAPS && DATA.ROADMAPS[key] && roadmaps.indexOf(key) < 0) {
        roadmaps.push(key);
      }
    }

    function addNoteByTitle(title) {
      if (!title) return;
      var found = (DATA.NOTES || []).find(function (n) {
        return n.title.toLowerCase() === String(title).toLowerCase();
      });
      if (found && !notes.some(function (x) { return x.title === found.title; })) notes.push(found);
    }

    function addPracticeByKey(key) {
      if (key && DATA.PRACTICE && DATA.PRACTICE[key] && practices.indexOf(key) < 0) {
        practices.push(key);
      }
    }

    // Track defaults
    var track = DATA.INTERVIEWS[trackKey] || {};
    addCourseByTitle(track.recCourse);
    addRoadmapByKey(track.recRoadmap);
    addNoteByTitle(track.recNote);
    addPracticeByKey(track.recPractice);

    // Question-specific matches
    (evaluatedItems || []).forEach(function (item) {
      addCourseByTitle(item.recCourse);
      addRoadmapByKey(item.recRoadmap);
      addNoteByTitle(item.recNote);
      addPracticeByKey(item.recPractice);
    });

    // Score-based intelligent matching
    var avgTech = evaluatedItems.length ? evaluatedItems.reduce(function (a, b) { return a + (b.technicalScore || 0); }, 0) / evaluatedItems.length : 10;
    var avgComm = evaluatedItems.length ? evaluatedItems.reduce(function (a, b) { return a + (b.communicationScore || 0); }, 0) / evaluatedItems.length : 10;
    var avgProb = evaluatedItems.length ? evaluatedItems.reduce(function (a, b) { return a + (b.problemSolvingScore || 0); }, 0) / evaluatedItems.length : 10;

    if (avgComm < 7.5) addCourseByTitle("HR & Behavioral Questions Mastery");
    if (avgProb < 7.5) {
      addCourseByTitle("Data Structures & Algorithms");
      addPracticeByKey("Data Structures and Algorithms");
    }
    if (avgTech < 7.5) addCourseByTitle("CS Fundamentals: OS, DBMS & CN");

    if (!courses.length && DATA.COURSES_DETAILED.length) courses.push(DATA.COURSES_DETAILED[0]);
    if (!roadmaps.length) addRoadmapByKey("Placement Ready");
    if (!notes.length && DATA.NOTES.length) notes.push(DATA.NOTES[0]);
    if (!practices.length) addPracticeByKey("Data Structures and Algorithms");

    return {
      courses: courses.slice(0, 2),
      roadmaps: roadmaps.slice(0, 2),
      notes: notes.slice(0, 2),
      practices: practices.slice(0, 2)
    };
  }

  // ── Shared Reusable Auth Card (Dashboard & Interview Hub) ──
  function renderAuthCard(container, options) {
    if (!container) return;
    options = options || {};
    var mode = options.initialMode || "login";

    function passwordField(id, label, autocomplete) {
      return '<label>' + label +
        '<span class="auth-password-wrap">' +
        '<input id="' + id + '" type="password" autocomplete="' + autocomplete + '" required>' +
        '<button class="auth-password-toggle" type="button" data-password-toggle="' + id + '" aria-label="Show password">Show</button>' +
        '</span>' +
        '</label>';
    }

    function request(endpoint, payload) {
      return fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function (response) {
        return response.text().then(function (text) {
          var data;
          try {
            data = JSON.parse(text);
          } catch (e) {
            throw new Error("Authentication server returned an invalid response.");
          }
          if (!response.ok || !data || !data.success) {
            throw new Error((data && data.error) || "Authentication failed.");
          }
          return data;
        });
      });
    }

    function draw() {
      var isLogin = mode === "login";
      var isRegister = mode === "register";
      var isForgot = mode === "forgot";
      var isReset = mode === "reset";
      var formFields = "";
      var actionLabel = "";

      if (isForgot) {
        formFields = '<label>Email address<input id="auth-email" type="email" autocomplete="email" required></label>';
        actionLabel = "Send reset link";
      } else if (isReset) {
        formFields = passwordField("auth-pass", "New password", "new-password") +
          passwordField("auth-confirm", "Confirm new password", "new-password");
        actionLabel = "Save new password";
      } else {
        formFields =
          (isRegister ? '<label>Full name<input id="auth-name" type="text" autocomplete="name" required></label>' : '') +
          '<label>Email address<input id="auth-email" type="email" autocomplete="email" required></label>' +
          passwordField("auth-pass", "Password", isRegister ? "new-password" : "current-password") +
          (isRegister ? '<label>College / University <span>(optional)</span><input id="auth-college" type="text" autocomplete="organization"></label>' : '');
        actionLabel = isLogin ? "Student Login" : "Create Account";
      }

      container.innerHTML =
        '<div class="' + (options.isPage ? 'auth-card' : 'card auth-card') + '">' +
        (isLogin || isRegister
          ? '<div class="auth-tabs">' +
          '<button type="button" id="auth-tab-login" class="' + (isLogin ? "on" : "") + '">Student Login</button>' +
          '<button type="button" id="auth-tab-reg" class="' + (isRegister ? "on" : "") + '">Create Account</button>' +
          '</div>'
          : '') +
        (isForgot
          ? '<h3>Forgot your password?</h3><p class="auth-description">Enter your account email and we’ll send a secure reset link if it matches an account.</p>'
          : isReset
            ? '<h3>Set a new password</h3><p class="auth-description">Choose a new password with at least 6 characters.</p>'
            : '') +
        '<form class="auth-form" id="auth-form" novalidate>' +
        formFields +
        (isLogin ? '<button class="auth-secondary auth-forgot" type="button" id="auth-forgot">Forgot password?</button>' : '') +
        '<p id="auth-feedback" class="auth-feedback" role="status" aria-live="polite"></p>' +
        '<button class="btn" id="auth-submit-btn" type="submit">' + actionLabel + '</button>' +
        (isForgot || isReset ? '<button class="auth-secondary auth-back-link" type="button" id="auth-back">Back to Student Login</button>' : '') +
        '</form>' +
        '</div>';

      var loginTab = $("auth-tab-login");
      var registerTab = $("auth-tab-reg");
      if (loginTab) loginTab.onclick = function () { mode = "login"; draw(); };
      if (registerTab) registerTab.onclick = function () { mode = "register"; draw(); };

      var forgotButton = $("auth-forgot");
      if (forgotButton) forgotButton.onclick = function () { mode = "forgot"; draw(); };
      var backButton = $("auth-back");
      if (backButton) backButton.onclick = function () { mode = "login"; draw(); };

      container.querySelectorAll("[data-password-toggle]").forEach(function (toggle) {
        toggle.onclick = function () {
          var input = $(toggle.getAttribute("data-password-toggle"));
          var showing = input.type === "password";
          input.type = showing ? "text" : "password";
          toggle.textContent = showing ? "Hide" : "Show";
          toggle.setAttribute("aria-label", showing ? "Hide password" : "Show password");
        };
      });

      var form = $("auth-form");
      var submitBtn = $("auth-submit-btn");
      var feedback = $("auth-feedback");

      function showFeedback(message, kind) {
        feedback.textContent = message;
        feedback.className = "auth-feedback " + kind;
      }

      form.onsubmit = function (event) {
        event.preventDefault();
        feedback.textContent = "";
        feedback.className = "auth-feedback";

        var payload = {};
        var endpoint = "";
        var pendingLabel = "";
        if (isForgot) {
          payload.email = ($("auth-email").value || "").trim();
          endpoint = "/api/auth/forgot-password";
          pendingLabel = "Sending reset link...";
        } else if (isReset) {
          payload.token = options.resetToken;
          payload.password = $("auth-pass").value || "";
          if (payload.password.length < 6) {
            showFeedback("Password must be at least 6 characters.", "error");
            return;
          }
          if (payload.password !== $("auth-confirm").value) {
            showFeedback("The passwords do not match.", "error");
            return;
          }
          endpoint = "/api/auth/reset-password";
          pendingLabel = "Saving password...";
        } else {
          payload.email = ($("auth-email").value || "").trim();
          payload.password = $("auth-pass").value || "";
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
            showFeedback("Please enter a valid email address.", "error");
            return;
          }
          if (!payload.password || (isRegister && payload.password.length < 6)) {
            showFeedback(isRegister ? "Password must be at least 6 characters." : "Please enter your password.", "error");
            return;
          }
          if (isRegister) {
            payload.name = ($("auth-name").value || "").trim();
            payload.college = ($("auth-college").value || "").trim();
            if (payload.name.length < 2) {
              showFeedback("Please enter your full name (at least 2 characters).", "error");
              return;
            }
            endpoint = "/api/auth/register";
            pendingLabel = "Creating account...";
          } else {
            endpoint = "/api/auth/login";
            pendingLabel = "Signing in...";
          }
        }

        if (isForgot && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
          showFeedback("Please enter a valid email address.", "error");
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = pendingLabel;
        request(endpoint, payload)
          .then(function (data) {
            if (isForgot) {
              showFeedback(data.message || "If an account exists for this address, a reset link has been sent.", "success");
              submitBtn.disabled = false;
              submitBtn.textContent = actionLabel;
              return;
            }
            applyAuthSession(data);
            if (isReset) {
              toast("Your password has been updated.");
            } else {
              toast("Welcome, " + data.user.name + "!");
            }
            if (typeof options.onSuccess === "function") options.onSuccess(data.user);
            else dash();
          })
          .catch(function (error) {
            var message = error && error.message;
            if (window.location.protocol === "file:") {
              message = "Open ASPIREX through its server URL to use student accounts.";
            } else if (!message) {
              message = "Network error while contacting the authentication server.";
            }
            showFeedback(message, "error");
            submitBtn.disabled = false;
            submitBtn.textContent = actionLabel;
          });
      };
    }

    draw();
  }

  function renderInterviewStatusBanner() {
    var banner = $("interview-status-banner");
    if (!banner) return;

    var aiLabel = !aiBackendStatus.checked
      ? "Checking AI service..."
      : (aiBackendStatus.aiConfigured
        ? "AI Interview Ready"
        : "Server AI Key Not Configured (.env)");
    var aiClass = aiBackendStatus.aiConfigured ? "ai-status-dot" : "ai-status-dot warn";

    var studentHtml = S.user
      ? '<div><b>' + E(S.user.name) + '</b> <small style="color:var(--mut)">(' + E(S.user.email) + ')</small></div>'
      : '<div><b>Guest Mode</b><br><small style="color:var(--mut)">Sign in to save interview attempts &amp; progress to your student account.</small></div>';

    var authAction = S.user
      ? '<a class="btn g lb" href="#dashboard">My Account</a>'
      : "";

    banner.innerHTML =
      '<div class="interview-status-bar">' +
      studentHtml +
      '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
      '<span class="' + aiClass + '">' + E(aiLabel) + '</span>' +
      authAction +
      '</div>' +
      '</div>';

  }

  function renderInterviewHistoryPanel() {
    var panel = $("interview-history-panel");
    if (!panel) return;

    if (!S.user) {
      panel.innerHTML =
        '<div class="card">' +
        '<h3>📊 Your Private Interview History</h3>' +
        '<p style="color:var(--mut);margin-top:6px">Sign in with your student account to track scores across Technical, HR, Coding, Core CS, Resume, Company, and GD rounds. Each student\'s history is strictly isolated.</p>' +
        '<div style="margin-top:14px"><a class="btn lb" href="#dashboard">Sign In / Create Account →</a></div>' +
        '</div>';
      return;
    }

    var list = S.interviews || [];
    if (!list.length) {
      panel.innerHTML =
        '<div class="card">' +
        '<h3>📊 Your Private Interview History</h3>' +
        '<p style="color:var(--mut);margin-top:6px">No completed interview sessions yet for <b>' + E(S.user.name) + '</b>. Choose any track above to start your first AI mock interview!</p>' +
        '</div>';
      return;
    }

    var avgPct = Math.round(list.reduce(function (acc, item) { return acc + (item.percentage || 0); }, 0) / list.length);
    var bestPct = Math.max.apply(null, list.map(function (item) { return item.percentage || 0; }));

    var rowsHtml = list.map(function (item, idx) {
      var detailsHtml = (item.details || []).map(function (d, qIdx) {
        return (
          '<div style="padding:10px 12px;border-radius:10px;background:var(--card);border:1px solid var(--bd);margin-top:8px">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
          '<b style="font-size:0.86rem">Q' + (qIdx + 1) + ': ' + E(d.question) + '</b>' +
          '<span style="font-weight:700;color:' + (d.skipped ? "var(--mut)" : "var(--b)") + '">' +
          (d.skipped ? "Skipped (Not Scored)" : (d.score + "/10")) +
          '</span>' +
          '</div>' +
          (d.userAns ? '<p style="font-size:0.82rem;color:var(--mut);margin-top:6px"><b>Your Answer:</b> ' + E(d.userAns.slice(0, 260)) + (d.userAns.length > 260 ? "..." : "") + '</p>' : "") +
          (d.idealAnswer ? '<p style="font-size:0.82rem;color:var(--tx);margin-top:4px"><b>Suggested Ideal Answer:</b> ' + E(d.idealAnswer) + '</p>' : "") +
          '</div>'
        );
      }).join("");

      return (
        '<div class="history-item-card">' +
        '<div class="history-item-top">' +
        '<div>' +
        '<b style="font-size:1.02rem">' + E(item.track || item.role) + '</b>' +
        '<span class="tech-tag" style="margin-left:8px">' + E(item.role || "") + '</span><br>' +
        '<small style="color:var(--mut)">' + E(item.date) + ' · ' + E(item.difficulty || "Medium") + ' · ' + E(item.mode || "Text") + ' · ' + E(item.evaluatedCount || item.questionsCount || 0) + ' answered</small>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<span class="score-pill" style="font-size:0.9rem;padding:4px 12px">' + item.score + '/10 (' + item.percentage + '%)</span>' +
        '<button class="icon-btn btn-toggle-hist-detail" data-idx="' + idx + '">Details ▾</button>' +
        (item.id ? '<button class="icon-btn btn-del-hist" data-id="' + E(item.id) + '" style="color:var(--bad)">Delete</button>' : "") +
        '</div>' +
        '</div>' +
        '<div class="history-mini-rubric">' +
        '<span>Tech: <b>' + (item.technicalScore || "-") + '</b></span>' +
        '<span>Comm: <b>' + (item.communicationScore || "-") + '</b></span>' +
        '<span>Problem-Solving: <b>' + (item.problemSolvingScore || "-") + '</b></span>' +
        '<span>Relevance: <b>' + (item.relevanceScore || "-") + '</b></span>' +
        '<span>Clarity: <b>' + (item.clarityScore || "-") + '</b></span>' +
        '</div>' +
        '<div id="hist-detail-' + idx + '" style="display:none">' + detailsHtml + '</div>' +
        '</div>'
      );
    }).join("");

    panel.innerHTML =
      '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px">' +
      '<div>' +
      '<h3>📊 Interview History &amp; Progress (' + E(S.user.name) + ')</h3>' +
      '<small style="color:var(--mut)">Sessions: <b>' + list.length + '</b> · Average: <b>' + avgPct + '%</b> · Best: <b>' + bestPct + '%</b></small>' +
      '</div>' +
      '</div>' +
      rowsHtml +
      '</div>';

    panel.querySelectorAll(".btn-toggle-hist-detail").forEach(function (btn) {
      btn.onclick = function () {
        var el = $("hist-detail-" + btn.getAttribute("data-idx"));
        if (!el) return;
        var open = el.style.display === "none";
        el.style.display = open ? "block" : "none";
        btn.textContent = open ? "Hide ▴" : "Details ▾";
      };
    });

    panel.querySelectorAll(".btn-del-hist").forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute("data-id");
        if (!confirm("Delete this interview attempt from your account history?")) return;
        fetch("/api/interviews/" + encodeURIComponent(id), { method: "DELETE" })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.success) {
              S.interviews = S.interviews.filter(function (x) { return x.id !== id; });
              renderInterviewHistoryPanel();
              renderInterviewDashboard("All Interviews");
              toast("Interview attempt deleted.");
            }
          })
          .catch(function () { toast("Failed to delete attempt."); });
      };
    });
  }

  function initInterviews() {
    var tracks = Object.keys(DATA.INTERVIEWS || {});
    renderInterviewStatusBanner();
    pills("ip", ["All Interviews"].concat(tracks), function (selected) {
      renderInterviewDashboard(selected);
    });
  }

  // ── 1. Interview Dashboard ──
  function renderInterviewDashboard(filterKey) {
    stopSpeechAndMic();
    if (interviewTimerInterval) { clearInterval(interviewTimerInterval); interviewTimerInterval = null; }

    var dashView = $("interview-dashboard-view");
    var configView = $("interview-config-view");
    var roomView = $("interview-room-view");
    if (!dashView || !configView || !roomView) return;

    dashView.style.display = "block";
    configView.style.display = "none";
    roomView.style.display = "none";

    renderInterviewStatusBanner();
    renderInterviewHistoryPanel();

    var grid = $("interview-tracks-grid");
    if (!grid) return;
    grid.innerHTML = "";

    var tracks = Object.keys(DATA.INTERVIEWS || {});
    if (filterKey && filterKey !== "All Interviews") {
      tracks = tracks.filter(function (t) { return t === filterKey; });
    }

    tracks.forEach(function (tKey) {
      var track = DATA.INTERVIEWS[tKey];
      var d = document.createElement("div");
      d.className = "interview-track-card fade-up";

      var attempts = S.user
        ? (S.interviews || []).filter(function (item) { return item.track === tKey || item.role === tKey; })
        : [];
      var latestAttempt = attempts[0];
      var statusBadge = latestAttempt
        ? '<span class="tech-tag" style="color:var(--ok);border-color:var(--ok)">Latest: ' + latestAttempt.percentage + '% (' + attempts.length + 'x)</span>'
        : '<span class="tech-tag">Ready to Practice</span>';

      d.innerHTML =
        '<div>' +
        '<div class="track-header">' +
        '<div style="display:flex;align-items:center;gap:12px">' +
        '<div class="ic" style="font-size:1.8rem;margin:0">' + (track.icon || "🤖") + '</div>' +
        '<div>' +
        '<h3 style="margin:0;font-size:1.15rem">' + E(tKey) + '</h3>' +
        '<small style="color:var(--mut)">' + E(track.role) + '</small>' +
        '</div>' +
        '</div>' +
        statusBadge +
        '</div>' +

        '<div style="margin:14px 0 10px;padding:12px;border-radius:12px;background:color-mix(in srgb,var(--bg) 60%,transparent);border:1px solid var(--bd);display:flex;align-items:center;gap:12px">' +
        '<div class="interviewer-avatar" style="width:42px;height:42px;font-size:1.3rem">' + (track.avatar || "👨‍💻") + '</div>' +
        '<div>' +
        '<b style="font-size:0.92rem">' + E(track.interviewer) + '</b><br>' +
        '<small style="color:var(--mut)">' + E(track.title) + '</small>' +
        '</div>' +
        '</div>' +

        '<div class="meta" style="margin:12px 0">' +
        '<span>' + (track.isCoding ? "💻 Code Editor" : (track.isResumeBased ? "📄 Resume Upload" : "🤖 AI Generated")) + '</span>' +
        '<span>🎙️ Text &amp; Voice</span>' +
        '<span>⚡ Dynamic Follow-ups</span>' +
        '</div>' +
        '</div>' +

        '<div style="margin-top:16px">' +
        '<button class="btn" style="width:100%;text-align:center">' +
        'Configure &amp; Start Session 🚀' +
        '</button>' +
        '</div>';

      d.querySelector("button").onclick = function () {
        openInterviewConfig(tKey);
      };

      grid.appendChild(d);
    });

    addTilt();
    observeAll();
  }

  // ── 2. Interview Configuration ──
  function openInterviewConfig(trackKey) {
    activeTrackKey = trackKey;
    var track = DATA.INTERVIEWS[trackKey];
    var dashView = $("interview-dashboard-view");
    var configView = $("interview-config-view");
    var roomView = $("interview-room-view");
    if (!dashView || !configView || !roomView || !track) return;

    dashView.style.display = "none";
    configView.style.display = "block";
    roomView.style.display = "none";

    var isResume = Boolean(track.isResumeBased);
    var isCoding = Boolean(track.isCoding);
    var isGD = Boolean(track.isGD);
    var isCompany = trackKey === "Company-Based Practice Interview";

    sessionResumePayload = null;
    sessionExtractedMeta = null;

    var presetsHtml = (track.rolePresets || []).map(function (rp) {
      return '<button type="button" class="icon-btn role-preset-btn" style="font-size:0.76rem;padding:4px 10px">' + E(rp) + '</button>';
    }).join("");

    configView.innerHTML =
      '<div class="interview-config-modal-card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap">' +
      '<span class="chip">' + (track.icon || "🤖") + " " + E(trackKey) + '</span>' +
      '<button class="btn g" id="btn-cancel-config" style="padding:6px 14px;font-size:0.84rem">← Back to Tracks</button>' +
      '</div>' +

      '<h2>Session Setup &amp; Preferences</h2>' +
      '<p style="color:var(--mut);font-size:0.94rem">Configure your AI interviewer, difficulty, mode, and role target before entering the room.</p>' +

      (isResume ?
        '<div style="margin:16px 0">' +
        '<label style="font-weight:700;font-size:0.92rem;display:block;margin-bottom:8px">Upload or Paste Your Resume (.pdf, .docx, .txt, .md):</label>' +
        '<div class="resume-drop-zone" id="resume-drop-zone">' +
        '<div style="font-size:2rem;margin-bottom:6px">📄</div>' +
        '<b>Select a resume file or paste text below</b>' +
        '<p style="color:var(--mut);font-size:0.84rem;margin-top:4px">Processed strictly in memory to generate questions from your real skills &amp; projects.</p>' +
        '<div style="margin:12px auto 0;display:flex;justify-content:center;gap:10px;flex-wrap:wrap">' +
        '<input type="file" id="resume-file-input" accept=".txt,.md,.pdf,.docx" style="max-width:300px;padding:8px;margin:0">' +
        '<button type="button" class="btn g lb" id="btn-clear-resume">Clear Resume Data</button>' +
        '</div>' +
        '<div id="resume-file-badge" style="margin-top:8px;font-size:0.82rem;color:var(--b)"></div>' +
        '<textarea id="resume-text-input" placeholder="Or paste your resume text here (Summary, Technical Skills, Projects, Experience)..." style="margin-top:12px;width:100%;max-width:100%;height:110px;font-size:0.85rem"></textarea>' +
        '</div>' +
        '<label class="consent-check-row">' +
        '<input type="checkbox" id="cfg-resume-consent">' +
        '<span><b>Privacy &amp; Consent:</b> I consent to ASPIREX analyzing my uploaded resume text in memory to generate tailored interview questions for this session. My resume file is never stored permanently on disk or shared with other students.</span>' +
        '</label>' +
        '</div>' : "") +

      '<div class="config-grid">' +
      '<div class="config-item" style="grid-column:1 / -1">' +
      '<label>Target Job Role</label>' +
      '<input type="text" id="cfg-role" value="' + E(track.role) + '" style="max-width:100%" />' +
      (presetsHtml ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + presetsHtml + '</div>' : "") +
      '</div>' +

      (isCompany ?
        '<div class="config-item" style="grid-column:1 / -1">' +
        '<label>Target Company / Hiring Pattern</label>' +
        '<select id="cfg-company">' +
        (track.companies || ["Amazon", "Google", "Microsoft", "TCS / Infosys / Wipro"]).map(function (c) {
          return '<option value="' + E(c) + '">' + E(c) + '</option>';
        }).join("") +
        '</select>' +
        '</div>' : "") +

      (isCoding ?
        '<div class="config-item" style="grid-column:1 / -1">' +
        '<label>Coding Language</label>' +
        '<select id="cfg-lang">' +
        '<option value="JavaScript">JavaScript (Node / ES6)</option>' +
        '<option value="Python">Python 3</option>' +
        '<option value="Java">Java</option>' +
        '<option value="C++">C++</option>' +
        '</select>' +
        '</div>' : "") +

      (isGD ?
        '<div class="config-item" style="grid-column:1 / -1">' +
        '<label>Group Discussion Theme</label>' +
        '<select id="cfg-gd-focus">' +
        (track.gdTopics || []).map(function (t) {
          return '<option value="' + E(t) + '">' + E(t) + '</option>';
        }).join("") +
        '</select>' +
        '</div>' : "") +

      '<div class="config-item">' +
      '<label>Experience Level</label>' +
      '<select id="cfg-exp">' +
      '<option>Student / Fresher (0-1 Years)</option>' +
      '<option>Junior Developer (1-2 Years)</option>' +
      '<option>Mid-Level Engineer (3-5 Years)</option>' +
      '</select>' +
      '</div>' +

      '<div class="config-item">' +
      '<label>Interview Difficulty</label>' +
      '<select id="cfg-diff">' +
      '<option value="Medium">Medium (Standard Campus Assessment)</option>' +
      '<option value="Hard">Hard (Product / Tier-1 Round)</option>' +
      '<option value="Easy">Easy (Foundational Screening)</option>' +
      '</select>' +
      '</div>' +

      '<div class="config-item">' +
      '<label>Number of Questions</label>' +
      '<select id="cfg-num">' +
      '<option value="3">3 Questions (~10 mins)</option>' +
      '<option value="5">5 Questions (~20 mins)</option>' +
      '<option value="7">7 Questions (~30 mins)</option>' +
      '</select>' +
      '</div>' +

      '<div class="config-item">' +
      '<label>Interview Duration</label>' +
      '<select id="cfg-dur">' +
      '<option value="10">10 Minutes</option>' +
      '<option value="15" selected>15 Minutes</option>' +
      '<option value="25">25 Minutes</option>' +
      '<option value="35">35 Minutes</option>' +
      '</select>' +
      '</div>' +

      '<div class="config-item" style="grid-column:1 / -1">' +
      '<label>Interview Mode</label>' +
      '<select id="cfg-mode">' +
      '<option value="Hybrid (Text + Voice)">Hybrid (Text + Voice Dictation &amp; AI Audio)</option>' +
      '<option value="Voice Mode">Voice Mode (AI Audio + Speech-to-Text)</option>' +
      '<option value="Text Mode">Text Mode (Typed Responses Only)</option>' +
      '</select>' +
      '</div>' +
      '</div>' +

      '<div class="ai-disclaimer-pill" style="margin-bottom:18px;width:100%">' +
      'ℹ️ <b>Important Notice:</b> AI evaluation is an educational estimate to help you practice and improve — it is not a guaranteed or official hiring assessment.' +
      '</div>' +

      '<div id="cfg-status-box"></div>' +

      '<div style="display:flex;gap:12px;justify-content:flex-end;flex-wrap:wrap">' +
      '<button class="btn" id="btn-launch-room" style="padding:12px 28px;font-size:1rem">' +
      'Prepare AI Interview Room 🎙️' +
      '</button>' +
      '</div>' +
      '</div>';

    configView.querySelectorAll(".role-preset-btn").forEach(function (btn) {
      btn.onclick = function () { $("cfg-role").value = btn.textContent; };
    });

    if (isResume) {
      var fileInp = $("resume-file-input");
      var badge = $("resume-file-badge");
      var textInp = $("resume-text-input");

      fileInp.onchange = function () {
        var file = fileInp.files && fileInp.files[0];
        if (!file) return;
        if (file.size > 4 * 1024 * 1024) {
          toast("Resume file must be under 4 MB.");
          fileInp.value = "";
          return;
        }
        var lower = file.name.toLowerCase();
        if (lower.endsWith(".txt") || lower.endsWith(".md")) {
          var r1 = new FileReader();
          r1.onload = function () {
            textInp.value = String(r1.result || "");
            sessionResumePayload = { fileName: file.name, resumeText: textInp.value };
            badge.textContent = "✓ Loaded text from " + file.name;
          };
          r1.readAsText(file);
        } else {
          var r2 = new FileReader();
          r2.onload = function () {
            var resStr = String(r2.result || "");
            var base64 = resStr.indexOf(",") >= 0 ? resStr.split(",")[1] : resStr;
            sessionResumePayload = { fileName: file.name, fileBase64: base64 };
            badge.textContent = "✓ Attached " + file.name + " (will be parsed securely in memory)";
          };
          r2.readAsDataURL(file);
        }
      };

      $("btn-clear-resume").onclick = function () {
        fileInp.value = "";
        textInp.value = "";
        sessionResumePayload = null;
        badge.textContent = "Resume data cleared.";
      };
    }

    $("btn-cancel-config").onclick = function () {
      sessionResumePayload = null;
      renderInterviewDashboard("All Interviews");
    };

    $("btn-launch-room").onclick = function () {
      activeTrackConfig.role = ($("cfg-role").value || track.role).trim();
      activeTrackConfig.company = $("cfg-company") ? $("cfg-company").value : "";
      activeTrackConfig.language = $("cfg-lang") ? $("cfg-lang").value : "JavaScript";
      activeTrackConfig.gdFocus = $("cfg-gd-focus") ? $("cfg-gd-focus").value : "";
      activeTrackConfig.experience = $("cfg-exp").value;
      activeTrackConfig.difficulty = $("cfg-diff").value;
      activeTrackConfig.numQuestions = parseInt($("cfg-num").value, 10) || 3;
      activeTrackConfig.durationMinutes = parseInt($("cfg-dur").value, 10) || 15;
      activeTrackConfig.mode = $("cfg-mode").value;

      voiceReadEnabled = activeTrackConfig.mode !== "Text Mode";

      if (isResume) {
        var consentChecked = $("cfg-resume-consent") && $("cfg-resume-consent").checked;
        if (!consentChecked) {
          toast("Please check the privacy consent box before analyzing your resume.");
          return;
        }
        var pastedText = ($("resume-text-input").value || "").trim();
        if (!pastedText && (!sessionResumePayload || !sessionResumePayload.fileBase64)) {
          toast("Please upload a resume file or paste your resume text.");
          return;
        }
        generateResumeQuestionsAndEnter(pastedText, sessionResumePayload);
      } else {
        generateAIQuestionsAndEnter();
      }
    };

    addTilt();
  }

  function showConfigApiError(message, code, fallbackFn) {
    var box = $("cfg-status-box");
    if (!box) return;
    box.innerHTML =
      '<div class="api-error-card">' +
      '<b>⚠️ AI Generation Issue</b>' +
      '<p style="color:var(--tx);font-size:0.9rem;margin:6px 0 12px">' + E(message) + '</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<button type="button" class="btn lb" id="btn-retry-gen">Retry AI Generation 🔄</button>' +
      (fallbackFn ? '<button type="button" class="btn g lb" id="btn-use-curated">Use Curated Practice Questions (Offline)</button>' : "") +
      '</div>' +
      '</div>';
    $("btn-retry-gen").onclick = function () {
      box.innerHTML = "";
      $("btn-launch-room").click();
    };
    if (fallbackFn && $("btn-use-curated")) {
      $("btn-use-curated").onclick = fallbackFn;
    }
  }

  function generateResumeQuestionsAndEnter(pastedText, filePayload) {
    var btn = $("btn-launch-room");
    var box = $("cfg-status-box");
    btn.disabled = true;
    btn.textContent = "Analyzing Resume Securely...";
    if (box) box.innerHTML = '<div class="followup-box">📄 Analyzing your skills and projects in memory via AI...</div>';

    var body = {
      consent: true,
      role: activeTrackConfig.role,
      experience: activeTrackConfig.experience,
      difficulty: activeTrackConfig.difficulty,
      numQuestions: activeTrackConfig.numQuestions
    };
    if (pastedText) body.resumeText = pastedText;
    else if (filePayload) {
      body.fileName = filePayload.fileName;
      body.fileBase64 = filePayload.fileBase64;
    }

    fetch("/api/ai/resume-parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        btn.textContent = "Prepare AI Interview Room 🎙️";
        if (res.ok && res.data && res.data.success && Array.isArray(res.data.questions) && res.data.questions.length) {
          sessionExtractedMeta = {
            skills: res.data.skills || [],
            projects: res.data.projects || []
          };
          activeIntroGreeting = res.data.greeting || "";
          sessionResumePayload = null;
          enterInterviewIntroStage(res.data.questions);
        } else {
          var errMsg = (res.data && res.data.error) || "Could not parse resume via AI backend.";
          var canFallback = res.data && (res.data.code === "NO_API_KEY" || res.data.code === "NETWORK_ERROR" || res.data.code === "TIMEOUT");
          showConfigApiError(errMsg, res.data && res.data.code, canFallback ? function () {
            activeIntroGreeting = "";
            enterInterviewIntroStage(DATA.INTERVIEWS[activeTrackKey].questions);
          } : null);
        }
      })
      .catch(function () {
        btn.disabled = false;
        btn.textContent = "Prepare AI Interview Room 🎙️";
        showConfigApiError("Network interruption while reaching AI backend. Please check connection and retry.", "NETWORK_ERROR", function () {
          activeIntroGreeting = "";
          enterInterviewIntroStage(DATA.INTERVIEWS[activeTrackKey].questions);
        });
      });
  }

  function generateAIQuestionsAndEnter() {
    var btn = $("btn-launch-room");
    var box = $("cfg-status-box");
    btn.disabled = true;
    btn.textContent = "Generating Tailored Questions...";
    if (box) box.innerHTML = '<div class="followup-box">🤖 Generating tailored questions for ' + E(activeTrackConfig.role) + '...</div>';

    fetch("/api/ai/generate-questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        track: activeTrackKey,
        role: activeTrackConfig.role,
        company: activeTrackConfig.company,
        language: activeTrackConfig.language,
        gdFocus: activeTrackConfig.gdFocus,
        experience: activeTrackConfig.experience,
        difficulty: activeTrackConfig.difficulty,
        numQuestions: activeTrackConfig.numQuestions,
        mode: activeTrackConfig.mode
      })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        btn.textContent = "Prepare AI Interview Room 🎙️";
        if (res.ok && res.data && res.data.success && Array.isArray(res.data.questions) && res.data.questions.length) {
          activeIntroGreeting = res.data.greeting || "";
          enterInterviewIntroStage(res.data.questions);
        } else {
          var errMsg = (res.data && res.data.error) || "Unable to generate AI questions.";
          showConfigApiError(errMsg, res.data && res.data.code, function () {
            activeIntroGreeting = "";
            enterInterviewIntroStage(DATA.INTERVIEWS[activeTrackKey].questions);
          });
        }
      })
      .catch(function () {
        btn.disabled = false;
        btn.textContent = "Prepare AI Interview Room 🎙️";
        showConfigApiError("Network error while generating questions. Retry or load curated practice questions.", "NETWORK_ERROR", function () {
          activeIntroGreeting = "";
          enterInterviewIntroStage(DATA.INTERVIEWS[activeTrackKey].questions);
        });
      });
  }

  // ── 3. AI Interview Room (Intro Stage -> Live Q&A -> Follow-ups) ──
  function enterInterviewIntroStage(questionsPool) {
    var dashView = $("interview-dashboard-view");
    var configView = $("interview-config-view");
    var roomView = $("interview-room-view");
    var stage = $("interview-stage");
    var track = DATA.INTERVIEWS[activeTrackKey];
    if (!dashView || !configView || !roomView || !stage || !track) return;

    dashView.style.display = "none";
    configView.style.display = "none";
    roomView.style.display = "block";

    // Build session question list up to requested count
    var pool = (questionsPool || track.questions || []).slice();
    while (pool.length < activeTrackConfig.numQuestions && track.questions && track.questions.length) {
      var nextItem = track.questions[pool.length % track.questions.length];
      if (!nextItem) break;
      pool.push(nextItem);
      if (pool.length >= 7) break;
    }
    interviewQuestions = pool.slice(0, activeTrackConfig.numQuestions);
    currentQIndex = 0;
    sessionAnswers = [];
    pendingFollowUp = null;
    interviewTotalSeconds = activeTrackConfig.durationMinutes * 60;
    interviewSecondsRemaining = interviewTotalSeconds;

    var studentGreetingName = S.user ? S.user.name.split(" ")[0] : "Candidate";
    var introMessage = activeIntroGreeting || ("Hello " + studentGreetingName + ", I'm " + track.interviewer + " (" + track.title + "). " + (track.intro || "Let's begin your structured mock interview."));
    var wantsVoice = activeTrackConfig.mode !== "Text Mode";

    var extractedHtml = "";
    if (sessionExtractedMeta && (sessionExtractedMeta.skills.length || sessionExtractedMeta.projects.length)) {
      extractedHtml =
        '<div style="margin:16px 0;padding:14px;border-radius:14px;background:color-mix(in srgb,var(--bg) 60%,transparent);border:1px solid var(--bd)">' +
        '<b style="font-size:0.88rem">📄 Extracted Resume Context (Used for This Session Only):</b>' +
        (sessionExtractedMeta.skills.length
          ? '<div class="tech-tags" style="margin-top:8px">' + sessionExtractedMeta.skills.map(function (s) { return '<span class="tech-tag">' + E(s) + '</span>'; }).join("") + '</div>'
          : "") +
        (sessionExtractedMeta.projects.length
          ? '<p style="font-size:0.84rem;color:var(--mut);margin-top:8px"><b>Projects detected:</b> ' + E(sessionExtractedMeta.projects.join(" · ")) + '</p>'
          : "") +
        '</div>';
    }

    setTimeout(function () {
      var mount = $("anime-interviewer-mount");
      if (mount && window.AspirexInterviewUI) {
        window.AspirexInterviewUI.renderAnimeInterviewer(mount, {
          questionText: activePromptText,
          autoSpeak: true,
          onTranscript: function (txt) {
            var ta = stage.querySelector("textarea");
            if (ta) ta.value = txt;
          }
        });
      }
    }, 0);

    stage.innerHTML =
      '<div class="interview-intro-card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px">' +
      '<div class="interviewer-info">' +
      '<div class="interviewer-avatar">' + E(track.avatar || "🤖") + '</div>' +
      '<div class="interviewer-meta">' +
      '<h4>' + E(track.interviewer) + '</h4>' +
      '<p style="font-size:0.85rem;color:var(--mut)">' + E(track.title) + '</p>' +
      '<span class="live-badge">AI Interviewer Ready</span>' +
      '</div>' +
      '</div>' +
      '<button class="btn g lb" id="btn-intro-cancel">← Change Config</button>' +
      '</div>' +

      '<div class="followup-box" style="font-size:1rem">' +
      '<b>🎙️ Interviewer Introduction:</b><br>' +
      E(introMessage) +
      '</div>' +

      extractedHtml +

      '<div class="intro-meta-grid">' +
      '<div class="intro-meta-item"><small>Track</small><b>' + E(activeTrackKey) + '</b></div>' +
      '<div class="intro-meta-item"><small>Target Role</small><b>' + E(activeTrackConfig.role) + '</b></div>' +
      '<div class="intro-meta-item"><small>Difficulty</small><b>' + E(activeTrackConfig.difficulty) + '</b></div>' +
      '<div class="intro-meta-item"><small>Questions</small><b>' + interviewQuestions.length + ' + Follow-ups</b></div>' +
      '<div class="intro-meta-item"><small>Time Limit</small><b>' + activeTrackConfig.durationMinutes + ' Mins</b></div>' +
      '<div class="intro-meta-item"><small>Mode</small><b>' + E(activeTrackConfig.mode) + '</b></div>' +
      '</div>' +

      (wantsVoice ?
        '<div class="permission-prompt-box" id="intro-mic-box">' +
        '<b>🎙️ Microphone Permission Notice:</b> Voice dictation uses your browser\'s speech recognition. Audio is never uploaded or stored on ASPIREX servers.<br>' +
        '<div style="margin-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">' +
        '<button type="button" class="mic-btn" id="btn-intro-mic-check">Allow &amp; Test Microphone</button>' +
        '<span id="intro-mic-status" style="font-size:0.84rem;color:var(--mut)">' + (micPermissionGranted ? "✓ Microphone permission granted" : "Permission not yet requested") + '</span>' +
        '</div>' +
        '</div>' : "") +

      '<div class="ai-disclaimer-pill" style="width:100%;margin-bottom:20px">' +
      'ℹ️ AI evaluations provide structured practice estimates — not guaranteed hiring decisions. Empty or gibberish answers will be rejected.' +
      '</div>' +

      '<div style="display:flex;justify-content:flex-end;gap:12px;flex-wrap:wrap">' +
      '<button class="btn" id="btn-begin-q1" style="padding:13px 30px">Start Interview (Question 1) →</button>' +
      '</div>' +
      '</div>';

    if (voiceReadEnabled) {
      setTimeout(function () { readAloud(introMessage); }, 300);
    }

    $("btn-intro-cancel").onclick = function () {
      stopSpeechAndMic();
      openInterviewConfig(activeTrackKey);
    };

    var micCheckBtn = $("btn-intro-mic-check");
    if (micCheckBtn) {
      micCheckBtn.onclick = function () {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          $("intro-mic-status").textContent = "Microphone API unavailable in this browser. You can still type answers.";
          return;
        }
        navigator.mediaDevices.getUserMedia({ audio: true })
          .then(function (stream) {
            micPermissionGranted = true;
            stream.getTracks().forEach(function (t) { t.stop(); });
            $("intro-mic-status").innerHTML = '<span style="color:var(--ok)">✓ Microphone ready!</span>';
            toast("Microphone access granted.");
          })
          .catch(function () {
            $("intro-mic-status").innerHTML = '<span style="color:var(--bad)">Permission denied. You can continue using text input.</span>';
          });
      };
    }

    $("btn-begin-q1").onclick = function () {
      stopSpeechAndMic();
      startInterviewTimer();
      renderInterviewQuestion();
    };
  }

  function startInterviewTimer() {
    if (interviewTimerInterval) clearInterval(interviewTimerInterval);
    interviewTimerInterval = setInterval(function () {
      interviewSecondsRemaining--;
      var timerEl = $("interview-room-timer");
      if (timerEl) {
        timerEl.textContent = formatTime(interviewSecondsRemaining);
        if (interviewSecondsRemaining <= 120) {
          timerEl.parentElement.style.color = "var(--bad)";
        }
      }
      if (interviewSecondsRemaining <= 0) {
        clearInterval(interviewTimerInterval);
        interviewTimerInterval = null;
        stopSpeechAndMic();
        toast("⏱️ Interview time expired! Compiling your session report.");
        renderFinalScorecard();
      }
    }, 1000);
  }

  function renderInterviewQuestion() {
    stopSpeechAndMic();
    var stage = $("interview-stage");
    var track = DATA.INTERVIEWS[activeTrackKey];
    if (!stage || !track) return;

    if (currentQIndex >= interviewQuestions.length) {
      renderFinalScorecard();
      return;
    }

    var qObj = interviewQuestions[currentQIndex];
    var totalQ = interviewQuestions.length;
    var isCodingTrack = Boolean(track.isCoding);
    var isFollowUpTurn = Boolean(pendingFollowUp);
    var activePromptText = isFollowUpTurn ? pendingFollowUp : qObj.q;

    var selectedLang = activeTrackConfig.language || "JavaScript";
    var starterMap = track.starterTemplates || {};
    var defaultStarter = (selectedLang === "JavaScript" && qObj.starterCode)
      ? qObj.starterCode
      : (starterMap[selectedLang] || track.starterCode || "// Write your solution here\n");

    setTimeout(function () {
      var mount = $("anime-interviewer-mount");
      if (mount && window.AspirexInterviewUI) {
        window.AspirexInterviewUI.renderAnimeInterviewer(mount, {
          questionText: activePromptText,
          autoSpeak: true,
          onTranscript: function (txt) {
            var ta = stage.querySelector("textarea");
            if (ta) ta.value = txt;
          }
        });
      }
    }, 0);

    stage.innerHTML =
      '<div id="anime-interviewer-mount"></div>' +
      '<div class="interview-header">' +
      '<div class="interviewer-info">' +
      '<div class="interviewer-avatar">' + (track.avatar || "🤖") + '</div>' +
      '<div class="interviewer-meta">' +
      '<h4>' + E(track.interviewer) + '</h4>' +
      '<p style="font-size:0.85rem;color:var(--mut)">' + E(activeTrackConfig.role || track.title) + '</p>' +
      '<span class="live-badge">Live AI Interview Session</span>' +
      '</div>' +
      '</div>' +
      '<div class="interview-controls">' +
      '<div class="test-timer" style="font-size:0.95rem;padding:4px 12px">' +
      '⏱ <span id="interview-room-timer">' + formatTime(interviewSecondsRemaining) + '</span>' +
      '</div>' +
      '<button class="icon-btn' + (voiceReadEnabled ? " active" : "") + '" id="btn-toggle-voice">' +
      (voiceReadEnabled ? "🔊 Voice: On" : "🔇 Voice: Off") +
      '</button>' +
      '<button class="icon-btn" id="btn-end-interview" style="color:var(--bad)">End Interview</button>' +
      '<span class="q-tag" style="font-size:0.85rem;padding:6px 14px">' +
      (isFollowUpTurn ? "Q " + (currentQIndex + 1) + " · Follow-up" : "Q " + (currentQIndex + 1) + " of " + totalQ) +
      '</span>' +
      '</div>' +
      '</div>' +

      '<div class="question-card">' +
      '<div class="q-tag-row">' +
      '<span class="q-tag">' + E(isFollowUpTurn ? "Dynamic Follow-Up" : (qObj.category || activeTrackKey)) + '</span>' +
      '<span class="df ' + E(qObj.difficulty || "Medium") + '">' + E(qObj.difficulty || "Medium") + '</span>' +
      '<span class="tech-tag" style="font-size:0.75rem">' + E(activeTrackConfig.experience) + '</span>' +
      (activeTrackConfig.company ? '<span class="tech-tag" style="font-size:0.75rem">' + E(activeTrackConfig.company) + '</span>' : "") +
      '</div>' +
      (isFollowUpTurn
        ? '<p style="font-size:0.84rem;color:var(--mut);margin-bottom:8px">Original Question: ' + E(qObj.q) + '</p>'
        : "") +
      '<div class="q-text">' + E(activePromptText) + '</div>' +
      (!isFollowUpTurn && qObj.hint ?
        '<div class="q-hint" id="q-hint-box" style="display:none">' +
        '<b>💡 Guidance:</b> ' + E(qObj.hint) +
        '</div>' : "") +
      '</div>' +

      (isCodingTrack ?
        '<div class="code-editor-wrap">' +
        '<div class="code-editor-header">' +
        '<span>💻 Live Code Editor</span>' +
        '<div class="code-toolbar-btns">' +
        '<select id="code-lang-select">' +
        ["JavaScript", "Python", "Java", "C++"].map(function (lang) {
          return '<option value="' + lang + '"' + (lang === selectedLang ? " selected" : "") + '>' + lang + '</option>';
        }).join("") +
        '</select>' +
        '<button type="button" id="btn-reset-code">Reset</button>' +
        '<button type="button" id="btn-run-js" style="' + (selectedLang === "JavaScript" ? "" : "display:none") + '">▶ Run JS Check</button>' +
        '</div>' +
        '</div>' +
        '<textarea class="code-editor-area" id="code-editor-input" spellcheck="false">' + E(defaultStarter) + '</textarea>' +
        '<div class="code-console-out" id="code-console-out" style="display:none"></div>' +
        '</div>' : "") +

      '<div id="mic-permission-gate" style="display:none"></div>' +

      '<div class="response-card" id="response-box">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px">' +
      '<label style="font-weight:600;font-size:0.92rem;margin:0">' +
      (isCodingTrack ? "Explain Your Approach, Complexity &amp; Edge Cases:" : "Your Candidate Response:") +
      '</label>' +
      '<small id="ans-word-count" style="color:var(--mut)">0 words</small>' +
      '</div>' +
      '<div class="voice-live-strip" id="voice-live-strip">' +
      '<span>🔴 <b>Listening...</b> Speak clearly.</span>' +
      '<span id="voice-interim-text" style="color:var(--mut);font-style:italic"></span>' +
      '</div>' +
      '<textarea id="ans-input" placeholder="' +
      (isCodingTrack
        ? "Explain your algorithm, time/space complexity (Big-O), and boundary cases..."
        : (track.isGD
          ? "Present your viewpoint with clear structure, evidence, and balanced reasoning..."
          : "Explain your thought process, architecture, edge cases, and examples...")) +
      '"></textarea>' +
      '<div class="validation-error-msg" id="ans-validation-error"></div>' +
      '<div class="response-actions">' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      (activeTrackConfig.mode !== "Text Mode"
        ? '<button type="button" class="mic-btn" id="btn-mic">🎙️ <span>Speak Answer</span></button>'
        : "") +
      '<button type="button" class="icon-btn" id="btn-hear-q">🔊 Repeat</button>' +
      (!isFollowUpTurn && qObj.hint ? '<button type="button" class="icon-btn" id="btn-show-hint">💡 Hint</button>' : "") +
      '<button type="button" class="icon-btn" id="btn-skip-q" style="color:var(--mut)">Skip ⏭️</button>' +
      '</div>' +
      '<button type="button" class="btn" id="btn-submit-ans" style="padding:10px 24px">Submit &amp; Evaluate 🚀</button>' +
      '</div>' +
      '</div>' +

      '<div id="eval-container"></div>';

    if (voiceReadEnabled) {
      setTimeout(function () { readAloud(activePromptText); }, 350);
    }

    $("btn-toggle-voice").onclick = function () {
      voiceReadEnabled = !voiceReadEnabled;
      this.classList.toggle("active", voiceReadEnabled);
      this.textContent = voiceReadEnabled ? "🔊 Voice: On" : "🔇 Voice: Off";
      if (!voiceReadEnabled) stopSpeechAndMic();
      else readAloud(activePromptText);
    };

    $("btn-hear-q").onclick = function () {
      var prev = voiceReadEnabled;
      voiceReadEnabled = true;
      readAloud(activePromptText);
      voiceReadEnabled = prev;
    };

    var hintBtn = $("btn-show-hint");
    if (hintBtn) {
      hintBtn.onclick = function () {
        var hBox = $("q-hint-box");
        if (!hBox) return;
        var isHidden = hBox.style.display === "none";
        hBox.style.display = isHidden ? "block" : "none";
        this.textContent = isHidden ? "💡 Hide Hint" : "💡 Hint";
      };
    }

    $("btn-end-interview").onclick = function () {
      var evaluatedCount = sessionAnswers.filter(function (a) { return !a.skipped; }).length;
      var msg = evaluatedCount > 0
        ? "End the interview now and compile your scorecard from the " + evaluatedCount + " evaluated answer(s)?"
        : "You haven't completed any evaluated answers yet. End session without saving?";
      if (confirm(msg)) {
        stopSpeechAndMic();
        if (evaluatedCount > 0) renderFinalScorecard();
        else renderInterviewDashboard("All Interviews");
      }
    };

    // Coding editor enhancements (Tab indentation, language switcher, JS check)
    var codeArea = $("code-editor-input");
    if (codeArea) {
      codeArea.addEventListener("keydown", function (e) {
        if (e.key === "Tab") {
          e.preventDefault();
          var start = this.selectionStart;
          var end = this.selectionEnd;
          this.value = this.value.substring(0, start) + "  " + this.value.substring(end);
          this.selectionStart = this.selectionEnd = start + 2;
        }
      });

      var langSelect = $("code-lang-select");
      var runJsBtn = $("btn-run-js");
      var consoleOut = $("code-console-out");

      langSelect.onchange = function () {
        activeTrackConfig.language = langSelect.value;
        var tmpl = (track.starterTemplates && track.starterTemplates[langSelect.value]) || "// Write your solution\n";
        codeArea.value = tmpl;
        if (runJsBtn) runJsBtn.style.display = langSelect.value === "JavaScript" ? "inline-block" : "none";
        if (consoleOut) consoleOut.style.display = "none";
      };

      $("btn-reset-code").onclick = function () {
        var lang = langSelect.value;
        codeArea.value = (lang === "JavaScript" && qObj.starterCode)
          ? qObj.starterCode
          : ((track.starterTemplates && track.starterTemplates[lang]) || "// Write your solution\n");
      };

      if (runJsBtn) {
        runJsBtn.onclick = function () {
          consoleOut.style.display = "block";
          var logs = [];
          var fakeConsole = {
            log: function () {
              var parts = [].slice.call(arguments).map(function (a) {
                try { return typeof a === "object" ? JSON.stringify(a) : String(a); } catch (e) { return String(a); }
              });
              logs.push(parts.join(" "));
            }
          };
          try {
            var fn = new Function("console", codeArea.value);
            fn(fakeConsole);
            consoleOut.textContent = logs.length ? "▶ Output:\n" + logs.join("\n") : "✓ Syntax OK (no console.log output)";
            consoleOut.style.color = "#38ef7d";
          } catch (err) {
            consoleOut.textContent = "✖ Runtime / Syntax Error:\n" + err.message;
            consoleOut.style.color = "#ff6b8a";
          }
        };
      }
    }

    var ansInput = $("ans-input");
    var wordCountEl = $("ans-word-count");
    var valErrEl = $("ans-validation-error");

    ansInput.addEventListener("input", function () {
      var wc = ansInput.value.trim() ? ansInput.value.trim().split(/\s+/).length : 0;
      if (wordCountEl) wordCountEl.textContent = wc + (wc === 1 ? " word" : " words");
      if (valErrEl) valErrEl.style.display = "none";
    });

    // Microphone permission & speech-to-text handling
    var micBtn = $("btn-mic");
    if (micBtn) {
      function startSpeechCapture() {
        if (!recognition) {
          toast("Speech Recognition is not supported in this browser. Please type your response.");
          return;
        }
        try {
          recognition.start();
          isRecording = true;
          micBtn.classList.add("recording");
          micBtn.querySelector("span").textContent = "Stop Recording";
          $("voice-live-strip").classList.add("on");
        } catch (err) {
          toast("Could not start speech recognition: " + err.message);
        }
      }

      micBtn.onclick = function () {
        if (!recognition) {
          toast("Speech Recognition is not supported by your browser. Please type your response.");
          return;
        }
        if (isRecording) {
          recognition.stop();
          isRecording = false;
          micBtn.classList.remove("recording");
          micBtn.querySelector("span").textContent = "Speak Answer";
          $("voice-live-strip").classList.remove("on");
          return;
        }

        if (micPermissionGranted) {
          navigator.mediaDevices.getUserMedia({ audio: true })
            .then(function (stream) {
              stream.getTracks().forEach(function (t) { t.stop(); });
              startSpeechCapture();
            })
            .catch(function () {
              micPermissionGranted = false;
              toast("Microphone access denied. Please allow permission in your browser settings.");
            });
          return;
        }

        // Ask explicit permission in-UI BEFORE calling getUserMedia
        var gate = $("mic-permission-gate");
        gate.style.display = "block";
        gate.innerHTML =
          '<div class="permission-prompt-box">' +
          '<b>🎙️ Microphone Permission Required</b>' +
          '<p style="font-size:0.86rem;color:var(--mut);margin:6px 0 12px">ASPIREX requests microphone access solely to transcribe your spoken interview answer into text in real time. No raw audio is recorded or saved.</p>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button type="button" class="btn lb" id="btn-grant-mic">Allow Microphone &amp; Start</button>' +
          '<button type="button" class="btn g lb" id="btn-deny-mic">Cancel (Type Instead)</button>' +
          '</div>' +
          '</div>';

        $("btn-deny-mic").onclick = function () {
          gate.style.display = "none";
          gate.innerHTML = "";
        };

        $("btn-grant-mic").onclick = function () {
          gate.style.display = "none";
          gate.innerHTML = "";
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            toast("Microphone API unavailable in this browser.");
            return;
          }
          navigator.mediaDevices.getUserMedia({ audio: true })
            .then(function (stream) {
              micPermissionGranted = true;
              stream.getTracks().forEach(function (t) { t.stop(); });
              startSpeechCapture();
            })
            .catch(function () {
              toast("Microphone permission was denied. You can type your response below.");
            });
        };
      };

      if (recognition) {
        recognition.onresult = function (event) {
          var finalChunk = "";
          var interimChunk = "";
          for (var i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) finalChunk += event.results[i][0].transcript;
            else interimChunk += event.results[i][0].transcript;
          }
          var interimEl = $("voice-interim-text");
          if (interimEl) interimEl.textContent = interimChunk;
          if (finalChunk) {
            ansInput.value = (ansInput.value ? ansInput.value + " " : "") + finalChunk.trim();
            ansInput.dispatchEvent(new Event("input"));
          }
        };
        recognition.onerror = function (ev) {
          isRecording = false;
          micBtn.classList.remove("recording");
          micBtn.querySelector("span").textContent = "Speak Answer";
          if ($("voice-live-strip")) $("voice-live-strip").classList.remove("on");
          if (ev && ev.error === "not-allowed") toast("Microphone permission denied.");
        };
        recognition.onend = function () {
          isRecording = false;
          micBtn.classList.remove("recording");
          micBtn.querySelector("span").textContent = "Speak Answer";
          if ($("voice-live-strip")) $("voice-live-strip").classList.remove("on");
        };
      }
    }

    $("btn-skip-q").onclick = function () {
      stopSpeechAndMic();
      sessionAnswers.push({
        question: activePromptText,
        category: isFollowUpTurn ? "Follow-up" : qObj.category,
        userAns: "",
        skipped: true,
        score: null,
        idealAnswer: qObj.modelAnswer || ""
      });
      pendingFollowUp = null;
      if (!isFollowUpTurn) currentQIndex++;
      else currentQIndex++;
      renderInterviewQuestion();
    };

    $("btn-submit-ans").onclick = function () {
      var codeText = codeArea ? codeArea.value : "";
      var explanationText = ansInput.value.trim();

      var check = validateAnswerClient(explanationText, codeText, isCodingTrack, activePromptText);
      if (!check.valid) {
        valErrEl.textContent = "⚠️ " + check.reason;
        valErrEl.style.display = "block";
        toast(check.reason);
        return;
      }

      stopSpeechAndMic();
      evaluateAnswerViaBackend(qObj, activePromptText, explanationText, codeText, isCodingTrack, isFollowUpTurn);
    };
  }

  // ── 4. AI Evaluation Engine (Real Backend API, Zero Fake Scores) ──
  function evaluateAnswerViaBackend(qObj, activePromptText, userAns, codeText, isCoding, isFollowUpTurn) {
    var evalContainer = $("eval-container");
    var submitBtn = $("btn-submit-ans");
    if (submitBtn) submitBtn.disabled = true;

    if (evalContainer) {
      evalContainer.innerHTML =
        '<div class="card" style="text-align:center;padding:28px"><div class="ic" style="font-size:1.8rem">🤖</div><b>Evaluating your response against 5 placement rubrics...</b><p style="color:var(--mut);font-size:0.86rem;margin-top:6px">Checking technical accuracy, communication, problem-solving, relevance, and clarity.</p></div>';
    }

    fetch("/api/ai/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        track: activeTrackKey,
        role: activeTrackConfig.role,
        experience: activeTrackConfig.experience,
        difficulty: activeTrackConfig.difficulty,
        category: qObj.category || activeTrackKey,
        question: activePromptText,
        answer: userAns,
        code: codeText,
        isCoding: isCoding,
        language: activeTrackConfig.language,
        isFollowUp: isFollowUpTurn,
        allowFollowUp: !isFollowUpTurn
      })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (submitBtn) submitBtn.disabled = false;

        if (res.ok && res.data && res.data.success && res.data.evaluation) {
          renderEvaluationCard(qObj, activePromptText, userAns, codeText, res.data.evaluation, isFollowUpTurn, "gemini");
          return;
        }

        // Validation error returned by backend
        if (res.data && res.data.code === "INVALID_ANSWER") {
          evalContainer.innerHTML = "";
          var valErrEl = $("ans-validation-error");
          if (valErrEl) {
            valErrEl.textContent = "⚠️ " + res.data.error;
            valErrEl.style.display = "block";
          }
          toast(res.data.error);
          return;
        }

        // AI API unavailable / key missing / upstream error -> show honest error + retry (never fake scores!)
        renderEvaluationErrorState(qObj, activePromptText, userAns, codeText, isCoding, isFollowUpTurn,
          (res.data && res.data.error) || "AI evaluation service returned an error.",
          res.data && res.data.code
        );
      })
      .catch(function () {
        if (submitBtn) submitBtn.disabled = false;
        renderEvaluationErrorState(qObj, activePromptText, userAns, codeText, isCoding, isFollowUpTurn,
          "Network interruption while contacting the AI evaluation server. Your answer is preserved — please retry.",
          "NETWORK_ERROR"
        );
      });
  }

  function renderEvaluationErrorState(qObj, activePromptText, userAns, codeText, isCoding, isFollowUpTurn, errMsg, errCode) {
    var evalContainer = $("eval-container");
    if (!evalContainer) return;

    evalContainer.innerHTML =
      '<div class="api-error-card">' +
      '<h4 style="margin-bottom:6px">⚠️ AI Evaluation Unavailable</h4>' +
      '<p style="font-size:0.9rem;color:var(--tx);margin-bottom:14px">' + E(errMsg) + '</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<button type="button" class="btn lb" id="btn-retry-eval">Retry AI Evaluation 🔄</button>' +
      '<button type="button" class="btn g lb" id="btn-reveal-model-unscored">View Suggested Ideal Answer (Unscored) &amp; Continue</button>' +
      '</div>' +
      '</div>';

    $("btn-retry-eval").onclick = function () {
      evaluateAnswerViaBackend(qObj, activePromptText, userAns, codeText, isCoding, isFollowUpTurn);
    };

    $("btn-reveal-model-unscored").onclick = function () {
      evalContainer.innerHTML =
        '<div class="eval-card">' +
        '<div class="eval-top">' +
        '<div><h4>📖 Model Answer Reference (Not AI-Scored)</h4><small style="color:var(--mut)">Live AI grading was unavailable, so no fake score was recorded.</small></div>' +
        '<span class="tech-tag">Unscored Practice</span>' +
        '</div>' +
        '<div class="eval-section">' +
        '<h5 style="color:var(--b)">💡 Suggested Ideal Answer:</h5>' +
        '<div class="model-answer">' + E(qObj.modelAnswer || "Emphasize core principles, concrete examples, complexity/trade-offs, and edge cases.") + '</div>' +
        '</div>' +
        '<div style="text-align:right;margin-top:16px">' +
        '<button type="button" class="btn" id="btn-continue-after-unscored">' +
        (currentQIndex + 1 < interviewQuestions.length ? "Next Question ➡️" : "Finish Session 🏁") +
        '</button>' +
        '</div>' +
        '</div>';

      sessionAnswers.push({
        question: activePromptText,
        category: qObj.category,
        userAns: userAns + (codeText ? "\n[Code]\n" + codeText : ""),
        skipped: true,
        score: null,
        idealAnswer: qObj.modelAnswer || "",
        recCourse: qObj.recCourse,
        recRoadmap: qObj.recRoadmap,
        recNote: qObj.recNote,
        recPractice: qObj.recPractice
      });

      $("btn-continue-after-unscored").onclick = function () {
        pendingFollowUp = null;
        currentQIndex++;
        renderInterviewQuestion();
      };
    };
  }

  function renderEvaluationCard(qObj, activePromptText, userAns, codeText, evalData, isFollowUpTurn, source) {
    var evalContainer = $("eval-container");
    if (!evalContainer) return;

    var evalResult = {
      question: activePromptText,
      category: isFollowUpTurn ? "Dynamic Follow-Up" : qObj.category,
      userAns: userAns + (codeText ? "\n[Code]\n" + codeText : ""),
      skipped: false,
      score: evalData.score,
      technicalScore: evalData.technicalScore,
      communicationScore: evalData.communicationScore,
      problemSolvingScore: evalData.problemSolvingScore,
      relevanceScore: evalData.relevanceScore,
      clarityScore: evalData.clarityScore,
      strengths: evalData.strengths || [],
      weaknesses: evalData.weaknesses || [],
      idealAnswer: evalData.idealAnswer || qObj.modelAnswer || "",
      improvementRecommendations: evalData.improvementRecommendations || [],
      recCourse: qObj.recCourse,
      recRoadmap: qObj.recRoadmap,
      recNote: qObj.recNote,
      recPractice: qObj.recPractice
    };
    sessionAnswers.push(evalResult);

    var recsHtml = evalResult.improvementRecommendations.length
      ? '<div class="eval-section"><h5 style="color:var(--a)">🎯 Improvement Recommendations:</h5><ul>' +
      evalResult.improvementRecommendations.map(function (r) { return "<li>" + E(r) + "</li>"; }).join("") +
      '</ul></div>'
      : "";

    var followUpPromptHtml = (!isFollowUpTurn && evalData.followUp)
      ? '<div class="followup-box" style="margin-top:16px">' +
      '<b>⚡ Contextual Follow-up Question Ready:</b><br>' +
      E(evalData.followUp) +
      '</div>'
      : "";

    evalContainer.innerHTML =
      '<div class="eval-card fade-up">' +
      '<div class="eval-top">' +
      '<div>' +
      '<h4 style="margin-bottom:4px">🤖 AI Rubric Evaluation &amp; Feedback</h4>' +
      '<small style="color:var(--mut)">Scored across Technical Knowledge, Communication, Problem-Solving, Relevance &amp; Clarity</small>' +
      '</div>' +
      '<span class="score-pill">Overall: ' + evalResult.score + ' / 10</span>' +
      '</div>' +

      '<div class="rubric-grid">' +
      '<div class="rubric-card">' +
      '<div class="rubric-label"><span>Technical Knowledge</span><b>' + evalResult.technicalScore + '/10</b></div>' +
      '<div class="rubric-bar"><i style="width:' + (evalResult.technicalScore * 10) + '%"></i></div>' +
      '</div>' +
      '<div class="rubric-card">' +
      '<div class="rubric-label"><span>Communication</span><b>' + evalResult.communicationScore + '/10</b></div>' +
      '<div class="rubric-bar"><i style="width:' + (evalResult.communicationScore * 10) + '%"></i></div>' +
      '</div>' +
      '<div class="rubric-card">' +
      '<div class="rubric-label"><span>Problem-Solving</span><b>' + evalResult.problemSolvingScore + '/10</b></div>' +
      '<div class="rubric-bar"><i style="width:' + (evalResult.problemSolvingScore * 10) + '%"></i></div>' +
      '</div>' +
      '<div class="rubric-card">' +
      '<div class="rubric-label"><span>Answer Relevance</span><b>' + evalResult.relevanceScore + '/10</b></div>' +
      '<div class="rubric-bar"><i style="width:' + (evalResult.relevanceScore * 10) + '%"></i></div>' +
      '</div>' +
      '<div class="rubric-card">' +
      '<div class="rubric-label"><span>Confidence &amp; Clarity</span><b>' + evalResult.clarityScore + '/10</b></div>' +
      '<div class="rubric-bar"><i style="width:' + (evalResult.clarityScore * 10) + '%"></i></div>' +
      '</div>' +
      '</div>' +

      '<div class="eval-section">' +
      '<h5 style="color:var(--ok)">🟢 Key Strengths:</h5>' +
      '<ul>' + evalResult.strengths.map(function (s) { return "<li>" + E(s) + "</li>"; }).join("") + '</ul>' +
      '</div>' +

      '<div class="eval-section">' +
      '<h5 style="color:#ffb347">🟡 Weaknesses / Areas to Improve:</h5>' +
      '<ul>' + evalResult.weaknesses.map(function (w) { return "<li>" + E(w) + "</li>"; }).join("") + '</ul>' +
      '</div>' +

      '<div class="eval-section">' +
      '<h5 style="color:var(--b)">💡 Suggested Ideal Answer:</h5>' +
      '<div class="model-answer">' + E(evalResult.idealAnswer) + '</div>' +
      '</div>' +

      recsHtml +
      followUpPromptHtml +

      '<div class="ai-disclaimer-pill" style="margin-top:8px">ℹ️ Estimate for interview practice only — not a guaranteed hiring assessment.</div>' +

      '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;flex-wrap:wrap">' +
      (!isFollowUpTurn && evalData.followUp
        ? '<button type="button" class="btn g" id="btn-answer-followup">Answer Follow-up Question 🎙️</button>'
        : "") +
      '<button type="button" class="btn" id="btn-next-q">' +
      (currentQIndex + 1 < interviewQuestions.length ? "Next Question ➡️" : "Complete Session &amp; View Report 🏆") +
      '</button>' +
      '</div>' +
      '</div>';

    var respBox = $("response-box");
    if (respBox) {
      respBox.style.opacity = "0.55";
      respBox.style.pointerEvents = "none";
    }

    evalContainer.scrollIntoView({ behavior: "smooth", block: "nearest" });

    var followBtn = $("btn-answer-followup");
    if (followBtn) {
      followBtn.onclick = function () {
        pendingFollowUp = evalData.followUp;
        renderInterviewQuestion();
      };
    }

    $("btn-next-q").onclick = function () {
      pendingFollowUp = null;
      currentQIndex++;
      renderInterviewQuestion();
    };
  }

  // ── 5. Final Comprehensive Scorecard & Personalized Recommendations ──
  function renderFinalScorecard() {
    stopSpeechAndMic();
    if (interviewTimerInterval) { clearInterval(interviewTimerInterval); interviewTimerInterval = null; }
    sessionResumePayload = null;

    var stage = $("interview-stage");
    if (!stage) return;

    var evaluated = sessionAnswers.filter(function (item) {
      return !item.skipped && item.score != null;
    });

    if (evaluated.length === 0) {
      setTimeout(function () {
        var mount = $("anime-interviewer-mount");
        if (mount && window.AspirexInterviewUI) {
          window.AspirexInterviewUI.renderAnimeInterviewer(mount, {
            questionText: activePromptText,
            autoSpeak: true,
            onTranscript: function (txt) {
              var ta = stage.querySelector("textarea");
              if (ta) ta.value = txt;
            }
          });
        }
      }, 0);

      stage.innerHTML =
        '<div class="scorecard-card fade-up">' +
        '<h3>Session Ended — No Evaluated Responses</h3>' +
        '<p style="color:var(--mut);margin:10px 0 22px">No questions were graded during this session, so no score was generated or saved to your history.</p>' +
        '<div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">' +
        '<button class="btn" id="btn-retake-empty">Back to Interview Hub</button>' +
        '</div>' +
        '</div>';
      $("btn-retake-empty").onclick = function () { renderInterviewDashboard("All Interviews"); };
      return;
    }

    var avg = function (fn) {
      return Math.round((evaluated.reduce(function (acc, item) { return acc + Number(fn(item)); }, 0) / evaluated.length) * 10) / 10;
    };

    var avgScore = avg(function (i) { return i.score; });
    var percentage = Math.round((avgScore / 10) * 100);
    var avgTech = avg(function (i) { return i.technicalScore; });
    var avgComm = avg(function (i) { return i.communicationScore; });
    var avgProb = avg(function (i) { return i.problemSolvingScore; });
    var avgRel = avg(function (i) { return i.relevanceScore; });
    var avgClar = avg(function (i) { return i.clarityScore; });

    var grade = "Strong Performance";
    var gradeColor = "var(--ok)";
    if (percentage >= 85) grade = "🌟 Strong Practice Readiness";
    else if (percentage >= 70) grade = "✅ Solid Foundations & Prepared";
    else if (percentage >= 55) { grade = "⚠️ Developing — Targeted Revision Recommended"; gradeColor = "#ffb347"; }
    else { grade = "📘 Needs Practice — Review Core Concepts"; gradeColor = "var(--bad)"; }

    var recs = recommendCampusResources(activeTrackKey, evaluated);

    var recCardsHtml =
      recs.courses.map(function (c) {
        return (
          '<div class="recommendation-card">' +
          '<div>' +
          '<span class="chip" style="font-size:0.75rem">Course</span>' +
          '<h4 style="margin:8px 0 4px;font-size:1rem">' + c.icon + " " + E(c.title) + '</h4>' +
          '<p style="color:var(--mut);font-size:0.84rem">' + E(c.shortDesc) + '</p>' +
          '</div>' +
          '<div style="margin-top:12px">' +
          '<a class="btn lb" href="#course-detail?id=' + encodeURIComponent(c.id) + '" style="font-size:0.82rem;padding:6px 14px">Open Course ↗</a>' +
          '</div>' +
          '</div>'
        );
      }).join("") +
      recs.roadmaps.map(function (rKey) {
        var r = DATA.ROADMAPS[rKey];
        return (
          '<div class="recommendation-card">' +
          '<div>' +
          '<span class="chip" style="font-size:0.75rem">Roadmap</span>' +
          '<h4 style="margin:8px 0 4px;font-size:1rem">' + (r.icon || "🗺️") + " " + E(rKey) + '</h4>' +
          '<p style="color:var(--mut);font-size:0.84rem">' + E(r.desc) + '</p>' +
          '</div>' +
          '<div style="margin-top:12px">' +
          '<a class="btn lb" href="#roadmap-detail?id=' + encodeURIComponent(rKey) + '" style="font-size:0.82rem;padding:6px 14px">Open Roadmap ↗</a>' +
          '</div>' +
          '</div>'
        );
      }).join("") +
      recs.notes.map(function (n) {
        return (
          '<div class="recommendation-card">' +
          '<div>' +
          '<span class="chip" style="font-size:0.75rem">Handwritten Notes</span>' +
          '<h4 style="margin:8px 0 4px;font-size:1rem">✍️ ' + E(n.title) + '</h4>' +
          '<p style="color:var(--mut);font-size:0.84rem">' + E(n.pages) + " · " + E(n.subject) + '</p>' +
          '</div>' +
          '<div style="margin-top:12px">' +
          '<a class="btn lb" href="#notes" style="font-size:0.82rem;padding:6px 14px">Revise Notes ↗</a>' +
          '</div>' +
          '</div>'
        );
      }).join("") +
      recs.practices.map(function (pKey) {
        var count = (DATA.PRACTICE[pKey] || []).length;
        return (
          '<div class="recommendation-card">' +
          '<div>' +
          '<span class="chip" style="font-size:0.75rem">Practice Problems</span>' +
          '<h4 style="margin:8px 0 4px;font-size:1rem">⚡ ' + E(pKey) + '</h4>' +
          '<p style="color:var(--mut);font-size:0.84rem">' + count + ' curated LeetCode placement problems with progress tracker.</p>' +
          '</div>' +
          '<div style="margin-top:12px">' +
          '<a class="btn lb" href="#practice" style="font-size:0.82rem;padding:6px 14px">Solve Problems ↗</a>' +
          '</div>' +
          '</div>'
        );
      }).join("");

    var saveStatusHtml = S.user
      ? '<span class="tech-tag" id="save-history-status" style="color:var(--b)">Saving to ' + E(S.user.name) + '\'s account...</span>'
      : '<div class="permission-prompt-box" style="margin-top:16px;text-align:left"><b>🔒 Guest Session:</b> Sign in to save this report to your private student account history. <a href="#dashboard" style="color:var(--b);font-weight:700">Sign In / Register →</a></div>';

    setTimeout(function () {
      var mount = $("anime-interviewer-mount");
      if (mount && window.AspirexInterviewUI) {
        window.AspirexInterviewUI.renderAnimeInterviewer(mount, {
          questionText: activePromptText,
          autoSpeak: true,
          onTranscript: function (txt) {
            var ta = stage.querySelector("textarea");
            if (ta) ta.value = txt;
          }
        });
      }
    }, 0);

    stage.innerHTML =
      '<div class="scorecard-card fade-up">' +
      '<h3>🎉 Interview Session Complete!</h3>' +
      '<p style="color:var(--mut);margin-top:4px">' + E(activeTrackKey) + " · " + E(activeTrackConfig.role) + " · " + evaluated.length + ' Evaluated Answer(s)</p>' +
      '<div class="scorecard-badge">' + percentage + '%</div>' +
      '<div class="scorecard-grade" style="color:' + gradeColor + '">' + E(grade) + '</div>' +
      '<div style="margin-bottom:16px">' + saveStatusHtml + '</div>' +

      '<div class="score-metrics">' +
      '<div class="metric-box"><small>Overall Score</small><div class="metric-val">' + avgScore + ' / 10</div></div>' +
      '<div class="metric-box"><small>Technical Knowledge</small><div class="metric-val">' + avgTech + ' / 10</div></div>' +
      '<div class="metric-box"><small>Communication</small><div class="metric-val">' + avgComm + ' / 10</div></div>' +
      '<div class="metric-box"><small>Problem-Solving</small><div class="metric-val">' + avgProb + ' / 10</div></div>' +
      '<div class="metric-box"><small>Answer Relevance</small><div class="metric-val">' + avgRel + ' / 10</div></div>' +
      '<div class="metric-box"><small>Confidence &amp; Clarity</small><div class="metric-val">' + avgClar + ' / 10</div></div>' +
      '</div>' +

      '<div class="ai-disclaimer-pill" style="width:100%">' +
      'ℹ️ <b>Assessment Disclaimer:</b> This AI evaluation is an educational practice estimate designed to highlight strengths and study areas. It is not a certified or guaranteed hiring decision.' +
      '</div>' +

      '<div class="recommendation-shelf">' +
      '<h3>Personalized ASPIREX Improvement Plan 🎯</h3>' +
      '<p style="color:var(--mut);font-size:0.92rem;margin-top:2px">Recommended existing Courses, Roadmaps, Handwritten Notes, and Practice Tracks tailored to your session performance.</p>' +
      '<div class="recommendation-grid">' + recCardsHtml + '</div>' +
      '</div>' +

      '<div style="margin-top:28px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">' +
      '<button class="btn" id="btn-retake-interview">Practice Another Session 🔄</button>' +
      '<a class="btn g" href="#dashboard">View Full Dashboard 👤</a>' +
      '</div>' +
      '</div>';

    if (S.user) {
      fetch("/api/interviews/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: activeTrackKey,
          role: activeTrackConfig.role,
          company: activeTrackConfig.company,
          experience: activeTrackConfig.experience,
          difficulty: activeTrackConfig.difficulty,
          mode: activeTrackConfig.mode,
          language: activeTrackKey === "Coding Interview" ? activeTrackConfig.language : "",
          grade: grade,
          durationUsedSec: Math.max(0, interviewTotalSeconds - interviewSecondsRemaining),
          evaluationSource: "gemini",
          details: sessionAnswers
        })
      })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var badge = $("save-history-status");
          if (d && d.success && d.record) {
            S.interviews.unshift(d.record);
            if (badge) {
              badge.textContent = "✓ Saved privately to " + S.user.name + "'s account";
              badge.style.color = "var(--ok)";
              badge.style.borderColor = "var(--ok)";
            }
          } else if (badge) {
            badge.textContent = "⚠️ Could not save to server history";
            badge.style.color = "var(--bad)";
          }
        })
        .catch(function () {
          var badge = $("save-history-status");
          if (badge) {
            badge.textContent = "⚠️ Network error saving history";
            badge.style.color = "var(--bad)";
          }
        });
    }

    if (window._robotWave && percentage >= 70) window._robotWave();

    $("btn-retake-interview").onclick = function () {
      renderInterviewDashboard("All Interviews");
    };

    addTilt();
    observeAll();
  }

  initInterviews();

  // ═══════════════════════════════════════════
  // 8. STUDENT DASHBOARD (Authenticated & Isolated)
  // ═══════════════════════════════════════════
  function dash() {
    var d = $("dc");
    if (!d) return;
    navb();

    if (!S.user) {
      showAuthGate();
      return;
    }

    var interviewsCount = (S.interviews || []).length;
    var testsCount = (S.testHistory || []).length;
    var sd = Object.keys(S.solved).length;

    var coursesHtml = S.enrolled.length
      ? S.enrolled.map(function (cTitle) {
        var course = (DATA.COURSES_DETAILED || []).find(function (item) {
          return item.id === cTitle || item.title === cTitle;
        });
        return (
          '<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:10px;background:color-mix(in srgb,var(--bg) 60%,transparent);border:1px solid var(--bd);margin-bottom:8px">' +
          '<b>' + E(course ? course.title : cTitle) + '</b>' +
          '<span class="tech-tag" style="color:var(--ok);border-color:var(--ok)">Enrolled ✓</span>' +
          '</div>'
        );
      }).join("")
      : '<p style="color:var(--mut)">No courses enrolled yet. <a href="#courses" style="color:var(--b);font-weight:600">Browse Course Catalog ↗</a></p>';

    var testHistoryHtml = testsCount
      ? S.testHistory.slice(0, 4).map(function (t) {
        return (
          '<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:10px;background:color-mix(in srgb,var(--bg) 60%,transparent);border:1px solid var(--bd);margin-bottom:8px">' +
          '<div>' +
          '<b>' + E(t.title) + '</b><br>' +
          '<small style="color:var(--mut)">' + E(t.date) + '</small>' +
          '</div>' +
          '<span style="font-weight:700;color:' + (t.percentage >= 70 ? "var(--ok)" : (t.percentage >= 50 ? "#ffb347" : "var(--bad)")) + '">' +
          t.percentage + "% (" + t.score + "/" + t.total + ")" +
          '</span>' +
          '</div>'
        );
      }).join("")
      : '<p style="color:var(--mut)">No mock tests taken yet. <a href="#mocktests" style="color:var(--b);font-weight:600">Take an Assessment ↗</a></p>';

    var interviewHistoryHtml = interviewsCount
      ? S.interviews.slice(0, 6).map(function (item) {
        return (
          '<div style="padding:12px 14px;border-radius:10px;background:color-mix(in srgb,var(--bg) 60%,transparent);border:1px solid var(--bd);margin-bottom:8px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
          '<b>' + E(item.track || item.role) + " · " + E(item.role || "") + '</b>' +
          '<span style="color:var(--b);font-weight:700">' + item.score + "/10 (" + item.percentage + "%)</span>" +
          '</div>' +
          '<small style="color:var(--mut)">' + E(item.date) + " · " + E(item.difficulty || "Medium") + " · " + E(item.mode || "Text") + " · " + E(item.grade) + '</small>' +
          '</div>'
        );
      }).join("")
      : '<p style="color:var(--mut)">No AI interviews taken yet. <a href="#mockinterview" style="color:var(--b);font-weight:600">Start an AI Mock Interview ↗</a></p>';

    d.innerHTML =
      '<div class="card" style="margin-bottom:24px">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">' +
      '<div style="display:flex;align-items:center;gap:16px">' +
      '<div class="ic" style="font-size:2rem;margin:0">👤</div>' +
      '<div>' +
      '<h3 style="margin:0">' + E(S.user.name) + '</h3>' +
      '<p style="color:var(--mut);margin:4px 0">' + E(S.user.email) + (S.user.college ? " · " + E(S.user.college) : "") + '</p>' +
      '<span class="tech-tag" style="color:var(--ok);border-color:var(--ok)">Authenticated Student Account</span>' +
      '</div>' +
      '</div>' +
      '<button class="btn g" id="lo" style="padding:8px 18px">Log Out</button>' +
      '</div>' +
      '</div>' +

      '<div class="grid" style="margin-bottom:24px">' +
      '<div class="card dash-stat-card" style="background:linear-gradient(135deg,#1e3a8a,#3b82f6);color:#fff"><p style="opacity:0.85">Enrolled Courses</p><p class="stat" style="color:#fff">' + S.enrolled.length + '</p></div>' +
      '<div class="card dash-stat-card" style="background:linear-gradient(135deg,#065f46,#10b981);color:#fff"><p style="opacity:0.85">Problems Solved</p><p class="stat" style="color:#fff">' + sd + '</p></div>' +
      '<div class="card dash-stat-card" style="background:linear-gradient(135deg,#4c1d95,#8b5cf6);color:#fff"><p style="opacity:0.85">Mock Tests Taken</p><p class="stat" style="color:#fff">' + testsCount + '</p></div>' +
      '<div class="card dash-stat-card" style="background:linear-gradient(135deg,#9a3412,#f97316);color:#fff"><p style="opacity:0.85">AI Interviews</p><p class="stat" style="color:#fff">' + interviewsCount + '</p></div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:24px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">' +
      '<div><h3 style="margin:0">Developer & Career Profiles</h3><p style="color:var(--mut);font-size:0.85rem;margin-top:4px">Connect your LinkedIn, GitHub, and coding profiles</p></div>' +
      '<button class="btn g" id="dash-edit-links-btn" type="button" style="padding:6px 14px;font-size:0.82rem">Edit Links</button>' +
      '</div>' +
      '<div id="dash-links-display" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"></div>' +
      '<div id="dash-links-form" style="display:none;margin-top:14px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">' +
      '<input id="inp-linkedin" type="url" placeholder="https://linkedin.com/in/your-profile" style="padding:8px 12px;border-radius:10px;border:1px solid var(--bdr,#cbd5e1)">' +
      '<input id="inp-github" type="url" placeholder="https://github.com/your-username" style="padding:8px 12px;border-radius:10px;border:1px solid var(--bdr,#cbd5e1)">' +
      '<input id="inp-portfolio" type="url" placeholder="https://leetcode.com/your-handle" style="padding:8px 12px;border-radius:10px;border:1px solid var(--bdr,#cbd5e1)">' +
      '<button class="btn" id="dash-save-links-btn" type="button" style="padding:8px 16px">Save Profiles</button>' +
      '</div>' +
      '</div>' +

      '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">' +
      '<div class="card"><h3>My Enrolled Courses</h3><div style="margin-top:14px">' + coursesHtml + '</div></div>' +
      '<div class="card"><h3>Recent Mock Test Results</h3><div style="margin-top:14px">' + testHistoryHtml + '</div></div>' +
      '<div class="card" style="grid-column:1 / -1"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px"><h3>Private AI Interview History</h3><a class="btn lb" href="#mockinterview">Go to AI Interview Hub ↗</a></div><div style="margin-top:14px">' + interviewHistoryHtml + '</div></div>' +
      '</div>';

    (function () {
      var storeKey = "aspirex_profile_links";
      var saved = {};
      try { saved = JSON.parse(localStorage.getItem(storeKey) || "{}"); } catch (e) {}
      var disp = $("dash-links-display");
      var form = $("dash-links-form");
      var editBtn = $("dash-edit-links-btn");
      var saveBtn = $("dash-save-links-btn");
      function renderLinks() {
        if (!disp) return;
        var items = [];
        if (saved.linkedin) items.push('<a class="btn lb" href="' + E(saved.linkedin) + '" target="_blank" rel="noopener noreferrer">🔗 LinkedIn ↗</a>');
        if (saved.github) items.push('<a class="btn lb" href="' + E(saved.github) + '" target="_blank" rel="noopener noreferrer">💻 GitHub ↗</a>');
        if (saved.portfolio) items.push('<a class="btn lb" href="' + E(saved.portfolio) + '" target="_blank" rel="noopener noreferrer">🧩 Coding / Portfolio ↗</a>');
        disp.innerHTML = items.length ? items.join("") : '<span style="color:var(--mut);font-size:0.88rem">No profiles added yet. Click <strong>Edit Links</strong> to add LinkedIn, GitHub, or LeetCode.</span>';
      }
      renderLinks();
      if (editBtn && form) {
        editBtn.onclick = function () {
          var showForm = form.style.display === "none";
          form.style.display = showForm ? "grid" : "none";
          if ($("inp-linkedin")) $("inp-linkedin").value = saved.linkedin || "";
          if ($("inp-github")) $("inp-github").value = saved.github || "";
          if ($("inp-portfolio")) $("inp-portfolio").value = saved.portfolio || "";
        };
      }
      if (saveBtn) {
        saveBtn.onclick = function () {
          saved = {
            linkedin: ($("inp-linkedin") ? $("inp-linkedin").value.trim() : ""),
            github: ($("inp-github") ? $("inp-github").value.trim() : ""),
            portfolio: ($("inp-portfolio") ? $("inp-portfolio").value.trim() : "")
          };
          try { localStorage.setItem(storeKey, JSON.stringify(saved)); } catch (e) {}
          form.style.display = "none";
          renderLinks();
          toast("Profile links saved!");
        };
      }
    })();

    $("lo").onclick = function () {
      var logoutButton = $("lo");
      logoutButton.disabled = true;
      fetch("/api/auth/logout", { method: "POST" })
        .then(function (response) {
          return response.json().then(function (data) {
            if (!response.ok || !data || !data.success) {
              throw new Error((data && data.error) || "Sign-out request failed.");
            }
          }, function () {
            throw new Error("The server returned an invalid sign-out response.");
          });
        })
        .then(function () {
          resetStateToGuest();
          navb();
          toast("Signed out securely.");
          // Replace history so back-button can't re-enter protected pages
          history.replaceState(null, "", "#home");
          location.hash = "home";
          show();
        })
        .catch(function (error) {
          logoutButton.disabled = false;
          toast(error && error.message ? error.message : "Could not sign out. Check your connection and try again.");
        });
    };

    addTilt();
    observeAll();
  }

  // ── Initial Router & Session Boot ─────────
  show();
  fetchAuthAndAiStatus();

  // ── Theme toggle ──────────────────────────
  document.documentElement.dataset.theme = "light";
  var themeBtn = document.getElementById("tg");
  if (themeBtn) {
    themeBtn.onclick = function () {
      var d = document.documentElement;
      var isDark = d.dataset.theme === "dark";
      d.dataset.theme = isDark ? "light" : "dark";
    };
  }
})();

// Mobile vertical drawer toggle
(function () {
  var btn = document.getElementById("mobile-nav-btn");
  var nav = document.getElementById("nav");
  if (!btn || !nav) return;
  btn.addEventListener("click", function () {
    var open = nav.classList.toggle("mobile-open");
    btn.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      nav.classList.remove("mobile-open");
      btn.setAttribute("aria-expanded", "false");
    });
  });
})();

// Live Camera Preview for AI Interview Studio
(function () {
  var camStream = null;
  function stopCam() {
    if (camStream) {
      camStream.getTracks().forEach(function (t) { t.stop(); });
      camStream = null;
    }
  }

  function attachCamIfNeeded() {
    var stage = document.getElementById("interview-stage");
    if (!stage || stage.style.display === "none" || !stage.innerHTML.trim()) {
      stopCam();
      return;
    }
    if (document.getElementById("iv-live-cam-wrap")) return;

    var wrap = document.createElement("div");
    wrap.id = "iv-live-cam-wrap";
    wrap.className = "card";
    wrap.style.cssText = "margin-bottom:16px;padding:12px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;";
    wrap.innerHTML =
      '<video id="iv-live-cam" autoplay muted playsinline style="width:180px;height:120px;border-radius:10px;background:#0c0c0e;object-fit:cover;"></video>' +
      '<div style="flex:1;min-width:180px;">' +
      '<strong>Live Interview Camera</strong>' +
      '<p id="iv-cam-status" style="margin:4px 0 8px;font-size:0.85rem;color:var(--mut);">Requesting camera access...</p>' +
      '<button type="button" id="iv-cam-toggle" class="btn g" style="padding:6px 12px;font-size:0.82rem;">Turn Camera Off</button>' +
      '</div>';

    stage.insertBefore(wrap, stage.firstChild);

    var video = document.getElementById("iv-live-cam");
    var status = document.getElementById("iv-cam-status");
    var toggle = document.getElementById("iv-cam-toggle");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      status.textContent = "Camera not supported in this browser.";
      toggle.style.display = "none";
      return;
    }

    navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      .then(function (stream) {
        camStream = stream;
        video.srcObject = stream;
        status.textContent = "Camera active — speak clearly and maintain eye contact.";
      })
      .catch(function () {
        status.textContent = "Camera permission denied or unavailable. You can still continue with voice/text.";
        toggle.style.display = "none";
      });

    toggle.onclick = function () {
      if (camStream) {
        stopCam();
        video.srcObject = null;
        status.textContent = "Camera turned off.";
        toggle.textContent = "Turn Camera On";
      } else {
        navigator.mediaDevices.getUserMedia({ video: true, audio: false }).then(function (stream) {
          camStream = stream;
          video.srcObject = stream;
          status.textContent = "Camera active.";
          toggle.textContent = "Turn Camera Off";
        });
      }
    };
  }

  var obs = new MutationObserver(attachCamIfNeeded);
  var target = document.getElementById("interview-stage");
  if (target) obs.observe(target, { childList: true, attributes: true });
})();
