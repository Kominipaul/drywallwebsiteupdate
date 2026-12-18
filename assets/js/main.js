/* ============================================================================
   Komini Construction — site behaviour
   Every block is independent and null-guarded, so a missing element on one
   section can never take down the rest of the page.
   ========================================================================= */
(function () {
  'use strict';

  var DESKTOP = window.matchMedia('(min-width: 64em)');
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
  // i18n.js runs first (script order) and always defines this, but fall back
  // to the raw key so a load-order change never breaks the page outright.
  var t = (window.KominiI18n && window.KominiI18n.t) || function (key) { return key; };

  /* ------------------------------------------------------------------ */
  /* 1. Header — add a shadow once the page has scrolled off the top.    */
  /* ------------------------------------------------------------------ */
  (function header() {
    var el = document.getElementById('site-header');
    if (!el) return;

    var ticking = false;
    function update() {
      el.classList.toggle('is-scrolled', window.scrollY > 8);
      ticking = false;
    }
    // rAF-throttled: the listener itself never does layout work.
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  })();

  /* ------------------------------------------------------------------ */
  /* 2. Mobile navigation drawer                                        */
  /*    - locks the page behind it (iOS-safe)                           */
  /*    - traps focus, closes on Escape / backdrop / link / resize      */
  /* ------------------------------------------------------------------ */
  (function nav() {
    var toggle   = document.getElementById('menu-toggle');
    var drawer   = document.getElementById('site-nav');
    var backdrop = document.getElementById('nav-backdrop');
    if (!toggle || !drawer || !backdrop) return;

    var isOpen = false;
    var backdropTimer = null;

    function focusables() {
      return Array.prototype.slice.call(drawer.querySelectorAll('a[href], button:not([disabled])'));
    }

    function lockScroll() {
      // iOS Safari ignores overflow:hidden on <body>, so pin the body at a
      // negative offset instead and restore the exact position on close.
      var y = window.scrollY || window.pageYOffset || 0;
      document.body.style.setProperty('--scroll-y', y + 'px');
      document.body.classList.add('nav-open');
      return y;
    }

    function unlockScroll() {
      var y = parseInt(document.body.style.getPropertyValue('--scroll-y'), 10) || 0;
      document.body.classList.remove('nav-open');
      document.body.style.removeProperty('--scroll-y');
      // Restore instantly — smooth scrolling here would animate the whole page.
      var behavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, y);
      document.documentElement.style.scrollBehavior = behavior;
    }

    function open() {
      if (isOpen || DESKTOP.matches) return;
      isOpen = true;
      lockScroll();

      window.clearTimeout(backdropTimer);
      backdrop.hidden = false;
      // Next frame, so the browser has a chance to paint opacity:0 first
      // and the fade actually runs instead of snapping.
      requestAnimationFrame(function () { backdrop.classList.add('is-visible'); });

      drawer.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', t('nav.closeMenu'));

      var first = focusables()[0];
      if (first) first.focus({ preventScroll: true });
    }

    function close(returnFocus) {
      if (!isOpen) return;
      isOpen = false;

      drawer.classList.remove('is-open');
      backdrop.classList.remove('is-visible');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', t('nav.openMenu'));

      // Keep the backdrop in the DOM until its fade-out finishes.
      window.clearTimeout(backdropTimer);
      backdropTimer = window.setTimeout(function () { backdrop.hidden = true; }, 320);

      unlockScroll();
      if (returnFocus) toggle.focus({ preventScroll: true });
    }

    toggle.addEventListener('click', function () { isOpen ? close(true) : open(); });
    backdrop.addEventListener('click', function () { close(true); });

    // Any nav link closes the drawer before the anchor scroll happens.
    drawer.addEventListener('click', function (e) { if (e.target.closest('a')) close(false); });

    document.addEventListener('keydown', function (e) {
      if (!isOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
      if (e.key !== 'Tab') return;

      // Focus trap: the toggle stays reachable so the drawer can be closed.
      var items = focusables();
      items.push(toggle);
      var first = items[0];
      var last  = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    // Rotating to landscape / resizing past the desktop breakpoint must not
    // leave a hidden drawer holding the scroll lock.
    function onBreakpoint(e) { if (e.matches) close(false); }
    DESKTOP.addEventListener ? DESKTOP.addEventListener('change', onBreakpoint)
                             : DESKTOP.addListener(onBreakpoint);
  })();

  /* ------------------------------------------------------------------ */
  /* 3. Before / after comparison slider                                */
  /*    Drives a single --pos custom property; CSS does the clipping.   */
  /* ------------------------------------------------------------------ */
  (function compare() {
    var root   = document.getElementById('compare');
    var handle = document.getElementById('compare-handle');
    if (!root || !handle) return;

    var pos = 50;

    function render() {
      root.style.setProperty('--pos', pos + '%');
      handle.setAttribute('aria-valuenow', String(Math.round(pos)));
      handle.setAttribute('aria-valuetext', t('compare.valuetext').replace('{n}', Math.round(pos)));
    }

    function setFromX(clientX) {
      var b = root.getBoundingClientRect();
      if (!b.width) return;
      pos = Math.max(0, Math.min(100, ((clientX - b.left) / b.width) * 100));
      render();
    }

    function nudge(delta) {
      pos = Math.max(0, Math.min(100, pos + delta));
      render();
    }

    root.addEventListener('pointerdown', function (e) {
      // touch-action:none in CSS means this drag will not scroll the page.
      root.setPointerCapture(e.pointerId);
      setFromX(e.clientX);
      // Keep the keyboard affordance in sync with what was just dragged.
      handle.focus({ preventScroll: true });
    });

    root.addEventListener('pointermove', function (e) {
      if (root.hasPointerCapture(e.pointerId)) setFromX(e.clientX);
    });

    ['pointerup', 'pointercancel'].forEach(function (type) {
      root.addEventListener(type, function (e) {
        if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
      });
    });

    handle.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 10 : 2;
      switch (e.key) {
        case 'ArrowLeft':  case 'ArrowDown': nudge(-step); break;
        case 'ArrowRight': case 'ArrowUp':   nudge(step);  break;
        case 'Home': pos = 0;   render(); break;
        case 'End':  pos = 100; render(); break;
        default: return;
      }
      e.preventDefault();
    });

    render();
  })();

  /* ------------------------------------------------------------------ */
  /* 4. Scroll reveal                                                   */
  /*    Replaces the old load-time animation, which had already played  */
  /*    for every section before the visitor scrolled to it.            */
  /* ------------------------------------------------------------------ */
  (function reveal() {
    var items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;

    function showAll() {
      Array.prototype.forEach.call(items, function (el) { el.classList.add('is-visible'); });
    }

    if (REDUCED.matches || !('IntersectionObserver' in window)) { showAll(); return; }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        // Stagger siblings so groups cascade instead of popping together.
        var siblings = Array.prototype.slice.call(el.parentElement.querySelectorAll(':scope > [data-reveal]'));
        var i = Math.max(0, siblings.indexOf(el));
        el.style.transitionDelay = Math.min(i * 90, 270) + 'ms';
        el.classList.add('is-visible');
        observer.unobserve(el);
      });
      // threshold 0 (not a ratio) so an element taller than the viewport,
      // which can never reach a percentage threshold, still reveals.
    }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });

    Array.prototype.forEach.call(items, function (el) { observer.observe(el); });

    // Safety net. The -10% bottom margin deliberately holds an element back
    // while it is only peeking into view — but if the page cannot scroll any
    // further, that element would stay invisible forever. Reveal the tail
    // once we are at the bottom (also covers pages shorter than the viewport).
    function revealTail() {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        showAll();
        observer.disconnect();
      }
    }
    window.addEventListener('scroll', revealTail, { passive: true });
    window.addEventListener('resize', revealTail);
    revealTail();
  })();

  /* ------------------------------------------------------------------ */
  /* 5. Contact form — validate, then hand off to the visitor's mail app */
  /* ------------------------------------------------------------------ */
  (function contactForm() {
    var form = document.getElementById('contact-form');
    var note = document.getElementById('form-note');
    if (!form || !note) return;

    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var fields = [
      { input: 'f-name',    error: 'e-name',    valid: function (v) { return v.trim().length > 1; } },
      { input: 'f-email',   error: 'e-email',   valid: function (v) { return EMAIL.test(v.trim()); } },
      { input: 'f-message', error: 'e-message', valid: function (v) { return v.trim().length > 2; } }
    ];

    function mark(field, ok) {
      var input = document.getElementById(field.input);
      var error = document.getElementById(field.error);
      if (!input || !error) return;
      input.setAttribute('aria-invalid', ok ? 'false' : 'true');
      input.setAttribute('aria-describedby', field.error);
      error.hidden = ok;
    }

    // Clear a field's error as soon as the visitor fixes it.
    fields.forEach(function (field) {
      var input = document.getElementById(field.input);
      if (!input) return;
      input.addEventListener('input', function () {
        if (input.getAttribute('aria-invalid') === 'true' && field.valid(input.value)) mark(field, true);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      // Honeypot: a real visitor never sees this field, so anything in it is a bot.
      var hp = document.getElementById('f-company');
      if (hp && hp.value) { note.textContent = t('contact.honeypotThanks'); return; }

      var firstBad = null;
      fields.forEach(function (field) {
        var input = document.getElementById(field.input);
        if (!input) return;
        var ok = field.valid(input.value);
        mark(field, ok);
        if (!ok && !firstBad) firstBad = input;
      });

      if (firstBad) {
        note.textContent = t('contact.checkFields');
        firstBad.focus();
        return;
      }

      var name    = document.getElementById('f-name').value.trim();
      var email   = document.getElementById('f-email').value.trim();
      var message = document.getElementById('f-message').value.trim();

      var subject = encodeURIComponent(t('contact.mailSubject').replace('{name}', name));
      var body    = encodeURIComponent(t('contact.mailBodyName') + ' ' + name + '\n' + t('contact.mailBodyEmail') + ' ' + email + '\n\n' + message);

      window.location.href = 'mailto:komini.construction@gmail.com?subject=' + subject + '&body=' + body;
      note.textContent = t('contact.mailOpened');
    });
  })();
  /* ------------------------------------------------------------------ */
  /* Hero slideshow: slow crossfade between project photos.             */
  /* Stays on the first photo for reduced-motion users and pauses       */
  /* while the tab is hidden.                                           */
  /* ------------------------------------------------------------------ */
  (function heroSlides() {
    var slides = Array.prototype.slice.call(document.querySelectorAll('.hero-slide'));
    var dots = Array.prototype.slice.call(document.querySelectorAll('#hero-dots span'));
    if (slides.length < 2) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var current = 0;
    var timer = null;

    function go(next) {
      slides[current].classList.remove('is-active');
      slides[current].setAttribute('aria-hidden', 'true');
      if (dots[current]) dots[current].classList.remove('is-active');
      current = next % slides.length;
      slides[current].classList.add('is-active');
      slides[current].removeAttribute('aria-hidden');
      if (dots[current]) dots[current].classList.add('is-active');
    }
    function start() { if (!timer) timer = setInterval(function () { go(current + 1); }, 6500); }
    function stop() { clearInterval(timer); timer = null; }

    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    start();
  })();
})();
