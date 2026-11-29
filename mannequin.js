// 3D-манекен «Качалки»: показывает, как правильно делать упражнение.
// Фигура собрана из простых объёмных форм (как деревянный манекен художника),
// движения заданы углами суставов в ключевых позах — между ними плавный переход.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Object3D, Mesh, MeshStandardMaterial, MeshBasicMaterial,
  CapsuleGeometry, SphereGeometry, BoxGeometry, CylinderGeometry, PlaneGeometry, HemisphereLight, DirectionalLight,
  Color, Vector3, Quaternion, Euler, CanvasTexture, SRGBColorSpace, Box3, GLTFLoader, skeletonClone,
} from './vendor/three-lite.js';

const D2R = Math.PI / 180;

/* ---------- Размеры тела (в метрах) ---------- */
const B = {
  hipY: 0.94, spine: 0.2, chest: 0.24, neck: 0.07, headR: 0.105,
  shX: 0.18, shY: 0.2, upArm: 0.29, foreArm: 0.26,
  hipX: 0.09, thigh: 0.44, shin: 0.43, ankle: 0.075,
};

/* ---------- Сборка скелета ---------- */
function buildBody(mats, D = B) {
  const J = {};      // суставы
  const M = [];      // точки касания: { obj, r, g: группа }
  const part = {};   // меши по частям тела — для подсветки
  const add = (parent, name, x = 0, y = 0, z = 0) => {
    const g = new Group(); g.position.set(x, y, z); g.rotation.order = 'ZXY'; parent.add(g); J[name] = g; return g;
  };
  const mesh = (parent, geo, partName, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new Mesh(geo, mats.body); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m);
    (part[partName] ||= []).push(m); return m;
  };
  const mark = (parent, g, r, x = 0, y = 0, z = 0) => { const o = new Object3D(); o.position.set(x, y, z); parent.add(o); M.push({ obj: o, r, g }); return o; };
  const sphere = new SphereGeometry(1, 28, 18);
  const cap = (r, len) => new CapsuleGeometry(r, len, 8, 18);

  const root = new Group(); root.rotation.order = 'YXZ';
  const pelvis = add(root, 'pelvis');
  mesh(pelvis, sphere, 'glutes', 0, -0.01, -0.005, 0.165, 0.1, 0.105);
  mark(pelvis, 'back', 0.02, 0, -0.01, -0.1); mark(pelvis, 'front', 0.02, 0, -0.02, 0.1);
  mark(pelvis, 'side', 0.02, 0.16, -0.01, 0); mark(pelvis, 'side', 0.02, -0.16, -0.01, 0);
  mark(pelvis, 'seat', 0.0, 0.07, -0.09, -0.04); mark(pelvis, 'seat', 0.0, -0.07, -0.09, -0.04);

  const spine = add(pelvis, 'spine', 0, D.spineOff ?? 0.05, 0);
  mesh(spine, sphere, 'core', 0, 0.09, 0, 0.14, 0.12, 0.095);
  mark(spine, 'back', 0.02, 0, 0.09, -0.095); mark(spine, 'front', 0.02, 0, 0.08, 0.095);
  const chest = add(spine, 'chest', 0, D.spine, 0);
  mesh(chest, sphere, 'chest', 0, 0.11, 0, 0.19, 0.17, 0.115);
  mark(chest, 'back', 0.02, 0, 0.13, -0.115); mark(chest, 'front', 0.02, 0, 0.1, 0.115);
  mark(chest, 'side', 0.02, 0.19, 0.12, 0); mark(chest, 'side', 0.02, -0.19, 0.12, 0);
  const neck = add(chest, 'neck', 0, D.chest, 0);
  mesh(neck, cap(0.045, 0.05), 'head', 0, 0.04, 0);
  const head = add(neck, 'head', 0, D.neck, 0);
  mesh(head, sphere, 'head', 0, D.headR, 0.01, 0.092, D.headR * 1.08, 0.1);
  mark(head, 'head', D.headR, 0, D.headR, 0.01);

  for (const s of ['L', 'R']) {
    const sx = s === 'L' ? 1 : -1;
    const sh = add(chest, 'sh' + s, sx * D.shX, D.shY, 0);
    mesh(sh, sphere, 'shoulders', 0, 0, 0, 0.058, 0.058, 0.058);
    mesh(sh, cap(0.046, D.upArm - 0.07), 'arms', 0, -D.upArm / 2, 0);
    const el = add(sh, 'el' + s, 0, -D.upArm, 0);
    mark(el, 'elbows', 0.045, 0, 0, 0);
    mesh(el, cap(0.038, D.foreArm - 0.06), 'arms', 0, -D.foreArm / 2, 0);
    const hand = add(el, 'hand' + s, 0, -D.foreArm, 0);
    mesh(hand, sphere, 'arms', 0, -0.05, 0, 0.032, 0.06, 0.045);
    mark(hand, 'hands', 0.035, 0, -0.05, 0);
    mark(el, 'forearms', 0.04, 0, -D.foreArm * 0.55, 0);

    const hip = add(pelvis, 'hip' + s, sx * D.hipX, D.hipOff ?? -0.04, 0);
    mesh(hip, cap(0.07, D.thigh - 0.1), 'legs', 0, -D.thigh / 2, 0);
    const kn = add(hip, 'kn' + s, 0, -D.thigh, 0);
    mark(kn, 'knees', 0.055, 0, -0.01, 0.03);
    mesh(kn, cap(0.052, D.shin - 0.08), 'legs', 0, -D.shin / 2, 0);
    const an = add(kn, 'an' + s, 0, -D.shin, 0);
    mesh(an, cap(0.04, 0.15), 'legs', 0, -D.ankle + 0.035, 0.06, 1, 1, 1).rotation.x = Math.PI / 2;
    mark(an, 'feet', 0.0, 0, -D.ankle, -0.04); mark(an, 'feet', 0.0, 0, -D.ankle, 0.16);
    mark(an, 'toes', 0.0, 0, -D.ankle + 0.01, 0.17);
  }
  return { root, J, M, part };
}

/* ---------- Позы ----------
   Углы в градусах. Корпус: rx — наклон вперёд (90 — лёжа лицом вниз, −90 — на спине), ry — поворот, rz — набок.
   sp — наклон позвоночника вперёд, sps — вбок, spt — скручивание, nk — голова вниз.
   sh: [вперёд/вверх, в сторону, вращение], el — сгибание локтя, hip: [вперёд, в сторону, вращение],
   kn — сгибание колена, an — носок вниз. Суффиксы L/R — левая/правая, без суффикса — обе. */
