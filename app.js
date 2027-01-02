// יוזמה: סדנת מקט. מודל אחד, בחירה אחת, בכל המבטים.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { TransformControls } from './vendor/TransformControls.js';
import { STLExporter } from './vendor/STLExporter.js';
import { MATS, TYPES, defaults, buildMeshes, SEASONS, sunAt, sunsetHour, rel, inFrame, frameWindow, hhmm, rad, pilot, partsOf } from './lib.js';

const SB = 'https://cbhexpybdggwzyakgagd.supabase.co/rest/v1/yozma_state';
const KEY = 'sb_publishable_1KSwG6rqTzBSHmI2RxX6Fw_EEcuKzk3'; // מפתח ציבורי, הטבלה מוגנת בכללי שורה
const HEAD = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
const PILOT = 'p:pilot-musicians';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f2 = n => (Math.round(n * 100) / 100).toFixed(2);
const round = (n, s) => Math.round(n / s) * s;

// ---------- מצב ושמירה ----------
const store = { projects: {}, cur: PILOT };
const state = { sel: null, mode: 'select', view: 'persp', style: 'maq', dims: true, day: 172, tz: 3, hour: 18.5, page: 'cover' };
const hist = { undo: [], redo: [] };
const P = () => store.projects[store.cur];
const list = () => Object.values(store.projects).filter(p => !p.deleted).sort((a, b) => (b.pilot ? 1 : 0) - (a.pilot ? 1 : 0) || (b.updated || 0) - (a.updated || 0));

function cloud(text, cls) { const c = $('cloud'); c.textContent = text; c.className = 'cloud ' + (cls || ''); }
const timers = {};
function save(p) {
  p.updated = Date.now();
  try { localStorage.setItem('yozma', JSON.stringify(store)); } catch (e) { /* מלא */ }
  cloud('שומר', 'busy'); clearTimeout(timers[p.id]);
  timers[p.id] = setTimeout(async () => {
    try {
      const r = await fetch(SB + '?on_conflict=id', { method: 'POST', headers: { ...HEAD, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ id: p.id, data: p, updated_at: new Date().toISOString() }) });
      cloud(r.ok ? 'נשמר בענן' : 'נשמר במכשיר בלבד', r.ok ? 'ok' : 'warn');
    } catch (e) { cloud('נשמר במכשיר בלבד', 'warn'); }
  }, 900);
}
async function load() {
  try { Object.assign(store, JSON.parse(localStorage.getItem('yozma') || '{}')); } catch (e) { /* ריק */ }
  store.projects = store.projects || {};
  try {
    const r = await fetch(SB + '?select=id,data', { headers: HEAD });
    if (!r.ok) throw 0;
    (await r.json()).forEach(row => { const l = store.projects[row.id]; if (!l || (row.data.updated || 0) >= (l.updated || 0)) store.projects[row.id] = row.data; });
    cloud('נשמר בענן', 'ok');
  } catch (e) { cloud('נשמר במכשיר בלבד', 'warn'); }
  if (!store.projects[PILOT]) { store.projects[PILOT] = pilot(); save(store.projects[PILOT]); }
  const pl = store.projects[PILOT];                    // הדמויות עברו לנפח מלא: מושיבים את הנגן על הספסל
  if (pl.v !== 2) { pl.els.forEach(e => { if (e.type === 'figure' && e.p.pose !== 'stand' && Math.abs(e.z + 0.05) < 0.01) e.z = -0.32; }); pl.v = 2; save(pl); }
  if (!P() || P().deleted) store.cur = PILOT;
}

// ---------- הבמה ----------
const canvas = $('gl'), stage = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xfbfaf8);
const persp = new THREE.PerspectiveCamera(30, 1, 0.1, 2000);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
let cam = persp;
const controls = new OrbitControls(persp, canvas);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2 - 0.01;
const tc = new TransformControls(persp, canvas);
tc.setTranslationSnap(0.05); tc.setRotationSnap(15 * rad); tc.setSize(0.85); scene.add(tc);

const hemi = new THREE.HemisphereLight(0xffffff, 0xe9e5dd, 2.1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun); scene.add(sun.target);

const model = new THREE.Group(), siteG = new THREE.Group(), overlay = new THREE.Group();
scene.add(siteG, model, overlay);
const edgeMat = new THREE.LineBasicMaterial({ color: 0x2b2b2b, transparent: true, opacity: 0.8 });
const gridMat = new THREE.LineBasicMaterial({ color: 0xd9d5cc });
const dimMat = new THREE.LineBasicMaterial({ color: 0x8f4a2a, depthTest: false });
const matCache = {};
function material(key) {
  const k = key + state.style;
  if (!matCache[k]) { const m = MATS[key] || MATS.white; matCache[k] = new THREE.MeshStandardMaterial({ color: state.style === 'maq' ? m.maq : m.color, roughness: 0.92, metalness: 0 }); }
  return matCache[k];
}
function dress(mesh, elId) {
  mesh.material = material(mesh.userData.mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.elId = elId;
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, mesh.userData.edgeAngle || 28), edgeMat);
  e.raycast = () => {}; mesh.add(e); return mesh;
}
function label(text, size = 0.24) {
  const c = document.createElement('canvas'), fs = 52, font = `600 ${fs}px Chivo, Assistant, sans-serif`;
  let x = c.getContext('2d'); x.font = font; const w = Math.ceil(x.measureText(text).width) + 28;
  c.width = w; c.height = fs + 22; x = c.getContext('2d'); x.font = font;
  x.fillStyle = 'rgba(255,255,255,.94)'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#8f4a2a'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(text, c.width / 2, c.height / 2 + 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(size * c.width / c.height, size, 1); s.renderOrder = 20; return s;
}
function dimLine(a, b, tick, text) {
  const g = new THREE.Group(), pts = [a, b, a.clone().add(tick), a.clone().sub(tick), b.clone().add(tick), b.clone().sub(tick)];
  const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), dimMat); l.renderOrder = 19; g.add(l);
  const s = label(text); s.position.copy(a).add(b).multiplyScalar(0.5); g.add(s); return g;
}
const R = () => Math.max(P().site.w, P().site.d);

