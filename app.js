// יוזמה: במה תלת ממדית אחת שמשמשת גם ככריכה וגם ככלי.
import * as THREE from 'three';
import { STLLoader } from './vendor/STLLoader.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const LAT = 31.80, LON = 34.65; // אשדוד, טיילת משה דיין (בקירוב)
const PARTS = [
  { id: 'base', name: 'בסיס הטיילת וחומת החולות', color: 0xcdbfa8, colorName: 'אבן חול', grams: 40.2, rough: 0.95, group: 'site' },
  { id: 'portal', name: 'מסגרת הקורטן', color: 0x8b4a2b, colorName: 'קורטן', grams: 25, rough: 0.8, group: 'site' },
  { id: 'bench', name: 'ספסל בטון מסובב', color: 0xd6d2c9, colorName: 'בטון', grams: 3.3, rough: 0.9, group: 'site' },
  { id: 'musician', name: 'נגן גיטרה', color: 0xf1ece2, colorName: 'לבן שמנת', grams: 0.82, rough: 0.7, group: 'musician' },
  { id: 'stands', name: 'עמוד תווים ומיקרופון', color: 0xf1ece2, colorName: 'לבן שמנת', grams: 0.26, rough: 0.7, group: 'musician' },
  { id: 'listener', name: 'מאזין עומד', color: 0xf1ece2, colorName: 'לבן שמנת', grams: 0.7, rough: 0.7, group: 'people' },
  { id: 'pair', name: 'מבוגר וילד', color: 0xf1ece2, colorName: 'לבן שמנת', grams: 1.2, rough: 0.7, group: 'people' },
];
const SEASONS = [
  { day: 172, name: 'קיץ', date: '21 ביוני', tz: 3 },
  { day: 80, name: 'אביב וסתיו', date: '21 במרץ', tz: 2 },
  { day: 355, name: 'חורף', date: '21 בדצמבר', tz: 2 },
];

// ---------- מיקום השמש (נוסחת NOAA מקוצרת) ----------
const rad = Math.PI / 180;
function sunAt(day, hourLocal, tz) {
  const g = (2 * Math.PI / 365) * (day - 1 + (hourLocal - 12) / 24);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const tst = hourLocal * 60 + eq + 4 * LON - 60 * tz;
  const ha = (tst / 4 - 180) * rad;
  const lat = LAT * rad;
  const cosZ = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha);
  const alt = Math.asin(Math.max(-1, Math.min(1, cosZ)));
  let az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) / rad + 180;
  return { alt: alt / rad, az: (az + 360) % 360 };
}
function sunsetHour(day, tz) {
  let lo = 12, hi = 21;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (sunAt(day, m, tz).alt > -0.83) lo = m; else hi = m; }
  return lo;
}
// השמש "בתוך המסגרת" כשהיא נמוכה ומול הפתח, במבט מהטיילת.
function inFrame(s, bearing) { const d = rel(s.az, bearing); return s.alt > 0 && s.alt < 16 && Math.abs(d) < 30; }
function rel(az, bearing) { return ((az - bearing + 540) % 360) - 180; }
function frameWindow(day, tz, bearing) {
  let first = null, last = null;
  for (let h = 12; h <= 21; h += 1 / 60) { if (inFrame(sunAt(day, h, tz), bearing)) { if (first === null) first = h; last = h; } }
  return first === null ? null : { from: first, to: last, minutes: Math.round((last - first) * 60) };
}
const hhmm = h => { const m = Math.round(h * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

// ---------- הבמה ----------
const canvas = document.getElementById('gl');
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 1, 4000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 40; controls.maxDistance = 900;

// המודל ב-Z למעלה וה-Y לכיוון הים. מסובבים ל-Y למעלה של three.
const world = new THREE.Group(); world.rotation.x = -Math.PI / 2; scene.add(world);
const groups = { site: new THREE.Group(), musician: new THREE.Group(), people: new THREE.Group() };
Object.values(groups).forEach(g => world.add(g));

// חול, ים ואופק: הקשר, לא חלק מההדפסה.
const sand = new THREE.Mesh(new THREE.PlaneGeometry(3000, 300), new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 1 }));
sand.position.set(0, 190, -3.2); sand.receiveShadow = true; world.add(sand);
const prom = new THREE.Mesh(new THREE.PlaneGeometry(3000, 1400), new THREE.MeshStandardMaterial({ color: 0xc4b69f, roughness: 1 }));
prom.position.set(0, -660, -3.1); prom.receiveShadow = true; world.add(prom);
const seaMat = new THREE.MeshStandardMaterial({ color: 0x2f6f8f, roughness: 0.25, metalness: 0.1 });
const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000), seaMat);
sea.position.set(0, 1800, -4); world.add(sea);

