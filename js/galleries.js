/* ==========================================================================
   MAISON MOCHI · galleries.js
   --------------------------------------------------------------------------
   Four interchangeable ways to show a list of looks, plus a shared lightbox.

     <div data-gallery="grid"   data-set="current"></div>
     <div data-gallery="runway" data-set="current" data-limit="12"></div>
     <div data-gallery="index"  data-set="current"></div>
     <div data-gallery="deck"   data-set="past"></div>

   Change the data-gallery word to swap layouts; no other edits needed.
   Each renderer has the same shape:  (container, looks, options) => cleanup
   It writes its own markup, wires up its interactions, and returns a
   function that undoes them (used by the Grid / Index switch).
   ========================================================================== */
(() => {
  const MM = window.MM;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const canVT = () => !!document.startViewTransition && !reduce.matches;

  /* ---------- small helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const src = (lk) => 'IMG/' + encodeURIComponent(lk.file);
  const altText = (lk) => lk.alt.charAt(0).toUpperCase() + lk.alt.slice(1);
  const flavorName = (f) => (MM.flavors[f] || {}).name || '';
  const shape = (lk) => (lk.w / lk.h > 1.15 ? 'landscape' : 'portrait');
  const label = (lk, n) => `Open look ${n}, ${lk.title}`;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  const img = (lk, extra = '') =>
    `<img src="${src(lk)}" alt="${esc(altText(lk))}" width="${lk.w}" height="${lk.h}" ` +
    `loading="lazy" decoding="async" draggable="false" ${extra}>`;

  const caption = (lk, n, tag = 'figcaption', cls = 'cap') =>
    `<${tag} class="${cls}">` +
      `<span class="cap-title">${esc(lk.title)}</span>` +
      `<span class="cap-meta"><span class="cap-num">Look ${n}</span>` +
      `<span class="cap-flavor"><i class="dot" style="--dot:var(--f-${lk.flavor})"></i>${esc(flavorName(lk.flavor))}</span></span>` +
    `</${tag}>`;

  const inView = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && r.width > 0;
  };

  const loaded = (im) => (im.complete ? Promise.resolve() : new Promise((r) => {
    im.addEventListener('load', r, { once: true });
    im.addEventListener('error', r, { once: true });
  }));

  /* Run a DOM change as a View Transition when the browser supports it.
     'vt-local' tells the CSS to use a quiet cross-fade for in-page changes. */
  function transition(update) {
    if (!canVT()) { update(); return Promise.resolve(); }
    const html = document.documentElement;
    html.classList.add('vt-local');
    const vt = document.startViewTransition(update);
    return vt.finished.finally(() => html.classList.remove('vt-local'));
  }


  /* ======================================================================
     LIGHTBOX — one <dialog> shared by every gallery.
     Opening morphs the clicked photo into place (View Transitions API);
     closing morphs it back to wherever that look now sits on the page.
     ====================================================================== */
  const Lightbox = (() => {
    let dlg, imgEl, capEl, countEl;
    let looks = [], i = 0, busy = false;
    let thumbOf = () => null;   // gallery tells us where look i lives on the page
    let sync = () => {};        // gallery moves itself to look i before we close

    function build() {
      if (dlg) return;
      dlg = document.createElement('dialog');
      dlg.className = 'lb';
      dlg.setAttribute('aria-label', 'Look viewer');
      dlg.innerHTML = `
        <div class="lb-inner">
          <div class="lb-top">
            <p class="lb-count" aria-live="polite"></p>
            <button class="tbtn" type="button" data-lb="close">Close</button>
          </div>
          <figure class="lb-fig"><img class="lb-img" alt="" draggable="false"></figure>
          <div class="lb-bottom">
            <div class="lb-cap"></div>
            <div class="lb-nav">
              <button class="tbtn" type="button" data-lb="prev">Previous</button>
              <button class="tbtn" type="button" data-lb="next">Next</button>
            </div>
          </div>
        </div>`;
      document.body.append(dlg);
      imgEl = dlg.querySelector('.lb-img');
      capEl = dlg.querySelector('.lb-cap');
      countEl = dlg.querySelector('.lb-count');

      dlg.addEventListener('click', (e) => {
        const b = e.target.closest('[data-lb]');
        if (!b) return;
        if (b.dataset.lb === 'close') close();
        else step(b.dataset.lb === 'next' ? 1 : -1);
      });
      dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); // Esc
      dlg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'ArrowLeft') step(-1);
      });

      // swipe left / right on touch screens
      const fig = dlg.querySelector('.lb-fig');
      let x0 = null;
      fig.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
      fig.addEventListener('pointerup', (e) => {
        if (x0 === null) return;
        const dx = e.clientX - x0; x0 = null;
        if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
      });
    }

    function fill() {
      const lk = looks[i];
      imgEl.src = src(lk);
      imgEl.alt = altText(lk);
      imgEl.width = lk.w; imgEl.height = lk.h;
      capEl.innerHTML = caption(lk, i + 1, 'div');
      countEl.textContent = `${i + 1} of ${looks.length}`;
      MM.setFlavor?.(lk.flavor);
    }

    async function open(list, index, opts = {}) {
      build();
      looks = list; i = index;
      thumbOf = opts.thumbOf || (() => null);
      sync = opts.sync || (() => {});
      const thumb = thumbOf(i);

      const show = async () => {
        fill();
        dlg.showModal();
        try { await imgEl.decode(); } catch (_) { /* still show */ }
      };

      if (!canVT() || !inView(thumb)) {
        dlg.classList.add('is-plain');
        await show();
        return;
      }
      dlg.classList.remove('is-plain');
      const html = document.documentElement;
      html.classList.add('vt-local');
      thumb.style.viewTransitionName = 'mm-look';
      const vt = document.startViewTransition(async () => {
        thumb.style.viewTransitionName = '';
        imgEl.style.viewTransitionName = 'mm-look';
        await show();
      });
      vt.finished.finally(() => {
        imgEl.style.viewTransitionName = '';
        html.classList.remove('vt-local');
      });
    }

    function close() {
      if (!dlg || !dlg.open) return;
      sync(i);                         // e.g. the deck brings look i to the top
      const thumb = thumbOf(i);
      if (thumb && !inView(thumb)) thumb.scrollIntoView({ block: 'center', inline: 'nearest' });

      if (!canVT() || !inView(thumb)) {
        if (reduce.matches || !dlg.animate) { dlg.close(); return; }
        dlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-in' })
          .finished.then(() => dlg.close());
        return;
      }
      const html = document.documentElement;
      html.classList.add('vt-local');
      imgEl.style.viewTransitionName = 'mm-look';
      const vt = document.startViewTransition(() => {
        imgEl.style.viewTransitionName = '';
        thumb.style.viewTransitionName = 'mm-look';
        dlg.close();
      });
      vt.finished.finally(() => {
        thumb.style.viewTransitionName = '';
        html.classList.remove('vt-local');
      });
    }

    // Previous / Next: the photo slides out one way and the next slides in.
    async function step(dir) {
      if (busy || looks.length < 2) return;
      busy = true;
      const next = (i + dir + looks.length) % looks.length;
      const pre = new Image();
      pre.src = src(looks[next]);
      try { await pre.decode(); } catch (_) {}

      let out = null;
      if (!reduce.matches) {
        out = imgEl.animate(
          [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-dir * 32}px)` }],
          { duration: 200, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
        await out.finished;
      }
      i = next;
      fill();
      try { await imgEl.decode(); } catch (_) {}
      out?.cancel();
      if (!reduce.matches) {
        imgEl.animate(
          [{ opacity: 0, transform: `translateX(${dir * 32}px)` }, { opacity: 1, transform: 'none' }],
          { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' });
      }
      busy = false;
    }

    return { open };
  })();


  /* ======================================================================
     OPTION A · RUNWAY
     Looks stand in a row on a shared floor line. Native sideways scrolling
     (so touch, trackpad and keyboard all work), with snap points, a
     progress line, Previous / Next, and click-and-drag for mice.
     ====================================================================== */
  function runway(el, looks, opts = {}) {
    el.classList.add('rw');
    const total = opts.total || looks.length;
    el.innerHTML = `
      <ol class="rw-track" tabindex="0" aria-label="Looks. Scroll sideways or use the arrow keys.">
        ${looks.map((lk, k) => `
          <li class="rw-item" data-shape="${shape(lk)}" style="--ratio:${(lk.w / lk.h).toFixed(4)}">
            <button class="rw-open" type="button" aria-label="${esc(label(lk, k + 1))}">${img(lk, k < 3 ? 'loading="eager"' : '')}</button>
            ${caption(lk, k + 1, 'div', 'cap rw-cap')}
          </li>`).join('')}
        ${opts.href ? `
          <li class="rw-item rw-end">
            <a class="big-link" href="${esc(opts.href)}"><span class="bl-label">See all ${total} looks</span></a>
          </li>` : ''}
      </ol>
      <div class="rw-bar">
        <div class="rw-progress" aria-hidden="true"><span></span></div>
        <div class="rw-ctrls">
          <button class="tbtn" type="button" data-rw="prev">Previous</button>
          <button class="tbtn" type="button" data-rw="next">Next</button>
        </div>
      </div>`;

    const track = el.querySelector('.rw-track');
    const items = [...track.querySelectorAll('.rw-item:not(.rw-end)')];
    const bar = el.querySelector('.rw-progress span');
    const prevBtn = el.querySelector('[data-rw="prev"]');
    const nextBtn = el.querySelector('[data-rw="next"]');
    const padLeft = () => parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
    let cur = -1, ticking = false;

    // Which look is at the left edge? That one sets the flavour.
    const nearest = () => {
      const anchor = track.scrollLeft + padLeft();
      let best = 0, dist = Infinity;
      items.forEach((it, k) => {
        const d = Math.abs(it.offsetLeft - anchor);
        if (d < dist) { dist = d; best = k; }
      });
      return best;
    };

    function update() {
      ticking = false;
      const max = track.scrollWidth - track.clientWidth;
      const p = max > 0 ? track.scrollLeft / max : 0;
      bar.style.transform = `scaleX(${Math.max(0.04, p)})`;
      prevBtn.disabled = track.scrollLeft < 4;
      nextBtn.disabled = track.scrollLeft > max - 4;
      const k = nearest();
      if (k !== cur) {
        cur = k;
        el.dataset.flavor = looks[k].flavor;
        MM.flavorChanged?.(el);
      }
    }
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    track.addEventListener('scroll', onScroll, { passive: true });

    const goTo = (k, smooth = true) => {
      const target = k >= items.length ? track.scrollWidth : items[clamp(k, 0, items.length - 1)].offsetLeft - padLeft();
      track.scrollTo({ left: target, behavior: smooth && !reduce.matches ? 'smooth' : 'auto' });
    };
    prevBtn.addEventListener('click', () => goTo(cur - 1));
    nextBtn.addEventListener('click', () => goTo(cur + 1));
    track.addEventListener('keydown', (e) => {
      if (e.target !== track) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(cur + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1); }
    });

    // Click-and-drag for mice (touch and trackpads scroll natively).
    let drag = null, suppressClick = false;
    const down = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, left: track.scrollLeft, moved: false };
    };
    const move = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; track.classList.add('is-dragging'); }
      if (drag.moved) track.scrollLeft = drag.left - dx;
    };
    const up = () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (!moved) return;
      track.classList.remove('is-dragging');
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      goTo(nearest());
    };
    track.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    track.addEventListener('click', (e) => {
      if (suppressClick) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    // Open a look
    track.addEventListener('click', (e) => {
      const b = e.target.closest('.rw-open');
      if (!b) return;
      const k = items.indexOf(b.parentElement);
      Lightbox.open(looks, k, {
        thumbOf: (j) => items[j]?.querySelector('img'),
        sync: (j) => goTo(j, false),
      });
    });

    requestAnimationFrame(update);
    return () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      MM.unwatchFlavor?.(el);
    };
  }


  /* ======================================================================
     OPTION B · EDITORIAL GRID
     An asymmetric 12-column layout: landscapes run wide, portraits narrow,
     every other row is indented and some photos drop lower, like a
     magazine spread. Photos "develop" into focus as they scroll in.
     ====================================================================== */
  function grid(el, looks) {
    el.classList.add('g');

    let row = 1, col = 1, inRow = 0, side = 0;
    const html = looks.map((lk, k) => {
      const land = shape(lk) === 'landscape';
      let span = land ? 7 : 4;
      let gap = col === 1 ? (row % 2 === 0 ? 2 : 0) : 1;     // indent even rows
      if (!land && col + gap + span - 1 === 13) span = 3;    // a slimmer portrait still fits
      if (col + gap + span - 1 > 12) {                       // no room: next row
        span = land ? 7 : 4;
        row++; col = 1; inRow = 0;
        gap = row % 2 === 0 ? (land ? 1 : 2) : 0;
      }
      const start = col + gap;
      col = start + span;
      const drop = [0, 9, 4][inRow++ % 3];                   // stagger within a row (in vw)
      const s = land ? 'full' : (side++ % 2 ? 'end' : 'start');
      return `
        <figure class="g-item" data-shape="${land ? 'landscape' : 'portrait'}" data-side="${s}"
                data-flavor="${lk.flavor}" style="--start:${start};--span:${span};--row:${row};--drop:${drop}">
          <button class="g-open" type="button" aria-label="${esc(label(lk, k + 1))}">${img(lk)}</button>
          ${caption(lk, k + 1)}
        </figure>`;
    }).join('');
    el.innerHTML = html;

    const figs = [...el.children];
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const im = e.target.querySelector('img');
        // Photos already on screen when the page opens just appear; the
        // developing effect is for ones scrolled to
        const opening = document.documentElement.classList.contains('is-arriving');
        loaded(im).then(() => {
          if (!opening) { e.target.classList.add('is-in'); return; }
          im.style.transition = 'none';
          e.target.classList.add('is-in');
          requestAnimationFrame(() => requestAnimationFrame(() => { im.style.transition = ''; }));
        });
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    figs.forEach((f) => { io.observe(f); MM.watchFlavor?.(f); });

    const onClick = (e) => {
      const b = e.target.closest('.g-open');
      if (!b) return;
      Lightbox.open(looks, figs.indexOf(b.parentElement), {
        thumbOf: (j) => figs[j]?.querySelector('img'),
      });
    };
    el.addEventListener('click', onClick);

    return () => {
      io.disconnect();
      el.removeEventListener('click', onClick);
      figs.forEach((f) => MM.unwatchFlavor?.(f));
    };
  }


  /* ======================================================================
     OPTION C · INDEX
     A typeset list of looks. With a mouse, the photo floats beside the
     pointer, trailing it slightly and tilting with its speed. On touch,
     each row shows a thumbnail instead.
     ====================================================================== */
  function index(el, looks) {
    el.classList.add('ix-wrap');
    el.innerHTML = `
      <ol class="ix">
        ${looks.map((lk, k) => `
          <li class="ix-row" data-flavor="${lk.flavor}">
            <button class="ix-btn" type="button" data-k="${k}" aria-label="${esc(label(lk, k + 1))}">
              <span class="ix-num">Look ${k + 1}</span>
              ${img(lk, 'class="ix-thumb"')}
              <span class="ix-title">${esc(lk.title)}</span>
              <span class="ix-flavor"><i class="dot" style="--dot:var(--f-${lk.flavor})"></i>${esc(flavorName(lk.flavor))}</span>
            </button>
          </li>`).join('')}
      </ol>`;

    const list = el.querySelector('.ix');
    const rows = [...list.children];
    const usePreview = mouse.matches && innerWidth > 640;
    if (!usePreview) rows.forEach((r) => MM.watchFlavor?.(r));

    // Floating preview that follows the pointer
    const pv = document.createElement('div');
    pv.className = 'ix-preview';
    pv.setAttribute('aria-hidden', 'true');
    pv.innerHTML = '<img alt="">';
    const pvImg = pv.firstChild;
    document.body.append(pv);

    let tx = 0, ty = 0, x = 0, y = 0, raf = 0, on = false, fresh = true;
    const ease = reduce.matches ? 1 : 0.15;
    function loop() {
      const nx = x + (tx - x) * ease;
      const vx = nx - x;
      x = nx; y += (ty - y) * ease;
      const tilt = reduce.matches ? 0 : clamp(vx * 0.35, -8, 8);
      pv.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${tilt}deg)`;
      raf = (on || Math.abs(tx - x) > 0.5 || Math.abs(ty - y) > 0.5) ? requestAnimationFrame(loop) : 0;
    }
    function aim(e) {
      const w = pv.offsetWidth || 280;
      const h = pv.offsetHeight || 350;
      const right = e.clientX + 32 + w < innerWidth;
      tx = right ? e.clientX + 32 : e.clientX - w - 32;
      ty = clamp(e.clientY - h / 2, 16, innerHeight - h - 16);
      if (fresh) { x = tx; y = ty; fresh = false; }
      if (!raf) raf = requestAnimationFrame(loop);
    }
    const over = (e) => {
      const b = e.target.closest('.ix-btn');
      if (!b) return;
      const lk = looks[+b.dataset.k];
      if (usePreview) {
        if (pvImg.getAttribute('src') !== src(lk)) pvImg.src = src(lk);
        on = true; pv.classList.add('is-on');
      }
      MM.setFlavor?.(lk.flavor);
    };
    const leave = () => { on = false; fresh = true; pv.classList.remove('is-on'); };
    if (usePreview) {
      list.addEventListener('pointermove', aim);
      list.addEventListener('pointerover', over);
      list.addEventListener('pointerleave', leave);
    }
    list.addEventListener('focusin', over);

    const onClick = (e) => {
      const b = e.target.closest('.ix-btn');
      if (!b) return;
      leave();
      const thumbs = rows.map((r) => r.querySelector('.ix-thumb'));
      Lightbox.open(looks, +b.dataset.k, {
        thumbOf: (j) => (thumbs[j] && thumbs[j].offsetParent ? thumbs[j] : null),
      });
    };
    list.addEventListener('click', onClick);

    return () => {
      cancelAnimationFrame(raf);
      pv.remove();
      rows.forEach((r) => MM.unwatchFlavor?.(r));
    };
  }


  /* ======================================================================
     OPTION D · DECK
     A loose pile of prints. Drag (or swipe) the top print aside and it
     slides to the bottom of the pile. Arrow keys and buttons work too;
     a click on the top print opens it full size.
     ====================================================================== */
  function deck(el, looks) {
    el.classList.add('dk');
    const tilt = [-2.6, 3.2, -4.1, 1.8, -1.3, 3.9, -3.2, 2.4];
    el.innerHTML = `
      <div class="dk-stage" tabindex="0" role="group" aria-roledescription="stack of prints"
           aria-label="${looks.length} looks. Use the left and right arrow keys, or drag the top print aside.">
        ${looks.map((lk, k) => `
          <figure class="dk-card" data-k="${k}" style="--r:${tilt[k % tilt.length]}deg">
            ${img(lk, k < 3 ? 'loading="eager"' : '')}
            <span class="dk-no" aria-hidden="true">${k + 1}</span>
          </figure>`).join('')}
      </div>
      <div class="dk-bar">
        <div class="dk-cap" aria-live="polite"></div>
        <div class="dk-ctrls">
          <button class="tbtn" type="button" data-dk="prev">Previous</button>
          <span class="dk-count"></span>
          <button class="tbtn" type="button" data-dk="next">Next</button>
        </div>
      </div>`;

    const stage = el.querySelector('.dk-stage');
    const cards = [...stage.querySelectorAll('.dk-card')];
    const capEl = el.querySelector('.dk-cap');
    const countEl = el.querySelector('.dk-count');
    let order = looks.map((_, k) => k);   // order[0] is the print on top
    let busy = false;

    function layout() {
      order.forEach((k, d) => {
        const c = cards[k];
        c.style.setProperty('--d', d);
        c.style.zIndex = String(looks.length - d);
        c.classList.toggle('is-top', d === 0);
      });
      const k = order[0];
      capEl.innerHTML = caption(looks[k], k + 1, 'div');
      countEl.textContent = `${k + 1} / ${looks.length}`;
      el.dataset.flavor = looks[k].flavor;
      MM.flavorChanged?.(el);
    }

    const after = (c, ms) => new Promise((r) => {
      if (reduce.matches) { r(); return; }
      const t = setTimeout(r, ms + 60);
      c.addEventListener('transitionend', function te(e) {
        if (e.target !== c || e.propertyName !== 'transform') return;
        c.removeEventListener('transitionend', te); clearTimeout(t); r();
      });
    });

    // Send the top print away (dir -1 = left, 1 = right), then tuck it under.
    async function next(dir = -1) {
      if (busy) return; busy = true;
      const c = cards[order[0]];
      c.classList.remove('is-dragging');
      c.style.transform = `translate(${dir * 120}%, -4%) rotate(${dir * 14}deg)`;
      await after(c, 450);
      order.push(order.shift());
      c.style.transform = '';          // it now glides back in under the pile
      layout();
      busy = false;
    }

    // Bring the bottom print back on top, entering from the left.
    async function prev() {
      if (busy) return; busy = true;
      const k = order.pop();
      order.unshift(k);
      const c = cards[k];
      c.style.transition = 'none';
      c.style.transform = 'translate(-120%, -4%) rotate(-14deg)';
      layout();
      void c.offsetWidth;              // apply the start position before animating
      c.style.transition = '';
      c.style.transform = '';
      await after(c, 750);
      busy = false;
    }

    // Jump so look k is on top (used when the lightbox closes)
    function show(k) {
      const at = order.indexOf(k);
      if (at <= 0) return;
      order = [...order.slice(at), ...order.slice(0, at)];
      cards.forEach((c) => { c.style.transition = 'none'; });
      layout();
      void stage.offsetWidth;
      cards.forEach((c) => { c.style.transition = ''; });
    }

    // Dragging the top print
    let drag = null;
    stage.addEventListener('pointerdown', (e) => {
      const c = e.target.closest('.dk-card.is-top');
      if (!c || busy || e.button > 0) return;
      drag = { c, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0 };
      c.setPointerCapture(e.pointerId);
      c.classList.add('is-dragging');
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag) return;
      drag.dx = e.clientX - drag.x;
      drag.dy = e.clientY - drag.y;
      drag.c.style.transform = `translate(${drag.dx}px, ${drag.dy * 0.3}px) rotate(${drag.dx * 0.05}deg)`;
    });
    const end = () => {
      if (!drag) return;
      const { c, dx, t } = drag;
      drag = null;
      c.classList.remove('is-dragging');
      const speed = Math.abs(dx) / Math.max(1, performance.now() - t);
      if (Math.abs(dx) > stage.offsetWidth * 0.28 || (speed > 0.6 && Math.abs(dx) > 30)) {
        next(dx > 0 ? 1 : -1);
      } else {
        c.style.transform = '';
        if (Math.abs(dx) < 6) openTop();
      }
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);

    function openTop() {
      Lightbox.open(looks, order[0], {
        thumbOf: (j) => (j === order[0] ? cards[j].querySelector('img') : null),
        sync: show,
      });
    }

    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); next(-1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTop(); }
    });
    el.querySelector('[data-dk="next"]').addEventListener('click', () => next(-1));
    el.querySelector('[data-dk="prev"]').addEventListener('click', () => prev());

    layout();
    return () => MM.unwatchFlavor?.(el);
  }


  window.MMGallery = { runway, grid, index, deck, Lightbox, transition };
})();
