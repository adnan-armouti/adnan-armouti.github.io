/* ==========================================================================
   work.js — renders the records in content.js and drives the page: the
   disclosures, the clip pairs and the day/night switch. Load it after
   content.js.
   ========================================================================== */

/* --- Rendering ----------------------------------------------------------- */

// Resource links always print in this sequence, whatever order a record lists.
const RESOURCE_ORDER = ['project page', 'paper', 'code', 'video', 'poster'];

// Glyphs matching the buttons on the mmIR project page (globe, file-pdf,
// github, youtube, image), inlined so the site pulls no icon library.
const ICONS = {
  'project page': '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.9 6h-2.95a15.6 15.6 0 0 0-1.38-3.56A8 8 0 0 1 18.9 8ZM12 4.04c.64.93 1.19 2.2 1.5 3.96h-3c.31-1.76.86-3.03 1.5-3.96ZM4.26 14a8 8 0 0 1 0-4h3.38a16.6 16.6 0 0 0 0 4Zm.84 2h2.95c.32 1.3.78 2.5 1.38 3.56A8 8 0 0 1 5.1 16Zm2.95-8H5.1a8 8 0 0 1 4.33-3.56A15.6 15.6 0 0 0 8.05 8ZM12 19.96c-.64-.93-1.19-2.2-1.5-3.96h3c-.31 1.76-.86 3.03-1.5 3.96ZM13.8 14h-3.6a14.4 14.4 0 0 1 0-4h3.6a14.4 14.4 0 0 1 0 4Zm.77 5.56c.6-1.06 1.06-2.26 1.38-3.56h2.95a8 8 0 0 1-4.33 3.56ZM16.36 14a16.6 16.6 0 0 0 0-4h3.38a8 8 0 0 1 0 4Z"/>',
  'paper': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 2 4.5 4.5H14ZM8 13h8v1.5H8Zm0 3.5h8V18H8Z"/>',
  'code': '<path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.9 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3Z"/>',
  'video': '<path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6Z"/>',
  'poster': '<path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 14H4l3.5-4.5 2.5 3L13.5 12Zm-11-7.5a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5Z"/>',
};

const glyph = (label) => ICONS[label]
  ? `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[label]}</svg>`
  : '';

const esc = (v) => String(v).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// "[Name](url)" becomes a link, "**Name**" becomes bold. Everything else is escaped.
function byline(src, initials) {
  const text = initials ? src.split(', ').map(shorten).join(', ') : src;
  return esc(text)
    .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

const PARTICLES = new Set(['de', 'del', 'della', 'di', 'da', 'dos', 'van', 'von', 'der',
  'den', 'ter', 'la', 'le', 'du', 'bin', 'ibn', 'al', 'el', 'st', 'mac', 'mc']);

// Patent bylines run long, so they take the citation form: given names to
// initials, surname in full. Markdown around a name is left intact.
function shorten(token) {
  return token.replace(/^(\[|\*\*)?(.+?)(\]\(.+?\)|\*\*)?$/, (all, open, name, close) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length < 2) return all;
    let last = parts.pop();
    // Keep a surname particle with the surname: Kai Del Regno -> K. Del Regno.
    while (parts.length > 1 && PARTICLES.has(parts[parts.length - 1].toLowerCase())) {
      last = parts.pop() + '\u00a0' + last;
    }
    return (open || '') + parts.map((w) => w[0].toUpperCase() + '.').join('\u00a0') + '\u00a0' + last + (close || '');
  });
}

function honours(list) {
  if (!list || !list.length) return '';
  return list.map((h) => `<span class="honour">${esc(h)}</span>`).join('');
}

function resources(list) {
  if (!list || !list.length) return '';
  const rank = (r) => {
    const i = RESOURCE_ORDER.indexOf(r.label);
    return i < 0 ? RESOURCE_ORDER.length : i;
  };
  return [...list]
    .sort((a, b) => rank(a) - rank(b))
    .map((r) => `<a href="${esc(r.href)}">`
      // "project page" is just "project" on a phone, where the row is tight
      + `${glyph(r.label)}${r.label === 'project page'
          ? '<span class="on-wide">project page</span><span class="on-narrow">project</span>'
          : esc(r.label)}</a>`)
    .join('');
}

