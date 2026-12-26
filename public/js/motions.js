// The movements. Each one is a pure function of the clock: pose(body, t) gives the
// joint rotations and the place of the root, so the timeline can jump anywhere.
import { add, clamp, keys, lerp, mod, qaxis, qlerp, qmul, smooth } from './math.js';

const LEG = /femor|vastus|gastroc|soleus|glut|semi[tm]e|sartor|gracil|adductor_[lbm]|tibial|fibular|hallucis|digitorum_l|extensor_dig.*long|poplit|pectin|tensor|patell|iliotib|calcaneal|foot|toe|plantar|digitorum_brevis/;
const LEFT = /_l$|left_/;
const FINGERS = ['index', 'middle', 'ring', 'little'];
const soft = p => p.kind === 'muscle' || p.kind === 'tendon';
const GHOST = .2;

/** Muscle activity windows in % of the gait cycle (after Perry; rounded). */
const EMG = {
  gluteus_maximus: [[-8, 12]], gluteus_medius: [[-5, 30]], gluteus_minimus: [[-5, 30]], tensor: [[0, 30]], vastus: [[-10, 18]],
  rectus_femoris: [[-6, 8], [56, 66]], biceps_femoris_long: [[-18, 8]], semitend: [[-18, 8]], semimemb: [[-18, 8]], biceps_femoris_short: [[60, 76]],
  tibialis_anterior: [[57, 112]], extensor_digitorum_longus: [[57, 112]], extensor_hallucis_longus: [[57, 112]],
  soleus: [[8, 52]], gastroc: [[12, 52]], tibialis_posterior: [[4, 50]], fibularis: [[16, 52]], flexor_hallucis_longus: [[28, 54]], flexor_digitorum_longus: [[22, 54]],
  iliacus: [[50, 74]], psoas: [[50, 74]], sartorius: [[60, 76]], gracilis: [[60, 76]], adductor_longus: [[60, 74], [0, 8]], adductor_magnus: [[-8, 10]],
  erector: [[-4, 10], [46, 60]], deltoid_posterior: [[-10, 20]], latiss: [[-6, 14]],
};
export function gaitActivity(name, phase) {
  const w = Object.entries(EMG).find(([k]) => name.startsWith(k))?.[1];
  if (!w) return 0;
  const p = mod(phase - (name.endsWith('_l') ? .5 : 0), 1) * 100;
  let best = 0;
  for (const [a, b] of w) for (const x of [p - 100, p, p + 100]) best = Math.max(best, smooth(a - 4, a + 4, x) * (1 - smooth(b - 4, b + 5, x)));
  return best;
}

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const table = (t, p) => { const f = mod(p, 1) * 100, i = Math.min(Math.floor(f), 99); return lerp(t[i], t[i + 1], f - i); };

function gait(body, p) {
  const T = body.meta.walk, stand = body.meta.poses.stand;
  const leg = x => ({ hip: table(T.hip, x), knee: table(T.knee, x), ankle: table(T.ankle, x), toe: table(T.toe, x) });
  const turn = 4 * Math.cos(2 * Math.PI * p), list = 3 * Math.sin(2 * Math.PI * (p + .02)), angles = {};
  for (const [d, x, s] of [['_r', leg(p), 1], ['_l', leg(p + .5), -1]]) {
    Object.assign(angles, { ['thigh' + d]: { flexion: x.hip, abduction: s * list + 1 }, ['shin' + d]: { flexion: x.knee }, ['foot' + d]: { dorsiflexion: x.ankle }, ['toes' + d]: { extension: x.toe } });
  }
  const q = body.dof(angles);
  q.pelvis = qmul(qaxis(Y, turn), qmul(qaxis(Z, list), qaxis(X, 3)));
  for (const j of ['spine_01', 'spine_02', 'spine_03', 'spine_04']) q[j] = qmul(qaxis(Y, -turn * .5), qmul(qaxis(Z, -list * .3), qaxis(X, -.2)));
  q.neck_01 = qmul(qaxis(Y, turn * .5), qaxis(X, -1));
  for (const [d, x] of [['_r', p + .5], ['_l', p]]) {
    q['upper_arm' + d] = qmul(qaxis([-1, 0, 0], 20 * Math.cos(2 * Math.PI * (x - .02)) - 2), stand['upper_arm' + d]);
    Object.assign(q, body.dof({ ['forearm' + d]: { flexion: 18 + 12 * Math.max(0, Math.cos(2 * Math.PI * x)) } }));
    for (const j of ['radius', 'hand']) if (stand[j + d]) q[j + d] = stand[j + d];
    for (const f of FINGERS) for (const k of ['01', '02', '03']) Object.assign(q, body.dof({ [`${f}_${k}${d}`]: { flexion: 18 } }));
  }
  return q;
}