const NEUTRAL = { rx: 0, ry: 0, rz: 0, sp: 0, sps: 0, spt: 0, pt: 0, nk: 0,
  shL: [0, 7, 0], shR: [0, 7, 0], elL: 8, elR: 8, hipL: [0, 2, 0], hipR: [0, 2, 0], knL: 0, knR: 0, anL: 0, anR: 0 };
function P(o) {
  const p = JSON.parse(JSON.stringify(NEUTRAL));
  for (const [k, v] of Object.entries(o)) {
    if (['sh', 'el', 'hip', 'kn', 'an'].includes(k)) { p[k + 'L'] = JSON.parse(JSON.stringify(v)); p[k + 'R'] = JSON.parse(JSON.stringify(v)); }
    else p[k] = v;
  }
  return p;
}
const W = (o, more) => P({ ...o, ...more });
// зеркальная поза (левое ↔ правое)
function mirror(p) {
  const q = JSON.parse(JSON.stringify(p));
  for (const k of ['sh', 'el', 'hip', 'kn', 'an']) { q[k + 'L'] = p[k + 'R']; q[k + 'R'] = p[k + 'L']; }
  q.sps = -p.sps; q.spt = -p.spt; q.ry = -p.ry; q.rz = -p.rz;
  return q;
}
const HANDS_ON_HIPS = { sh: [-12, 42, 0], el: 105 };

/* ---------- Упражнения ----------
   keys — ключевые позы; loop: 'pp' — туда-обратно, 'cy' — по кругу; dur — секунд на цикл;
   anchor — что стоит на месте (feet / footL / hands / null); view — угол камеры (0 — спереди, 90 — сбоку);
   flat — ставить стопы ровно на пол; hl — какие мышцы подсветить; props — предметы. */