const hemi = new THREE.HemisphereLight(0xcfe3f5, 0xd8c3a0, 0.9); scene.add(hemi);
const fill = new THREE.DirectionalLight(0xffe6cc, 0.9); fill.position.set(-120, 140, 300); scene.add(fill); // אור חוזר מהטיילת, בלי צל
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera; sc.left = -140; sc.right = 140; sc.top = 140; sc.bottom = -140; sc.near = 10; sc.far = 900;
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.4;
scene.add(sun); scene.add(sun.target);
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff1c9, fog: false }));
scene.add(sunDisc);

const loader = new STLLoader();
let loaded = 0;
PARTS.forEach(p => loader.load(`models/${p.id}.stl`, geo => {
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: p.color, roughness: p.rough, metalness: p.id === 'portal' ? 0.25 : 0 });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  groups[p.group].add(mesh);
  if (++loaded === PARTS.length) { document.getElementById('loading').remove(); document.body.classList.add('ready'); thumb(); }
}));

const VIEWS = {
  cover: { pos: [-70, 26, 150], at: [0, 22, 0] },
  front: { pos: [-95, 70, 210], at: [0, 20, 0] },
  eye: { pos: [10, 33, 150], at: [0, 26, -12] },
  sea: { pos: [60, 60, -240], at: [0, 20, 0] },
  top: { pos: [0, 330, 40], at: [0, 0, 0] },
};
let goal = null;
function setView(name, instant) {
  const v = VIEWS[name];
  goal = { pos: new THREE.Vector3(...v.pos), at: new THREE.Vector3(...v.at) };
  if (instant) { camera.position.copy(goal.pos); controls.target.copy(goal.at); goal = null; }
}
controls.addEventListener('start', () => { goal = null; });

// ---------- מצב ----------
const state = { day: 172, tz: 3, hour: 18.5, bearing: 290, spin: false, page: 'cover' };
const $ = id => document.getElementById(id);

function applySun() {
  const s = sunAt(state.day, state.hour, state.tz);
  const d = rel(s.az, state.bearing) * rad, h = Math.max(s.alt, -6) * rad;
  // במודל: X ימינה, Y לים, Z למעלה. ב-three: (x, z, -y).
  const dir = new THREE.Vector3(Math.sin(d) * Math.cos(h), Math.sin(h), -Math.cos(d) * Math.cos(h));
  sun.position.copy(dir).multiplyScalar(400); sun.target.position.set(0, 0, 0);
  sunDisc.position.copy(dir).multiplyScalar(2600); sunDisc.scale.setScalar(5);
  const low = Math.max(0, Math.min(1, s.alt / 25));          // 0 בשקיעה, 1 בצהריים
  const up = s.alt > 0 ? 1 : Math.max(0, 1 + s.alt / 6);
  const warm = new THREE.Color(0xff8a3c).lerp(new THREE.Color(0xffffff), low);
  sun.color.copy(warm); sun.intensity = 3.2 * up * (0.35 + 0.65 * low);
  sunDisc.material.color.copy(new THREE.Color(0xff7a2e).lerp(new THREE.Color(0xfff6dc), low));
  sunDisc.visible = s.alt > -1;
  const skyTop = new THREE.Color(0x1d2a44).lerp(new THREE.Color(0x8fc1ea), Math.max(up * (0.35 + 0.65 * low), 0.05));
  const horizon = new THREE.Color(0xf2a25c).lerp(new THREE.Color(0xdfeefb), low).multiplyScalar(0.35 + 0.65 * up);
  scene.background = horizon; scene.fog = new THREE.Fog(horizon, 900, 3600);
  hemi.color.copy(skyTop.clone().lerp(new THREE.Color(0xffffff), 0.45)); hemi.intensity = 0.5 + 0.9 * up; fill.intensity = 0.35 + 0.75 * up;
  seaMat.color.copy(new THREE.Color(0x1f3f5c).lerp(new THREE.Color(0x3f86a8), low * up));
  return s;
}