// The title as a large lead line with the rest beneath. A lead's closing colon
// is hidden rather than dropped, so copying or reading aloud keeps the title.
function splitTitle(w) {
  if (!w.lead || !w.title.startsWith(w.lead)) return esc(w.title);
  const colon = w.lead.endsWith(':');
  return `<span class="t-lead">${esc(colon ? w.lead.slice(0, -1) : w.lead)}${colon ? '<span class="t-colon">:</span>' : ''}</span> `
    + `<span class="t-rest">${esc(w.title.slice(w.lead.length).trim())}</span>`;
}

function entry(w) {
  const fit = w.fit === 'contain' ? ' contain' : '';
  const vid = (c, extra = '') => {
    const d = c.dark || {};
    return `<video data-src="${esc(c.src)}"${c.poster ? ` data-poster="${esc(c.poster)}"` : ''}`
      + (d.src ? ` data-src-dark="${esc(d.src)}"` : '') + (d.poster ? ` data-poster-dark="${esc(d.poster)}"` : '')
      + ` muted playsinline preload="none" aria-hidden="true"${extra}></video>`;
  };
  let fig;
  if (w.clips && w.clips.length === 2) {
    // Two clips. Loop is off: the pair controller decides what plays next.
    fig = `<div class="entry-fig pair${fit}">${vid(w.clips[0])}${vid(w.clips[1])}</div>`;
  } else if (w.figure && /\.(mp4|webm)$/i.test(w.figure)) {
    fig = `<div class="entry-fig${fit}">${vid({ src: w.figure, poster: w.poster }, ' loop')}</div>`;
  } else if (w.figure) {
    fig = `<div class="entry-fig${fit}"><img src="${esc(w.figure)}" alt="" loading="lazy"></div>`;
  } else {
    fig = '<div></div>';
  }
  return `<article class="entry">
  <span class="entry-venue">${esc(w.venue)}${honours(w.honours)}</span>
  ${fig}
  <div class="entry-body">
    <a class="entry-title" href="${esc(w.href)}">${splitTitle(w)}</a>
    <p class="entry-authors"><span class="name-wide">${byline(w.authors)}</span><span class="name-narrow">${byline(w.authors, true)}</span></p>
    <div class="note"><p class="entry-note">${w.brief ? `<span class="n-full">${esc(w.note)}</span><span class="n-brief">${esc(w.brief)}</span>` : esc(w.note)}</p></div>
    <nav class="entry-links${(w.resources || []).length > 4 ? ' many' : ''}">${resources(w.resources)}</nav>
  </div>
</article>`;
}

function record(p) {
  const head = p.href
    ? `<a class="record-title" href="${esc(p.href)}">${esc(p.title)}</a>`
    : `<span class="record-title">${esc(p.title)}</span>`;
  return `<article class="record">
  <span class="record-no">${esc(p.number)}</span>
  ${head}
  <p class="entry-authors">${byline(p.authors, true)}</p>
</article>`;
}

// Paint a list. With `fold`, entries outside the selected few are grouped into
// collapsed drawers, each sitting at the date where its tiles belong: opening
// one therefore grows the list in place, the later entries sliding down to make
// room rather than being appended after them.
function paint(id, items, build, fold) {
  const host = document.getElementById(id);
  if (!host) return;
  let html = '', run = [], n = 0;
  const flush = () => {
    if (!run.length) return;
    html += `<div class="drawer" id="more-list-${++n}"><div class="drawer-inner">${run.map(build).join('')}</div></div>`;
    run = [];
  };
  for (const w of items) {
    if (!fold || w.featured) { flush(); html += build(w); } else run.push(w);
  }
  flush();
  host.innerHTML = html;
  watchVideos(host);
}

/* --- The rest of the work, in place -------------------------------------- */

// Without scripting, the section is a plain heading beside a link to the
// publications page. With it, the heading itself becomes the control: one
// affordance in the space the section label already occupies, with a chevron
// that turns as the drawers open.
const CHEVRON = '<svg class="caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