const STAND = P({});
const A = {
  march: { view: 30, dur: 1.4, loop: 'cy', flat: 'stand', hl: ['legs'],
    keys: [W({ hipL: [70, 2, 0], knL: 85, shR: [45, 7, 0], elR: 70, shL: [-25, 7, 0], elL: 30 }), STAND, mirror(W({ hipL: [70, 2, 0], knL: 85, shR: [45, 7, 0], elR: 70, shL: [-25, 7, 0], elL: 30 })), STAND] },
  armcircle: { view: 15, dur: 2, loop: 'cy', flat: 'all', hl: ['shoulders'],
    keys: [P({ sh: [25, 88, 0], el: 5 }), P({ sh: [0, 106, 0], el: 5 }), P({ sh: [-25, 88, 0], el: 5 }), P({ sh: [0, 70, 0], el: 5 })] },
  hiphinge: { view: 75, dur: 2.6, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['glutes', 'legs'],
    keys: [P({ ...HANDS_ON_HIPS }), P({ ...HANDS_ON_HIPS, rx: 60, hip: [60, 2, 0], kn: 15, nk: -15 })] },
  squat: { view: 65, dur: 2.4, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['legs', 'glutes'],
    keys: [P({ hip: [0, 6, 0], sh: [10, 7, 0] }), P({ rx: 42, hip: [125, 10, 0], kn: 112, sh: [128, 7, 0], el: 5, nk: -30 })] },
  sumo: { view: 20, dur: 2.4, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['legs', 'glutes'],
    keys: [P({ hip: [0, 22, 30], sh: [30, 10, 0], el: 100 }), P({ rx: 20, hip: [85, 40, 35], kn: 95, sh: [55, 10, 0], el: 100, nk: -15 })] },
  goblet: { view: 60, dur: 2.4, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['legs', 'glutes'], props: ['goblet'],
    keys: [P({ hip: [0, 8, 0], sh: [25, -12, 0], el: 135 }), P({ rx: 35, hip: [120, 14, 0], kn: 112, sh: [62, -12, 0], el: 135, nk: -25 })] },
  lunge: { view: 85, dur: 2.6, loop: 'pp', anchor: 'footL', flat: 'L', hl: ['legs', 'glutes'],
    keys: [P({ ...HANDS_ON_HIPS }), W(HANDS_ON_HIPS, { hipL: [85, 3, 0], knL: 92, hipR: [-22, 3, 0], knR: 98, anR: -45 })] },
  splitsquat: { view: 85, dur: 2.4, loop: 'pp', anchor: 'footL', flat: 'L', hl: ['legs', 'glutes'],
    keys: [W(HANDS_ON_HIPS, { hipL: [30, 3, 0], knL: 5, hipR: [-28, 3, 0], knR: 10, anR: -50 }), W(HANDS_ON_HIPS, { hipL: [85, 3, 0], knL: 90, hipR: [-12, 3, 0], knR: 100, anR: -60 })] },
  calf: { view: 75, dur: 1.8, loop: 'pp', anchor: 'toes', hl: ['legs'],
    keys: [P({ an: 0 }), P({ an: 38 })], flat: 'all0' },
  wallsit: { view: 80, dur: 3, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['legs'], props: ['wall-back'],
    keys: [P({ hip: [88, 6, 0], kn: 90, sh: [0, 7, 0], el: 10 }), P({ hip: [88, 6, 0], kn: 90, sh: [3, 9, 0], el: 12 })] },
  bridge: { view: 85, dur: 2.4, loop: 'pp', flat: 'all', hl: ['glutes'], props: ['mat'],
    keys: [P({ rx: -90, hip: [45, 5, 0], kn: 95, nk: 12, sh: [0, 14, 0], el: 0, solve: { j: 'kn', a: 'feet', b: 'back', lo: 40, hi: 170 } }),
      P({ rx: -110, hip: [8, 5, 0], kn: 100, nk: 38, sh: [0, 14, 0], el: 0, solve: { j: 'kn', a: 'feet', b: 'back', lo: 40, hi: 170 } })] },
  wallpush: { view: 80, dur: 2.2, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['chest', 'arms'], props: ['wall-front'],
    keys: [P({ rx: 18, sh: [100, 14, 0], el: 0, an: -18 }), P({ rx: 28, sh: [70, 30, 0], el: 100, an: -28 })] },
  kneepush: { view: 80, dur: 2.2, loop: 'pp', anchor: 'hands', hl: ['chest', 'arms'], props: ['mat'],
    keys: [P({ rx: 60, armV: 0, sh: [60, 8, 0], el: 0, hip: [-5, 4, 0], kn: 80, an: 30, nk: -12, solve: { j: 'rx', a: 'hands', b: 'knees', lo: 30, hi: 89 } }),
      P({ rx: 80, sh: [8, 38, 0], el: 92, hip: [-5, 4, 0], kn: 80, an: 30, nk: -12, solve: { j: 'rx', a: 'hands', b: 'knees', lo: 50, hi: 105 } })] },
  pushup: { view: 80, dur: 2.2, loop: 'pp', anchor: 'hands', hl: ['chest', 'arms'], props: ['mat'],
    keys: [P({ rx: 72, armV: 0, sh: [72, 8, 0], el: 0, an: 55, nk: -12, solve: { j: 'rx', a: 'hands', b: 'toes', lo: 40, hi: 89 } }),
      P({ rx: 86, sh: [8, 38, 0], el: 92, an: 62, nk: -12, solve: { j: 'rx', a: 'hands', b: 'toes', lo: 60, hi: 100 } })] },
  plank: { view: 80, dur: 3, loop: 'pp', hl: ['core'], props: ['mat'],
    keys: [P({ rx: 80, armV: 0, sh: [80, 8, 0], el: 90, an: 62, nk: -10, solve: { j: 'rx', a: 'forearms', b: 'toes', lo: 55, hi: 95 } }),
      P({ rx: 80, armV: 2, sh: [80, 8, 0], el: 92, an: 62, nk: -6, solve: { j: 'rx', a: 'forearms', b: 'toes', lo: 55, hi: 95 } })] },
  sideplank: { view: 5, dur: 3, loop: 'pp', hl: ['core'], props: ['mat'],
    keys: [P({ rz: 72, hipL: [-5, 0, 0], hipR: [-5, 0, 0], knL: 85, knR: 85, shR: [0, -80, 90], elR: 90, shL: [0, 15, 0], elL: 70, solve: { j: 'shR.1', a: 'forearms', b: 'knees', lo: -120, hi: -30 } }),
      P({ rz: 80, hipL: [-5, 0, 0], hipR: [-5, 0, 0], knL: 85, knR: 85, shR: [0, -86, 90], elR: 90, shL: [0, 15, 0], elL: 70, solve: { j: 'shR.1', a: 'forearms', b: 'knees', lo: -120, hi: -30 } })] },
  climber: { view: 80, dur: 1.8, loop: 'cy', anchor: 'hands', hl: ['core', 'legs'], props: ['mat'],
    keys: [P({ rx: 72, armV: 0, sh: [72, 8, 0], el: 0, an: 55, hipL: [95, 4, 0], knL: 115, solve: { j: 'rx', a: 'hands', b: 'toes', lo: 40, hi: 89 } }),
      P({ rx: 72, armV: 0, sh: [72, 8, 0], el: 0, an: 55, solve: { j: 'rx', a: 'hands', b: 'toes', lo: 40, hi: 89 } }),
      P({ rx: 72, armV: 0, sh: [72, 8, 0], el: 0, an: 55, hipR: [95, 4, 0], knR: 115, solve: { j: 'rx', a: 'hands', b: 'toes', lo: 40, hi: 89 } }),
      P({ rx: 72, armV: 0, sh: [72, 8, 0], el: 0, an: 55, solve: { j: 'rx', a: 'hands', b: 'toes', lo: 40, hi: 89 } })] },
  highknee: { view: 30, dur: 1, loop: 'cy', flat: 'stand', hl: ['legs'],
    keys: [W({ hipL: [95, 2, 0], knL: 100, shR: [60, 7, 0], elR: 85, shL: [-30, 7, 0], elL: 60 }), STAND, mirror(W({ hipL: [95, 2, 0], knL: 100, shR: [60, 7, 0], elR: 85, shL: [-30, 7, 0], elL: 60 })), STAND] },
  sidestep: { view: 10, dur: 1.6, loop: 'cy', flat: 'all', hl: ['legs', 'shoulders'],
    keys: [P({}), P({ hipL: [0, 22, 0], sh: [0, 150, 0], el: 10 }), P({}), P({ hipR: [0, 22, 0], sh: [0, 150, 0], el: 10 })] },
  stepburpee: { view: 80, dur: 4, loop: 'pp', flat: 'stand', hl: ['legs', 'core'], props: ['mat'], anchor: 'hands', anchorFrom: 1,
    keys: [P({ rx: 50, hip: [128, 10, 0], kn: 120, sh: [62, 8, 0], el: 0, nk: -20, solve: { j: 'kn', a: 'hands', b: 'feet', lo: 60, hi: 160 } }),
      P({ rx: 72, armV: 0, sh: [72, 8, 0], el: 0, an: 55, nk: -12, solve: { j: 'rx', a: 'hands', b: 'toes', lo: 40, hi: 89 } })] },
  crunch: { view: 85, dur: 2.2, loop: 'pp', flat: 'all', hl: ['core'], props: ['mat'],
    keys: [P({ rx: -90, hip: [65, 5, 0], kn: 110, sh: [150, 40, 0], el: 140 }), P({ rx: -90, sp: 28, nk: 15, hip: [65, 5, 0], kn: 110, sh: [150, 40, 0], el: 140 })] },
  superman: { view: 80, dur: 2.4, loop: 'pp', hl: ['back'], props: ['mat'],
    keys: [P({ rx: 90, sh: [170, 12, 0], el: 5, an: 70 }), P({ rx: 90, sp: -16, nk: -10, sh: [180, 12, 0], el: 5, hip: [-16, 3, 0], an: 70 })] },
  birddog: { view: 60, dur: 3, loop: 'pp', hl: ['back', 'core'], props: ['mat'],
    keys: [P({ rx: 90, sh: [90, 6, 0], el: 0, hip: [90, 4, 0], kn: 90, an: 55, nk: -5 }),
      P({ rx: 90, shL: [90, 6, 0], elL: 0, shR: [175, 6, 0], elR: 0, hipR: [90, 4, 0], knR: 90, hipL: [0, 4, 0], knL: 0, an: 55, anL: 30, nk: -5 })] },
  dbfloor: { view: 70, dur: 2.4, loop: 'pp', flat: 'all', hl: ['chest', 'arms'], props: ['mat', 'db'],
    keys: [P({ rx: -90, hip: [65, 5, 0], kn: 110, sh: [90, 12, 0], el: 0 }), P({ rx: -90, hip: [65, 5, 0], kn: 110, sh: [10, 62, 0], el: 92 })] },
  dbrow: { view: 70, dur: 2.4, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['back', 'arms'], props: ['db-r', 'bench'],
    keys: [P({ rx: 75, hipL: [65, 4, 0], hipR: [70, 4, 0], knL: 25, knR: 20, shL: [92, 8, 0], elL: 0, shR: [80, 8, 0], elR: 0, nk: -20 }),
      P({ rx: 75, hipL: [65, 4, 0], hipR: [70, 4, 0], knL: 25, knR: 20, shL: [92, 8, 0], elL: 0, shR: [20, 8, 0], elR: 95, nk: -20 })] },
  dbpress: { view: 20, dur: 2.4, loop: 'pp', flat: 'all', anchor: 'feet', hl: ['shoulders', 'arms'], props: ['db'],
    keys: [P({ sh: [0, 82, 0], el: 140, hip: [0, 5, 0] }), P({ sh: [0, 168, 0], el: 12, hip: [0, 5, 0] })] },
  rdl: { view: 75, dur: 2.8, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['legs', 'glutes', 'back'], props: ['db'],
    keys: [P({ sh: [6, 4, 0], el: 0, kn: 8 }), P({ rx: 70, hip: [70, 4, 0], kn: 18, sh: [70, 4, 0], el: 0, nk: -15 })] },
  curl: { view: 50, dur: 2, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['arms'], props: ['db'],
    keys: [P({ sh: [2, 8, 0], el: 6 }), P({ sh: [12, 8, 0], el: 135 })] },
  lateral: { view: 10, dur: 2.2, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['shoulders'], props: ['db'],
    keys: [P({ sh: [5, 10, 0], el: 12 }), P({ sh: [5, 85, 0], el: 15 })] },
  chairdip: { view: 75, dur: 2.4, loop: 'pp', anchor: 'hands', anchor3: true, hl: ['arms', 'chest'], props: ['chair'],
    keys: [P({ rx: 0, hip: [85, 6, 0], kn: 85, sh: [-28, 14, 0], el: 0 }), P({ rx: 4, hip: [95, 6, 0], kn: 70, sh: [-62, 14, 0], el: 95, solve: { j: 'kn', a: 'feet', b: 'floor', lo: 20, hi: 120 } })], flat: 'all' },
  torsotwist: { view: 10, dur: 3, loop: 'cy', anchor: 'feet', flat: 'all', hl: ['core'],
    keys: [P({ sh: [25, 72, 0], el: 95 }), P({ sh: [25, 72, 0], el: 95, spt: 45 }), P({ sh: [25, 72, 0], el: 95 }), P({ sh: [25, 72, 0], el: 95, spt: -45 })] },
  sidebend: { view: 5, dur: 3.2, loop: 'cy', anchor: 'feet', flat: 'all', hl: ['core'],
    keys: [P({ shR: [-12, 42, 0], elR: 105, shL: [0, 165, 0], elL: 10 }), P({ shR: [-12, 42, 0], elR: 105, shL: [0, 172, 0], elL: 10, sps: -26 }),
      P({ shL: [-12, 42, 0], elL: 105, shR: [0, 165, 0], elR: 10 }), P({ shL: [-12, 42, 0], elL: 105, shR: [0, 172, 0], elR: 10, sps: 26 })] },
  reach: { view: 30, dur: 3, loop: 'pp', anchor: 'toes', hl: ['shoulders'],
    keys: [P({ sh: [0, 7, 0] }), P({ sh: [176, 12, 0], el: 0, an: 30 })] },
  balance: { view: 30, dur: 3.2, loop: 'pp', anchor: 'footR', flat: 'R', hl: ['legs', 'core'],
    keys: [P({ sh: [0, 30, 0], el: 5 }), P({ hipL: [85, 2, 0], knL: 90, sh: [0, 85, 0], el: 5 })] },
  hammer: { view: 50, dur: 2, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['arms'], props: ['db'],
    keys: [P({ sh: [2, 6, 0], el: 6 }), P({ sh: [10, 6, 0], el: 128 })] },
  triceps: { view: 70, dur: 2.4, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['arms'], props: ['db'],
    keys: [P({ sh: [168, 14, 0], el: 10 }), P({ sh: [168, 14, 0], el: 135 })] },
  dblunge: { view: 85, dur: 2.6, loop: 'pp', anchor: 'footL', flat: 'L', hl: ['legs', 'glutes'], props: ['db'],
    keys: [P({ sh: [0, 8, 0], el: 5 }), P({ sh: [0, 8, 0], el: 5, hipL: [85, 3, 0], knL: 92, hipR: [-22, 3, 0], knR: 98, anR: -45 })] },
  dbfly: { view: 15, pitch: 32, dur: 2.6, loop: 'pp', flat: 'all', hl: ['chest'], props: ['mat', 'db'],
    keys: [P({ rx: -90, hip: [65, 5, 0], kn: 110, sh: [90, 8, 0], el: 12 }), P({ rx: -90, hip: [65, 5, 0], kn: 110, sh: [12, 78, 0], el: 22 })] },
  catcow: { view: 80, dur: 3.2, loop: 'pp', hl: ['back'], props: ['mat'],
    keys: [P({ rx: 90, sp: -14, nk: -25, sh: [90, 6, 0], el: 0, hip: [90, 4, 0], kn: 90, an: 55 }), P({ rx: 90, sp: 22, nk: 30, sh: [90, 6, 0], el: 0, hip: [90, 4, 0], kn: 90, an: 55 })] },
  child: { view: 80, dur: 3.2, loop: 'pp', hl: ['back'], props: ['mat'],
    keys: [P({ rx: 92, nk: 15, sh: [172, 10, 0], el: 0, hip: [172, 8, 0], kn: 158, an: 70 }),
      P({ rx: 93, nk: 16, sh: [176, 10, 0], el: 0, hip: [174, 8, 0], kn: 158, an: 70 })] },
  hamstr: { view: 80, dur: 3.2, loop: 'pp', hl: ['legs'], props: ['mat'],
    keys: [P({ rx: -2, hip: [88, 4, 0], kn: 0, an: -12, sh: [40, 10, 0], el: 15 }),
      P({ rx: 32, sp: 14, nk: 10, hip: [120, 4, 0], kn: 0, an: -12, sh: [112, 10, 0], el: 5 })] },
  chest: { view: -55, dur: 3.2, loop: 'pp', anchor: 'feet', flat: 'all', hl: ['chest'], props: ['wall-side'],
    keys: [P({ shL: [0, 90, 0], elL: 90, ry: 0 }), P({ shL: [-15, 90, 0], elL: 90, spt: -25 })] },
  quad: { view: 80, dur: 3.2, loop: 'pp', anchor: 'footR', flat: 'R', hl: ['legs'],
    keys: [P({ hipL: [0, 2, 0], knL: 130, shL: [-35, 15, 0], elL: 10, shR: [70, 10, 0], elR: 0 }), P({ hipL: [-12, 2, 0], knL: 148, shL: [-45, 15, 0], elL: 15, shR: [70, 10, 0], elR: 0 })] },
  twist: { view: 70, pitch: 40, dur: 3.2, loop: 'pp', flat: 'all', hl: ['back'], props: ['mat'],
    keys: [P({ rx: -90, hip: [70, 5, 0], kn: 100, sh: [0, 80, 0], el: 0, pt: 0 }), P({ rx: -90, hip: [70, 5, 0], kn: 100, sh: [0, 80, 0], el: 0, pt: 65, nk: 0 })] },
};