function rebuildSite() {
  siteG.clear(); const { w, d } = P().site;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), material('stone')); slab.position.y = -0.075; slab.receiveShadow = true;
  slab.add(new THREE.LineSegments(new THREE.EdgesGeometry(slab.geometry), edgeMat)); siteG.add(slab);
  const pts = [];
  for (let x = Math.ceil(-w / 2); x <= w / 2; x++) pts.push(new THREE.Vector3(x, 0.003, -d / 2), new THREE.Vector3(x, 0.003, d / 2));
  for (let z = Math.ceil(-d / 2); z <= d / 2; z++) pts.push(new THREE.Vector3(-w / 2, 0.003, z), new THREE.Vector3(w / 2, 0.003, z));
  siteG.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.14 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.15; ground.receiveShadow = true; siteG.add(ground);
  // חץ צפון: נגזר מכיוון המבט
  const a = -P().bearing * rad, n = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), o = new THREE.Vector3(w / 2 + 1, 0.01, d / 2 - 0.5);
  const side = new THREE.Vector3(-n.z, 0, n.x).multiplyScalar(0.18), tip = o.clone().add(n.clone().multiplyScalar(1.1));
  siteG.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([o, tip, tip, tip.clone().sub(n.clone().multiplyScalar(0.35)).add(side), tip, tip.clone().sub(n.clone().multiplyScalar(0.35)).sub(side)]), new THREE.LineBasicMaterial({ color: 0x14120f })));
  const nl = label('צ', 0.34); nl.position.copy(tip).add(n.clone().multiplyScalar(0.35)); nl.position.y = 0.2; siteG.add(nl);
  const sc = sun.shadow.camera, r = R() * 1.3; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 0.5; sc.far = R() * 12; sc.updateProjectionMatrix();
}
function rebuildModel() {
  tc.detach(); model.clear();
  P().els.forEach(el => {
    const g = new THREE.Group(); g.userData.id = el.id; g.position.set(el.x, el.y || 0, el.z); g.rotation.y = (el.rot || 0) * rad;
    buildMeshes(el).forEach(m => g.add(dress(m, el.id))); model.add(g);
  });
  rebuildOverlay(); attach();
}
const groupOf = id => model.children.find(g => g.userData.id === id);
const selEl = () => P().els.find(e => e.id === state.sel);
let box = null;
function rebuildOverlay() {
  overlay.clear(); box = null;
  const on = state.dims && state.page === 'studio'; if (!on) return;
  const el = selEl();
  if (!el) {
    const { w, d } = P().site;
    overlay.add(dimLine(new THREE.Vector3(-w / 2, 0.02, d / 2 + 0.6), new THREE.Vector3(w / 2, 0.02, d / 2 + 0.6), new THREE.Vector3(0, 0, 0.12), f2(w)));
    overlay.add(dimLine(new THREE.Vector3(-w / 2 - 0.6, 0.02, -d / 2), new THREE.Vector3(-w / 2 - 0.6, 0.02, d / 2), new THREE.Vector3(0.12, 0, 0), f2(d)));
    return;
  }
  const g = groupOf(el.id); if (!g) return;
  const [wx, hy, dz] = TYPES[el.type].dims(el.p), o = 0.3, d = new THREE.Group();
  d.position.copy(g.position); d.rotation.copy(g.rotation);
  d.add(dimLine(new THREE.Vector3(-wx / 2, 0.02, dz / 2 + o), new THREE.Vector3(wx / 2, 0.02, dz / 2 + o), new THREE.Vector3(0, 0, 0.1), f2(wx)));
  d.add(dimLine(new THREE.Vector3(wx / 2 + o, 0, dz / 2), new THREE.Vector3(wx / 2 + o, hy, dz / 2), new THREE.Vector3(0.1, 0, 0), f2(hy)));
  if (dz >= 0.3) d.add(dimLine(new THREE.Vector3(-wx / 2 - o, 0.02, -dz / 2), new THREE.Vector3(-wx / 2 - o, 0.02, dz / 2), new THREE.Vector3(0.1, 0, 0), f2(dz)));
  overlay.add(d);
  box = new THREE.BoxHelper(g, 0x8f4a2a); box.material.depthTest = false; box.material.transparent = true; box.material.opacity = 0.55; overlay.add(box);
}
function attach() {
  const g = state.sel && groupOf(state.sel);
  if (!g || !['move', 'rotate', 'stretch'].includes(state.mode) || state.page !== 'studio') { tc.detach(); return; }
  tc.setMode({ move: 'translate', rotate: 'rotate', stretch: 'scale' }[state.mode]);
  const st = TYPES[selEl().type].stretch;
  tc.showX = state.mode === 'rotate' ? false : state.mode === 'stretch' ? !!st.x : true;
  tc.showY = state.mode === 'move' ? false : state.mode === 'stretch' ? !!st.y : true;
  tc.showZ = state.mode === 'rotate' ? false : state.mode === 'stretch' ? !!st.z : true;
  tc.attach(g);
}

// ---------- עריכה ----------
function snapshot() { hist.undo.push(JSON.stringify(P().els)); if (hist.undo.length > 80) hist.undo.shift(); hist.redo = []; }
function commit() { save(P()); rebuildModel(); refresh(); }
function change(fn) { snapshot(); fn(); commit(); }
function undo(dir) {
  const from = dir < 0 ? hist.undo : hist.redo, to = dir < 0 ? hist.redo : hist.undo; if (!from.length) return;
  to.push(JSON.stringify(P().els)); P().els = JSON.parse(from.pop());
  if (!selEl()) state.sel = null; commit();
}
function select(id) { state.sel = id; rebuildOverlay(); attach(); refresh(); }
function setMode(m) { state.mode = m; draw.pts = []; sketch.clear(); canvas.style.cursor = m === 'line' || m === 'pull' ? 'crosshair' : ''; attach(); toolbar(); if (m === 'line') toast('קו: לחיצות על המגרש מסמנות פינות. לחיצה על הפינה הראשונה סוגרת את המתאר.'); if (m === 'pull') toast('משיכה: תופסים פאה וגוררים אותה החוצה או פנימה.'); }
function add(type) {
  change(() => {
    const el = { id: type + '-' + Math.random().toString(36).slice(2, 7), type, x: 0, z: round(P().site.d / 4, 0.05), y: 0, rot: 0, mat: TYPES[type].mat, p: defaults(type) };
    P().els.push(el); state.sel = el.id; state.mode = 'move';
  });
  toolbar();
}
function duplicate() { const el = selEl(); if (!el) return; change(() => { const c = JSON.parse(JSON.stringify(el)); c.id = el.type + '-' + Math.random().toString(36).slice(2, 7); c.x += 0.5; c.z += 0.5; P().els.push(c); state.sel = c.id; }); }
// פירוק: כל אלמנט הופך לחלקים עצמאיים, וכל חלק נערך לבד
function explode() {
  const el = selEl(), raw = el && partsOf(el); if (!raw || raw.length < 2) return;
  change(() => {
    const ang = (el.rot || 0) * rad, c = Math.cos(ang), sn = Math.sin(ang);
    const parts = raw.map(q => ({ id: q.type + '-' + Math.random().toString(36).slice(2, 7), type: q.type, x: round(el.x + q.x * c + q.z * sn, 0.001), z: round(el.z - q.x * sn + q.z * c, 0.001), y: round((el.y || 0) + q.y, 0.001), rot: el.rot || 0, mat: q.mat || el.mat,
      p: Object.fromEntries(Object.entries({ ...defaults(q.type), ...q.p }).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(4) : v])) }));
    P().els.splice(P().els.indexOf(el), 1, ...parts); state.sel = parts[0].id;
  });
  toast(TYPES[el.type].name + ': פורק ל-' + raw.length + ' חלקים. כל חלק נבחר ונערך לבד.');
}
function remove() { if (!selEl()) return; change(() => { P().els = P().els.filter(e => e.id !== state.sel); state.sel = null; }); }