function wireMoreWork(listId, linkId) {
  const host = document.getElementById(listId);
  const link = document.getElementById(linkId);
  if (!host) return;
  const drawers = [...host.querySelectorAll('.drawer')];
  if (!drawers.length) return;
  const rubric = link ? link.closest('.rubric') : null;
  if (!rubric) return;

  // The heading says which set you are looking at, swapping its first word as
  // the list grows: the two words trade places in a box that resizes between
  // their widths, so "Papers" slides across and the rule takes up the slack.
  const name = rubric.querySelector('.section-name');
  let swap = null, wShut = 0, wOpen = 0;
  if (name) {
    name.innerHTML = '<span class="swap"><span class="w w-shut">Selected</span>'
                   + '<span class="w w-open">All</span></span> Papers';
    swap = name.querySelector('.swap');
    const voice = () => {                              // only the live word is read out
      swap.querySelector('.w-shut').setAttribute('aria-hidden', String(swap.classList.contains('is-open')));
      swap.querySelector('.w-open').setAttribute('aria-hidden', String(!swap.classList.contains('is-open')));
    };
    swap.voice = voice; voice();
    const measure = () => {
      wShut = Math.ceil(swap.querySelector('.w-shut').getBoundingClientRect().width);
      wOpen = Math.ceil(swap.querySelector('.w-open').getBoundingClientRect().width);
      swap.style.width = (swap.classList.contains('is-open') ? wOpen : wShut) + 'px';
    };
    measure();
    addEventListener('resize', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  }

  const count = host.querySelectorAll('.entry').length;
  const fold = folder(drawers);
  discloser(link, { shut: `show all (${count})`, open: 'show fewer' }, (isOpen) => {
    fold(isOpen);
    if (!swap) return;
    swap.classList.toggle('is-open', isOpen);
    swap.style.width = (isOpen ? wOpen : wShut) + 'px';
    swap.voice();
  }, drawers.map((d) => d.id).join(' '));
}

// Replace a link with the control that opens a set of drawers. The label says
// what clicking does; the count says how much is folded away.
function discloser(link, labels, apply, controls) {
  const { shut, open } = labels;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'more more-toggle';
  btn.setAttribute('aria-expanded', 'false');
  if (controls) btn.setAttribute('aria-controls', controls);
  btn.innerHTML = `<span>${shut}</span>${CHEVRON}`;
  link.replaceWith(btn);
  apply(false);

  let isOpen = false;
  btn.addEventListener('click', () => {
    isOpen = !isOpen;
    apply(isOpen);
    btn.setAttribute('aria-expanded', String(isOpen));
    btn.querySelector('span').textContent = isOpen ? open : shut;
  });
  return { btn, apply, isOpen: () => isOpen };
}

// Drawers: closed ones are clipped to nothing, and left out of the tab order
// and the accessibility tree.
const folder = (drawers) => (isOpen) => drawers.forEach((d) => {
  d.hidden = false;
  d.classList.toggle('is-open', isOpen);
  d.inert = !isOpen;
});

// A fold that only exists on a phone: there the screen fills before any of the
// work appears, so secondary prose waits behind a control. At every other width
// the control is hidden and the text simply sits in flow.
const PHONE = matchMedia('(max-width: 459px)');

function phoneFold(drawer, link, labels) {
  if (!drawer || !link) return;
  const fold = folder([drawer]);
  const ctl = discloser(link, labels, fold, drawer.id);
  const sync = () => {
    if (PHONE.matches) fold(ctl.isOpen());
    else { drawer.classList.remove('is-open'); drawer.inert = false; }
  };
  PHONE.addEventListener('change', sync);
  sync();
}

function wireMoreBio(drawerId, linkId) {
  phoneFold(document.getElementById(drawerId), document.getElementById(linkId),
            { shut: 'more about me', open: 'show less' });
}

// The news list keeps every entry in flow and simply shows a window on it: a
// few rows deep and scrollable while folded, its full height once opened. The
// height animates between the two, so the page does not jump.
function wireMoreNews(listId, linkId) {
  const list = document.getElementById(listId);
  const link = document.getElementById(linkId);
  if (!list || !link) return;
  const count = list.querySelectorAll('.ledger-row').length;
  if (!count) return;

  // The fade at the foot says there is more below; lift it at the end.
  const edge = () => list.classList.toggle('at-end',
    list.scrollTop + list.clientHeight >= list.scrollHeight - 1);
  list.addEventListener('scroll', edge, { passive: true });
  addEventListener('resize', edge);

  discloser(link, { shut: `show all (${count})`, open: 'show fewer' }, (isOpen) => {
    if (PHONE.matches) { list.style.maxHeight = ''; list.classList.toggle('is-folded', !isOpen); edge(); return; }
    const full = list.scrollHeight;
    if (!isOpen && !list.classList.contains('is-folded')) {
      list.style.maxHeight = full + 'px';          // start from where it stands
      list.classList.add('is-folded');
      requestAnimationFrame(() => { list.style.maxHeight = ''; edge(); });
      return;
    }
    if (!isOpen) { list.classList.add('is-folded'); edge(); return; }
    list.style.maxHeight = list.clientHeight + 'px';
    requestAnimationFrame(() => { list.style.maxHeight = full + 'px'; });
    list.addEventListener('transitionend', () => {
      list.classList.remove('is-folded');
      list.style.maxHeight = '';
    }, { once: true });
  }, list.id);
}

// Is the page currently dark? The switch sets data-mode; otherwise the OS decides.
const isNight = () => {
  const m = document.documentElement.dataset.mode;
  return m ? m === 'night' : matchMedia('(prefers-color-scheme: dark)').matches;
};

// Point a video at the source for the current theme. Keeps position and play
// state across the swap so a theme toggle mid-clip does not restart it.
function applyTheme(v) {
  const dark = isNight() && v.dataset.srcDark;
  const src = dark ? v.dataset.srcDark : v.dataset.src;
  const poster = dark ? (v.dataset.posterDark || v.dataset.poster) : v.dataset.poster;
  if (v.getAttribute('src') === src) return;
  const t = v.currentTime, playing = !v.paused;
  if (poster) v.poster = poster;
  v.src = src;
  // Resume at the same point once the new file can play. Needs a server
  // that honours Range requests (GitHub Pages does); on one that does not,
  // the seek clamps to 0 and the clip simply restarts.
  v.addEventListener('canplay', () => { seek(v, t); if (playing) playVideo(v); }, { once: true });
}

// Safari throws on a seek before the file has metadata, and it is the same
// call that starts playback, so an unguarded rewind stops a clip from ever
// playing. Both helpers below are therefore forgiving by design.
function seek(v, t) { try { if (v.readyState >= 1) v.currentTime = t; } catch (_) {} }

// Start a clip. iOS only honours play() on a muted inline video, and refuses
// it altogether until the page has been touched (Low Power Mode, and Safari's
// autoplay rules generally). A refusal therefore arms a one-shot retry on the
// next touch anywhere on the page, which is why toggling the theme used to be
// the only thing that got these running.
function playVideo(v) {
  v.muted = true;                       // iOS reads the property, not just the attribute
  const p = v.play();
  if (p && p.catch) p.catch(() => {
    v.addEventListener('canplay', () => { v.play().catch(onGesture); }, { once: true });
    onGesture();
  });
  // Safari can also decline without rejecting. If nothing is running a moment
  // later, fall back to the same retry.
  setTimeout(() => { if (v.paused && onScreen(v)) onGesture(); }, 1200);
}
const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight
  && Math.min(r.right, innerWidth) - Math.max(r.left, 0) > r.width / 4; };
