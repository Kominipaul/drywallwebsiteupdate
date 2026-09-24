/* ============================================================================
   Komini Construction — gallery page (filter + lightbox)
   Only runs on gallery.html; every block is null-guarded like main.js.
   ========================================================================= */
(function () {
  'use strict';

  var t = (window.KominiI18n && window.KominiI18n.t) || function (key) { return key; };

  /* ------------------------------------------------------------------ */
  /* 1. Category filter                                                  */
  /* ------------------------------------------------------------------ */
  (function filter() {
    var bar = document.querySelector('.filter-bar');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.project-card[data-category]'));
    if (!bar || !cards.length) return;

    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('.filter-btn');
      if (!btn) return;

      Array.prototype.forEach.call(bar.querySelectorAll('.filter-btn'), function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });

      var wanted = btn.dataset.filter;
      cards.forEach(function (card) {
        card.hidden = wanted !== 'all' && card.dataset.category !== wanted;
      });
    });
  })();

  /* ------------------------------------------------------------------ */
  /* 2. Lightbox                                                         */
  /*    Navigates the full photo set (not just the filtered view), so    */
  /*    next/prev never lands on nothing when a filter is active.        */
  /* ------------------------------------------------------------------ */
  (function lightbox() {
    var items    = Array.prototype.slice.call(document.querySelectorAll('.gallery-item'));
    var modal    = document.getElementById('lightbox');
    var img      = document.getElementById('lightbox-img');
    var caption  = document.getElementById('lightbox-caption');
    var counter  = document.getElementById('lightbox-counter');
    var closeBtn = document.getElementById('lightbox-close');
    var prevBtn  = document.getElementById('lightbox-prev');
    var nextBtn  = document.getElementById('lightbox-next');
    if (!items.length || !modal || !img || !closeBtn) return;

    var current = 0;
    var lastFocused = null;

    function render() {
      var el = items[current];
      var label = t(el.dataset.captionKey);
      img.src = el.dataset.full;
      img.alt = label;
      if (caption) caption.textContent = label;
      if (counter) {
        counter.textContent = t('lightbox.counter')
          .replace('{current}', current + 1)
          .replace('{total}', items.length);
      }
    }

    function show(index) {
      current = (index + items.length) % items.length;
      render();
    }

    // Same negative-offset technique as the nav drawer (main.js) — iOS
    // Safari ignores overflow:hidden on <body>, so pin it at its current
    // scroll position instead and restore that exact spot on close.
    function lockScroll() {
      var y = window.scrollY || window.pageYOffset || 0;
      document.body.style.setProperty('--scroll-y', y + 'px');
      document.body.classList.add('lightbox-open');
    }

    function unlockScroll() {
      var y = parseInt(document.body.style.getPropertyValue('--scroll-y'), 10) || 0;
      document.body.classList.remove('lightbox-open');
      document.body.style.removeProperty('--scroll-y');
      var behavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, y);
      document.documentElement.style.scrollBehavior = behavior;
    }

    function open(index) {
      lastFocused = document.activeElement;
      show(index);
      modal.hidden = false;
      lockScroll();
      closeBtn.focus({ preventScroll: true });
      document.addEventListener('keydown', onKeydown);
    }

    function close() {
      modal.hidden = true;
      unlockScroll();
      document.removeEventListener('keydown', onKeydown);
      if (lastFocused) lastFocused.focus({ preventScroll: true });
    }

    function onKeydown(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1); return; }
      if (e.key !== 'Tab') return;

      // Focus trap across the three controls the dialog actually has.
      var focusables = [closeBtn, prevBtn, nextBtn].filter(Boolean);
      var first = focusables[0];
      var last  = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    items.forEach(function (el, i) {
      el.addEventListener('click', function () { open(i); });
    });
    closeBtn.addEventListener('click', close);
    if (prevBtn) prevBtn.addEventListener('click', function () { show(current - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { show(current + 1); });

    // Click on the dimmed backdrop (outside the dialog) closes it.
    modal.addEventListener('click', function (e) {
      if (e.target === modal) close();
    });
  })();
})();