/* ---------- Применение позы ---------- */
const JOINT_KEYS = ['shL', 'shR', 'hipL', 'hipR'];
function applyPose(rig, p) {
  const { J, root } = rig;
  root.rotation.set(p.rx * D2R, p.ry * D2R, p.rz * D2R);
  // pt — поворот таза (ноги поворачиваются, грудь остаётся на месте)
  J.pelvis.rotation.set(0, p.pt * D2R, 0);
  J.spine.rotation.set(p.sp * 0.5 * D2R, (p.spt - p.pt) * 0.5 * D2R, -p.sps * 0.5 * D2R);
  J.chest.rotation.set(p.sp * 0.5 * D2R, (p.spt - p.pt) * 0.5 * D2R, -p.sps * 0.5 * D2R);
  J.neck.rotation.set(p.nk * 0.5 * D2R, 0, 0); J.head.rotation.set(p.nk * 0.5 * D2R, 0, 0);
  for (const s of ['L', 'R']) {
    const sx = s === 'L' ? 1 : -1;
    const sh = p['sh' + s], hp = p['hip' + s];
    J['sh' + s].rotation.set(-sh[0] * D2R, sx * sh[2] * D2R, sx * sh[1] * D2R);
    J['el' + s].rotation.set(-p['el' + s] * D2R, 0, 0);
    J['hip' + s].rotation.set(-hp[0] * D2R, sx * hp[2] * D2R, sx * hp[1] * D2R);
    J['kn' + s].rotation.set(p['kn' + s] * D2R, 0, 0);
    J['an' + s].rotation.set(p['an' + s] * D2R, 0, 0);
  }
}
const tmpV = new Vector3(), tmpQ = new Quaternion(), tmpQ2 = new Quaternion(), yawQ = new Quaternion(), tmpE = new Euler();
function flatten(rig, sides) {
  // поставить стопу ровно: мировая ориентация стопы = только поворот корпуса вокруг вертикали
  rig.root.updateMatrixWorld(true);
  yawQ.setFromEuler(tmpE.set(0, rig.root.rotation.y, 0));
  for (const s of sides) {
    const an = rig.J['an' + s];
    an.rotation.set(0, 0, 0); an.updateMatrixWorld(true);
    an.parent.getWorldQuaternion(tmpQ);
    tmpQ2.copy(tmpQ).invert().multiply(yawQ);
    an.quaternion.copy(tmpQ2);
  }
}
function groupMinY(rig, g) {
  let m = Infinity;
  for (const k of rig.M) if (!g || k.g === g || (Array.isArray(g) && g.includes(k.g))) { k.obj.getWorldPosition(tmpV); m = Math.min(m, tmpV.y - k.r); }
  return m;
}
function groupCenter(rig, g) {
  const c = new Vector3(); let n = 0;
  for (const k of rig.M) if (k.g === g) { k.obj.getWorldPosition(tmpV); c.add(tmpV); n++; }
  return n ? c.divideScalar(n) : c;
}
function markerOf(rig, g, side) {
  // точка группы для одной стороны (L — x>0 у корня до поворота)
  let best = null;
  for (const k of rig.M) if (k.g === g) {
    let o = k.obj; let isL = false;
    while (o) { if (o.name === 'L') { isL = true; break; } if (o.name === 'R') break; o = o.parent; }
    if ((side === 'L') === isL) { if (!best) best = new Vector3(); k.obj.getWorldPosition(tmpV); best.add(tmpV); }
  }
  return best;
}