tc.addEventListener('dragging-changed', e => {
  controls.enabled = !e.value;
  if (e.value) return;
  const el = selEl(), g = groupOf(state.sel); if (!el || !g) return;
  snapshot();
  if (state.mode === 'move') { el.x = round(g.position.x, 0.05); el.z = round(g.position.z, 0.05); }
  if (state.mode === 'rotate') el.rot = Math.round(new THREE.Euler().setFromQuaternion(g.quaternion, 'YXZ').y / rad);
  if (state.mode === 'stretch') {
    const st = TYPES[el.type].stretch, done = {};
    ['x', 'y', 'z'].forEach(ax => {
      const key = st[ax], f = Math.abs(g.scale[ax]); if (!key || done[key] || Math.abs(f - 1) < 0.001) return;
      const spec = TYPES[el.type].params.find(s => s[0] === key); done[key] = 1;
      el.p[key] = Math.min(spec[4], Math.max(spec[3], round(el.p[key] * f, spec[5])));
    });
  }
  commit();
});
tc.addEventListener('change', () => { if (box) box.update(); });

const ray = new THREE.Raycaster(); let down = null;
const aim = e => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam); return ray; };
const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; stage.appendChild(tip);
function showTip(e, text) { const r = stage.getBoundingClientRect(); tip.textContent = text; tip.hidden = false; tip.style.left = (e.clientX - r.left + 14) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px'; }

// ---------- קו: שרטוט מתאר סגור על המגרש, שהופך לגוף ----------
const draw = { pts: [] }, sketch = new THREE.Group(); scene.add(sketch);
const skMat = new THREE.LineBasicMaterial({ color: 0x8a4a2b, depthTest: false }), skDot = new THREE.PointsMaterial({ color: 0x1a1a1a, size: 7, sizeAttenuation: false, depthTest: false });
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function groundPoint(e) {
  const v = aim(e).ray.intersectPlane(ground, new THREE.Vector3()); if (!v) return null;
  const q = [round(v.x, 0.05), round(v.z, 0.05)], last = draw.pts[draw.pts.length - 1], first = draw.pts[0];
  if (last) { if (Math.abs(q[0] - last[0]) < 0.12) q[0] = last[0]; if (Math.abs(q[1] - last[1]) < 0.12) q[1] = last[1]; }   // יישור לצירים
  if (first && draw.pts.length > 2 && Math.hypot(q[0] - first[0], q[1] - first[1]) < 0.25) return { q: first, close: true };
  return { q };
}
function drawSketch(cur) {
  sketch.clear(); const all = cur ? [...draw.pts, cur] : draw.pts; if (!all.length) return;
  const v = all.map(q => new THREE.Vector3(q[0], 0.01, q[1]));
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(v), skMat); ln.renderOrder = 9; sketch.add(ln);
  const pt = new THREE.Points(new THREE.BufferGeometry().setFromPoints(v), skDot); pt.renderOrder = 9; sketch.add(pt);
}
function closeSketch() {
  const pts = draw.pts; draw.pts = []; sketch.clear(); tip.hidden = true; if (pts.length < 3) return;
  const xs = pts.map(q => q[0]), zs = pts.map(q => q[1]), cx = +round((Math.min(...xs) + Math.max(...xs)) / 2, 0.05).toFixed(2), cz = +round((Math.min(...zs) + Math.max(...zs)) / 2, 0.05).toFixed(2);
  const id = 'poly-' + Math.random().toString(36).slice(2, 7);
  change(() => { P().els.push({ id, type: 'poly', x: cx, y: 0, z: cz, rot: 0, mat: 'white', p: { h: 0.05, pts: pts.map(q => [+(q[0] - cx).toFixed(3), +(q[1] - cz).toFixed(3)]) } }); state.sel = id; });
  setMode('pull'); toast('המתאר נסגר. עכשיו משיכה: גוררים את הפאה העליונה למעלה.');
}
canvas.addEventListener('pointermove', e => {
  if (state.mode !== 'line' || state.page !== 'studio' || !draw.pts.length) return;
  const g = groundPoint(e); if (!g) return; drawSketch(g.q);
  const l = draw.pts[draw.pts.length - 1]; showTip(e, g.close ? 'סגירה' : f2(Math.hypot(g.q[0] - l[0], g.q[1] - l[1])) + ' מ\'');
});
canvas.addEventListener('dblclick', () => { if (state.mode === 'line') closeSketch(); });