function refresh() {
  const s = applySun();
  const set = sunsetHour(state.day, state.tz);
  const win = frameWindow(state.day, state.tz, state.bearing);
  const season = SEASONS.find(x => x.day === state.day);
  $('hourOut').textContent = hhmm(state.hour);
  $('bearOut').textContent = state.bearing + '°';
  // כותרת מחושבת מהנתונים
  let title, note;
  if (s.alt <= 0) { title = 'אחרי השקיעה: הבמה צריכה תאורה'; note = 'השמש מתחת לאופק. מכאן ההופעה תלויה בפס התאורה שמתחת לספסל ובגג.'; }
  else if (inFrame(s, state.bearing)) { title = 'עכשיו השמש בתוך המסגרת'; note = 'הנגן נראה כצללית מול השמש. זה הרגע שההדמיה מבטיחה.'; }
  else if (s.alt < 16) { title = 'השמש נמוכה, אבל מחוץ למסגרת'; note = rel(s.az, state.bearing) < 0 ? 'היא שוקעת משמאל, מאחורי לוח הגלים. האור עובר דרך החיתוכים.' : 'היא שוקעת מימין, מאחורי העמוד הנטוי.'; }
  else { title = 'שמש גבוהה: הבמה חשופה'; note = 'אין צל על הספסל. בשעות האלה המקום הוא מרפסת תצפית, לא במה.'; }
  $('sunTitle').textContent = title; $('sunNote').textContent = note;
  const shadow = s.alt > 1 ? (2.8 / Math.tan(s.alt * rad)) : null;
  $('sunFacts').innerHTML =
    `<div><dt>גובה השמש</dt><dd>${s.alt.toFixed(0)}°</dd></div>` +
    `<div><dt>אורך הצל של המסגרת</dt><dd>${shadow === null ? 'אין' : shadow > 60 ? 'מעל 60 מ\'' : shadow.toFixed(1) + ' מ\''}</dd></div>` +
    `<div><dt>שקיעה (${season.date})</dt><dd>${hhmm(set)}</dd></div>` +
    `<div><dt>שמש בתוך המסגרת</dt><dd>${win ? hhmm(win.from) + ' עד ' + hhmm(win.to) : 'לא בעונה הזו'}</dd></div>`;
  // טבלת העונות בדף המקום
  const rows = SEASONS.map(x => {
    const w = frameWindow(x.day, x.tz, state.bearing), st = sunsetHour(x.day, x.tz), az = sunAt(x.day, st, x.tz).az;
    const side = rel(az, state.bearing);
    const where = Math.abs(side) < 30 ? 'בתוך המסגרת' : side < 0 ? 'משמאל, דרך חיתוכי הגלים' : 'מימין, מאחורי העמוד הנטוי';
    return { x, w, st, where };
  });
  $('seasonTbl').innerHTML = '<tr><th>עונה</th><th>שקיעה</th><th>איפה השמש שוקעת</th><th>דקות בתוך המסגרת</th></tr>' +
    rows.map(r => `<tr><td><b>${r.x.name}</b><br><small>${r.x.date}</small></td><td>${hhmm(r.st)}</td><td>${r.where}</td><td>${r.w ? `<span class="bar-cell"><i style="width:${Math.min(100, r.w.minutes)}%"></i></span>${r.w.minutes}` : '0'}</td></tr>`).join('');
  const best = rows.filter(r => r.w).sort((a, b) => b.w.minutes - a.w.minutes)[0];
  const none = rows.filter(r => !r.w).map(r => r.x.name);
  $('placeTitle').textContent = best
    ? (none.length ? `הבמה עובדת ב${best.x.name}, וב${none.join(' וב')} השמש בורחת מהמסגרת` : `השמש שוקעת בתוך המסגרת בכל העונות`)
    : 'בכיוון הזה השמש לא נכנסת למסגרת';
}

