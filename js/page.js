// Page behavior: reveals, scenario results, optional Bunni clips, nav state.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Randomized-sweep results, copied from the Bunni repo README (3 seeds per scenario).
const SCN = [
  ['rug_follow', 3], ['bench_jump', 2], ['standoff', 2], ['ramp_distractor', 2], ['box_walker', 2],
  ['low_bar', 1], ['open_follow', 1], ['box_behind', 1], ['ramp_follow', 1], ['ramp_climb', 0],
];
const scn = document.getElementById('scn');
if (scn) {
  scn.innerHTML = SCN.map(([n, p]) =>
    `<div><span>${n}</span><span class="pips" aria-label="${p} of 3 passed">${[0, 1, 2].map(i => `<i class="${i < p ? 'on' : ''}"></i>`).join('')}</span></div>`
  ).join('');
}

// Reveal chapters as they enter.
const chapters = [...document.querySelectorAll('.chapter')];
if (reduce || !('IntersectionObserver' in window)) {
  chapters.forEach(c => c.classList.add('in'));
} else {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add('in'); }), { threshold: 0.18 });
  chapters.forEach(c => io.observe(c));
  // First screen shows immediately.
  requestAnimationFrame(() => chapters[0].classList.add('in'));
}

// Nav highlight.
const links = [...document.querySelectorAll('.top nav a')];
const byId = id => links.find(a => a.getAttribute('href') === '#' + id);
const nio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const id = e.target.id; const map = { work: 'work', rover: 'work', eyrc: 'work', drone: 'work', boards: 'boards', iot: 'iot', toolbox: 'about', about: 'about', built: 'about', contact: 'contact' };
  links.forEach(a => a.removeAttribute('aria-current'));
  const l = byId(map[id]); if (l) l.setAttribute('aria-current', 'true');
}), { rootMargin: '-45% 0px -50% 0px' });
[...chapters, document.getElementById('boards')].filter(c => c && c.id).forEach(c => nio.observe(c));

// UGV02 cutout: a slow sway that follows the pointer while it is over the picture.
const spin = document.getElementById('spin');
if (spin && !reduce) {
  const img = spin.querySelector('img'); let hover = null, visible = false, ry = -18;
  spin.addEventListener('pointermove', e => { const r = spin.getBoundingClientRect(); hover = { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 }; });
  spin.addEventListener('pointerleave', () => { hover = null; });
  new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; })).observe(spin);
  const t0 = performance.now();
  (function tick(now) {
    if (visible) {
      const auto = Math.sin((now - t0) / 1500) * 34 - 6;
      const target = hover ? hover.x * 80 : auto;
      ry += (target - ry) * 0.07;
      img.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      img.style.setProperty('--rx', ((hover ? -hover.y * 14 : 4) ).toFixed(2) + 'deg');
    }
    requestAnimationFrame(tick);
  })(t0);
}

// On small screens the 3D band steps aside while the boards are pinned.
const bs = document.getElementById('boards');
if (bs) new IntersectionObserver(es => es.forEach(e => document.body.classList.toggle('in-boards', e.isIntersecting)), { rootMargin: '-8% 0px -8% 0px' }).observe(bs);

const hero = document.querySelector('.chapter.hero');
if (hero) new IntersectionObserver(es => es.forEach(e => document.body.classList.toggle('in-hero', e.isIntersecting)), { rootMargin: '-45% 0px -45% 0px' }).observe(hero);