function clipPose(clip, frame) {
  const n = clip.root.length - 1, a = Math.floor(clamp(frame, 0, n)), b = Math.min(a + 1, n), k = clamp(frame, 0, n) - a, q = {};
  for (const j in clip.rot) q[j] = qlerp(clip.rot[j][a], clip.rot[j][b], k);
  return { q, root: clip.root[a].map((v, d) => lerp(v, clip.root[b][d], k)) };
}
const kneeAngle = q => 2 * Math.acos(clamp(Math.abs(q.shin_r?.[3] ?? 1))) * 180 / Math.PI;
const elbowAngle = q => 2 * Math.acos(clamp(Math.abs(q.forearm_r?.[3] ?? 1))) * 180 / Math.PI;

const tiptoe = t => keys([[0, 0], [.1, 0], [2.6, 1], [3.2, 1], [5.9, 0], [6, 0]], t);
const elbow = t => keys([[0, 8], [.1, 8], [3, 128], [3.4, 128], [6.9, 8], [7, 8]], t);
const knee = t => keys([[0, 6], [.1, 6], [3, 112], [3.4, 112], [6.9, 6], [7, 6]], t);

/** What the free mode can move: [key, label, joint, movement, from, to]. */
export const SLIDERS = [
  ['arm', 'Váll oldalra', 'upper_arm_r', 'abduction', 0, 85],
  ['elbow', 'Könyök', 'forearm_r', 'flexion', 0, 135],
  ['hip', 'Csípő', 'thigh_r', 'flexion', -15, 95],
  ['knee', 'Térd', 'shin_r', 'flexion', 0, 125],
  ['ankle', 'Boka', 'foot_r', 'dorsiflexion', -40, 20],
];
export const freeStart = { arm: 25, elbow: 70, hip: 45, knee: 70, ankle: 0 };