function poseAndGround(rig, p, ex) {
  rig.root.position.set(0, 0, 0);
  applyPose(rig, p);
  const f = p.flatFeet || ex.flat;
  if (f === 'all' || f === true || f === 'stand') flatten(rig, ['L', 'R']);
  else if (f === 'L' || f === 'R') flatten(rig, [f]);
  rig.root.updateMatrixWorld(true);
  rig.root.position.y = -groupMinY(rig);
  rig.root.updateMatrixWorld(true);
}

// Подбор одного угла, чтобы две группы точек касались пола одновременно (например, руки и носки в отжимании)
function solvePose(rig, p, ex) {
  const s = p.solve; if (!s) return p;
  const set = (q, v) => {
    if (s.j === 'rx') { q.rx = v; if (q.armV != null) { q.shL[0] = v + q.armV; q.shR[0] = v + q.armV; } return; }
    const [key, idx] = s.j.split('.');
    const keys = key.endsWith('L') || key.endsWith('R') ? [key] : [key + 'L', key + 'R'];
    for (const k of keys) { if (Array.isArray(q[k])) q[k][idx ? Number(idx) : 0] = v; else q[k] = v; }
  };
  const f = (v) => { const q = JSON.parse(JSON.stringify(p)); set(q, v); poseAndGround(rig, q, ex); return groupMinY(rig, s.a) - groupMinY(rig, s.b); };
  let lo = s.lo, hi = s.hi, flo = f(lo);
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2, fm = f(mid);
    if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm; } else hi = mid;
  }
  const out = JSON.parse(JSON.stringify(p)); set(out, (lo + hi) / 2); delete out.solve;
  return out;
}

function lerpPose(a, b, t) {
  const o = {};
  for (const k of Object.keys(NEUTRAL)) {
    if (a[k] === undefined) continue;
    if (Array.isArray(a[k])) o[k] = a[k].map((v, i) => v + (b[k][i] - v) * t);
    else o[k] = a[k] + (b[k] - a[k]) * t;
  }
  return o;
}
const ease = (t) => t * t * (3 - 2 * t);
function poseAt(ex, keys, time) {
  const n = keys.length;
  if (ex.loop === 'cy') {
    const x = ((time / ex.dur) % 1) * n, i = Math.floor(x), t = ease(x - i);
    return lerpPose(keys[i % n], keys[(i + 1) % n], t);
  }
  // туда-обратно с небольшими остановками в крайних точках
  const x = (time / ex.dur) % 1;
  const ph = x < 0.42 ? ease(x / 0.42) : x < 0.5 ? 1 : x < 0.92 ? 1 - ease((x - 0.5) / 0.42) : 0;
  const seg = ph * (n - 1), i = Math.min(n - 2, Math.floor(seg));
  return lerpPose(keys[i], keys[i + 1], seg - i);
}