// ---------- משיכה: תופסים פאה אחת וגוררים אותה לאורך הניצב שלה ----------
const Yax = new THREE.Vector3(0, 1, 0); let pull = null;
function rebuildOne(el) {
  const g = groupOf(el.id); if (!g) return; g.clear(); g.position.set(el.x, el.y || 0, el.z);
  buildMeshes(el).forEach(m => g.add(dress(m, el.id))); rebuildOverlay();
}
function applyPull(el, o, info, d) {
  el.p = JSON.parse(JSON.stringify(o.p)); el.x = o.x; el.y = o.y || 0; el.z = o.z;
  if (info.edge) { info.edge.forEach(k => { el.p.pts[k] = [+(o.p.pts[k][0] + info.en[0] * d).toFixed(3), +(o.p.pts[k][1] + info.en[1] * d).toFixed(3)]; }); return d; }
  const T = TYPES[el.type], spec = T.params.find(s => s[0] === info.key), i = 'xyz'.indexOf(info.ax);
  const k = (T.dims({ ...o.p, [info.key]: o.p[info.key] + 1e-3 })[i] - T.dims(o.p)[i]) / 1e-3 || 1;       // כמה המידה גדלה לכל יחידת פרמטר
  const nv = Math.min(spec[4], Math.max(spec[3], o.p[info.key] + d / k)), moved = (nv - o.p[info.key]) * k; el.p[info.key] = +nv.toFixed(4);
  if (info.ax === 'y') { if (info.s < 0) el.y = +((o.y || 0) - moved).toFixed(3); }
  else { const v = new THREE.Vector3(info.ax === 'x' ? info.s : 0, 0, info.ax === 'z' ? info.s : 0).applyAxisAngle(Yax, (o.rot || 0) * rad).multiplyScalar(moved / 2); el.x = +(o.x + v.x).toFixed(3); el.z = +(o.z + v.z).toFixed(3); }
  return moved;
}
canvas.addEventListener('pointerdown', e => {
  if (state.mode !== 'pull' || state.page !== 'studio' || e.button) return;
  const hit = aim(e).intersectObjects(model.children, true).find(h => h.object.userData.elId && h.face); if (!hit) return;
  const el = P().els.find(x => x.id === hit.object.userData.elId), g = groupOf(el.id), n = hit.face.normal, loc = g.worldToLocal(hit.point.clone()), info = {};
  const ax = Math.abs(n.y) > 0.7 ? 'y' : Math.abs(n.x) >= Math.abs(n.z) ? 'x' : 'z';
  if (el.type === 'poly' && ax !== 'y') {                     // דופן של גוף משורטט: מזיזים את הצלע
    const pts = el.p.pts, N = pts.length, area = pts.reduce((t, q, i) => t + q[0] * pts[(i + 1) % N][1] - pts[(i + 1) % N][0] * q[1], 0), sg = area >= 0 ? 1 : -1; let best = 1e9;
    pts.forEach((q, i) => {
      const r = pts[(i + 1) % N], dx = r[0] - q[0], dz = r[1] - q[1], L = Math.hypot(dx, dz) || 1, en = [sg * dz / L, -sg * dx / L];
      if (en[0] * n.x + en[1] * n.z < 0.5) return;
      const t = Math.max(0, Math.min(1, ((loc.x - q[0]) * dx + (loc.z - q[1]) * dz) / (L * L))), dist = Math.hypot(loc.x - q[0] - t * dx, loc.z - q[1] - t * dz);
      if (dist < best) { best = dist; info.edge = [i, (i + 1) % N]; info.en = en; }
    });
    if (!info.edge) return; info.dir = new THREE.Vector3(info.en[0], 0, info.en[1]);
  } else {
    info.ax = ax; info.s = Math.sign(n[ax]) || 1; info.key = TYPES[el.type].stretch[ax];
    if (!info.key) { toast(TYPES[el.type].name + ': הפאה הזו לא נמשכת. אפשר לפרק לחלקים ולמשוך חלק.'); return; }
    info.dir = new THREE.Vector3(ax === 'x' ? info.s : 0, ax === 'y' ? info.s : 0, ax === 'z' ? info.s : 0);
  }
  info.dir.applyAxisAngle(Yax, (el.rot || 0) * rad);
  e.stopImmediatePropagation(); controls.enabled = false; canvas.setPointerCapture(e.pointerId);
  if (state.sel !== el.id) select(el.id);
  pull = { el, o: JSON.parse(JSON.stringify(el)), before: JSON.stringify(P().els), info, p0: hit.point.clone(), d: 0 };
}, true);
canvas.addEventListener('pointermove', e => {
  if (!pull) return;
  const r = aim(e).ray, N = pull.info.dir, w = pull.p0.clone().sub(r.origin), b = N.dot(r.direction), den = 1 - b * b; if (den < 1e-4) return;
  const d = round((b * r.direction.dot(w) - N.dot(w)) / den, 0.05); if (d === pull.want) return; pull.want = d;
  pull.d = applyPull(pull.el, pull.o, pull.info, d); rebuildOne(pull.el);
  showTip(e, (pull.d >= 0 ? '+' : '−') + f2(Math.abs(pull.d)) + ' מ\'');
});
window.addEventListener('pointerup', () => {
  if (!pull) return; const q = pull; pull = null; controls.enabled = true; tip.hidden = true;
  if (Math.abs(q.d) < 1e-6) { Object.assign(q.el, q.o); rebuildOne(q.el); return; }
  hist.undo.push(q.before); hist.redo = []; commit();
});
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, gizmo: !!tc.axis }; });
canvas.addEventListener('pointerup', e => {
  if (!down || state.page !== 'studio' || down.gizmo || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
  if (state.mode === 'line') {
    const g = groundPoint(e); if (!g) return; if (g.close) { closeSketch(); return; }
    const l = draw.pts[draw.pts.length - 1]; if (!l || Math.hypot(g.q[0] - l[0], g.q[1] - l[1]) > 0.03) draw.pts.push(g.q); drawSketch(); return;
  }
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam);
  const hit = ray.intersectObjects(model.children, true).find(h => h.object.userData.elId);
  select(hit ? hit.object.userData.elId : null);
});
window.addEventListener('keydown', e => {
  if (state.page !== 'studio' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(e.shiftKey ? 1 : -1); }
  else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); undo(1); }
  else if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicate(); }
  else if (state.mode === 'line' && draw.pts.length && (k === 'backspace' || k === 'escape')) { if (k === 'escape') draw.pts = []; else draw.pts.pop(); drawSketch(); tip.hidden = true; }
  else if (state.mode === 'line' && k === 'enter') closeSketch();
  else if (k === 'delete' || k === 'backspace') remove();
  else if (k === 'escape') select(null);
  else if ({ v: 1, m: 1, r: 1, s: 1, l: 1, p: 1 }[k] && !e.ctrlKey && !e.metaKey) setMode({ v: 'select', m: 'move', r: 'rotate', s: 'stretch', l: 'line', p: 'pull' }[k]);
});

// ---------- מבטים ושמש ----------
function setView(v) {
  state.view = v; const r = R(), t = new THREE.Vector3(0, v === 'persp' || v === 'plan' ? 0.9 : 1.3, 0);
  cam = v === 'persp' ? persp : ortho;
  if (v === 'persp') { persp.position.set(-0.95 * r, 0.62 * r, 1.95 * r); persp.up.set(0, 1, 0); }
  if (v === 'plan') { t.set(0, 0, 0); ortho.position.set(0, 100, 0); ortho.up.set(0, 0, -1); }
  if (v === 'front') { ortho.position.set(0, 1.3, 100); ortho.up.set(0, 1, 0); }
  if (v === 'side') { ortho.position.set(100, 1.3, 0); ortho.up.set(0, 1, 0); }
  ortho.zoom = 1; controls.object = cam; controls.target.copy(t); controls.enableRotate = v === 'persp';
  controls.minDistance = 1; controls.maxDistance = r * 8; tc.camera = cam; resize(); controls.update();
  $('hud').textContent = { persp: 'פרספקטיבה', plan: 'תוכנית', front: 'חזית', side: 'חתך צד' }[v] + ' · רשת 1 מ\' · קנה מידה 1:' + P().scale;
}
function applySun() {
  const s = sunAt(state.day, state.hour, state.tz), d = rel(s.az, P().bearing) * rad, h = Math.max(s.alt, 1.5) * rad;
  sun.position.set(Math.sin(d) * Math.cos(h), Math.sin(h), -Math.cos(d) * Math.cos(h)).multiplyScalar(R() * 5); sun.target.position.set(0, 0, 0);
  const up = Math.max(0, Math.min(1, s.alt / 4));
  sun.intensity = 1.5 * up; hemi.intensity = 1.75 + 0.35 * up;
  return s;
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); const a = w / h;
  persp.aspect = a; persp.fov = a < 0.9 ? 50 : 30; persp.updateProjectionMatrix();
  const hh = Math.max(R() * 0.42, (R() * 0.62) / a); ortho.left = -hh * a; ortho.right = hh * a; ortho.top = hh; ortho.bottom = -hh; ortho.updateProjectionMatrix();
}