export const MOTIONS = [
  {
    id: 'konyok', tab: 'Könyök', name: 'Könyökhajlítás', T: 7, rate: 1, colour: 'len', div: .24,
    view: { at: [-.20, 1.13, .07], az: -62, el: 6, h: .64, w: .56 }, ao: .02, extent: .62, floor: 0,
    phases: [
      [0, 3.2, 'Hajlítás', 'A bicepsz összehúzódik: rövidebb és vastagabb lesz. A tricepsz közben ellazul és megnyúlik.'],
      [3.2, 7, 'Nyújtás', 'Most fordítva: a tricepsz rövidül, a bicepsz megnyúlik. Az izom csak húzni tud, ezért dolgoznak párban.'],
    ],
    gauges: [['biceps_brachii_long_r', 'Bicepsz'], ['brachialis_r', 'Karizom (brachialis)'], ['triceps_lateral_r', 'Tricepsz']],
    labels: ['biceps_brachii_long_r', 'triceps_lateral_r', 'b:right_radius', 'b:right_ulna'],
    short: { biceps_brachii_long_r: 'Bicepsz', triceps_lateral_r: 'Tricepsz' },
    focus: p => (soft(p) ? (/^(biceps_brachii|brachialis|triceps).*_r$/.test(p.name) ? 1 : GHOST) : 1),
    angle: t => `Könyök: ${Math.round(elbow(t))}°`,
    pose(body, t) {
      const a = elbow(t), q = body.dof({ forearm_r: { flexion: a }, upper_arm_r: { flexion: a * .1, abduction: 9 }, upper_arm_l: { abduction: 6 }, hand_r: { flexion: a * .06 } });
      for (const f of FINGERS) for (const [k, g] of [['01', .35], ['02', .45], ['03', .25]]) Object.assign(q, body.dof({ [`${f}_${k}_r`]: { flexion: 12 + a * g } }));
      return { q, root: [0, 0, 0] };
    },
  },
  {
    id: 'terd', tab: 'Térd', name: 'A térdízület', T: 7, rate: 1, colour: 'len', div: .16, cart: 1,
    view: { at: [0, .02, 0], follow: 'shin_r', az: -48, el: 7, h: .46, w: .36 }, ao: .014, extent: .5, floor: 0,
    phases: [
      [0, 3.2, 'Hajlítás', 'A combcsont gördül és csúszik a sípcsonton. A kék porc síkos és puha, ezért nem kopik a csont.'],
      [3.2, 7, 'Nyújtás', 'A négyfejű combizom a térdkalácson át húzza a sípcsontot. A térdkalács úgy működik, mint egy csiga.'],
    ],
    gauges: [['vastus_lateralis_r', 'Négyfejű combizom'], ['biceps_femoris_short_r', 'Kétfejű combizom']],
    labels: ['b:right_patella', 'patellar_ligament_r', 'meniscus_lateral_r', 'b:right_femur', 'b:right_tibia'],
    anchor: { 'b:right_femur': x => Math.abs(x[1] - .53) < .015, 'b:right_tibia': x => Math.abs(x[1] - .28) < .015 },
    focus: p => (/right_(femur|tibia|fibula|patella)|meniscus_\w+_r|patellar_ligament_r/.test(p.name) ? 1 : /^(vastus|rectus_f|biceps_femoris).*_r$/.test(p.name) ? .24 : 0),
    angle: t => `Térd: ${Math.round(knee(t))}°`,
    pose(body, t) { const a = knee(t); return { q: body.dof({ thigh_r: { flexion: a * .35 }, shin_r: { flexion: a } }), root: [0, 0, 0] }; },
  },
  {
    id: 'guggolas', tab: 'Guggolás', name: 'Guggolás', T: 5, rate: 1, colour: 'len', div: .26,
    view: { at: [0, .82, -.04], az: -68, el: 5, h: 1.86, w: 1.0 }, extent: 1.05, floor: 1,
    phases: [
      [0, 2.7, 'Lefelé', 'A comb- és farizom megnyúlik, de közben fékez, hogy ne ess le. Ez az excentrikus munka.'],
      [2.7, 5, 'Felfelé', 'Ugyanazok az izmok rövidülnek, és felnyomják a testet.'],
    ],
    gauges: [['vastus_lateralis_r', 'Négyfejű combizom'], ['gluteus_maximus_r', 'Nagy farizom'], ['soleus_r', 'Gázlóizom']],
    labels: ['vastus_lateralis_r', 'gluteus_maximus_r', 'gastrocnemius_lateral_r', 'tibialis_anterior_r'],
    short: { vastus_lateralis_r: 'Négyfejű combizom', gastrocnemius_lateral_r: 'Lábikraizom' },
    focus: p => (soft(p) && (!LEG.test(p.name) || /iliotib/.test(p.name)) ? GHOST + .06 : 1),
    angle: (t, q) => `Térd: ${Math.round(kneeAngle(q))}°`,
    pose: (body, t) => clipPose(body.meta.clips.squat, t * 96 / 5),
  },
  {
    id: 'labujjhegy', tab: 'Lábujjhegy', name: 'Lábujjhegyre állás', T: 6, rate: 1, colour: 'len', div: .14,
    view: { at: [-.06, .26, .02], az: -128, el: 6, h: .66, w: .46 }, ao: .016, extent: .55, floor: 1,
    phases: [
      [0, 2.9, 'Fel', 'A lábikraizom összehúzódik, és az Achilles-ínnál fogva felhúzza a sarkat.'],
      [2.9, 6, 'Le', 'Az izom lassan megnyúlik, és fékez. Az ín alig nyúlik: kötélként adja át az erőt.'],
    ],
    gauges: [['gastrocnemius_medial_r', 'Lábikraizom'], ['soleus_r', 'Gázlóizom'], ['tibialis_anterior_r', 'Elülső sípcsonti izom']],
    labels: ['gastrocnemius_medial_r', 'soleus_r', 'calcaneal_tendon_r', 'b:right_calcaneus'],
    short: { gastrocnemius_medial_r: 'Lábikraizom' }, tendon: /^calcaneal/,
    focus: p => (LEFT.test(p.name) ? (soft(p) ? 0 : .12) : soft(p) && !LEG.test(p.name) ? .1 : 1),
    angle: t => `Boka: ${Math.round(32 * tiptoe(t))}° lefeszítve`,
    pose(body, t) {
      const a = tiptoe(t), q = body.dof({ foot_r: { dorsiflexion: -32 * a }, foot_l: { dorsiflexion: -32 * a } });
      for (const d of ['_r', '_l']) { const f = q['foot' + d]; q['toes' + d] = [-f[0], -f[1], -f[2], f[3]]; }
      const g = body.standing ??= body.ground({}), still = body.world({}, [0, g, 0]).toes_r, now = body.world(q, [0, g, 0]).toes_r;
      return { q, root: [0, g + still[7] - now[7], still[11] - now[11]] };
    },
  },
  {
    id: 'jaras', tab: 'Járás', name: 'Járás', T: 1.2, rate: .5, colour: 'act',
    view: { at: [0, .86, 0], az: -72, el: 4, h: 1.95, w: 1.0 }, extent: 1.05, floor: 1, side: 'Jobb láb',
    phases: [
      [0, .144, 'Sarokütés', 'A jobb sarok földet ér. A combfeszítő és a farizom elnyeli a lökést.'],
      [.144, .48, 'Támasz', 'A jobb láb viszi a testsúlyt. A középső farizom vízszintesen tartja a medencét.'],
      [.48, .744, 'Elrugaszkodás', 'A lábikraizom az Achilles-ínon át előre löki a testet.'],
      [.744, 1.2, 'Lendítés', 'A csípőhajlító emeli a combot, az elülső sípcsonti izom felhúzza a lábfejet.'],
    ],
    gauges: [['gluteus_maximus_r', 'Nagy farizom'], ['vastus_lateralis_r', 'Négyfejű combizom'], ['gastrocnemius_medial_r', 'Lábikraizom'], ['tibialis_anterior_r', 'Elülső sípcsonti izom']],
    labels: [], focus: p => (/iliotib|thoracol/.test(p.name) ? .3 : 1),
    angle: t => `Lépés: ${Math.round(t / 1.2 * 100)}%`,
    activity: (name, t) => gaitActivity(name, t / 1.2),
    pose(body, clock) {
      const p = clock / 1.2, W = body.meta.walk, n = W.y.length, f = mod(p, 1) * n, i = Math.min(Math.floor(f), n - 1), k = f - i;
      return { q: gait(body, p), root: [0, lerp(W.y[i], W.y[(i + 1) % n], k), 0], shift: Math.floor(p) * W.z[n] + lerp(W.z[i], W.z[i + 1], k) };
    },
  },
  {
    id: 'fekvotamasz', tab: 'Fekvőtámasz', name: 'Fekvőtámasz', T: 3, rate: 1, colour: 'len', div: .22,
    view: { at: [0, .26, .72], az: -58, el: 14, h: 1.0, w: 1.95 }, extent: 1.15, floor: 1,
    phases: [
      [0, 1.9, 'Le', 'A tricepsz és a mellizom felső része megnyúlik, és közben fékezi a testet.'],
      [1.9, 3, 'Fel', 'A mellizom befelé húzza a kart, a tricepsz kinyújtja a könyököt.'],
    ],
    gauges: [['triceps_lateral_r', 'Tricepsz'], ['pectoralis_major_clavicular_r', 'Mellizom, felső rész']],
    labels: ['triceps_lateral_r', 'pectoralis_major_clavicular_r', 'deltoid_lateral_r'],
    short: { triceps_lateral_r: 'Tricepsz', pectoralis_major_clavicular_r: 'Nagy mellizom', deltoid_lateral_r: 'Deltaizom' },
    focus: p => (soft(p) && (LEG.test(p.name) || /iliotib/.test(p.name)) ? GHOST + .06 : 1),
    angle: (t, q) => `Könyök: ${Math.round(elbowAngle(q))}°`,
    pose: (body, t) => clipPose(body.meta.clips.push_up, 8 + t * 30),
  },
  {
    id: 'szabad', tab: 'Te mozgatod', name: 'Te mozgatod', T: 0, colour: 'len', div: .22, free: true,
    view: { at: [-.04, .88, .04], az: -52, el: 5, h: 1.95, w: 1.0 }, extent: 1.1, floor: 1,
    phases: [[0, 1, '', 'Húzd a csúszkákat, és nézd, melyik izom rövidül (piros) és melyik nyúlik (kék).']],
    gauges: [], labels: [], focus: () => 1,
    candidates: {
      biceps_brachii_long_r: 'Bicepsz', brachialis_r: 'Karizom', triceps_lateral_r: 'Tricepsz', deltoid_lateral_r: 'Deltaizom', latissimus_dorsi_r: 'Hátizom', pectoralis_major_sternocostal_r: 'Mellizom',
      gluteus_maximus_r: 'Nagy farizom', psoas_major_r: 'Horpaszizom', vastus_lateralis_r: 'Combfeszítő', biceps_femoris_long_r: 'Combhajlító', gastrocnemius_medial_r: 'Lábikraizom', soleus_r: 'Gázlóizom', tibialis_anterior_r: 'Sípcsonti izom',
    },
    angle: () => 'Leginkább változó izmok',
    pose(body, t, free) {
      const angles = { upper_arm_l: { abduction: 6 } };
      for (const [k, , joint, move] of SLIDERS) angles[joint] = { [move]: free[k] };
      return { q: body.dof(angles), root: [0, body.standing ??= body.ground({}), 0] };
    },
  },
];

// The clock of the page never turns back: every movement but walking, which keeps
// its distance, starts its next round here.
for (const m of MOTIONS) if (m.T && m.id !== 'jaras') {
  const once = m.pose;
  m.pose = (body, t) => once(body, mod(t, m.T));
}

/** The point the camera looks at. */
export function target(motion, body, pose) {
  const { at, follow } = motion.view;
  if (!follow) return at;
  const m = pose.W[follow];
  return add([m[3], m[7], m[11]], at);
}
