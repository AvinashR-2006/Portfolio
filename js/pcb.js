// Real KiCad boards. Traces, vias and pads come from the .kicad_pcb files (converted to data/*.json).
// The section is pinned; scrolling moves from one board to the next and routes each board as you go.
const svg = document.getElementById('pcb');
const section = document.getElementById('boards');
if (svg && section) {
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const info = $('b-info'), title = $('b-title'), use = $('b-use'), facts = $('b-facts'), checks = $('checks'), link = $('b-link'), count = $('b-count'), dots = $('b-dots');
  let cur = svg;
  const el = (n, a = {}, p = cur) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };

  // Facts are read from the footprints in each KiCad file, not invented.
  const BOARDS = [
    { key: 'fc', short: 'Flight controller', title: 'Drone flight controller',
      use: 'Flight controller for a brushless mini drone. The ESP32 runs the control loop, the IMU gives it attitude, and two headers carry radio commands in and motor signals out.',
      facts: [['Brain', 'ESP32-WROOM-32E'], ['Sensor', 'MPU-6050 motion sensor'], ['Power', 'AP2112K 3.3 V regulator'], ['I/O', '7-pin ESC port, 5-pin radio port']],
      checks: [['ERC errors', '0'], ['Unconnected pads', '0'], ['Footprint errors', '0']],
      href: 'https://github.com/AvinashR-2006/kicad-zero-error-pcb', cta: 'The Python toolkit that generated it →' },
    { key: 'aio', short: 'All-in-one', title: 'All-in-one robot board',
      use: 'One ESP32 board meant to serve three builds: a line follower, a maze solver and a self-balancing robot. Every pin is broken out to sockets so the same board gets reused.',
      facts: [['Brain', 'ESP32 38-pin module'], ['Motors', 'ROB-14450 motor driver module'], ['Pins', 'Socket headers for sensors and peripherals'], ['Input', 'Two push buttons']],
      checks: [], href: 'https://github.com/AvinashR-2006/All-in-one-pcb', cta: 'Repository →' },
    { key: 'lfr', short: 'Line follower', title: 'Line follower board',
      use: 'Controller board for my line follower robot. It takes a battery, steps the voltage down, drives two motors and reads an eight-channel sensor strip.',
      facts: [['Brain', 'ESP32 DevKit V1'], ['Motors', 'ROB-14450 motor driver module'], ['Power', 'Mini360 buck converter, toggle switch'], ['Sensors', '8-pin FPC connector for the strip']],
      checks: [], href: '', cta: '' },
    { key: 'maze', short: 'Maze solver', title: 'Maze solver board',
      use: 'Controller board for my maze-solving robot. Same family as the line follower board, with two six-pin JST connectors and five sensor sockets.',
      facts: [['Brain', 'ESP32 DevKit V1'], ['Motors', 'ROB-14450 motor driver module'], ['Power', 'Mini360 buck converter, toggle switch'], ['Connectors', '2 × JST-XH 6-pin, 5 × 5-pin sockets']],
      checks: [], href: '', cta: '' },
    { key: 'ir', short: 'IR sensor', title: 'IR proximity sensor',
      use: 'A small obstacle-detection module: infrared emitters, a photodiode and a comparator, with a trimmer to set how close counts as close.',
      facts: [['Detects', '2 IR LEDs and a photodiode'], ['Compares', 'LM358 op-amp (DIP-8)'], ['Tuning', 'Trimmer potentiometer'], ['Output', '3-pin header']],
      checks: [], href: '', cta: '' },
  ];
  const N = BOARDS.length;
  const cache = {}; let idx = -1, lines = [], routed = -1, drawing = 0;

  dots.innerHTML = BOARDS.map((b, i) => `<li><button type="button" data-i="${i}">${b.short}</button></li>`).join('');
  dots.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const top = section.getBoundingClientRect().top + scrollY, span = section.offsetHeight - innerHeight;
    scrollTo({ top: top + (Number(b.dataset.i) + 0.55) / N * span, behavior: reduce ? 'auto' : 'smooth' });
  });

  // Join Edge.Cuts pieces into closed loops so the board can be filled.
  function loops(segs) {
    const pieces = segs.map(s => s.slice()); const out = []; const eq = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;
    while (pieces.length) {
      let chain = pieces.shift(), grew = true;
      while (grew) {
        grew = false;
        for (let i = 0; i < pieces.length; i++) {
          const p = pieces[i], head = chain[0], tail = chain[chain.length - 1];
          if (eq(tail, p[0])) chain = chain.concat(p.slice(1));
          else if (eq(tail, p[p.length - 1])) chain = chain.concat(p.slice(0, -1).reverse());
          else if (eq(head, p[p.length - 1])) chain = p.slice(0, -1).concat(chain);
          else if (eq(head, p[0])) chain = p.slice(1).reverse().concat(chain);
          else continue;
          pieces.splice(i, 1); grew = true; break;
        }
      }
      out.push(chain);
    }
    return out;
  }

  function draw(d) {
    cur.replaceChildren();
    const [x0, y0, x1, y1] = d.bbox, m = 2.5;
    cur.setAttribute('viewBox', `${x0 - m} ${y0 - m} ${x1 - x0 + 2 * m} ${y1 - y0 + 2 * m}`);
    const path = loops(d.outline).map(l => 'M' + l.map(p => p.join(' ')).join('L') + 'Z').join('');
    el('path', { class: 'board', d: path, 'fill-rule': 'evenodd', 'stroke-width': .3 });
    // Trace order: net by net, so the board appears to route in a believable sequence.
    const order = d.tracks.map((t, i) => i).sort((a, b) => (d.tracks[a][6] - d.tracks[b][6]) || (d.tracks[a][0] - d.tracks[b][0]));
    const g = el('g'); const out = [];
    for (const i of order) {
      const [ax, ay, bx, by, w, ly] = d.tracks[i]; const len = Math.hypot(bx - ax, by - ay) || 0.01;
      const l = el('line', { class: 'tr ' + (ly === 'F.Cu' ? 'f' : 'b'), x1: ax, y1: ay, x2: bx, y2: by, 'stroke-width': Math.max(w, 0.15) }, g);
      l.style.strokeDasharray = len; l._len = len; out.push(l);
    }
    const pg = el('g');
    for (const [x, y, w, h, shape, rot, side, drill] of d.pads) {
      if (shape === 'circle') el('circle', { class: 'pad', cx: x, cy: y, r: w / 2 }, pg);
      else {
        const a = { class: 'pad', x: x - w / 2, y: y - h / 2, width: w, height: h, rx: shape === 'rect' ? 0 : Math.min(w, h) * (shape === 'oval' ? .5 : .25) };
        if (rot) a.transform = `rotate(${-rot} ${x} ${y})`;
        el('rect', a, pg);
      }
      if (drill) el('circle', { class: 'hole', cx: x, cy: y, r: drill / 2 }, pg);
    }
    const vg = el('g'); vg.setAttribute('class', 'vias');
    for (const [x, y, s] of d.vias) el('circle', { class: 'via', cx: x, cy: y, r: s / 2, 'stroke-width': .12 }, vg);
    return { lines: out, vias: vg };
  }

  let viaG = null;
  function setRoute(r) {
    const total = lines.length; if (!total) return;
    const t = r * total;
    for (let k = 0; k < total; k++) {
      const f = Math.min(1, Math.max(0, t - k)), l = lines[k];
      l.style.strokeDashoffset = l._len * (1 - f); l.style.opacity = f > 0 ? 1 : 0;
    }
    if (viaG) viaG.style.opacity = r > 0.8 ? 1 : r > 0.3 ? (r - 0.3) / 0.5 : 0;
  }

  function stats(b, d) {
    const w = (d.bbox[2] - d.bbox[0]).toFixed(0), h = (d.bbox[3] - d.bbox[1]).toFixed(0);
    return [['Board', `${w} × ${h} mm`], ['Tracks', d.tracks.length], ['Vias', d.vias.length], ['Pads', d.pads.length]];
  }

  async function load(i) {
    const b = BOARDS[i]; if (cache[b.key]) return cache[b.key];
    const r = await fetch(`data/${b.key}.json`); if (!r.ok) throw new Error(r.status);
    return (cache[b.key] = await r.json());
  }

  async function select(i) {
    const mine = ++drawing; idx = i; const b = BOARDS[i];
    dots.querySelectorAll('button').forEach((x, k) => k === i ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'));
    count.textContent = `${i + 1} of ${N}`;
    info.classList.add('swap');
    let d; try { d = await load(i); } catch (e) { checks.textContent = 'This board file could not be loaded. Reload the page to try again.'; return; }
    if (mine !== drawing) return;
    const res = draw(d); lines = res.lines; viaG = res.vias; routed = -1;
    title.textContent = b.title; use.textContent = b.use;
    facts.innerHTML = b.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const st = stats(b, d).concat(b.checks);
    checks.innerHTML = st.map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('');
    link.textContent = b.cta; link.href = b.href || '#';
    requestAnimationFrame(() => info.classList.remove('swap'));
    update(true);
  }

  function progress() {
    const rect = section.getBoundingClientRect(), span = section.offsetHeight - innerHeight;
    return Math.min(0.9999, Math.max(0, -rect.top / span));
  }
  function update(force) {
    const p = progress(), pos = p * N, i = Math.min(N - 1, Math.floor(pos)), u = pos - i;
    if (i !== idx) { select(i); return; }
    const r = reduce ? 1 : Math.min(1, u / 0.62);
    if (force || Math.abs(r - routed) > 0.002) { routed = r; setRoute(r); }
  }

  let ticking = false;
  const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
  // Warm the cache so board changes are instant.
  BOARDS.forEach((b, i) => load(i).catch(() => {}));
  select(Math.min(N - 1, Math.floor(progress() * N)));

// Hero: the flight controller routes itself on a loop.
const hs = document.getElementById('hero-pcb');
if (hs) {
  fetch('data/fc.json').then(r => r.json()).then(d => {
    cur = hs; const res = draw(d); cur = svg;
    const L = res.lines, tot = L.length, show = (r) => {
      for (let k = 0; k < tot; k++) { const f = Math.min(1, Math.max(0, r * tot - k)), l = L[k]; l.style.strokeDashoffset = l._len * (1 - f); l.style.opacity = f > 0 ? 1 : 0; }
      res.vias.style.opacity = r > 0.85 ? 1 : 0;
    };
    if (reduce) { show(1); return; }
    const T = 7000, hold = 3500; let t0 = performance.now(), vis = true;
    new IntersectionObserver(es => es.forEach(e => { vis = e.isIntersecting; })).observe(hs);
    (function tick(now) {
      if (vis) { const t = (now - t0) % (T + hold); show(Math.min(1, t / T)); }
      requestAnimationFrame(tick);
    })(t0);
  }).catch(() => {});
}
}