// ---------- ממשק ----------
const IC = {
  select: 'M5 3l14 8-6 2-2 6z', move: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  rotate: 'M20 12a8 8 0 1 1-3-6.200M20 4v5h-5', stretch: 'M4 20L20 4M20 4h-6M20 4v6M4 20h6M4 20v-6',
  undo: 'M8 5L3 10l5 5M3 10h11a5 5 0 0 1 0 10h-3', redo: 'M16 5l5 5-5 5M21 10H10a5 5 0 0 0 0 10h3',
  line: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3', pull: 'M5 14h14v6H5zM12 11V3M8 6l4-3 4 3',
  copy: 'M8 8h12v12H8zM4 16V4h12', explode: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', dims: 'M3 17h18M3 13v8M21 13v8M8 17v-3M12 17v-4M16 17v-3',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
function toolbar() {
  const b = (act, ic, text, on, dis) => `<button data-a="${act}" class="${on ? 'on' : ''}" ${dis ? 'disabled' : ''} title="${text}">${icon(ic)}<span>${text}</span></button>`;
  const v = (k, text) => `<button data-v="${k}" class="txt ${state.view === k ? 'on' : ''}">${text}</button>`;
  $('toolbar').innerHTML =
    `<div class="tg">${b('select', 'select', 'בחירה', state.mode === 'select')}${b('move', 'move', 'הזזה', state.mode === 'move')}${b('rotate', 'rotate', 'סיבוב', state.mode === 'rotate')}${b('stretch', 'stretch', 'מתיחה', state.mode === 'stretch')}</div>` +
    `<div class="tg">${b('line', 'line', 'קו', state.mode === 'line')}${b('pull', 'pull', 'משיכה', state.mode === 'pull')}</div>` +
    `<div class="tg">${b('undo', 'undo', 'ביטול', 0, !hist.undo.length)}${b('redo', 'redo', 'חזרה', 0, !hist.redo.length)}${b('copy', 'copy', 'שכפול', 0, !state.sel)}${b('explode', 'explode', 'פירוק', 0, !(selEl() && selEl().type !== 'solid'))}${b('trash', 'trash', 'מחיקה', 0, !state.sel)}</div>` +
    `<div class="tg">${v('persp', 'פרספקטיבה')}${v('plan', 'תוכנית')}${v('front', 'חזית')}${v('side', 'חתך צד')}</div>` +
    `<div class="tg">${b('dims', 'dims', 'מידות', state.dims)}<button data-a="style" class="txt on">${state.style === 'maq' ? 'מקט לבן' : 'חומרים'}</button></div>`;
}
$('toolbar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v) { setView(b.dataset.v); toolbar(); return; }
  const a = b.dataset.a;
  if (['select', 'move', 'rotate', 'stretch', 'line', 'pull'].includes(a)) setMode(a);
  if (a === 'undo') undo(-1); if (a === 'redo') undo(1); if (a === 'copy') duplicate(); if (a === 'explode') explode(); if (a === 'trash') remove();
  if (a === 'dims') { state.dims = !state.dims; rebuildOverlay(); toolbar(); }
  if (a === 'style') { state.style = state.style === 'maq' ? 'mat' : 'maq'; rebuildSite(); rebuildModel(); toolbar(); }
});