// ---------- ממשק ----------
function seg(id, fn) {
  $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) fn(b); });
}
seg('season', b => { [...$('season').children].forEach(x => x.classList.toggle('on', x === b)); state.day = +b.dataset.d; state.tz = SEASONS.find(x => x.day === state.day).tz; refresh(); });
seg('views', b => { [...$('views').children].forEach(x => x.classList.toggle('on', x === b)); setView(b.dataset.v); });
seg('toggles', b => {
  b.classList.toggle('on'); const on = b.classList.contains('on'), t = b.dataset.t;
  if (t === 'spin') state.spin = on; else groups[t].visible = on;
});
$('hour').addEventListener('input', e => { state.hour = +e.target.value; refresh(); });
$('bearing').addEventListener('input', e => { state.bearing = +e.target.value; refresh(); });
$('share').addEventListener('click', async () => {
  const data = { title: 'יוזמה: מרעיון למודל מודפס', text: 'פתח הנגנים בטיילת משה דיין, במודל תלת ממדי.', url: location.origin + location.pathname };
  try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); $('share').textContent = 'הקישור הועתק'; } } catch (e) { /* בוטל */ }
});
const baRange = $('baRange');
baRange.addEventListener('input', () => { $('baTop').style.clipPath = `inset(0 0 0 ${100 - baRange.value}%)`; });
baRange.dispatchEvent(new Event('input'));

// טבלת החלקים
$('partsTbl').innerHTML = '<tr><th>חלק</th><th>צבע</th><th>משקל</th><th>קובץ</th></tr>' +
  PARTS.map(p => `<tr><td><b>${p.name}</b></td><td><i class="sw" style="background:#${p.color.toString(16).padStart(6, '0')}"></i>${p.colorName}</td><td>${p.grams} גרם</td><td><a href="models/${p.id}.stl" download>STL</a></td></tr>`).join('') +
  `<tr class="sum"><td><b>סך הכול</b></td><td>4 צבעים</td><td>${PARTS.reduce((a, p) => a + p.grams, 0).toFixed(1)} גרם</td><td></td></tr>`;

function thumb() { renderer.render(scene, camera); $('thumb3d').style.backgroundImage = `url(${canvas.toDataURL('image/jpeg', 0.8)})`; }

// ---------- ניווט ----------
function route() {
  const page = (location.hash || '#cover').slice(1);
  state.page = ['cover', 'open', 'model', 'place', 'print', 'links'].includes(page) ? page : 'cover';
  document.body.dataset.page = state.page;
  document.querySelectorAll('.page').forEach(s => s.classList.toggle('on', s.id === state.page));
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + state.page));
  if (state.page === 'cover') { setView('cover'); controls.enabled = false; }
  if (state.page === 'model') { setView($('views').querySelector('.on').dataset.v); controls.enabled = true; }
  resize(); window.scrollTo(0, 0);
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w / h < 0.9 ? 52 : 32; camera.updateProjectionMatrix();
}
window.addEventListener('hashchange', route);
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(stage);

setView('cover', true); route(); refresh();
let t0 = performance.now();
(function loop(t) {
  const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
  if (goal) { camera.position.lerp(goal.pos, 0.07); controls.target.lerp(goal.at, 0.07); if (camera.position.distanceTo(goal.pos) < 0.4) goal = null; }
  const visible = state.page === 'cover' || state.page === 'model';
  if (visible) {
    if (state.page === 'cover' && !goal) { const a = Math.sin(t / 9000) * 0.22, k = camera.aspect < 0.9 ? 1.75 : 1; camera.position.set(k * (-70 * Math.cos(a) + 150 * Math.sin(a)), 26 * k, k * (150 * Math.cos(a) + 70 * Math.sin(a))); camera.lookAt(0, k > 1 ? -42 : 22, 0); }
    else { if (state.spin && !goal) { world.rotation.z += dt * 0.25; } controls.update(); }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);
})(t0);