let armed = false;
function onGesture() {
  if (armed) return;
  armed = true;
  const go = () => {
    armed = false;
    ['touchstart', 'touchend', 'click'].forEach((e) => removeEventListener(e, go));
    // iOS lets a clip play later only if it was played inside a touch, clip by
    // clip. So every clip not running is started and stopped here first: the
    // second clip of a pair and the cards the reel moves on to can then play
    // without another touch.
    document.querySelectorAll('.entry-fig video').forEach((v) => {
      if (!v.paused) return;
      v.muted = true;
      const q = v.play();
      if (q && q.catch) q.catch(() => {});
      v.pause();
    });
    // Hand each figure back to its own controller, so a pair that takes turns
    // resumes with one clip running rather than both at once.
    document.querySelectorAll('.entry-fig').forEach((fig) => {
      if (!onScreen(fig)) return;
      if (fig._start) fig._start();
      else fig.querySelectorAll('video').forEach(playVideo);
    });
  };
  // touchstart first: playing inside the gesture handler itself is what Safari
  // actually grants, and a scroll or a tap both begin with one.
  ['touchstart', 'touchend', 'click'].forEach((e) => addEventListener(e, go, { once: true, passive: true }));
}
function applyThemeAll() { document.querySelectorAll('.entry-fig video[src]').forEach(applyTheme); }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyThemeAll);

