// יוזמה: ספריית האלמנטים. כל אלמנט נבנה מפרמטרים, במטרים, במידות אמת.
// צירים: X לאורך הטיילת, Y למעלה, Z לכיוון הצופה. הים בכיוון Z שלילי.
import * as THREE from 'three';

export const MATS = {
  corten: { name: 'קורטן', color: 0x8f4a2a, maq: 0x8f4a2a },
  concrete: { name: 'בטון', color: 0xc9c6bf, maq: 0xf3f1ec },
  stone: { name: 'אבן חול', color: 0xd9ccb3, maq: 0xf3f1ec },
  white: { name: 'לבן', color: 0xf3f1ec, maq: 0xf3f1ec },
  wood: { name: 'עץ', color: 0xa9825a, maq: 0xf3f1ec },
  green: { name: 'צמחייה', color: 0x86a07e, maq: 0xe6e8e1 },
  dark: { name: 'פחם', color: 0x3a3a3a, maq: 0x3a3a3a },
};

// מפרט פרמטר: [מפתח, תווית, ברירת מחדל, מינימום, מקסימום, צעד, יחידה]
export const TYPES = {
  frame: {
    name: 'מסגרת', mat: 'corten', note: 'מסגרת פלדה עם עמוד נטוי ולוח חיתוכי גלים. לפי תוכנית המיצב: 6 מ\' רוחב.',
    params: [['w', 'רוחב', 6, 1.5, 20, 0.05, 'מ\''], ['h', 'גובה', 2.8, 1.5, 8, 0.05, 'מ\''], ['d', 'עומק', 1.2, 0.2, 5, 0.05, 'מ\''],
      ['t', 'עובי לוח', 0.12, 0.04, 0.4, 0.01, 'מ\''], ['screen', 'רוחב לוח הגלים', 1.05, 0.3, 3, 0.05, 'מ\''],
      ['lean', 'נטיית העמוד', 0.25, 0, 1, 0.05, 'מ\''], ['slits', 'חיתוכי גלים', 5, 0, 9, 1, '']],
    stretch: { x: 'w', y: 'h', z: 'd' }, dims: p => [p.w, p.h, p.d],
  },
  bench: {
    name: 'ספסל בטון מסובב', mat: 'concrete', note: 'אריכא, בטון מסובב, מק"ט 1433. המידות נמדדו מתצלום, לא משרטוט יצרן.',
    params: [['len', 'אורך', 3, 0.3, 6, 0.05, 'מ\''], ['sec', 'חתך', 0.5, 0.3, 0.8, 0.01, 'מ\''], ['twist', 'סיבוב בקצה', 16, 0, 45, 0.5, '°'], ['twist0', 'סיבוב בהתחלה', 0, 0, 45, 0.5, '°'], ['straight', 'חלק ישר', 0.4, 0, 1, 0.05, 'יחס']],
    stretch: { x: 'len' }, dims: p => [p.len, p.sec, p.sec],
  },
  wall: {
    name: 'קיר', mat: 'stone', note: 'קיר או חומה נמוכה. נפח פשוט.',
    params: [['len', 'אורך', 3, 0.3, 40, 0.05, 'מ\''], ['h', 'גובה', 0.8, 0.1, 8, 0.05, 'מ\''], ['t', 'עובי', 0.5, 0.05, 3, 0.05, 'מ\'']],
    stretch: { x: 'len', y: 'h', z: 't' }, dims: p => [p.len, p.h, p.t],
  },
  box: {
    name: 'נפח', mat: 'white', note: 'תיבה חופשית. מתיחה משנה כל מידה.',
    params: [['w', 'רוחב', 1, 0.05, 40, 0.05, 'מ\''], ['h', 'גובה', 1, 0.05, 30, 0.05, 'מ\''], ['d', 'עומק', 1, 0.05, 40, 0.05, 'מ\'']],
    stretch: { x: 'w', y: 'h', z: 'd' }, dims: p => [p.w, p.h, p.d],
  },
  cyl: {
    name: 'עמוד', mat: 'white', note: 'גליל: עמוד, עמוד תאורה או בסיס.',
    params: [['r', 'רדיוס', 0.15, 0.03, 5, 0.01, 'מ\''], ['h', 'גובה', 3, 0.05, 30, 0.05, 'מ\'']],
    stretch: { x: 'r', y: 'h', z: 'r' }, dims: p => [p.r * 2, p.h, p.r * 2],
  },
  poly: {
    name: 'גוף משורטט', mat: 'white', hidden: true, note: 'מתאר ששורטט על המגרש ונמשך לגובה. משיכה על פאה צדדית מזיזה את הדופן.',
    params: [['h', 'גובה', 0.05, 0.02, 30, 0.05, 'מ\'']],
    stretch: { y: 'h' }, dims: p => { const xs = p.pts.map(q => q[0]), zs = p.pts.map(q => q[1]); return [Math.max(...xs) - Math.min(...xs), p.h, Math.max(...zs) - Math.min(...zs)]; },
  },
  solid: {
    name: 'חלק', mat: 'white', hidden: true, note: 'חלק שפורק מאלמנט אחר. נמתח, מוזז ונמחק לבד.',
    params: [['sx', 'מתיחה לרוחב', 1, 0.1, 10, 0.05, '×'], ['sy', 'מתיחה לגובה', 1, 0.1, 10, 0.05, '×'], ['sz', 'מתיחה לעומק', 1, 0.1, 10, 0.05, '×']],
    stretch: { x: 'sx', y: 'sy', z: 'sz' }, dims: p => [p.bw * p.sx, p.bh * p.sy, p.bd * p.sz],
  },
  pier: {
    name: 'עמוד נטוי', mat: 'corten', note: 'עמוד פלדה שנוטה לאורך. חלק מהמסגרת, או עצמאי.',
    params: [['w', 'רוחב', 0.45, 0.05, 5, 0.05, 'מ\''], ['h', 'גובה', 2.68, 0.2, 12, 0.05, 'מ\''], ['d', 'עומק', 1.2, 0.05, 8, 0.05, 'מ\''], ['lean', 'נטייה', 0.25, -2, 2, 0.05, 'מ\'']],
    stretch: { x: 'w', y: 'h', z: 'd' }, dims: p => [p.w + Math.abs(p.lean), p.h, p.d],
  },
  screen: {
    name: 'לוח חיתוכי גלים', mat: 'corten', note: 'לוח פלדה עם חיתוכי לייזר בצורת גלים.',
    params: [['w', 'רוחב', 1.05, 0.3, 8, 0.05, 'מ\''], ['h', 'גובה', 2.68, 0.6, 8, 0.05, 'מ\''], ['t', 'עובי', 0.12, 0.02, 0.5, 0.01, 'מ\''], ['slits', 'חיתוכים', 5, 0, 40, 1, '']],
    stretch: { x: 'w', y: 'h', z: 't' }, dims: p => [p.w, p.h, p.t],
  },
  figure: {
    name: 'דמות קנה מידה', mat: 'dark', note: 'דמות מופשטת בנפח מלא, במידות גוף ממוצעות. נותנת קנה מידה, לא דיוקן.',
    params: [['h', 'גובה', 1.75, 0.8, 2.1, 0.01, 'מ\''], ['pose', 'תנוחה', 'stand', [['stand', 'עומדת'], ['sit', 'יושבת'], ['guitar', 'יושבת עם גיטרה']]]],
    stretch: { y: 'h' }, dims: p => [0.52 * p.h / 1.75, (p.pose === 'stand' ? 1 : 0.745) * p.h, (p.pose === 'stand' ? 0.3 : 0.75) * p.h / 1.75],
  },
  tree: {
    name: 'עץ', mat: 'green', note: 'עץ מופשט: גזע וכתר.',
    params: [['h', 'גובה', 5, 1.5, 20, 0.1, 'מ\''], ['crown', 'קוטר הכתר', 3, 0.5, 12, 0.1, 'מ\'']],
    stretch: { y: 'h', x: 'crown', z: 'crown' }, dims: p => [p.crown, p.h, p.crown],
  },
  mstand: {
    name: 'עמוד תווים', mat: 'dark', note: 'עמוד תווים. דק: בקנה מידה קטן מ-1:50 לא יודפס.',
    params: [['h', 'גובה', 1.25, 0.8, 1.6, 0.05, 'מ\'']], stretch: { y: 'h' }, dims: p => [0.45, p.h + 0.15, 0.36],
  },
  mic: {
    name: 'מיקרופון', mat: 'dark', note: 'עמוד מיקרופון עם זרוע.',
    params: [['h', 'גובה', 1.45, 0.8, 1.9, 0.05, 'מ\'']], stretch: { y: 'h' }, dims: p => [0.55, p.h + 0.12, 0.36],
  },
};