/* ---------- Предметы ---------- */
function makeDumbbell(mat) {
  const g = new Group();
  const handle = new Mesh(new CylinderGeometry(0.014, 0.014, 0.16, 12), mat); handle.rotation.z = Math.PI / 2; g.add(handle);
  for (const x of [-0.085, 0.085]) { const w = new Mesh(new CylinderGeometry(0.045, 0.045, 0.045, 18), mat); w.rotation.z = Math.PI / 2; w.position.x = x; g.add(w); }
  return g;
}
function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

/* ---------- Модель человека (Quaternius, CC0) ----------
   Невидимый манекен считает позу; кости модели каждый кадр поворачиваются вслед за его суставами. */
let humanP = null;
export function loadHuman(url = './vendor/human.glb') {
  humanP = humanP || new GLTFLoader().loadAsync(url).then((g) => g.scene).catch((e) => { humanP = null; throw e; });
  return humanP;
}
const LIMB = [['upperarm', 'lowerarm'], ['lowerarm', 'hand'], ['thigh', 'calf'], ['calf', 'foot']];
function prepareHuman(src) {
  const model = skeletonClone(src);
  const holder = new Group(); holder.add(model);
  model.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; } });
  const bones = {}; model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const P = (n) => bones[n].getWorldPosition(new Vector3());
  holder.updateMatrixWorld(true);
  if (P('ball_l').sub(P('foot_l')).z < 0) { holder.rotation.y = Math.PI; holder.updateMatrixWorld(true); }
  const S = P('upperarm_l').x > 0 ? { L: '_l', R: '_r' } : { L: '_r', R: '_l' };
  const ground = new Box3().setFromObject(model).min.y;
  const pel = P('pelvis'), L = S.L, d = (a, b) => P(a).distanceTo(P(b));
  const dims = { ...B,
    spineOff: P('spine_01').y - pel.y, spine: P('spine_03').y - P('spine_01').y, chest: P('neck_01').y - P('spine_03').y,
    neck: P('Head').y - P('neck_01').y, shX: Math.abs(P('upperarm' + L).x - P('spine_03').x), shY: P('upperarm' + L).y - P('spine_03').y,
    upArm: d('upperarm' + L, 'lowerarm' + L), foreArm: d('lowerarm' + L, 'hand' + L),
    hipX: Math.abs(P('thigh' + L).x - pel.x), hipOff: P('thigh' + L).y - pel.y,
    thigh: d('thigh' + L, 'calf' + L), shin: d('calf' + L, 'foot' + L), ankle: P('foot' + L).y - ground };
  const rest = {};
  for (const [n, b] of Object.entries(bones)) rest[n] = { local: b.quaternion.clone(), world: b.getWorldQuaternion(new Quaternion()) };
  for (const s of ['_l', '_r']) for (const [a, c] of LIMB) rest[a + s].child = bones[c + s].position.clone().normalize();
  return { holder, bones, S, dims, rest };
}
const hq0 = new Quaternion(), hq1 = new Quaternion(), hq2 = new Quaternion(), hq3 = new Quaternion(), hv1 = new Vector3(), hv2 = new Vector3(), hv3 = new Vector3();
function setWorldQuat(b, qW) { b.parent.getWorldQuaternion(hq0); b.quaternion.copy(hq0.invert().multiply(qW)); b.updateMatrixWorld(true); }
function retarget(H, rig, ourRest) {
  const { bones: Bn, rest, holder, S } = H, J = rig.J;
  // таз модели — туда же, где таз манекена
  holder.updateMatrixWorld(true);
  J.pelvis.getWorldPosition(hv1); Bn.pelvis.getWorldPosition(hv2);
  holder.position.add(hv1.sub(hv2)); holder.updateMatrixWorld(true);
  // корпус и голова: тот же поворот, что у манекена относительно стойки
  const torso = [['pelvis', 'pelvis'], ['spine_01', 'spine'], ['spine_02', 'chest'], ['spine_03', 'chest'], ['neck_01', 'neck'], ['Head', 'head']];
  for (const [bn, jn] of torso) {
    J[jn].getWorldQuaternion(hq2); hq2.multiply(hq3.copy(ourRest[jn]).invert()).multiply(rest[bn].world);
    setWorldQuat(Bn[bn], hq2);
  }
  for (const side of ['L', 'R']) {
    const s = S[side];
    const aim = (bn, from, to) => {
      const b = Bn[bn + s]; b.quaternion.copy(rest[bn + s].local); b.updateMatrixWorld(true);
      b.getWorldQuaternion(hq2); hv1.copy(rest[bn + s].child).applyQuaternion(hq2);
      J[from].getWorldPosition(hv2); J[to].getWorldPosition(hv3); hv3.sub(hv2).normalize();
      hq1.setFromUnitVectors(hv1.normalize(), hv3); setWorldQuat(b, hq1.multiply(hq2));
    };
    Bn['clavicle' + s].quaternion.copy(rest['clavicle' + s].local); Bn['clavicle' + s].updateMatrixWorld(true);
    aim('upperarm', 'sh' + side, 'el' + side);
    aim('lowerarm', 'el' + side, 'hand' + side);
    Bn['hand' + s].quaternion.copy(rest['hand' + s].local); Bn['hand' + s].updateMatrixWorld(true);
    aim('thigh', 'hip' + side, 'kn' + side);
    aim('calf', 'kn' + side, 'an' + side);
    J['an' + side].getWorldQuaternion(hq2); hq2.multiply(hq3.copy(ourRest['an' + side]).invert()).multiply(rest['foot' + s].world);
    setWorldQuat(Bn['foot' + s], hq2);
  }
}

// для проверки привязки модели
export function debugHuman(H0) {
  const H = prepareHuman(H0), rig = buildBody({ body: new MeshStandardMaterial() }, H.dims);
  applyPose(rig, P({})); rig.root.updateMatrixWorld(true);
  const r = (v) => v.toArray().map((x) => +x.toFixed(3));
  const our = {}; for (const n of ['pelvis', 'shL', 'elL', 'handL', 'hipL', 'knL', 'anL']) our[n] = r(rig.J[n].getWorldPosition(new Vector3()));
  const mod = {}; for (const n of ['pelvis', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'upperarm_r', 'thigh_r']) mod[n] = r(H.bones[n].getWorldPosition(new Vector3()));
  const dims = {}; for (const [k, v] of Object.entries(H.dims)) dims[k] = +(+v).toFixed(3);
  return { S: H.S, dims, our, mod, holderRotY: H.holder.rotation.y, childL: r(H.rest.thigh_l.child) };
}