// Drive every clip pair: the two play in turn in the one slot. Single clips just
// loop. Everything is paused while off screen so the page is not decoding video
// nobody can see.
function watchVideos(root) {
  // Nothing is fetched until a figure is within half a screen of view; the second
  // clip of a pair waits until the first is running.
  const ready = (v) => { if (!v.getAttribute('src')) applyTheme(v); };
  const near = new IntersectionObserver((es) => es.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    ready(target.querySelector('video')); near.unobserve(target);
  }), { rootMargin: '50% 0px' });
  root.querySelectorAll('.entry-fig').forEach((f) => { if (f.querySelector('video')) near.observe(f); });
  const pairs = root.querySelectorAll('.entry-fig.pair');
  const singles = root.querySelectorAll('.entry-fig:not(.pair) video');

  pairs.forEach((box) => {
    const [a, b] = box.querySelectorAll('video');
    let active = 0;
    const show = (i) => {
      box.dataset.active = String(i);
      const vids = [a, b], out = vids[1 - i];
      clearTimeout(box._leave);
      // the finished clip stays visible beneath the incoming one for the
      // length of its fade-in (see .is-leaving), then goes without a fade
      if (out.classList.contains('is-active')) {
        out.classList.add('is-leaving');
        box._leave = setTimeout(() => out.classList.remove('is-leaving'), 260);
      }
      out.classList.remove('is-active');
      vids[i].classList.remove('is-leaving'); vids[i].classList.add('is-active');
    };
    const play = (v) => { ready(v); seek(v, 0); playVideo(v); };
    a.addEventListener('playing', () => { ready(b); b.preload = 'auto'; }, { once: true });

    const start = () => {
      a.loop = b.loop = false;
      show(active); play([a, b][active]);
    };
    const stop = () => { a.pause(); b.pause(); };

    [a, b].forEach((v, k) => v.addEventListener('ended', () => {
      active = 1 - k; show(active); play([a, b][active]);
    }));

    box._start = start; box._stop = stop;
    show(0);
  });

  if (!('IntersectionObserver' in window)) { pairs.forEach((p) => p._start()); singles.forEach(playVideo); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (target.classList.contains('pair')) {
        target.dataset.visible = isIntersecting ? '1' : '0';
        if (isIntersecting) target._start(); else target._stop();
      } else if (isIntersecting) playVideo(target);
      else target.pause();
    });
  }, { threshold: 0.25 });
  pairs.forEach((p) => io.observe(p));
  singles.forEach((v) => io.observe(v));
}

const paintWork         = (id, items) => paint(id, items || WORK, entry);
const paintSelectedWork = (id, items) => paint(id, items || WORK, entry, true);
const paintPatents      = (id, items) => paint(id, items || PATENTS, record);



/* --- Day / night --------------------------------------------------------- */

function wireMode(btnId) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.addEventListener('click', () => {
    const root = document.documentElement;
    const dark = root.dataset.mode
      ? root.dataset.mode === 'night'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.mode = dark ? 'day' : 'night';
    try { localStorage.setItem('mode', root.dataset.mode); } catch (_) {}
    applyThemeAll();
  });
}

// The email address stays out of the page source: it is assembled when a visitor
// touches, focuses or hovers the icon, in time for the tap itself.
function wireMail() {
  document.querySelectorAll('a[data-u]').forEach((a) => {
    const set = () => { a.href = 'mai' + 'lto:' + a.dataset.u + '@' + a.dataset.d; };
    ['pointerenter', 'pointerdown', 'focus', 'click'].forEach((e) => a.addEventListener(e, set, { capture: true }));
  });
}

/* --- Phones: the papers as a reel ----------------------------------------- */