export function defaults(type) {
  const p = {};
  TYPES[type].params.forEach(s => { p[s[0]] = s[2]; });
  return p;
}

// ---------- בוני גאומטריה ----------
const M = (geo, mat) => { const m = new THREE.Mesh(geo); m.userData.mat = mat; return m; };
function boxAt(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
function extrude(shapes, depth, z0) {
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 20 });
  g.translate(0, 0, z0); return g;
}

function pierGeo(w, h, d, lean) {                    // מקור: מרכז הבסיס
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2 + lean, h); sh.lineTo(-w / 2 + lean, h); sh.closePath();
  return extrude(sh, d, -d / 2);
}
function screenGeo(w, h, t, slits) {                   // לוח עם חיתוכי גלים. מקור: מרכז הבסיס
  const sh = new THREE.Shape(), x0 = -w / 2;
  sh.moveTo(x0, 0); sh.lineTo(x0 + w, 0); sh.lineTo(x0 + w, h); sh.lineTo(x0, h); sh.closePath();
  const m = 0.12, n = Math.max(0, Math.min(Math.round(slits), Math.floor((w - 2 * m) / 0.13)));
  const y0 = 0.3, y1 = h - 0.3, sw = 0.06, K = 28;
  for (let i = 0; i < n && y1 - y0 > 0.5; i++) {
    const cx = x0 + m + (i + 0.5) * (w - 2 * m) / n, L = [], R = [];
    for (let k = 0; k <= K; k++) {
      const u = k / K, y = y0 + (y1 - y0) * u, x = cx + (0.012 + 0.055 * u) * Math.sin(y * Math.PI * 2 / 0.9);
      L.push([x - sw / 2, y]); R.push([x + sw / 2, y]);
    }
    const hole = new THREE.Path(); hole.moveTo(...L[0]);
    L.slice(1).forEach(q => hole.lineTo(...q)); R.reverse().forEach(q => hole.lineTo(...q)); hole.closePath();
    sh.holes.push(hole);
  }
  return extrude(sh, t, -t / 2);
}
// חלקי המסגרת, כאלמנטים עצמאיים במערכת הצירים של המסגרת. משמש גם לבנייה וגם לפירוק.
export function frameParts(p) {
  const { w, h, d } = p, t = Math.min(p.t, h / 4, d / 2.2), s = Math.min(p.screen, w / 2.5), pw = Math.min(0.45, w / 5), x0 = -w / 2, H = h - t;
  const out = [
    { type: 'box', x: 0, y: H, z: 0, p: { w, h: t, d } },
    { type: 'pier', x: w / 2 - p.lean - pw / 2, y: 0, z: 0, p: { w: pw, h: H, d, lean: p.lean } },
    { type: 'screen', x: x0 + s / 2, y: 0, z: d / 2 - t / 2, p: { w: s, h: H, t, slits: p.slits } },
    { type: 'screen', x: x0 + s / 2, y: 0, z: -d / 2 + t / 2, p: { w: s, h: H, t, slits: p.slits } },
  ];
  if (d > 2.2 * t) out.push({ type: 'box', x: x0 + t / 2, y: 0, z: 0, p: { w: t, h: H, d: d - 2 * t } }, { type: 'box', x: x0 + s - t / 2, y: 0, z: 0, p: { w: t, h: H, d: d - 2 * t } });
  return out;
}
function partGeo(q) {
  if (q.type === 'box') return boxAt(q.p.w, q.p.h, q.p.d, 0, q.p.h / 2, 0);
  if (q.type === 'pier') return pierGeo(q.p.w, q.p.h, q.p.d, q.p.lean);
  return screenGeo(q.p.w, q.p.h, q.p.t, q.p.slits);
}
function buildFrame(p, mat) {
  return frameParts(p).map(q => { const g = partGeo(q); g.translate(q.x, q.y, q.z); return M(g, mat); });
}