/* ---------- Сцена ---------- */
export const supported = (id) => !!A[id];
// для проверки: высоты точек в произвольной позе
export function debugPose(o, flat) {
  const rig = buildBody({ body: new MeshStandardMaterial() });
  for (const s of ['L', 'R']) { rig.J['sh' + s].name = s; rig.J['hip' + s].name = s; }
  poseAndGround(rig, P(o), { flat });
  const h = {}; for (const g of ['head', 'back', 'front', 'seat', 'hands', 'forearms', 'knees', 'feet', 'toes']) h[g] = +groupMinY(rig, g).toFixed(2);
  return h;
}
// для проверки: высоты групп точек в ключевых позах после подбора
export function debug(id) {
  const ex = A[id], rig = buildBody({ body: new MeshStandardMaterial() });
  for (const s of ['L', 'R']) { rig.J['sh' + s].name = s; rig.J['hip' + s].name = s; }
  return ex.keys.map((k) => { const q = solvePose(rig, k, ex); poseAndGround(rig, q, ex);
    const h = {}; for (const g of ['head', 'back', 'front', 'seat', 'hands', 'forearms', 'elbows', 'knees', 'feet', 'toes']) h[g] = +groupMinY(rig, g).toFixed(3);
    return { rx: +q.rx.toFixed(1), kn: +(q.knL || 0).toFixed(1), shR: q.shR.map((v) => +v.toFixed(1)), h }; });
}