function field(label, key, val, min, max, step, unit) {
  return `<label><span>${label}${unit ? ` <small>${unit}</small>` : ''}</span><input type="number" data-k="${key}" value="${val}" min="${min}" max="${max}" step="${step}"></label>`;
}
function props() {
  const el = selEl(), p = P();
  if (!el) {
    $('studioTitle').textContent = p.name;
    $('studioNote').innerHTML = `<b>${p.els.length}</b> אלמנטים על מגרש של <b>${f2(p.site.w)} × ${f2(p.site.d)}</b> מ'. לחיצה על אלמנט בוחרת אותו.`;
    $('props').innerHTML = `<div class="fields"><label class="wide">שם הפרויקט<input data-j="name" value="${esc(p.name)}" maxlength="60"></label>` +
      field('רוחב המגרש', 'site.w', p.site.w, 2, 80, 0.5, 'מ\'') + field('עומק המגרש', 'site.d', p.site.d, 2, 80, 0.5, 'מ\'') + `</div>`;
    return;
  }
  const T = TYPES[el.type], [wx, hy, dz] = T.dims(el.p);
  $('studioTitle').textContent = `${T.name}: ${f2(wx)} × ${f2(dz)} × ${f2(hy)} מ'`;
  $('studioNote').innerHTML = `<span class="k ${el.type === 'bench' || el.type === 'figure' ? 'interp' : ['frame', 'pier', 'screen'].includes(el.type) && false || el.type === 'frame' ? 'fact' : 'assume'}">${el.type === 'bench' || el.type === 'figure' ? 'פרשנות' : el.type === 'frame' ? 'עובדה' : 'הנחה'}</span>${T.note}${el.type === 'solid' ? ' מקור: ' + TYPES[el.p.src.type].name + '.' : ' <b>פירוק</b> מפריד לחלקים עצמאיים.'}`;
  $('props').innerHTML = '<div class="fields">' + T.params.map(s => Array.isArray(s[3])
    ? `<label class="wide">${s[1]}<select data-p="${s[0]}">${s[3].map(o => `<option value="${o[0]}" ${el.p[s[0]] === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label>`
    : `<label><span>${s[1]}${s[6] ? ` <small>${s[6]}</small>` : ''}</span><input type="number" data-p="${s[0]}" value="${el.p[s[0]]}" min="${s[3]}" max="${s[4]}" step="${s[5]}"></label>`).join('') +
    field('מיקום לאורך', 'x', el.x, -100, 100, 0.05, 'מ\'') + field('מיקום לעומק', 'z', el.z, -100, 100, 0.05, 'מ\'') +
    field('גובה מהקרקע', 'y', el.y || 0, -5, 30, 0.05, 'מ\'') + field('סיבוב', 'rot', el.rot || 0, -180, 180, 5, '°') +
    (el.type === 'tree' ? '' : `<label class="wide">חומר<select data-k="mat">${Object.entries(MATS).map(([k, m]) => `<option value="${k}" ${el.mat === k ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label>`) + '</div>';
}
$('props').addEventListener('change', e => {
  // הרינדור מחדש מסיר את השדה שבפוקוס, ולכן מיישמים אחרי שהאירוע הסתיים
  const t = e.target, ds = { ...t.dataset }, raw = t.value, isSel = t.tagName === 'SELECT', lo = +t.min, hi = +t.max;
  setTimeout(() => {
    const el = selEl(), n = parseFloat(raw), num = isNaN(n) ? null : Math.min(hi, Math.max(lo, n));
    if (ds.j) { const v = raw.trim(); if (v && v !== P().name) { P().name = v; save(P()); refresh(); } return; }
    if (!el) { const k = (ds.k || '').split('.')[1]; if (num === null || !k || P().site[k] === num) return; P().site[k] = num; save(P()); rebuildSite(); rebuildModel(); setView(state.view); refresh(); return; }
    const val = isSel ? raw : num; if (val === null) return;
    const cur = ds.p ? el.p[ds.p] : ds.k === 'y' || ds.k === 'rot' ? (el[ds.k] || 0) : el[ds.k];
    if (cur === val) return;
    change(() => { if (ds.p) el.p[ds.p] = val; else el[ds.k] = val; });
  }, 0);
});
$('lib').innerHTML = Object.entries(TYPES).filter(([, T]) => !T.hidden).map(([k, T]) => `<button data-t="${k}"><i style="background:#${MATS[T.mat].color.toString(16).padStart(6, '0')}"></i>${T.name}</button>`).join('');
$('lib').addEventListener('click', e => { const b = e.target.closest('button'); if (b) add(b.dataset.t); });

function sunUI() {
  const s = applySun(), p = P(), set = sunsetHour(state.day, state.tz);
  $('hourOut').textContent = hhmm(state.hour);
  const shadow = s.alt > 1 ? 1 / Math.tan(s.alt * rad) : null;
  $('sunLine').textContent = s.alt <= 0 ? 'אחרי השקיעה' : `גובה ${s.alt.toFixed(0)}°, ${shadow > 30 ? 'צל ארוך מאוד' : 'צל של ' + shadow.toFixed(1) + ' מ\' לכל מטר גובה'}${inFrame(s, p.bearing) ? ', השמש מול המבט' : ''}`;
  // דף המקום
  $('bearing').value = p.bearing; $('bearOut').textContent = p.bearing + '°';
  const rows = SEASONS.map(x => { const st = sunsetHour(x.day, x.tz), side = rel(sunAt(x.day, st, x.tz).az, p.bearing); return { x, st, side, w: frameWindow(x.day, x.tz, p.bearing) }; });
  $('seasonTbl').innerHTML = '<tr><th>עונה</th><th>שקיעה</th><th>איפה השמש שוקעת</th><th>דקות מול המבט</th></tr>' + rows.map(r =>
    `<tr><td><b>${r.x.name}</b><br><small>${r.x.date}</small></td><td class="num">${hhmm(r.st)}</td><td>${Math.abs(r.side) < 30 ? 'מול המבט' : (r.side < 0 ? 'משמאל' : 'מימין') + ', ' + Math.abs(r.side).toFixed(0) + '° מהציר'}</td><td class="num">${r.w ? `<span class="bar-cell"><i style="width:${Math.min(100, r.w.minutes)}%"></i></span>${r.w.minutes}` : '0'}</td></tr>`).join('');
  const yes = rows.filter(r => r.w).map(r => r.x.name), no = rows.filter(r => !r.w).map(r => r.x.name);
  $('placeTitle').textContent = !yes.length ? 'בכיוון הזה השמש לא שוקעת מול המבט' : !no.length ? 'השמש שוקעת מול המבט בכל העונות' : `השקיעה מול המבט ב${yes.join(' וב')}, לא ב${no.join(' וב')}`;
  void set;
}
const PILOT_CONDS = [
  ['fact', 'המסגרת', '6 מ\' רוחב לפי תוכנית המיצב. ספסל בטון, חיתוכי לייזר ויסודות.'],
  ['fact', 'הפיילוט בפתח הציירים בוצע', 'קורטן, ספסל ומתקן ציור כבר עומדים בשטח.'],
  ['interp', 'גובה', '2.8 מ\' חיצוני, נקרא מההדמיה.'],
  ['interp', 'צל', 'המסגרת פתוחה למערב, ולכן אין בה צל בשעות ההופעה. הצל נופל על הטיילת.'],
  ['hypo', 'רוח', 'בריזת ים מערבית אחר הצהריים. עמוד התווים והמיקרופון חשופים לה. לאמת מול נתוני השירות המטאורולוגי.'],
  ['hypo', 'רעש', 'הים מאחורי הנגן והקהל מולו. לבדוק בשטח עם נגן אמיתי.'],
];
const KN = { fact: 'עובדה', interp: 'פרשנות', hypo: 'השערה', assume: 'הנחה' };
function placeUI() {
  const p = P();
  $('conds').innerHTML = p.conds ? PILOT_CONDS.map(c => `<li><span class="k ${c[0]}">${KN[c[0]]}</span><b>${c[1]}:</b> ${c[2]}</li>`).join('')
    : '<li><span class="k hypo">השערה</span>עוד לא נאספו תנאי מקום לפרויקט הזה. רושמים אותם בהערות השטח.</li>';
  if (document.activeElement !== $('notes')) $('notes').value = p.notes || '';
}
$('notes').addEventListener('change', e => { P().notes = e.target.value; save(P()); });
$('bearing').addEventListener('input', e => { P().bearing = +e.target.value; save(P()); rebuildSite(); sunUI(); });
$('hour').addEventListener('input', e => { state.hour = +e.target.value; sunUI(); });
$('season').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; [...$('season').children].forEach(x => x.classList.toggle('on', x === b)); state.day = +b.dataset.d; state.tz = SEASONS.find(x => x.day === state.day).tz; sunUI(); });

// ---------- הדפסה ----------
function exportRoot(only) {
  const root = new THREE.Group(), p = P(), add = (m, g) => { if (only && m.userData.mat !== only) return; g.add(m); };
  const slab = new THREE.Mesh(new THREE.BoxGeometry(p.site.w, 0.15, p.site.d)); slab.position.y = -0.075; slab.userData.mat = 'stone'; add(slab, root);
  p.els.forEach(el => { const g = new THREE.Group(); g.position.set(el.x, el.y || 0, el.z); g.rotation.y = (el.rot || 0) * rad; buildMeshes(el).forEach(m => add(m, g)); root.add(g); });
  root.scale.setScalar(1000 / p.scale); root.rotation.x = Math.PI / 2; root.updateMatrixWorld(true); return root;
}
function download(data, name, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const slug = () => (P().id.slice(2) || 'model') + '-1-' + P().scale;
$('stlAll').addEventListener('click', () => { download(new STLExporter().parse(exportRoot(), { binary: true }), slug() + '.stl', 'model/stl'); toast('הקובץ ירד. לבדוק בתוכנת החיתוך לפני הדפסה.'); });
$('stlMats').addEventListener('click', () => {
  const used = [...new Set(['stone', ...P().els.flatMap(el => buildMeshes(el).map(m => m.userData.mat))])];
  used.forEach((k, i) => setTimeout(() => download(new STLExporter().parse(exportRoot(k), { binary: true }), `${slug()}-${k}.stl`, 'model/stl'), i * 350));
  toast(used.length + ' קבצים, אחד לכל חומר.');
});
$('scaleSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; P().scale = +b.dataset.s; save(P()); refresh(); });
function printUI() {
  const p = P(), k = 1000 / p.scale, bb = new THREE.Box3().setFromObject(model); bb.expandByPoint(new THREE.Vector3(-p.site.w / 2, -0.15, -p.site.d / 2)); bb.expandByPoint(new THREE.Vector3(p.site.w / 2, 0, p.site.d / 2));
  const s = bb.getSize(new THREE.Vector3()), mm = [s.x * k, s.z * k, s.y * k].map(n => Math.round(n)), foot = [mm[0], mm[1]].sort((a, b) => b - a);
  [...$('scaleSeg').children].forEach(b => b.classList.toggle('on', +b.dataset.s === p.scale));
  const bed = [180, 220, 256, 300].find(b => foot[0] <= b && mm[2] <= b);
  $('printTitle').textContent = bed ? `בקנה מידה 1:${p.scale} המודל נכנס למשטח של ${bed} מ"מ` : `בקנה מידה 1:${p.scale} המודל גדול ממשטח של 300 מ"מ`;
  $('printFacts').innerHTML = `<div><dt>אורך</dt><dd>${mm[0]} מ"מ</dd></div><div><dt>עומק</dt><dd>${mm[1]} מ"מ</dd></div><div><dt>גובה</dt><dd>${mm[2]} מ"מ</dd></div><div><dt>משטח מינימלי</dt><dd>${bed ? bed + ' מ"מ' : 'לחלק לחלקים'}</dd></div>`;
  const warn = [], has = t => p.els.some(e => e.type === t);
  if (has('figure') && 70 * k / 1000 < 0.8) warn.push(`דמויות: עובי הגפיים ${(70 * k / 1000).toFixed(1)} מ"מ. דק מדי, יישברו.`);
  if ((has('mstand') || has('mic')) && 44 * k / 1000 < 0.8) warn.push(`עמוד תווים ומיקרופון: קוטר ${(44 * k / 1000).toFixed(1)} מ"מ. לא יודפסו.`);
  const fr = p.els.find(e => e.type === 'frame');
  if (fr && fr.p.slits > 0 && 60 * k / 1000 < 0.5) warn.push(`חיתוכי הגלים: רוחב ${(60 * k / 1000).toFixed(1)} מ"מ. ייסגרו בהדפסה.`);
  if (fr && fr.p.t * k < 0.8) warn.push(`לוחות המסגרת: עובי ${(fr.p.t * k).toFixed(1)} מ"מ. דק מדי.`);
  $('printWarn').innerHTML = warn.length ? warn.map(w => `<li><span class="k assume">לבדוק</span>${w}</li>`).join('') : '<li><span class="k fact">תקין</span>אין פרט דק מ-0.8 מ"מ בקנה המידה הזה.</li>';
  $('partsTbl').innerHTML = '<tr><th>אלמנט</th><th>חומר</th><th>מידות אמת (מ\')</th><th>במודל (מ"מ)</th></tr>' + p.els.map(el => {
    const d = TYPES[el.type].dims(el.p), m = MATS[el.mat] || MATS.white;
    return `<tr><td><b>${TYPES[el.type].name}</b></td><td><i class="sw" style="background:#${m.color.toString(16).padStart(6, '0')}"></i>${m.name}</td><td class="num">${f2(d[0])} × ${f2(d[2])} × ${f2(d[1])}</td><td class="num">${Math.round(d[0] * k)} × ${Math.round(d[2] * k)} × ${Math.round(d[1] * k)}</td></tr>`;
  }).join('');
}

// ---------- פרויקטים ----------
function planSVG(p) {
  const { w, d } = p.site, m = 0.6;
  const shapes = p.els.map(el => {
    const [wx, , dz] = TYPES[el.type].dims(el.p), c = '#' + (MATS[el.mat] || MATS.white).color.toString(16).padStart(6, '0');
    if (el.type === 'tree' || el.type === 'cyl') return `<circle cx="${el.x}" cy="${el.z}" r="${wx / 2}" fill="none" stroke="#14120f" stroke-width=".04"/>`;
    if (el.type === 'figure') return `<circle cx="${el.x}" cy="${el.z}" r=".2" fill="#14120f"/>`;
    return `<rect x="${-wx / 2}" y="${-dz / 2}" width="${wx}" height="${Math.max(dz, 0.08)}" fill="${el.type === 'frame' ? c : '#fff'}" stroke="#14120f" stroke-width=".04" transform="translate(${el.x} ${el.z}) rotate(${-(el.rot || 0)})"/>`;
  }).join('');
  return `<svg viewBox="${-w / 2 - m} ${-d / 2 - m} ${w + 2 * m} ${d + 2 * m}" preserveAspectRatio="xMidYMid meet"><rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}" fill="#f6f4ef" stroke="#14120f" stroke-width=".05"/>${shapes}</svg>`;
}
function projectsUI() {
  const all = list();
  $('projTitle').textContent = all.length === 1 ? 'פרויקט אחד: הפיילוט. הבא מתחיל ממגרש ריק' : `${all.length} פרויקטים, ${all.reduce((n, p) => n + p.els.length, 0)} אלמנטים`;
  $('projGrid').innerHTML = all.map(p => `<article class="pcard ${p.id === store.cur ? 'cur' : ''}"><a class="plan" href="#studio" data-open="${p.id}" aria-label="פתיחה">${planSVG(p)}</a>
    <div><b>${esc(p.name)}</b><small>${p.els.length} אלמנטים · ${f2(p.site.w)} × ${f2(p.site.d)} מ' · 1:${p.scale}${p.pilot ? ' · מודל קיים' : ''}</small></div>
    <div class="pact"><button data-open="${p.id}">פתיחה בסדנה</button><button data-dup="${p.id}">שכפול לחלופה</button>${p.pilot ? '' : `<button data-del="${p.id}">מחיקה</button>`}</div></article>`).join('');
  $('thumbPlan').innerHTML = planSVG(P());
}
function openProject(id) { store.cur = id; state.sel = null; hist.undo = []; hist.redo = []; try { localStorage.setItem('yozma', JSON.stringify(store)); } catch (e) { /* מלא */ } rebuildSite(); rebuildModel(); setView(state.view); refresh(); }
const newId = name => 'p:' + (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'project') + '-' + Date.now().toString(36);
$('projGrid').addEventListener('click', e => {
  const t = e.target.closest('[data-open],[data-dup],[data-del]'); if (!t) return;
  if (t.dataset.open) { openProject(t.dataset.open); location.hash = '#studio'; }
  if (t.dataset.dup) { const c = JSON.parse(JSON.stringify(store.projects[t.dataset.dup])); c.id = newId('copy'); c.name += ' (חלופה)'; delete c.pilot; store.projects[c.id] = c; save(c); openProject(c.id); projectsUI(); toast('נוצרה חלופה. השינויים בה לא נוגעים במקור.'); }
  if (t.dataset.del && confirm('למחוק את הפרויקט?')) { const p = store.projects[t.dataset.del]; p.deleted = true; save(p); if (store.cur === p.id) openProject(PILOT); projectsUI(); }
});
$('newProj').addEventListener('submit', e => {
  e.preventDefault(); const f = new FormData(e.target), name = String(f.get('name')).trim();
  const p = { id: newId(name), name, scale: 50, site: { w: +f.get('w') || 12, d: +f.get('d') || 8 }, bearing: +f.get('bearing') || 0, notes: '', els: [] };
  p.scale = Math.max(p.site.w, p.site.d) > 20 ? 200 : Math.max(p.site.w, p.site.d) > 10 ? 100 : 50;
  store.projects[p.id] = p; save(p); openProject(p.id); e.target.reset(); location.hash = '#studio';
});

// ---------- תפריט, שיתוף, ייבוא ----------
let toastT; function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3200); }
$('logoBtn').addEventListener('click', e => { e.stopPropagation(); const m = $('menu'); m.hidden = !m.hidden; $('logoBtn').setAttribute('aria-expanded', !m.hidden); });
document.addEventListener('click', e => {
  if (!e.target.closest('.menu-wrap')) $('menu').hidden = true;
  const b = e.target.closest('[data-m]'); if (!b) return; $('menu').hidden = true;
  const a = b.dataset.m;
  if (a === 'share') { const d = { title: 'יוזמה: ' + P().name, url: location.origin + location.pathname + '#studio' }; (navigator.share ? navigator.share(d) : navigator.clipboard.writeText(d.url).then(() => toast('הקישור הועתק'))).catch(() => {}); }
  if (a === 'export') download(JSON.stringify(P(), null, 1), slug() + '.json', 'application/json');
  if (a === 'import') $('importFile').click();
  if (a === 'restore' && confirm('להחזיר את הפיילוט למצב המקורי? שינויים בו יימחקו.')) { store.projects[PILOT] = pilot(); save(store.projects[PILOT]); openProject(PILOT); toast('הפיילוט שוחזר.'); }
});
$('importFile').addEventListener('change', async e => {
  try { const p = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(p.els) || !p.site) throw 0; p.els = p.els.filter(x => TYPES[x.type]); p.id = newId('import'); delete p.pilot; p.name = (p.name || 'פרויקט') + ' (יובא)'; store.projects[p.id] = p; save(p); openProject(p.id); location.hash = '#studio'; }
  catch (err) { toast('הקובץ אינו פרויקט של יוזמה.'); }
  e.target.value = '';
});