// ספסל מסובב: חתך ריבועי שמסתובב סביב הקצה האחורי התחתון, בחלק השני של האורך.
function buildBench(p, mat) {
  const L = p.len, s = p.sec, N = 28, A = THREE.MathUtils.degToRad(p.twist), A0 = THREE.MathUtils.degToRad(p.twist0 || 0), st = p.straight ?? 0.4;
  const ring = i => {
    const u = i / N, x = -L / 2 + L * u, k = st >= 1 ? 0 : Math.max(0, (u - st) / (1 - st)), a = A0 + (A - A0) * k * k * (3 - 2 * k);
    return [[0, 0], [s, 0], [s, s], [0, s]].map(([z, y]) => new THREE.Vector3(x, z * Math.sin(a) + y * Math.cos(a), -s / 2 + z * Math.cos(a) - y * Math.sin(a)));
  };
  const v = [], tri = (a, b, c) => v.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  let prev = ring(0); const first = prev;
  for (let i = 1; i <= N; i++) {
    const cur = ring(i);
    for (let j = 0; j < 4; j++) { const j2 = (j + 1) % 4; tri(prev[j], cur[j], cur[j2]); tri(prev[j], cur[j2], prev[j2]); }
    prev = cur;
  }
  tri(first[0], first[1], first[2]); tri(first[0], first[2], first[3]);
  tri(prev[0], prev[2], prev[1]); tri(prev[0], prev[3], prev[2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  // מוודאים שהפאות פונות החוצה: נפח חתום חיובי
  let vol = 0; for (let i = 0; i < v.length; i += 9) vol += v[i] * (v[i + 4] * v[i + 8] - v[i + 5] * v[i + 7]) - v[i + 1] * (v[i + 3] * v[i + 8] - v[i + 5] * v[i + 6]) + v[i + 2] * (v[i + 3] * v[i + 7] - v[i + 4] * v[i + 6]);
  if (vol < 0) for (let i = 0; i < v.length; i += 9) for (let k = 0; k < 3; k++) { const a = g.attributes.position.array, t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
  g.computeVertexNormals();
  return [M(g, mat)];
}

// צינור מתחדד לאורך קו שבור: גפיים וצוואר. מחזיר גוף סגור.
function tube(pts, radii, seg = 12) {
  const P = pts.map(a => new THREE.Vector3(...a)), pos = [], idx = [], n = P.length;
  for (let i = 0; i < n; i++) {
    const dir = new THREE.Vector3().subVectors(P[Math.min(i + 1, n - 1)], P[Math.max(i - 1, 0)]).normalize();
    const ref = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(dir, ref).normalize(), v = new THREE.Vector3().crossVectors(dir, u);
    for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, q = P[i].clone().addScaledVector(u, Math.cos(a) * radii[i]).addScaledVector(v, Math.sin(a) * radii[i]); pos.push(q.x, q.y, q.z); }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  const c0 = pos.length / 3; pos.push(P[0].x, P[0].y, P[0].z, P[n - 1].x, P[n - 1].y, P[n - 1].z);
  for (let k = 0; k < seg; k++) { idx.push(c0, k, (k + 1) % seg); idx.push(c0 + 1, (n - 1) * seg + (k + 1) % seg, (n - 1) * seg + k); }
  return closed(pos, idx);
}
// גוף מחתכים אליפטיים אופקיים: [גובה, רדיוס לרוחב, רדיוס לעומק, הסטה לעומק]
function torso(sec, seg = 16) {
  const pos = [], idx = [], n = sec.length;
  sec.forEach(([y, rx, rz, z = 0]) => { for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2; pos.push(Math.cos(a) * rx, y, z + Math.sin(a) * rz); } });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  const c0 = pos.length / 3; pos.push(0, sec[0][0], sec[0][3] || 0, 0, sec[n - 1][0], sec[n - 1][3] || 0);
  for (let k = 0; k < seg; k++) { idx.push(c0, k, (k + 1) % seg); idx.push(c0 + 1, (n - 1) * seg + (k + 1) % seg, (n - 1) * seg + k); }
  return closed(pos, idx);
}
function closed(pos, idx) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  let vol = 0; const v = i => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  for (let i = 0; i < idx.length; i += 3) vol += v(idx[i]).dot(new THREE.Vector3().crossVectors(v(idx[i + 1]), v(idx[i + 2])));
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function ellipsoid(rx, ry, rz, x, y, z) { const g = new THREE.SphereGeometry(1, 18, 12); g.scale(rx, ry, rz); g.translate(x, y, z); return g; }

// דמות קנה מידה בנפח מלא. מידות גוף לגובה 1.75 מ', ומשם בקנה מידה. פונה לכיוון Z חיובי.
function buildFigure(p, mat) {
  const k = p.h / 1.75, G = [];
  if (p.pose === 'stand') {
    G.push(torso([[0.9, 0.165, 0.105], [1.0, 0.16, 0.11], [1.12, 0.135, 0.095], [1.3, 0.17, 0.11], [1.42, 0.19, 0.1], [1.48, 0.12, 0.075], [1.52, 0.055, 0.055]]));
    [-1, 1].forEach(sd => {
      G.push(tube([[sd * 0.085, 0.96, 0], [sd * 0.09, 0.52, 0.01], [sd * 0.095, 0.09, -0.01]], [0.085, 0.058, 0.042]));
      G.push(ellipsoid(0.048, 0.04, 0.12, sd * 0.095, 0.04, 0.04));
      G.push(tube([[sd * 0.205, 1.42, 0], [sd * 0.235, 1.12, -0.01], [sd * 0.23, 0.84, 0.04]], [0.05, 0.042, 0.034]));
    });
    G.push(tube([[0, 1.5, 0], [0, 1.58, 0.005]], [0.052, 0.048]), ellipsoid(0.088, 0.112, 0.1, 0, 1.655, 0.01));
  } else {
    const d = -0.44;                                                       // גובה המושב: 0.46 מ'
    G.push(torso([[0.9 + d, 0.17, 0.12], [1.0 + d, 0.16, 0.11], [1.12 + d, 0.135, 0.095], [1.3 + d, 0.17, 0.11, 0.015], [1.42 + d, 0.19, 0.1, 0.03], [1.48 + d, 0.12, 0.075, 0.035], [1.52 + d, 0.055, 0.055, 0.035]]));
    [-1, 1].forEach(sd => {
      G.push(tube([[sd * 0.09, 0.53, 0.02], [sd * 0.1, 0.53, 0.45], [sd * 0.1, 0.5, 0.47], [sd * 0.1, 0.09, 0.44]], [0.085, 0.062, 0.06, 0.042]));
      G.push(ellipsoid(0.048, 0.04, 0.12, sd * 0.1, 0.04, 0.5));
    });
    if (p.pose === 'guitar') {
      G.push(tube([[-0.205, 0.98, 0.03], [-0.3, 0.8, 0.12], [-0.42, 0.88, 0.27]], [0.05, 0.042, 0.034]));     // יד על הצוואר של הגיטרה
      G.push(tube([[0.205, 0.98, 0.03], [0.27, 0.76, 0.14], [0.12, 0.68, 0.25]], [0.05, 0.042, 0.034]));       // יד על המיתרים
    } else [-1, 1].forEach(sd => G.push(tube([[sd * 0.205, 0.98, 0.03], [sd * 0.23, 0.72, 0.08], [sd * 0.16, 0.6, 0.3]], [0.05, 0.042, 0.034])));
    G.push(tube([[0, 1.06, 0.035], [0, 1.14, 0.04]], [0.052, 0.048]), ellipsoid(0.088, 0.112, 0.1, 0, 1.215, 0.045));
  }
  const out = G.map(g => { g.scale(k, k, k); return M(g, mat); });
  if (p.pose === 'guitar') {
    const b = new THREE.Shape(); b.absellipse(0.07, 0, 0.13, 0.155, 0, Math.PI * 2); const b2 = new THREE.Shape(); b2.absellipse(-0.1, 0, 0.1, 0.12, 0, Math.PI * 2);
    const body = extrude([b, b2], 0.09, -0.045), neck = boxAt(0.52, 0.045, 0.03, -0.44, 0, 0);
    [body, neck].forEach(g => { g.rotateZ(-0.38); g.translate(0.1, 0.66, 0.24); g.scale(k, k, k); out.push(M(g, 'wood')); });
  }
  return out;
}

function buildTree(p, mat) {
  const r = p.crown / 2, trunkH = Math.max(0.3, p.h - r * 1.5);
  const trunk = new THREE.CylinderGeometry(0.09, 0.14, trunkH, 10); trunk.translate(0, trunkH / 2, 0);
  const crown = new THREE.IcosahedronGeometry(r, 1); crown.scale(1, 0.85, 1); crown.translate(0, p.h - r * 0.85, 0);
  const c = M(crown, mat); c.userData.edgeAngle = 1;
  return [M(trunk, 'white'), c];
}

function buildStand(p, mat, mic) {
  const out = [], r = 0.022;
  const base = new THREE.CylinderGeometry(0.18, 0.18, 0.025, 20); base.translate(0, 0.0125, 0); out.push(M(base, mat));
  const pole = new THREE.CylinderGeometry(r, r, p.h, 10); pole.translate(0, p.h / 2, 0); out.push(M(pole, mat));
  if (mic) {
    const boom = new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.55, 8); boom.rotateZ(Math.PI / 2 - 0.35); boom.translate(-0.2, p.h + 0.02, 0); out.push(M(boom, mat));
    const head = new THREE.CylinderGeometry(0.035, 0.03, 0.14, 10); head.rotateZ(Math.PI / 2 - 0.35); head.translate(-0.5, p.h + 0.12, 0); out.push(M(head, mat));
  } else {
    const desk = new THREE.BoxGeometry(0.45, 0.3, 0.02); desk.rotateX(-0.35); desk.translate(0, p.h, 0.02); out.push(M(desk, mat));
  }
  return out;
}

export function buildMeshes(el) {
  const p = el.p, mat = el.mat || TYPES[el.type].mat;
  switch (el.type) {
    case 'frame': return buildFrame(p, mat);
    case 'bench': return buildBench(p, mat);
    case 'wall': return [M(boxAt(p.len, p.h, p.t, 0, p.h / 2, 0), mat)];
    case 'box': return [M(boxAt(p.w, p.h, p.d, 0, p.h / 2, 0), mat)];
    case 'cyl': { const g = new THREE.CylinderGeometry(p.r, p.r, p.h, 32); g.translate(0, p.h / 2, 0); return [M(g, mat)]; }
    case 'figure': return buildFigure(p, mat);
    case 'poly': {
      const sh = new THREE.Shape(); p.pts.forEach((q, i) => i ? sh.lineTo(q[0], -q[1]) : sh.moveTo(q[0], -q[1])); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: p.h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); const m = M(g, mat); m.userData.edgeAngle = 1; return [m];
    }
    case 'solid': {
      const src = buildMeshes({ type: p.src.type, p: p.src.p, mat })[p.i]; if (!src) return [];
      const g = src.geometry; g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3());
      g.translate(-c.x, -b.min.y, -c.z); g.scale(p.sx, p.sy, p.sz); const m = M(g, mat); m.userData.edgeAngle = src.userData.edgeAngle; return [m];
    }
    case 'pier': return [M(pierGeo(p.w, p.h, p.d, p.lean), mat)];
    case 'screen': return [M(screenGeo(p.w, p.h, p.t, p.slits), mat)];
    case 'tree': return buildTree(p, mat);
    case 'mstand': return buildStand(p, mat, false);
    case 'mic': return buildStand(p, mat, true);
  }
  return [];
}