export function mount(container, id, opts = {}) {
  const ex = A[id]; if (!ex) return null;
  const dark = opts.dark ?? matchMedia('(prefers-color-scheme: dark)').matches;
  const accent = new Color(opts.accent || '#FF9500');
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opts.still });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = SRGBColorSpace;
  const canvas = renderer.domElement; canvas.className = 'mq-canvas';
  container.appendChild(canvas);

  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, dark ? 0x3a3a3c : 0xbfc3cc, dark ? 1.5 : 1.9));
  const sun = new DirectionalLight(0xffffff, dark ? 1.6 : 1.4); sun.position.set(2.5, 4, 3); scene.add(sun);
  const rim = new DirectionalLight(0xffffff, 0.5); rim.position.set(-3, 2, -2); scene.add(rim);

  const baseCol = new Color(dark ? '#AEAEB2' : '#D1D1D6');
  const mats = { body: new MeshStandardMaterial({ color: baseCol, roughness: 0.55, metalness: 0.02 }) };
  const hlMat = new MeshStandardMaterial({ color: baseCol.clone().lerp(accent, 0.75), roughness: 0.5, metalness: 0.02 });
  const propMat = new MeshStandardMaterial({ color: dark ? '#636366' : '#8E8E93', roughness: 0.6 });
  const H = opts.human ? prepareHuman(opts.human) : null;
  const rig = buildBody(mats, H ? H.dims : B);
  // пометить стороны, чтобы различать левую/правую точку
  for (const s of ['L', 'R']) { rig.J['sh' + s].name = s; rig.J['hip' + s].name = s; }
  for (const h of ex.hl || []) for (const m of rig.part[h] || []) m.material = hlMat;
  scene.add(rig.root);
  let ourRest = null;
  if (H) {
    // манекен становится невидимым «скелетом», показываем человека
    for (const list of Object.values(rig.part)) for (const m of list) m.visible = false;
    applyPose(rig, P({})); rig.root.updateMatrixWorld(true);
    ourRest = {}; for (const [n, g] of Object.entries(rig.J)) ourRest[n] = g.getWorldQuaternion(new Quaternion());
    scene.add(H.holder);
  }

  // ключевые позы: подобрать углы касания
  const keys = ex.keys.map((k) => (k.solve && k.solve.b === 'floor' ? k : solvePose(rig, k, ex)));

  // опора, которая стоит на месте
  const anchorPoint = (rg) => {
    if (!ex.anchor) return null;
    if (ex.anchor === 'feet' || ex.anchor === 'hands' || ex.anchor === 'toes') return groupCenter(rg, ex.anchor);
    if (ex.anchor === 'footL') return markerOf(rg, 'feet', 'L');
    if (ex.anchor === 'footR') return markerOf(rg, 'feet', 'R');
    return null;
  };
  poseAndGround(rig, keys[ex.anchorFrom || 0], ex);
  const anchor0 = anchorPoint(rig);
  const place3 = (p) => {
    rig.root.position.set(0, 0, 0); applyPose(rig, p); flatten(rig, ['L', 'R']); rig.root.updateMatrixWorld(true);
    const a = anchorPoint(rig); rig.root.position.add(anchor0.clone().sub(a)); rig.root.updateMatrixWorld(true);
  };
  // подбор угла, чтобы стопы стояли на полу при неподвижных руках
  keys.forEach((k, i) => {
    if (!(k.solve && k.solve.b === 'floor')) return;
    const s = k.solve, f = (v) => { const q = JSON.parse(JSON.stringify(k)); q.knL = q.knR = v; place3(q); return groupMinY(rig, s.a); };
    let lo = s.lo, hi = s.hi, flo = f(lo);
    for (let n = 0; n < 30; n++) { const mid = (lo + hi) / 2, fm = f(mid); if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm; } else hi = mid; }
    const out = JSON.parse(JSON.stringify(k)); out.knL = out.knR = (lo + hi) / 2; delete out.solve; keys[i] = out;
  });
  const place = (p) => {
    if (ex.anchor3 && anchor0) { place3(p); return; }
    poseAndGround(rig, p, ex);
    if (anchor0) {
      const a = anchorPoint(rig);
      rig.root.position.x += anchor0.x - a.x; rig.root.position.z += anchor0.z - a.z;
      rig.root.updateMatrixWorld(true);
    }
  };

  // рамка: где тело бывает за всё упражнение
  const lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i <= 24; i++) {
    place(poseAt(ex, keys, (i / 24) * ex.dur));
    for (const k of rig.M) { k.obj.getWorldPosition(tmpV); lo.min(tmpV); hi.max(tmpV); }
  }
  lo.y = 0;
  const center = lo.clone().add(hi).multiplyScalar(0.5);
  const size = Math.max(hi.y - lo.y + 0.25, Math.hypot(hi.x - lo.x, hi.z - lo.z) * 0.85 + 0.3, 1.1);

  // пол: мягкая тень и коврик
  const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(center.x, 0.001, center.z);
  shadow.scale.set(Math.max(0.9, (hi.x - lo.x) + 0.6), Math.max(0.9, (hi.z - lo.z) + 0.6), 1);
  scene.add(shadow);
  const props = ex.props || [];
  if (props.includes('mat')) {
    const mat = new Mesh(new BoxGeometry(Math.max(0.65, hi.x - lo.x + 0.3), 0.012, Math.max(0.65, hi.z - lo.z + 0.3)),
      new MeshStandardMaterial({ color: accent.clone().lerp(new Color(dark ? '#2c2c2e' : '#ffffff'), dark ? 0.8 : 0.7), roughness: 0.9 }));
    mat.position.set(center.x, 0.006, center.z); scene.add(mat);
  }
  // стена / стул — по положению тела в первой позе
  place(keys[0]);
  const wallMat = new MeshStandardMaterial({ color: dark ? '#3A3A3C' : '#E5E5EA', roughness: 0.9, transparent: true, opacity: 0.85 });
  if (props.includes('wall-back')) {
    let z = Infinity; for (const k of rig.M) if (k.g === 'back') { k.obj.getWorldPosition(tmpV); z = Math.min(z, tmpV.z); }
    const w = new Mesh(new BoxGeometry(1.4, 1.9, 0.04), wallMat); w.position.set(center.x, 0.95, z - 0.03); scene.add(w);
  }
  if (props.includes('wall-front')) {
    const h = groupCenter(rig, 'hands');
    const w = new Mesh(new BoxGeometry(1.4, 1.9, 0.04), wallMat); w.position.set(center.x, 0.95, h.z + 0.06); scene.add(w);
  }
  if (props.includes('wall-side')) {
    const h = markerOf(rig, 'hands', 'L');
    const w = new Mesh(new BoxGeometry(0.04, 1.9, 1.2), wallMat); w.position.set(h.x + 0.06, 0.95, h.z); scene.add(w);
  }
  if (props.includes('chair')) {
    const h = groupCenter(rig, 'hands');
    const c = new Mesh(new BoxGeometry(0.46, 0.05, 0.42), propMat); c.position.set(h.x, h.y - 0.06, h.z - 0.23); scene.add(c);
    for (const [dx, dz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) {
      const l = new Mesh(new BoxGeometry(0.035, h.y - 0.08, 0.035), propMat); l.position.set(h.x + dx, (h.y - 0.08) / 2, h.z - 0.23 + dz); scene.add(l);
    }
  }
  if (props.includes('bench')) {
    const h = markerOf(rig, 'hands', 'L');
    const c = new Mesh(new BoxGeometry(0.4, h.y - 0.02, 0.5), propMat); c.position.set(h.x, (h.y - 0.02) / 2, h.z); scene.add(c);
  }
  const dbMat = new MeshStandardMaterial({ color: dark ? '#48484A' : '#3A3A3C', roughness: 0.4, metalness: 0.3 });
  if (props.includes('db') || props.includes('db-r')) {
    for (const s of props.includes('db-r') ? ['R'] : ['L', 'R']) { const d = makeDumbbell(dbMat); d.position.set(0, -0.06, 0); rig.J['hand' + s].add(d); }
  }
  if (props.includes('goblet')) {
    const d = makeDumbbell(dbMat); d.rotation.z = Math.PI / 2; d.position.set(-0.07, -0.08, 0.02); rig.J.handL.add(d);
  }
  let band = null, bandFixed = null;
  if (props.some((p) => p.startsWith('band'))) {
    band = new Mesh(new CylinderGeometry(0.012, 0.012, 1, 8), new MeshStandardMaterial({ color: accent, roughness: 0.6 }));
    scene.add(band);
    if (props.includes('band-row')) { const f = groupCenter(rig, 'feet'); bandFixed = new Vector3(f.x, f.y + 0.05, f.z + 0.12); }
  }
  const bandPoints = () => {
    if (props.includes('band-knees')) return [markerOf(rig, 'knees', 'L'), markerOf(rig, 'knees', 'R')];
    if (props.includes('band-row')) return [groupCenter(rig, 'hands'), bandFixed];
    return [markerOf(rig, 'hands', 'L'), markerOf(rig, 'hands', 'R')];
  };
  const up = new Vector3(0, 1, 0);
  const updateBand = () => {
    if (!band) return;
    const [a, b] = bandPoints(); const d = b.clone().sub(a), len = d.length();
    band.position.copy(a).add(b).multiplyScalar(0.5); band.scale.set(1, Math.max(0.01, len), 1);
    band.quaternion.setFromUnitVectors(up, d.normalize());
  };

  // камера
  const camera = new PerspectiveCamera(28, 1, 0.05, 50);
  const lying = Math.abs(ex.keys[0].rx) > 45 || Math.abs(ex.keys[0].rz) > 45;
  let yaw = (ex.view ?? 40) * D2R, pitch = (ex.pitch ?? (lying ? 24 : 10)) * D2R;
  const dist = (size / 2) / Math.tan(14 * D2R) * 1.12;
  const target = new Vector3(center.x, Math.max(0.35, (hi.y + lo.y) / 2), center.z);
  const placeCamera = () => {
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(target);
  };
  const resize = () => {
    const w = container.clientWidth || 300, h = container.clientHeight || 260;
    renderer.setSize(w, h, false); canvas.style.width = '100%'; canvas.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };

  // поворот пальцем
  let drag = null;
  const onDown = (e) => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); };
  const onMove = (e) => { if (!drag) return; yaw = drag.yaw - (e.clientX - drag.x) * 0.012; pitch = Math.max(-0.1, Math.min(1.2, drag.pitch + (e.clientY - drag.y) * 0.008)); };
  const onUp = () => { drag = null; };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);

  const frame = (time) => {
    place(poseAt(ex, keys, time));
    if (H) retarget(H, rig, ourRest);
    updateBand();
    placeCamera();
    renderer.render(scene, camera);
  };
  resize();
  let raf = 0, alive = true; const t0 = performance.now();
  const loop = () => { if (!alive) return; frame((performance.now() - t0) / 1000); raf = requestAnimationFrame(loop); };
  if (opts.still != null) frame(opts.still * ex.dur); else loop();
  const ro = 'ResizeObserver' in window ? new ResizeObserver(resize) : null; if (ro) ro.observe(container);

  return {
    canvas,
    frameAt: (t) => frame(t * ex.dur),
    destroy() {
      alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect();
      renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); canvas.remove();
    },
  };
}
