const N = 180;
const film = document.getElementById('film'), stage = film.querySelector('.stage');
const cv = document.getElementById('cv'), ctx = cv.getContext('2d', { alpha: false });
const chapters = [...document.querySelectorAll('.ch')];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 900px)');                                      // menu
const side = matchMedia('(min-width: 900px) and (min-aspect-ratio: 1/1)');          // text beside the camera
const land = matchMedia('(min-aspect-ratio: 1/1)');                                 // wide pictures, or tall ones for phones

// Two versions of the film: 'l' is 16:9 with the camera on the right, 's' is 9:16 with the camera in the upper part.
// Coarse frames first so scrubbing works right away. Tall screens get every other frame.
let frames = [], dirty = true, run = 0;
function load() {
  const me = ++run, set = land.matches ? 'l' : 's', order = [], seen = new Set();
  frames = new Array(N); dirty = true;
  for (const step of set === 's' ? [12, 6, 2] : [12, 6, 3, 1])
    for (let i = 0; i < N; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
  let next = 0;
  const pump = () => {
    if (me !== run || next >= order.length) return;
    const i = order[next++], im = new Image();
    im.onload = () => { const done = () => { if (me === run) { frames[i] = im; dirty = true; pump(); } }; im.decode ? im.decode().then(done, done) : done(); };
    im.onerror = pump;
    im.src = `f/${set}/${String(i).padStart(3, '0')}.webp?v=10`;
  };
  for (let k = 0; k < 6; k++) pump();
}
load(); land.addEventListener('change', load);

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
  // fill the screen and keep the camera where it sits in the picture: 70% across, or 35% down on tall screens
  const W = cv.width, H = cv.height, k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k;
  const tall = im.height > im.width;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, (W - w) * (tall ? .5 : .7), (H - h) * (tall ? .35 : .5), w, h);
}

let shown = -1, last = -1;
function tick() {
  const r = film.getBoundingClientRect(), target = clamp(-r.top / (r.height - stage.clientHeight));
  shown = shown < 0 || still ? target : shown + (target - shown) * .16;
  if (Math.abs(target - shown) < .0002) shown = target;
  if ((shown !== last || dirty) && r.bottom > 0) {
    dirty = false; last = shown; draw(shown);
    for (const c of chapters) {
      const a = +c.dataset.a, b = +c.dataset.b;
      const o = (a === 0 ? 1 : clamp((shown - a) / .022)) * clamp((b - shown) / .022);
      c.style.opacity = o; c.style.visibility = o > .01 ? 'visible' : 'hidden';
      c.style.transform = side.matches ? 'translateY(-50%)' : '';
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
