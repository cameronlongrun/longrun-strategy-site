document.getElementById('year').textContent = new Date().getFullYear();

/* Menu */
const navToggle = document.getElementById('nav-toggle');
const siteNav = document.getElementById('site-nav');

const menuOpen = () => siteNav.classList.contains('open');

function setMenu(open) {
  siteNav.classList.toggle('open', open);
  navToggle.setAttribute('aria-expanded', String(open));
  onScroll();
}

navToggle.addEventListener('click', () => setMenu(!siteNav.classList.contains('open')));
siteNav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && siteNav.classList.contains('open')) {
    setMenu(false);
    navToggle.focus();
  }
});
document.addEventListener('click', (e) => {
  if (menuOpen() && !e.target.closest('.site-header')) setMenu(false);
});

/* Current section in the nav */
const navLinks = siteNav.querySelectorAll('.nav-link');
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    navLinks.forEach((link) => {
      const current = link.getAttribute('href') === '#' + entry.target.id;
      link.classList.toggle('active', current);
      if (current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  });
}, { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('main > section[id]').forEach((s) => sectionObserver.observe(s));

/* The running line: one path that loops, drifts and swells where it pushes.
   It crosses the foot of the hero picture. */ 
window.runningLine = (k, { x, y, W, H, bend, step, seed, wide = 1 }) => {
  const turns = W / H * 2.6, n = 2600;
  k.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const s = (i / n) * Math.PI * 2 * turns;
    const a = bend * Math.sin(s) + 0.1 * Math.sin(s * 0.31 + seed);
    const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
    k.lineWidth = H * wide * (0.0028 + 0.0095 * Math.pow(0.5 + 0.5 * Math.sin(s * 0.5 + seed * 2), 5));
    k.beginPath(); k.moveTo(x, y); k.lineTo(nx, ny); k.stroke();
    x = nx; y = ny;
  }
};

/* Two still lines trade sides down the services strip */
function drawLines(c) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
  if (!W || (c.width === W && c.height === H)) return;
  c.width = W; c.height = H;
  const k = c.getContext('2d');
  c.dataset.ink.split(' ').forEach((ink, i) => {
    k.strokeStyle = ink;
    const amp = W * 0.27, n = Math.ceil(H / 4), at = (j) => {
      const v = j / n * H, s = v / W * 1.25 + i * 2.2;
      return [W / 2 + amp * Math.sin(s) * (0.86 + 0.14 * Math.sin(s * 0.37)), v, s];
    };
    k.lineCap = 'round';
    for (let j = 0; j < n; j++) {
      const [x0, y0, s] = at(j), [x1, y1] = at(j + 1);
      k.lineWidth = W * (0.016 + 0.05 * Math.pow(0.5 + 0.5 * Math.sin(s * 0.5 + i * 2 + 1), 4));
      k.beginPath(); k.moveTo(x0, y0); k.lineTo(x1, y1); k.stroke();
    }
  });
}
const lineCanvases = document.querySelectorAll('canvas[data-lines]');
const lineWatch = new ResizeObserver((list) => list.forEach((e) => drawLines(e.target)));
lineCanvases.forEach((c) => lineWatch.observe(c));

/* The lap: a flat four-lane track with three running lines going round it */
const lapCanvas = document.getElementById('lap');
const lapCtx = lapCanvas.getContext('2d');
const STRAIGHT = 84;
const LANE = 6.4;
const INNER = 22;
const laneRadius = (lane) => INNER + LANE * (lane - 0.5);
const RUNNERS = [
  { r: laneRadius(4), pace: 15, at: 170, trail: 96, ink: '#FFFFFF' },
  { r: laneRadius(2), pace: 17, at: 78, trail: 116, ink: '#8FB4FF' },
  { r: laneRadius(1), pace: 19, at: 12, trail: 150, ink: '#FF6A3D' },
];

function trackPoint(s, r, off = 0) {
  const bend = Math.PI * r;
  const lap = 2 * (STRAIGHT + bend);
  let d = ((s % lap) + lap) % lap;
  const half = d >= lap / 2 ? -1 : 1;
  d %= lap / 2;
  if (d < STRAIGHT) return [half * (d - STRAIGHT / 2), half * (r + off)];
  const a = (d - STRAIGHT) / r;
  return [half * (STRAIGHT / 2 + (r + off) * Math.sin(a)), half * (r + off) * Math.cos(a)];
}

function drawRunners(time) {
  const w = lapCanvas.clientWidth;
  const h = lapCanvas.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (lapCanvas.width !== Math.round(w * dpr)) {
    lapCanvas.width = Math.round(w * dpr);
    lapCanvas.height = Math.round(h * dpr);
  }
  const k = (h * dpr) / 100;
  const loop = (r) => { lapCtx.beginPath(); lapCtx.roundRect(-STRAIGHT / 2 - r, -r, STRAIGHT + 2 * r, 2 * r, r); };
  lapCtx.setTransform(k, 0, 0, k, lapCanvas.width / 2, lapCanvas.height / 2);
  lapCtx.clearRect(-120, -61, 240, 122);
  lapCtx.lineCap = 'round';
  lapCtx.strokeStyle = '#0D0D0D';
  lapCtx.lineWidth = LANE * 4;
  loop(INNER + LANE * 2); lapCtx.stroke();
  lapCtx.strokeStyle = 'rgb(255 255 255 / .34)';
  lapCtx.lineWidth = 0.22;
  [1, 2, 3].forEach((n) => { loop(INNER + LANE * n); lapCtx.stroke(); });

  RUNNERS.forEach(({ r, pace, at, trail, ink }, i) => {
    // A stride that surges and settles rather than a constant crawl
    const head = at + pace * time + 5 * Math.sin(time * 0.55 + i * 2);
    // One smooth tapered shape: hair-thin at the tail, still fine at the head
    const steps = 120;
    const wide = 1.05;
    const side = (sign) => Array.from({ length: steps + 1 }, (_, n) =>
      trackPoint(head - (trail * n) / steps, r, sign * (wide / 2) * (1 - n / steps)));
    lapCtx.fillStyle = ink;
    lapCtx.beginPath();
    [...side(1), ...side(-1).reverse()].forEach(([x, y]) => lapCtx.lineTo(x, y));
    lapCtx.fill();
    const [x, y] = trackPoint(head, r);
    lapCtx.beginPath(); lapCtx.arc(x, y, wide / 2, 0, 7); lapCtx.fill();
  });
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let lapTime = 0;
let lapLast = null;
let lapFrame = 0;
function runLap(now) {
  // Cap the step so returning to the tab never makes the runners jump
  lapTime += lapLast === null ? 0 : Math.min(0.05, (now - lapLast) / 1000);
  lapLast = now;
  drawRunners(lapTime);
  lapFrame = requestAnimationFrame(runLap);
}
let lapVisible = false;
function updateRunners() {
  cancelAnimationFrame(lapFrame);
  lapLast = null;
  if (lapVisible && !reduceMotion.matches) lapFrame = requestAnimationFrame(runLap);
  else drawRunners(lapTime);
}
new IntersectionObserver(([entry]) => {
  lapVisible = entry.isIntersecting;
  updateRunners();
}).observe(lapCanvas);
reduceMotion.addEventListener('change', updateRunners);
window.addEventListener('resize', () => drawRunners(lapTime));

/* One scroll handler, one frame, no scroll interception. */
const header = document.querySelector('.site-header');
let queued = false;
function onScroll() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    header.classList.toggle('solid', menuOpen() || window.scrollY > 24);
  });
}
window.addEventListener('scroll', onScroll, { passive: true });

window.addEventListener('resize', onScroll);
onScroll();
