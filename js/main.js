/* ==========================================================================
   MAISON MOCHI · main.js
   --------------------------------------------------------------------------
   Site-wide behaviour, in plain JavaScript (no libraries):
     1  Flavours      the page tints to the mochi of the look in view
     2  Header        hides on the way down, returns on the way up
     3  Menu          full-screen menu with a photo preview per link
     4  Hero          masthead letters, mochi-shaped reveal, slideshow
     5  Galleries     builds every [data-gallery] (see galleries.js)
     6  Grid / Index  the layout switch on the Current page
     7  Contact form  floating labels, validation, a sent state
   Loaded with `defer`, after looks.js and galleries.js.
   ========================================================================== */
(() => {
  const MM = window.MM;
  const G = window.MMGallery;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  // Swap the text in an element with a small slide (used for captions)
  const swaps = new WeakMap();
  function swapText(el, text) {
    if (!el || el.textContent === text) return;
    if (reduce.matches || !el.animate) { el.textContent = text; return; }
    const token = {};
    swaps.set(el, token);
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-35%)' }],
      { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.then((a) => {
      if (swaps.get(el) !== token) return;
      el.textContent = text;
      a.cancel();
      el.animate([{ opacity: 0, transform: 'translateY(35%)' }, { opacity: 1, transform: 'none' }],
        { duration: 460, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  }


  /* 1 · Flavours ------------------------------------------------------------
     Any element with data-flavor="matcha" (etc.) sets the page flavour when
     it crosses the middle of the screen. CSS does the colour fade.           */
  const tag = $('.flavor-tag');
  const tagName = $('.flavor-name');
  let flavor = root.dataset.flavor || 'powder';

  MM.setFlavor = (f) => {
    if (!f || f === flavor || !MM.flavors[f]) return;
    flavor = f;
    root.dataset.flavor = f;
    const name = MM.flavors[f].name;
    tag?.classList.toggle('is-empty', !name);
    if (name) swapText(tagName, name);
  };

  const middle = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      MM.activeFlavorEl = e.target;
      MM.setFlavor(e.target.dataset.flavor);
    });
  }, { rootMargin: '-49% 0px -49% 0px' });

  MM.watchFlavor = (el) => middle.observe(el);
  MM.unwatchFlavor = (el) => middle.unobserve(el);
  // Galleries that change their flavour in place (runway, deck, hero) call this
  MM.flavorChanged = (el) => { if (MM.activeFlavorEl === el) MM.setFlavor(el.dataset.flavor); };


  /* 2 · Header ---------------------------------------------------------------- */
  const header = $('.site-header');
  const mast = $('.masthead');
  let lastY = scrollY;
  function onScroll() {
    const y = scrollY;
    const menuOpen = $('#menu')?.open;
    header.classList.toggle('is-hidden', y > lastY && y > 140 && !menuOpen);
    header.classList.toggle('is-scrolled', y > 24);
    if (mast) header.classList.toggle('show-brand', mast.getBoundingClientRect().bottom < 24);
    lastY = y;
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();


  /* 3 · Menu ------------------------------------------------------------------ */
  const menu = $('#menu');
  const menuBtn = $('[data-menu-open]');
  if (menu && menuBtn) {
    const preview = $('.menu-preview', menu);
    const previewImg = preview?.querySelector('img');

    menuBtn.addEventListener('click', () => {
      menu.showModal();
      menuBtn.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(() => menu.classList.add('is-open'));
    });
    const closeMenu = () => {
      menu.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
      setTimeout(() => menu.close(), reduce.matches ? 0 : 420);
    };
    menu.addEventListener('cancel', (e) => { e.preventDefault(); closeMenu(); });
    $$('[data-menu-close]', menu).forEach((b) => b.addEventListener('click', closeMenu));

    $$('.menu-list a', menu).forEach((a) => {
      a.addEventListener('pointerenter', () => {
        if (!previewImg || !a.dataset.preview) return;
        previewImg.src = a.dataset.preview;
        preview.classList.add('is-on');
      });
    });
    $('.menu-list', menu)?.addEventListener('pointerleave', () => preview?.classList.remove('is-on'));
  }


  /* 4 · Hero (home page) ------------------------------------------------------ */
  const hero = $('.hero');
  if (hero) {
    // Split the masthead into letters so they can rise one after another
    const line = $('.mast-line', hero);
    line.setAttribute('aria-hidden', 'true');
    line.innerHTML = [...line.textContent].map((ch, i) =>
      ch === ' ' ? ' ' : `<span class="ml" style="--i:${i}">${ch}</span>`).join('');

    const looks = MM.looks.hero;
    const slides = $$('.hero-slide', hero);
    const title = $('.hc-title', hero);
    const flavorText = $('.hc-text', hero);
    const flavorDot = $('.hc-flavor .dot', hero);
    const count = $('.hp-count', hero);
    const bar = $('.hp-bar span', hero);
    const pauseBtn = $('.hero-pause', hero);
    let idx = 0;
    let paused = reduce.matches;   // no autoplay for people who ask for less motion

    const restartBar = () => {
      bar.classList.remove('run');
      void bar.offsetWidth;          // restart the CSS animation
      if (!paused) bar.classList.add('run');
    };

    function go(n) {
      slides[idx].classList.remove('is-active');
      idx = (n + slides.length) % slides.length;
      slides[idx].classList.add('is-active');
      const lk = looks[idx];
      swapText(title, lk.title);
      swapText(flavorText, MM.flavors[lk.flavor].name);
      flavorDot.style.setProperty('--dot', `var(--f-${lk.flavor})`);
      count.textContent = `${idx + 1} / ${slides.length}`;
      hero.dataset.flavor = lk.flavor;
      MM.flavorChanged(hero);
      restartBar();
    }
    bar.addEventListener('animationend', () => go(idx + 1));

    pauseBtn.addEventListener('click', () => {
      paused = !paused;
      hero.classList.toggle('is-paused', paused);
      pauseBtn.setAttribute('aria-pressed', String(paused));
      pauseBtn.firstElementChild.textContent = paused ? 'Play' : 'Pause';
      if (!paused && !bar.classList.contains('run')) restartBar();
    });
    if (paused) {
      hero.classList.add('is-paused');
      pauseBtn.setAttribute('aria-pressed', 'true');
      pauseBtn.firstElementChild.textContent = 'Play';
    }

    // Start the timer once the opening reveal has played
    const start = () => setTimeout(restartBar, reduce.matches ? 0 : 2200);
    if (root.classList.contains('is-ready')) start();
    else new MutationObserver((_, mo) => {
      if (root.classList.contains('is-ready')) { mo.disconnect(); start(); }
    }).observe(root, { attributes: true, attributeFilter: ['class'] });

    hero.dataset.flavor = looks[0].flavor;
  }


  /* 5 · Galleries -------------------------------------------------------------- */
  const cleanups = new WeakMap();
  function render(el, type) {
    cleanups.get(el)?.();
    el.innerHTML = '';
    el.className = el.dataset.baseClass ?? (el.dataset.baseClass = el.className);
    const set = MM.looks[el.dataset.set] || [];
    const limit = parseInt(el.dataset.limit, 10) || set.length;
    const fn = G?.[type];
    if (!fn) return;
    cleanups.set(el, fn(el, set.slice(0, limit), { total: set.length, href: el.dataset.href }));
    if (el.dataset.flavor) MM.watchFlavor(el);
  }
  $$('[data-gallery]').forEach((el) => render(el, el.dataset.gallery));

  // Everything else that carries a flavour (page heads, hero, sections)
  $$('body [data-flavor]').forEach(MM.watchFlavor);


  /* 6 · Grid / Index switch ------------------------------------------------------ */
  $$('[data-view-switch]').forEach((sw) => {
    const target = $(sw.dataset.target);
    const buttons = $$('button', sw);
    const place = (b) => {
      sw.style.setProperty('--x', `${b.offsetLeft}px`);
      sw.style.setProperty('--w', `${b.offsetWidth}px`);
    };
    const setView = (view, animate) => {
      const btn = buttons.find((b) => b.dataset.view === view) || buttons[0];
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      place(btn);
      if (target.dataset.gallery === btn.dataset.view && target.childElementCount) return;
      target.dataset.gallery = btn.dataset.view;
      const update = () => render(target, btn.dataset.view);
      animate ? G.transition(update) : update();
      try { localStorage.setItem('mm-view', btn.dataset.view); } catch (_) { /* private mode */ }
    };
    buttons.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view, true)));
    let saved = null;
    try { saved = localStorage.getItem('mm-view'); } catch (_) {}
    setView(saved || target.dataset.gallery, false);
    addEventListener('resize', () => place(buttons.find((b) => b.getAttribute('aria-pressed') === 'true')));
    document.fonts?.ready.then(() => place(buttons.find((b) => b.getAttribute('aria-pressed') === 'true')));
  });


  /* 7 · Contact form ------------------------------------------------------------
     To receive real messages, create a free form at formspree.io and put its
     address in the form's data-endpoint attribute in contact.html.              */
  const form = $('.form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.querySelector(':invalid')?.focus();
        form.reportValidity();
        return;
      }
      const btn = form.querySelector('[type="submit"]');
      const label = btn.querySelector('span');
      btn.setAttribute('aria-busy', 'true');
      label.textContent = 'Sending…';

      const endpoint = form.dataset.endpoint;
      let ok = true;
      if (endpoint) {
        try {
          const res = await fetch(endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
          ok = res.ok;
        } catch (_) { ok = false; }
      } else {
        await new Promise((r) => setTimeout(r, 700));
      }

      if (!ok) {
        btn.removeAttribute('aria-busy');
        label.textContent = 'Send inquiry';
        $('.form-status', form).textContent = 'The inquiry didn’t go through. Check your connection and send it again.';
        return;
      }

      const first = (form.elements.firstname.value || '').trim();
      const sent = $('.sent');
      $('.sent-title', sent).textContent = first ? `Thank you, ${first}.` : 'Thank you.';
      $('.sent-body', sent).textContent = endpoint
        ? 'Your inquiry is with our bookers. We’ll reply by email.'
        : 'This site is a concept, so the form doesn’t send messages yet. Nothing was submitted.';
      G.transition(() => { form.hidden = true; sent.hidden = false; });
      sent.querySelector('h2').focus({ preventScroll: true });
    });
    $('.sent [data-reset]')?.addEventListener('click', () => {
      const sent = $('.sent');
      G.transition(() => { form.reset(); sent.hidden = true; form.hidden = false; });
      const btn = form.querySelector('[type="submit"]');
      btn.removeAttribute('aria-busy');
      btn.querySelector('span').textContent = 'Send inquiry';
    });
  }


  /* Footer year + ready ----------------------------------------------------------- */
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  // Reveal the page once the fonts and the first big photo are ready
  const firstImg = $('.hero-slide') || $('.about-fig img');
  Promise.race([
    Promise.all([document.fonts?.ready, firstImg?.decode?.().catch(() => {})]),
    new Promise((r) => setTimeout(r, 2000)),
  ]).then(() => requestAnimationFrame(() => root.classList.add('is-ready')));
})();