$('srcList').innerHTML = Object.values(TYPES).filter(T => !T.hidden).map(T => `<li><b>${T.name}:</b> ${T.note}</li>`).join('');

// ---------- רענון וניווט ----------
function refresh() {
  const p = P();
  $('crumb').innerHTML = `<a href="#projects">פרויקטים</a> ‹ ${esc(p.name)}`;
  $('coverKicker').textContent = (p.pilot ? 'פיילוט ראשון · ' : '') + p.name;
  props(); toolbar(); sunUI(); placeUI(); printUI(); projectsUI();
}
function route() {
  const page = (location.hash || '#cover').slice(1);
  state.page = ['cover', 'open', 'projects', 'studio', 'place', 'print', 'sources'].includes(page) ? page : 'cover';
  document.body.dataset.page = state.page;
  document.querySelectorAll('.page').forEach(s => s.classList.toggle('on', s.id === state.page));
  document.querySelectorAll('#tabs a').forEach(a => { const on = a.getAttribute('href') === '#' + state.page; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (state.page === 'cover') { cam = persp; controls.object = persp; controls.enabled = false; tc.detach(); }
  if (state.page === 'studio') { controls.enabled = true; setView(state.view); }
  rebuildOverlay(); attach(); resize(); window.scrollTo(0, 0);
  if (state.page === 'open') setTimeout(thumb, 50);
}
function thumb() {
  const keep = [cam, overlay.visible, tc.visible]; overlay.visible = false; tc.visible = false;
  const r = R(); persp.position.set(-0.75 * r, 0.5 * r, 1.4 * r); persp.lookAt(0, 1, 0); renderer.setSize(640, 400, false); persp.aspect = 1.6; persp.updateProjectionMatrix();
  renderer.render(scene, persp); $('thumb3d').style.backgroundImage = `url(${canvas.toDataURL('image/jpeg', 0.85)})`;
  overlay.visible = keep[1]; tc.visible = keep[2]; resize();
}
window.addEventListener('hashchange', route); window.addEventListener('resize', resize); new ResizeObserver(resize).observe(stage);

await load();
rebuildSite(); rebuildModel(); refresh(); route();
document.body.classList.add('ready');
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { rebuildSite(); rebuildOverlay(); });
(function loop(t) {
  if (state.page === 'cover') {
    const r = R(), a = Math.sin(t / 11000) * 0.3 - 0.35, k = persp.aspect < 0.9 ? 1.1 : 1;
    persp.position.set(Math.sin(a) * r * 2.1 * k, r * 0.5 * k, Math.cos(a) * r * 2.1 * k); persp.up.set(0, 1, 0); persp.lookAt(persp.aspect < 0.9 ? 0 : r * 0.38, persp.aspect < 0.9 ? -r * 0.4 : 0.6, 0);
    renderer.render(scene, persp);
  } else if (state.page === 'studio') { controls.update(); renderer.render(scene, cam); }
  requestAnimationFrame(loop);
})(0);
