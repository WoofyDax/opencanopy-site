const N = 180, frames = new Array(N);
const film = document.getElementById('film'), stage = film.querySelector('.stage');
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const chapters = [...document.querySelectorAll('.ch')];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 900px)');
const small = !wide.matches;

// Coarse frames first so scrubbing works right away. Phones get smaller files, and only every other one.
const order = [], seen = new Set();
for (const step of small ? [12, 6, 2] : [12, 6, 3, 1])
  for (let i = 0; i < N; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
let next = 0, dirty = true;
function pump() {
  if (next >= order.length) return;
  const i = order[next++], im = new Image();
  im.onload = () => { frames[i] = im; dirty = true; pump(); };
  im.onerror = pump;
  im.src = `f/${small ? 's' : 'l'}/${String(i).padStart(3, '0')}.webp?v=6`;
}
for (let k = 0; k < 6; k++) pump();

function nearest(i) {
  for (let d = 0; d < N; d++) { if (frames[i - d]) return frames[i - d]; if (frames[i + d]) return frames[i + d]; }
}
function size() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = stage.clientWidth * dpr; cv.height = stage.clientHeight * dpr; dirty = true;
}
addEventListener('resize', size); size();

function draw(p) {
  const im = nearest(Math.round(p * (N - 1)));
  if (!im) return;
  stage.classList.add('live');
  const W = cv.width, H = cv.height;
  // frames are 3:5 portrait crops of the old square view, so the camera gets 1.67x the pixels
  const A = .6;
  let s, x, y;   // s = frame height
  if (wide.matches) { s = Math.min(W * .64, H * 1.04); x = W * .7 - s * A / 2; y = (H - s) / 2; }
  else { s = Math.min(W * 1.3, H * .74); x = (W - s * A) / 2; y = H * .37 - s / 2; }
  const w = s * A;
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, x, y, w, s);
  // feather the frame edges so close-ups never end in a hard line
  ctx.globalCompositeOperation = 'destination-out';
  const f = s * .07;
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
    [0, y, 0, y + f, x, y - 1, w, f + 1], [0, y + s, 0, y + s - f, x, y + s - f, w, f + 1],
    [x, 0, x + f, 0, x - 1, y, f + 1, s], [x + w, 0, x + w - f, 0, x + w - f, y, f + 1, s]]) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  }
}

let shown = -1, last = -1;
function tick() {
  const r = film.getBoundingClientRect(), target = clamp(-r.top / (r.height - stage.clientHeight));
  shown = shown < 0 || still ? target : shown + (target - shown) * .16;
  if (Math.abs(target - shown) < .0002) shown = target;
  if ((shown !== last || dirty) && r.bottom > 0) {
    dirty = false; last = shown; draw(shown);
    stage.style.setProperty('--p', shown.toFixed(4));
    stage.style.setProperty('--night', clamp((shown - .835) / .085).toFixed(3));
    for (const c of chapters) {
      const a = +c.dataset.a, b = +c.dataset.b;
      const o = (a === 0 ? 1 : clamp((shown - a) / .022)) * clamp((b - shown) / .022);
      c.style.opacity = o; c.style.visibility = o > .01 ? 'visible' : 'hidden';
      c.style.transform = wide.matches ? 'translateY(-50%)' : '';
    }
  }
  requestAnimationFrame(tick);
}
tick();

const header = document.querySelector('header'), menu = document.getElementById('menu');
const headState = () => header.classList.toggle('solid', film.getBoundingClientRect().bottom < 60);
addEventListener('scroll', headState, { passive: true }); headState();
const setMenu = () => { menu.open = wide.matches; };
wide.addEventListener('change', setMenu); setMenu();
menu.addEventListener('click', e => { if (e.target.closest('a') && !wide.matches) menu.open = false; });