// ---------- השמש (נוסחת NOAA מקוצרת), אשדוד ----------
export const LAT = 31.80, LON = 34.65, rad = Math.PI / 180;
export const SEASONS = [
  { day: 172, name: 'קיץ', date: '21 ביוני', tz: 3 },
  { day: 80, name: 'אביב וסתיו', date: '21 במרץ', tz: 2 },
  { day: 355, name: 'חורף', date: '21 בדצמבר', tz: 2 },
];
export function sunAt(day, hourLocal, tz) {
  const g = (2 * Math.PI / 365) * (day - 1 + (hourLocal - 12) / 24);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = ((hourLocal * 60 + eq + 4 * LON - 60 * tz) / 4 - 180) * rad, lat = LAT * rad;
  const alt = Math.asin(Math.max(-1, Math.min(1, Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha))));
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) / rad + 180;
  return { alt: alt / rad, az: (az + 360) % 360 };
}
export function sunsetHour(day, tz) {
  let lo = 12, hi = 21;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (sunAt(day, m, tz).alt > -0.83) lo = m; else hi = m; }
  return lo;
}
export const rel = (az, bearing) => ((az - bearing + 540) % 360) - 180;
export const inFrame = (s, bearing) => s.alt > 0 && s.alt < 16 && Math.abs(rel(s.az, bearing)) < 30;
export function frameWindow(day, tz, bearing) {
  let first = null, last = null;
  for (let h = 12; h <= 21; h += 1 / 60) if (inFrame(sunAt(day, h, tz), bearing)) { if (first === null) first = h; last = h; }
  return first === null ? null : { from: first, to: last, minutes: Math.round((last - first) * 60) };
}
export const hhmm = h => { const m = Math.round(h * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

// ---------- פרויקט הפיילוט ----------
export function pilot() {
  const e = (type, x, z, rot, p = {}, extra = {}) => ({ id: type + '-' + Math.random().toString(36).slice(2, 7), type, x, z, y: 0, rot, mat: TYPES[type].mat, p: { ...defaults(type), ...p }, ...extra });
  return {
    id: 'p:pilot-musicians', pilot: true, v: 2, name: 'פתח הנגנים, טיילת משה דיין', scale: 50, site: { w: 9, d: 4.4 }, bearing: 290,
    notes: '', conds: true,
    els: [
      e('frame', 0, -0.6, 0), e('bench', -0.1, -0.4, 0),
      e('wall', -3.75, -0.6, 0, { len: 1.5, h: 0.8, t: 0.6 }), e('wall', 3.75, -0.6, 0, { len: 1.5, h: 0.8, t: 0.6 }),
      e('figure', -0.75, -0.32, 0, { pose: 'guitar' }), e('mstand', -0.1, 0.4, 0), e('mic', -0.35, 0.3, 0),
      e('figure', -1.9, 1.1, 0), e('figure', 1.8, 1.2, 0), e('figure', 2.2, 1.25, 0, { h: 1.15 }),
    ],
  };
}

// ---------- פירוק: כל אלמנט מתפרק לחלקיו, ואלמנט פשוט נחתך לשניים ----------
// מחזיר חלקים במערכת הצירים של האלמנט, או null כשאין מה לפרק.
export function partsOf(el) {
  const p = el.p;
  switch (el.type) {
    case 'frame': return frameParts(p);
    case 'wall': return [-1, 1].map(s => ({ type: 'wall', x: s * p.len / 4, y: 0, z: 0, p: { ...p, len: p.len / 2 } }));
    case 'box': return p.w >= p.d
      ? [-1, 1].map(s => ({ type: 'box', x: s * p.w / 4, y: 0, z: 0, p: { ...p, w: p.w / 2 } }))
      : [-1, 1].map(s => ({ type: 'box', x: 0, y: 0, z: s * p.d / 4, p: { ...p, d: p.d / 2 } }));
    case 'cyl': return [0, 1].map(i => ({ type: 'cyl', x: 0, y: i * p.h / 2, z: 0, p: { ...p, h: p.h / 2 } }));
    case 'pier': return [0, 1].map(i => ({ type: 'pier', x: i * p.lean / 2, y: i * p.h / 2, z: 0, p: { ...p, h: p.h / 2, lean: p.lean / 2 } }));
    case 'screen': return [-1, 1].map(s => ({ type: 'screen', x: s * p.w / 4, y: 0, z: 0, p: { ...p, w: p.w / 2, slits: s < 0 ? Math.ceil(p.slits / 2) : Math.floor(p.slits / 2) } }));
    case 'bench': {
      const st = p.straight ?? 0.4, a0 = p.twist0 || 0;
      if (st > 0.02 && st < 0.98 && !a0) return [
        { type: 'box', mat: el.mat, x: -p.len / 2 + st * p.len / 2, y: 0, z: 0, p: { w: st * p.len, h: p.sec, d: p.sec } },
        { type: 'bench', x: -p.len / 2 + st * p.len + (1 - st) * p.len / 2, y: 0, z: 0, p: { ...p, len: (1 - st) * p.len, straight: 0 } }];
      const mid = st >= 0.5 ? a0 : a0 + (p.twist - a0) * (k => k * k * (3 - 2 * k))((0.5 - st) / (1 - st));
      return [
        { type: 'bench', x: -p.len / 4, y: 0, z: 0, p: { ...p, len: p.len / 2, twist: mid, straight: Math.min(1, st * 2) } },
        { type: 'bench', x: p.len / 4, y: 0, z: 0, p: { ...p, len: p.len / 2, twist0: mid, straight: Math.max(0, st * 2 - 1) } }];
    }
    case 'solid': case 'poly': return null;
    default: return buildMeshes(el).map((m, i) => {       // דמות, עץ, עמוד תווים, מיקרופון: כל גוף הופך לחלק
      m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
      return { type: 'solid', mat: m.userData.mat, x: c.x, y: b.min.y, z: c.z, p: { src: { type: el.type, p: { ...p } }, i, bw: sz.x, bh: sz.y, bd: sz.z, sx: 1, sy: 1, sz: 1 } };
    });
  }
}
