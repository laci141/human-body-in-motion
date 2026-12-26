"""Packs the prepared model of the film (model.pkl, cart.pkl, patella.npy) for the web page.

Usage: python tools/export_web.py <film dir> <human-muscle-rig release dir>
Writes public/assets/model.json (names, joints, muscle paths, motions) and
public/assets/model.bin (raw deflate; layout in public/js/model.js).
"""
import json
import pickle
import sys
import zlib
from pathlib import Path

import meshoptimizer as mo
import numpy as np

FILM, RIG = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
OUT = Path(__file__).resolve().parent.parent / 'public' / 'assets'
CLIPS = ['squat', 'push_up']
POSES = ['stand']

parts, info, joint_names, meta = pickle.load(open(FILM / 'model.pkl', 'rb'))
cartilage = pickle.load(open(FILM / 'cart.pkl', 'rb'))
structures = {s['id']: s for s in meta['structures']}


def rounded(a, digits=5):
    return np.round(np.asarray(a, float), digits).tolist()


def zigzag(v, bits):
    """Signed difference as a small unsigned number, modulo 2^bits."""
    m = 1 << bits
    v = np.asarray(v, np.int64) % m
    v = np.where(v >= m // 2, v - m, v)
    return np.where(v >= 0, v * 2, -v * 2 - 1).astype(np.uint32)


planes = []


def put(values, bits):
    """Stores numbers byte plane by byte plane, which deflate packs far better."""
    values = np.asarray(values, np.uint32)
    for b in range(0, bits, 8):
        planes.append(((values >> b) & 255).astype(np.uint8).tobytes())


def put_delta(q, bits):
    put(zigzag(np.diff(q, prepend=0), bits), bits)


lo = np.min([p[0].min(0) for p in parts], 0) - 1e-3
hi = np.max([p[0].max(0) for p in parts], 0) + 1e-3
fib_max = max(np.abs(p[3]).max() for p in parts) * 1.001
along_max = max(np.abs(p[4]).max() for p in parts) * 1.001

items, rows = [], []
for p, i in zip(parts, info):
    if 'cornea' in i['name']:
        continue
    X, W, s, fib, along, ten, _, fine, _ = p
    n = len(X)
    level = 1 if len(fine) and fine.max() >= n else 0
    if level:
        m = len(fine) // 4
        F = np.c_[fine[:m, 0], fine[m:2 * m, 0], fine[2 * m:3 * m, 0]]
    else:
        F = fine
    # triangles in cache order, vertices in order of first use
    idx = F.astype(np.uint32).ravel()
    best = np.zeros_like(idx)
    mo.optimize_vertex_cache(best, idx, len(idx), n)
    order = np.unique(best, return_index=True)
    used = order[0][np.argsort(order[1])]
    new = np.full(n, -1)
    new[used] = np.arange(len(used))
    idx = new[best.astype(int)]
    cart = np.zeros(n)
    if i['name'] in cartilage:
        cart = np.asarray(cartilage[i['name']])[:n]
    if i['kind'] == 'eye':
        fine_x = p[8]
        c = (fine_x.min(0) + fine_x.max(0)) / 2
        cart = (X - c)[:, 2] / (np.linalg.norm(X - c, axis=1) + 1e-9)
    rows.append((X[used], W[used], s[used], fib[used], along[used], ten[used], np.clip(cart[used], 0, 1), idx))
    d = dict(name=i['name'], kind=i['kind'], v=len(used), t=len(idx) // 3, level=level)
    if i['kind'] == 'muscle':
        d.update(cc=rounded(i['cc']), belly=rounded(i['belly'], 3), bulge=round(float(min(i['reff'], i['width'] * .4, .022)), 5), fan=bool(i['fan']))
    st = structures.get(i['name'])
    if st:
        d['la'] = st['names']['la']
        if st.get('attachments'):
            d['path'] = [dict(j=a['joint'], o=rounded(a['offset']), **({'w': [dict(j=w['joint'], r=round(w['radius'], 5), s=rounded(w['side'])) for w in a['wraps']]} if a.get('wraps') else {})) for a in st['attachments']]
    items.append(d)

cat = lambda k: np.concatenate([r[k] for r in rows])
X = cat(0)
for k in range(3):
    put_delta(np.round((X[:, k] - lo[k]) / (hi[k] - lo[k]) * 65535).astype(np.int64), 16)
# four strongest weights, as bytes that sum to 255
W = cat(1)
J = np.argsort(-W, 1, kind='stable')[:, :4]
w = np.take_along_axis(W, J, 1)
w /= w.sum(1, keepdims=True)
q = np.floor(w * 255).astype(int)
q[:, 0] += 255 - q.sum(1)
J = np.where(q > 0, J, 0)
for k in range(4):
    put_delta(J[:, k], 8)
for k in range(1, 4):
    put_delta(q[:, k], 8)
put_delta(np.round(np.clip(cat(6), 0, 1) * 255).astype(np.int64), 8)
soft = np.concatenate([np.full(d['v'], d['kind'] in ('muscle', 'tendon')) for d in items])
put_delta(np.round(np.clip(cat(2)[soft], 0, 1) * 65535).astype(np.int64), 16)
put_delta(np.round(cat(5)[soft] * 255).astype(np.int64), 8)
fib = cat(3)[soft]
for k in range(3):
    put_delta(np.round(fib[:, k] / fib_max * 32767).astype(np.int64), 16)
put_delta(np.round(np.clip(cat(4)[soft] / along_max, -1, 1) * 32767).astype(np.int64), 16)
# indices as distance from the newest vertex so far
codes = []
for r in rows:
    idx = r[7]
    top = np.maximum.accumulate(np.r_[-1, idx[:-1]])
    codes.append(top + 1 - idx)
put(np.concatenate(codes), 16)

raw = b''.join(planes)
c = zlib.compressobj(9, zlib.DEFLATED, -15, 9)
packed = c.compress(raw) + c.flush()
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'model.bin').write_bytes(packed)

# ---- motions that need the film's code: gait curves, ground height, step length
sys.path.insert(0, str(FILM))
from shots import ANK, HIP, KNEE, TOE, Walk  # noqa: E402
grid = np.arange(101) / 100
walk = object.__new__(Walk)
from body import Body  # noqa: E402
walk.b = Body(lambda n, k: k == 'bone')
walk.names = [i['name'] for i in walk.b.info]
walk.setup()


def clip(name):
    d = json.loads(zlib.decompress((RIG / f'human-muscle-rig.clip.{name}.json.deflate').read_bytes(), -15))
    return dict(rot={k: rounded(v, 4) for k, v in d['rotations'].items()}, root=rounded(d['rootTranslation'], 4), **{k: v for k, v in d.items() if k in ('duration', 'fps', 'loop')})


joints = []
for j in meta['joints']:
    joints.append(dict(n=j['name'], p=j.get('parent'), x=j['position'], **({'ease': [j['ease']['of'], j['ease']['share']]} if j.get('ease') else {}), **({'dof': j['dof']} if j.get('dof') else {})))
model = dict(
    lo=rounded(lo, 6), hi=rounded(hi, 6), fib=float(fib_max), along=float(along_max), vertices=len(X), soft=int(soft.sum()),
    triangles=int(sum(d['t'] for d in items)), bytes=len(raw), packed=len(packed),
    joints=joints, parts=items, patella=rounded(np.load(FILM / 'patella.npy'), 4),
    walk=dict(hip=rounded(HIP(grid), 2), knee=rounded(KNEE(grid), 2), ankle=rounded(ANK(grid), 2), toe=rounded(np.maximum(TOE(grid), 0), 2), y=rounded(walk.hy, 4), z=rounded(walk.sh, 4)),
    clips={k: clip(k) for k in CLIPS}, poses={k: {j: rounded(q, 4) for j, q in meta['poses'][k]['rotations'].items()} for k in POSES},
)
(OUT / 'model.json').write_text(json.dumps(model, ensure_ascii=False, separators=(',', ':')))
print('vertices', len(X), 'triangles', model['triangles'], 'raw', len(raw), 'packed', len(packed), 'json', (OUT / 'model.json').stat().st_size)
