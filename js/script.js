(function () {
  "use strict";

  var SPLASH_KEY = "hxs-splash-seen";

  /* ---------- Splash ---------- */
  var splash = document.getElementById("splash");
  var body = document.body;

  function dismissSplash() {
    if (splash.classList.contains("is-dismissed")) return;
    splash.classList.add("is-dismissed");
    body.classList.add("is-unlocked");
    try { sessionStorage.setItem(SPLASH_KEY, "1"); } catch (e) {}
  }

  if (splash) {
    try {
      if (sessionStorage.getItem(SPLASH_KEY)) dismissSplash();
    } catch (e) {}

    splash.addEventListener("click", dismissSplash);
    splash.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        dismissSplash();
      }
    });
  }

  /* ---------- Mobile nav toggle ---------- */
  var navToggle = document.getElementById("navToggle");
  var siteNav = document.getElementById("siteNav");

  if (navToggle && siteNav) {
    navToggle.addEventListener("click", function () {
      var isOpen = siteNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });

    siteNav.querySelectorAll(".nav-link").forEach(function (link) {
      link.addEventListener("click", function () {
        siteNav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- Active nav link on scroll ---------- */
  var navLinks = document.querySelectorAll(".nav-link");
  var sections = Array.prototype.slice
    .call(navLinks)
    .map(function (link) {
      var id = link.getAttribute("href").replace("#", "");
      return document.getElementById(id);
    })
    .filter(Boolean);

  if (sections.length && "IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var link = document.querySelector('.nav-link[href="#' + entry.target.id + '"]');
          if (!link) return;
          if (entry.isIntersecting) {
            navLinks.forEach(function (l) { l.classList.remove("is-active"); });
            link.classList.add("is-active");
          }
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    sections.forEach(function (section) { observer.observe(section); });
  }

  /* ---------- Character filter ---------- */
  var filterBtns = document.querySelectorAll(".filter-btn");
  var charCards = document.querySelectorAll(".char-card");

  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var filter = btn.getAttribute("data-filter");

      filterBtns.forEach(function (b) {
        b.classList.remove("is-active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-selected", "true");

      charCards.forEach(function (card) {
        var groups = (card.getAttribute("data-group") || "").split(" ");
        var show = filter === "all" || groups.indexOf(filter) !== -1;
        card.classList.toggle("is-hidden", !show);
      });
    });
  });

  /* ---------- Footer year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Newsletter signup (Formspree) ---------- */
  var signupForm = document.getElementById("signupForm");
  var signupStatus = document.getElementById("signupStatus");

  if (signupForm && signupStatus) {
    signupForm.addEventListener("submit", function (e) {
      e.preventDefault();

      var submitBtn = signupForm.querySelector(".signup-submit");
      var data = new FormData(signupForm);

      signupStatus.classList.remove("is-error");
      signupStatus.textContent = "Sending...";
      submitBtn.disabled = true;

      fetch(signupForm.action, {
        method: "POST",
        body: data,
        headers: { Accept: "application/json" }
      })
        .then(function (response) {
          if (response.ok) {
            signupStatus.textContent = "Thanks — you're on the list!";
            signupForm.reset();
          } else {
            return response.json().then(function (payload) {
              var message =
                payload && payload.errors && payload.errors.length
                  ? payload.errors.map(function (err) { return err.message; }).join(", ")
                  : "Something went wrong. Please try again.";
              throw new Error(message);
            });
          }
        })
        .catch(function (err) {
          signupStatus.classList.add("is-error");
          signupStatus.textContent = err.message || "Something went wrong. Please try again.";
        })
        .finally(function () {
          submitBtn.disabled = false;
        });
    });
  }

  /* ---------- Gallery lightbox ---------- */
  var galleryItems = Array.prototype.slice.call(document.querySelectorAll(".gallery-item"));
  var lightbox = document.getElementById("lightbox");
  var lightboxImg = document.getElementById("lightboxImg");
  var lightboxCaption = document.getElementById("lightboxCaption");
  var lightboxClose = document.getElementById("lightboxClose");
  var lightboxPrev = document.getElementById("lightboxPrev");
  var lightboxNext = document.getElementById("lightboxNext");
  var lightboxFigure = lightbox ? lightbox.querySelector(".lightbox-figure") : null;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var preloaded = {};
  var currentIndex = -1;

  function wrapIndex(index) {
    return (index + galleryItems.length) % galleryItems.length;
  }

  function preload(index) {
    var src = galleryItems[wrapIndex(index)].getAttribute("data-full");
    if (preloaded[src]) return;
    preloaded[src] = new Image();
    preloaded[src].src = src;
  }

  function showImage(index) {
    if (!galleryItems.length) return;
    currentIndex = wrapIndex(index);
    var item = galleryItems[currentIndex];
    lightboxImg.src = item.getAttribute("data-full");
    lightboxImg.alt = item.getAttribute("data-caption") || "";
    lightboxCaption.textContent = item.getAttribute("data-caption") || "";
    // Warm the cache for the neighbours so a swipe never lands on a blank image.
    preload(currentIndex + 1);
    preload(currentIndex - 1);
  }

  /* ---- Figure offset (used by swipe animation) ---- */
  var slideTimer = null;
  var animating = false;
  var pendingIndex = null;  // image the running slide animation is heading to

  function setFigureOffset(x, animate) {
    lightboxFigure.style.transition = animate ? "transform .2s ease, opacity .2s ease" : "none";
    lightboxFigure.style.transform = x ? "translateX(" + x + "px)" : "";
    lightboxFigure.style.opacity = x ? String(Math.max(0.4, 1 - Math.abs(x) / 600)) : "";
  }

  function resetFigure() {
    clearTimeout(slideTimer);
    animating = false;
    pendingIndex = null;
    lightboxFigure.style.transition = "";
    lightboxFigure.style.transform = "";
    lightboxFigure.style.opacity = "";
  }

  // Jump straight to the end of a running slide so a new gesture starts cleanly.
  function finishAnimation() {
    if (!animating) return;
    var target = pendingIndex;
    resetFigure();
    if (target !== null) showImage(target);
  }

  function navigate(direction) {
    finishAnimation();
    var target = currentIndex + direction;
    if (reduceMotion.matches) {
      resetFigure();
      showImage(target);
      return;
    }
    // Slide the current image out, swap, then slide the new one in.
    animating = true;
    pendingIndex = target;
    var distance = lightbox.clientWidth * 0.4;
    setFigureOffset(-direction * distance, true);
    slideTimer = setTimeout(function () {
      pendingIndex = null;
      showImage(target);
      setFigureOffset(direction * distance, false);
      void lightboxFigure.offsetWidth; // flush so the slide-in animates
      setFigureOffset(0, true);
      slideTimer = setTimeout(function () { animating = false; }, 200);
    }, 160);
  }

  function openLightbox(index) {
    resetFigure();
    showImage(index);
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    body.classList.add("lightbox-open");
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    body.classList.remove("lightbox-open");
    resetFigure();
  }

  if (lightbox && lightboxFigure && galleryItems.length) {
    galleryItems.forEach(function (item, index) {
      item.addEventListener("click", function () { openLightbox(index); });
    });

    lightboxClose.addEventListener("click", closeLightbox);
    lightboxPrev.addEventListener("click", function () { finishAnimation(); showImage(currentIndex - 1); });
    lightboxNext.addEventListener("click", function () { finishAnimation(); showImage(currentIndex + 1); });

    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener("keydown", function (e) {
      if (!lightbox.classList.contains("is-open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") { finishAnimation(); showImage(currentIndex - 1); }
      if (e.key === "ArrowRight") { finishAnimation(); showImage(currentIndex + 1); }
    });

    /* ---- Swipe navigation ---- */
    var SWIPE_THRESHOLD = 50;     // px moved to count as a swipe
    var FLICK_VELOCITY = 0.4;     // px/ms for a quick flick
    var swipe = null;             // active gesture state
    var activePointers = 0;
    var suppressClick = false;

    lightboxImg.setAttribute("draggable", "false");

    lightbox.addEventListener("pointerdown", function (e) {
      activePointers++;
      suppressClick = false;
      // Ignore swipes that start on the buttons, and cancel on multi-touch (pinch).
      if (activePointers > 1 || e.target.closest(".lightbox-btn")) {
        if (swipe) setFigureOffset(0, true);
        swipe = null;
        return;
      }
      if (e.pointerType === "mouse" && e.button !== 0) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, locked: null };
    });

    lightbox.addEventListener("pointermove", function (e) {
      if (!swipe || e.pointerId !== swipe.id) return;
      var dx = e.clientX - swipe.x;
      var dy = e.clientY - swipe.y;
      if (swipe.locked === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
        swipe.locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (swipe.locked === "x") {
          lightbox.setPointerCapture(e.pointerId);
          finishAnimation(); // a new drag takes over from any slide still running
        }
      }
      if (swipe.locked !== "x") return;
      swipe.dx = dx;
      // With reduced motion, don't drag the image around; just navigate on release.
      if (!reduceMotion.matches) setFigureOffset(dx, false);
    });

    function endSwipe(e) {
      activePointers = Math.max(0, activePointers - 1);
      if (!swipe || e.pointerId !== swipe.id) return;
      var s = swipe;
      swipe = null;
      if (s.locked !== "x") return;

      suppressClick = true; // don't let the drag count as a backdrop click
      var velocity = Math.abs(s.dx) / Math.max(1, e.timeStamp - s.t);
      if (e.type !== "pointercancel" &&
          (Math.abs(s.dx) > SWIPE_THRESHOLD || velocity > FLICK_VELOCITY)) {
        navigate(s.dx < 0 ? 1 : -1);
      } else {
        setFigureOffset(0, !reduceMotion.matches);
      }
    }

    lightbox.addEventListener("pointerup", endSwipe);
    lightbox.addEventListener("pointercancel", endSwipe);

    // Swallow the click that follows a swipe so it doesn't close the lightbox.
    lightbox.addEventListener("click", function (e) {
      if (suppressClick) {
        suppressClick = false;
        e.stopImmediatePropagation();
      }
    }, true);
  }
})();