// One card at a time, moving on by itself while its bar fills. It runs only while
// the reel is properly in view, and the first touch hands control to the visitor
// for good: nothing slides away from someone who is reading. The button beside the
// bars pauses and resumes. Reduced-motion visitors get the same reel, standing still.
const REELS = [];
function wireReel(listId, { auto = true, label = 'Papers' } = {}) {
  const list = document.getElementById(listId);
  if (!list) return;
  const TURN = 6500;                                   // one card's turn, in ms
  const phone = matchMedia('(max-width: 720px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const cards = () => [...list.querySelectorAll('.entry, .record, .fact')].filter((c) => !c.closest('.drawer:not(.is-open)'));

  const reel = document.createElement('div');
  reel.className = 'reel';
  reel.innerHTML = '<div class="reel-bars"></div><button type="button" class="reel-play">'
    + '<svg class="i-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.4v14H7zM13.6 5H17v14h-3.4z"/></svg>'
    + '<svg class="i-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg></button>';
  list.after(reel);
  const bars = reel.querySelector('.reel-bars'), btn = reel.querySelector('.reel-play');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', `${label}, one at a time`);
  const me = { seen: false }; REELS.push(me);
  if (!auto) reel.classList.add('is-manual');

  let set = [], now = 0, spent = 0, held = calm.matches || !auto, seen = false, last = 0, moving = 0;

  const paintBars = () => [...bars.children].forEach((b, i) => {
    b.classList.toggle('is-past', i < now || (held && i === now));
    b.firstChild.firstChild.style.transform = !held && i === now ? `scaleX(${Math.min(1, spent / TURN)})` : '';
    if (i === now) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
  const mark = (i) => { now = i; spent = 0; set.forEach((c, k) => {
      c.classList.toggle('is-now', k === i);
      const f = c.querySelector('.entry-fig');
      if (k !== i && phone.matches && f && f._stop) f._stop();
    });
    paintBars();
  };
  const hold = (h) => {
    held = h; spent = 0; reel.classList.toggle('is-held', h);
    btn.setAttribute('aria-label', h ? 'Play through the cards' : 'Pause'); paintBars();
  };
  const go = (i) => {
    moving = performance.now() + 900;                  // our own scroll, not the visitor's
    mark(i);
    list.scrollTo({ left: set[i].offsetLeft - set[0].offsetLeft, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  const build = () => {
    const keep = set[now];
    set = cards();
    bars.innerHTML = '';
    set.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'reel-bar'; b.innerHTML = '<i><b></b></i>';
      b.setAttribute('aria-label', `${label} ${i + 1} of ${set.length}: ${c.querySelector('.entry-title, .record-title, .fact-title').textContent.trim()}`);
      b.addEventListener('click', () => { hold(true); go(i); });
      bars.append(b);
    });
    mark(Math.max(0, set.indexOf(keep)));
    fill();
  };

  // Two lines of description on the fullest card; the others take what they have.
  const LINE = 19;
  const fill = () => {
    if (!phone.matches) return;
    const folds = set.map((c) => c.querySelector('.note')).filter(Boolean);
    folds.forEach((f) => f.style.setProperty('--n', 2));
    const room = folds.map((f) => Math.max(2, Math.floor((f.getBoundingClientRect().height + 1) / LINE)));
    folds.forEach((f, i) => f.style.setProperty('--n', room[i]));
  };
  addEventListener('resize', fill);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fill);

  // Whatever moved the list, the bars follow the card that is in front.
  let queued = false;
  list.addEventListener('scroll', () => {
    if (queued) return; queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!phone.matches || performance.now() < moving) return;
      const x = list.scrollLeft, o = set[0].offsetLeft;
      let best = 0; set.forEach((c, i) => { if (Math.abs(c.offsetLeft - o - x) < Math.abs(set[best].offsetLeft - o - x)) best = i; });
      if (best !== now) mark(best);
    });
  }, { passive: true });

  const yours = () => { moving = 0; if (!held) hold(true); };
  ['touchstart', 'pointerdown', 'wheel', 'focusin'].forEach((e) => list.addEventListener(e, yours, { passive: true }));
  btn.addEventListener('click', () => hold(!held));

  new IntersectionObserver(([e]) => {
    const was = seen;
    seen = me.seen = e.isIntersecting;
    if (auto && seen && !was && !held && phone.matches && !list.dataset.nudged) {
      list.dataset.nudged = '1';                       // once: the next card leans in
      setTimeout(() => list.classList.add('is-nudging'), 500);
      setTimeout(() => list.classList.remove('is-nudging'), 1500);
    }
  }, { threshold: 0.6 }).observe(list);

  const tick = (t) => {
    const dt = Math.min(100, t - last); last = t;
    if (phone.matches && seen && !held && REELS.find((r) => r.seen) === me && !document.hidden && set.length > 1) {
      spent += dt;
      if (spent >= TURN) go((now + 1) % set.length); else paintBars();
    }
    requestAnimationFrame(tick);
  };

  const mode = () => {
    list.classList.toggle('is-reel', phone.matches);
    if (!phone.matches) list.scrollLeft = 0; else fill();
  };
  phone.addEventListener('change', mode);
  // "Show all" adds the other papers to the reel in their places.
  new MutationObserver(() => { if (cards().length !== set.length) { build(); go(now); } })
    .observe(list, { subtree: true, attributes: true, attributeFilter: ['class'] });
  build(); hold(held); mode(); requestAnimationFrame(tick);
}
