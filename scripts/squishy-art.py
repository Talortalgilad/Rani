"""The art of the squishy workshop (SPEC-squishy.md 4). assets/english/raw/squishy-art.json lists it; the raw sheets are saved next to it.

  python3 scripts/squishy-art.py cut     the 18 shapes -> public/squishy/shapes/<id>.webp, the 9 props -> public/squishy/props/<id>.webp
                                         (512 x 512 transparent WebP, rembg, same method as scripts/park-art.py), the background -> public/squishy/bg/workshop.webp
  python3 scripts/squishy-art.py rim     the edges of the part maps cleaned (small pieces of a part that lie only in the outer band join the part around them: run after `parts`)
  python3 scripts/squishy-art.py back    the animals seen from behind (an optional sheet 'backs' of squishy-art.json: nine animals, the same order as the front sheet)
                                         -> public/squishy/shapes/<id>-back.webp
  python3 scripts/squishy-art.py partsback  the part map of every back picture -> public/squishy/maps/<id>-back.png. The parts are not found again: the colours of the parts of the
                                         FRONT picture (parts.json, `colors`) are the same on the back, and every pixel goes to the nearest of them (so part 3 is the same part
                                         on both sides, and the colours that Rani paints are the same on both). Run after `parts`.
  python3 scripts/squishy-art.py parts   for every shape: the PART MAP and the SHADING MAP in one lossless picture, public/squishy/maps/<id>.png,
                                         the numbers of the parts in src/games/squishy/parts.json, and the contact sheet (assets/squishy-parts-contact.png)
                                         that shows every part in its own colour, with the number of the parts and a warning for a shape whose division is not clean.

The picture of a map (RGB, 512 x 512, no alpha, because a browser turns a colour under a transparent pixel into nothing):  R = the part (0: outside, 1..n),
  G = shading (100 = the colour as it is, 200 = twice as bright),  B = highlight (0..255: the shine that is added on top, white). The alpha is that of shapes/<id>.webp.
At run time: colour of the part x shading, then a little white by the highlight. So the squishy is 3D and shiny in any colour, with no picture for each colour.

How the parts are found (Lab space, hue AND lightness, because in the dog and the monkey the difference between two parts is dark brown against light brown):
  1. k-means in (LW L, a, b) over the pixels of the inside of the shape, k = 8, then the two nearest centres are merged while they are closer than MERGE.
  2. the small islands (< ISLAND of the shape: the shine, the noise) join the part around them. A pattern that repeats (the spots of the giraffe, the chips of the cookie,
     the stripe of the lollipop) stays ONE part: its pieces are big enough, and they have the same colour, so they share a number.
  3. the borders are smoothed (a blur of the labels), and the edge of the shape takes the nearest part.
"""
import importlib.util, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from skimage.color import rgb2lab

RAW = 'assets/english/raw/'
SIZE = 512
DATA = json.load(open(RAW + 'squishy-art.json'))
MERGE = 13.0          # centres closer than this (in the units of the features) are one part
LW = 0.3             # the weight of the lightness (the light of a 3D picture is on every part, so the hue counts more)
THIN = 3              # a strip thinner than 2 x THIN pixels (the shine of an edge) joins the part next to it
ISLAND = 0.0018       # an island smaller than this share of the shape joins its neighbours
MIN_PART = 0.012      # a part smaller than this share is a warning (a speck is not a part)
# shapes whose default division is not right get their own numbers here (after looking at the contact sheet)
# k: how many parts the shape is made of (after looking at the picture), lw: the weight of the lightness, seeds: a pixel (x, y of the 512 picture) in each part, when the colours alone do not find them.
# With a k the centres are found by k-means (or started from the seeds) and are not merged.
OVERRIDE: dict[str, dict] = {
    # the animals and the cupcake: a 3D picture is lit, so one colour is spread over many lightnesses and k-means cuts by the light. Seeds (x, y of the 512 picture,
    # several for each part, in the light and in the shade) teach every pixel its part by the nearest seed colour.
    'cat': {'lw': 0.3, 'island': 0.004, 'seeds': [[(200, 100), (160, 300), (120, 420), (280, 330), (290, 410), (80, 330), (250, 190), (205, 115), (190, 118), (215, 112), (200, 455), (120, 455), (250, 440), (70, 405), (330, 400)], [(325, 70), (310, 90)], [(415, 235), (395, 300), (380, 370)], [(190, 350), (190, 400), (150, 330)]]},
    'dog': {'lw': 0.5, 'island': 0.004, 'seeds': [[(188, 130), (248, 300), (138, 420), (328, 420), (288, 130), (188, 195), (180, 250)], [(108, 110), (368, 100), (375, 150), (95, 160)], [(188, 360), (188, 320)], [(413, 320), (405, 345)]]},
    'rabbit': {'lw': 0.2, 'seeds': [[(250, 180), (230, 260), (130, 410), (300, 440), (340, 330), (240, 110)], [(200, 95), (300, 110), (210, 120)], [(225, 385), (215, 350), (235, 410)], [(375, 385), (370, 370)]]},
    'fish': {'lw': 0.25, 'seeds': [[(130, 250), (250, 190), (300, 300), (180, 330), (330, 170), (200, 130)], [(170, 385), (230, 410), (390, 200)], [(238, 80), (358, 290), (308, 430), (98, 430)], [(428, 180), (438, 330)]]},
    'bird': {'lw': 0.25, 'seeds': [[(200, 100), (150, 250), (300, 300), (90, 330), (250, 420), (170, 60)], [(160, 340), (170, 400)], [(155, 195), (90, 410), (230, 430)], [(420, 260), (380, 300)]]},
    'lion': {'lw': 0.7, 'island': 0.005, 'seeds': [[(108, 160), (188, 50), (338, 150), (128, 230), (338, 240), (188, 300), (120, 100), (240, 40), (330, 100), (300, 300), (100, 260), (250, 310), (150, 290)], [(208, 180), (208, 250), (288, 380), (138, 420), (248, 450), (338, 360), (178, 330), (208, 150), (250, 140), (170, 150), (250, 200), (200, 120), (108, 430), (268, 440), (318, 400), (188, 445), (128, 400), (88, 410), (330, 430)], [(198, 380), (203, 340)], [(403, 290), (415, 300), (398, 280)]]},
    'monkey': {'lw': 0.4, 'seeds': [[(250, 60), (300, 160), (110, 300), (260, 300), (90, 400), (300, 420)], [(150, 150), (150, 220), (200, 350), (180, 400), (260, 150)], [(100, 125), (360, 150)], [(425, 270), (390, 380)]]},
    'elephant': {'lw': 0.25, 'white': (3, 84, 205), 'island': 0.005, 'protect': (3,), 'seeds': [[(248, 120), (268, 330), (128, 420), (168, 270), (78, 60), (418, 80), (388, 230), (98, 200)], [(108, 110), (368, 140)], [(128, 230), (243, 235), (358, 345), (283, 410), (113, 385)], [(428, 310)]]},
    'giraffe': {'lw': 0.3, 'seeds': [[(180, 130), (230, 260), (140, 350), (300, 400), (250, 160)], [(200, 190), (210, 380), (130, 420), (270, 440), (330, 375)], [(240, 60), (310, 240), (385, 325)], [(170, 85), (315, 95)]]},
    'cupcake': {'lw': 0.3, 'seeds': [[(238, 230), (380, 230), (188, 200), (348, 240), (288, 160)], [(253, 95)], [(188, 320), (368, 320), (263, 50)], [(248, 400), (148, 420), (368, 420)]]},
    # the other shapes: k-means, with the number of parts that the picture has
    'donut': {'k': 2}, 'icecream': {'k': 2}, 'cookie': {'k': 2, 'lw': 0.5}, 'lollipop': {'k': 2}, 'apple': {'lw': 0.25, 'island': 0.004, 'seeds': [[(250, 300), (130, 300), (380, 300), (250, 420), (165, 205), (400, 230), (330, 180), (120, 400), (380, 400)], [(320, 70), (360, 60), (290, 100)], [(225, 70), (250, 120)]]}, 'star': {'k': 2}, 'flower': {'k': 2}, 'crown': {'k': 2},
}


def cut_shape(art, name, img, box, session):
    """The cut of scripts/english-art.py, with one more step: rembg takes a white or pale part INSIDE the shape for the page (the belly of the cat, the inside of the
    ears of the rabbit, the elephant and the monkey), so every enclosed hole of the alpha is filled back, with the colours of the picture. The hole of the donut is a real
    one (its white middle is the page): it stays transparent."""
    from rembg import remove
    y0, y1, x0, x1 = box
    m = int(0.04 * max(y1 - y0, x1 - x0)) + 8
    crop = img.crop((max(0, x0 - m), max(0, y0 - m), min(img.width, x1 + m), min(img.height, y1 + m)))
    pa = np.array(remove(crop, session=session, post_process_mask=True))[:, :, 3]
    fl, floodm = art.flat(crop, (255, 255, 255), 7)
    f = np.array(remove(fl, session=session, post_process_mask=True))[:, :, 3]
    f[ndi.binary_dilation(floodm, iterations=1)] = 0
    alpha = np.maximum(pa, np.where(ndi.binary_dilation(pa > 40, iterations=2), f, 0))
    solid = alpha > 128
    filled = ndi.binary_fill_holes(solid)
    rgb = np.array(crop)
    if name == 'donut':
        pale = (rgb.min(axis=2) > 225) & filled
        lab, k = ndi.label(pale)
        cy, cx = rgb.shape[0] / 2, rgb.shape[1] / 2
        for i in range(1, k + 1):
            comp = lab == i
            ys, xs = np.where(comp)
            if comp.sum() > 0.01 * filled.sum() and abs(ys.mean() - cy) < 0.2 * rgb.shape[0] and abs(xs.mean() - cx) < 0.2 * rgb.shape[1]:
                alpha[ndi.binary_dilation(comp, iterations=2)] = 0
    else:
        alpha[ndi.binary_dilation(filled & ~solid, iterations=2) & filled] = 255
    out = Image.fromarray(np.dstack([rgb, alpha]), 'RGBA')
    ys, xs = np.where(alpha > 12)
    tight = out.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    w, h = tight.size
    side = int(round(max(w, h) / (1 - 2 * art.PAD)))
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(tight, ((side - w) // 2, (side - h) // 2))   # the colours under a transparent pixel are kept too
    return canvas.resize((SIZE, SIZE), Image.LANCZOS)


def cut():
    spec = importlib.util.spec_from_file_location('art', os.path.join(os.path.dirname(__file__), 'english-art.py'))
    art = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(art)
    from rembg import new_session
    session = new_session('u2net')
    for sh in DATA['sheets']:
        out = f"public/squishy/{'shapes' if sh['kind'] == 'shapes' else 'props'}"
        os.makedirs(out, exist_ok=True)
        img = Image.open(RAW + sh['file']).convert('RGB')
        objs = art.find_objects(np.array(img), len(sh['order']), 3, None)
        assert len(objs) == len(sh['order']), (sh['file'], len(objs))
        for box, name in zip(objs, sh['order']):
            res = cut_shape(art, name, img, box, session) if sh['kind'] == 'shapes' else art.cut(img, box, session, None, True)
            res.save(f'{out}/{name}.webp', 'WEBP', quality=90, method=6, exact=True)
        print(sh['file'], len(objs), flush=True)
    os.makedirs('public/squishy/bg', exist_ok=True)
    for b in DATA['backgrounds']:
        im = Image.open(RAW + b['file']).convert('RGB')
        im = im.resize((1080, round(im.height * 1080 / im.width)), Image.LANCZOS)
        im.save('public/squishy/bg/workshop.webp', 'WEBP', quality=80, method=6)
        print('bg', im.size)


def kmeans(x, k, seed, iters=25):
    rng = np.random.default_rng(seed)
    c = x[rng.choice(len(x), 1)]
    for _ in range(k - 1):  # k-means++
        d = np.min(((x[:, None, :] - c[None]) ** 2).sum(-1), axis=1)
        c = np.vstack([c, x[rng.choice(len(x), 1, p=d / d.sum())]])
    for _ in range(iters):
        lab = np.argmin(((x[:, None, :] - c[None]) ** 2).sum(-1), axis=1)
        nc = np.array([x[lab == i].mean(0) if (lab == i).any() else c[i] for i in range(k)])
        if np.allclose(nc, c, atol=1e-3):
            break
        c = nc
    lab = np.argmin(((x[:, None, :] - c[None]) ** 2).sum(-1), axis=1)
    return c, lab, ((x - c[lab]) ** 2).sum()


def divide(rgba, merge=MERGE, island=ISLAND, k0=8, k=None, lw=LW, seeds=None, protect=(), white=None):
    """-> labels (0 outside, 1..n), L (the lightness 0..100), n"""
    a = rgba[:, :, 3]
    rgb = rgba[:, :, :3].astype(float) / 255
    lab = rgb2lab(rgb)
    inner = ndi.binary_erosion(a > 200, iterations=3)
    f = np.dstack([lab[:, :, 0] * lw, lab[:, :, 1], lab[:, :, 2]])
    px = f[inner]
    rng = np.random.default_rng(1)
    sample = px[rng.choice(len(px), min(len(px), 12000), replace=False)]
    if seeds:
        # one colour per seed (the median of a small patch of the picture), every pixel of the inside to the part of the nearest seed
        sc, sl = [], []
        for pi, pts in enumerate(seeds):
            for (x, y) in pts:
                patch = f[max(0, y - 2):y + 3, max(0, x - 2):x + 3].reshape(-1, 3)
                sc.append(np.median(patch, axis=0))
                sl.append(pi + 1)
        sc, sl = np.array(sc), np.array(sl)
        d = ((f.reshape(-1, 1, 3) - sc[None]) ** 2).sum(-1)
        full = sl[np.argmin(d, axis=1)].reshape(a.shape)
        full[~inner] = 0
        if white:
            # a part that is only pale and colourless (tusks, nails): by the lightness, not by a seed (the shine of the grey is near it in the colours, but not so light)
            part, thr, ymin = white   # ymin: only below this row (the shine on the forehead and the ear is not a tusk)
            rows = np.arange(full.shape[0])[:, None] >= ymin
            full[(full == part) & ~rows] = 1
            full[inner & rows & (lab[:, :, 0] > thr) & (np.abs(lab[:, :, 1]) < 8) & (np.abs(lab[:, :, 2]) < 8)] = part
        return refine(full, lab, a, inner, len(seeds), island, protect)
    best = None
    if k:
        k0, merge = k, 0.0
    for seed in range(6):
        c, _, inertia = kmeans(sample, k0, seed)
        if best is None or inertia < best[1]:
            best = (c, inertia)
    c = best[0]
    # merge the nearest centres while they are closer than `merge`
    groups = [[i] for i in range(len(c))]
    cent = [c[i].copy() for i in range(len(c))]
    cnt = [1.0] * len(c)
    lab0 = np.argmin(((px[:, None, :] - c[None]) ** 2).sum(-1), axis=1)
    cnt = [float((lab0 == i).sum()) for i in range(len(c))]
    while len(groups) > 1:
        best_d, bi, bj = 1e9, 0, 1
        for i in range(len(cent)):
            for j in range(i + 1, len(cent)):
                d = np.linalg.norm(cent[i] - cent[j])
                if d < best_d:
                    best_d, bi, bj = d, i, j
        if best_d >= merge:
            break
        tot = cnt[bi] + cnt[bj]
        cent[bi] = (cent[bi] * cnt[bi] + cent[bj] * cnt[bj]) / max(tot, 1)
        cnt[bi] = tot
        groups[bi] += groups[bj]
        del groups[bj], cent[bj], cnt[bj]
    cent = np.array(cent)
    # every pixel of the inside to the nearest centre
    full = np.argmin(((f.reshape(-1, 3)[:, None, :] - cent[None]) ** 2).sum(-1), axis=1).reshape(a.shape) + 1
    full[~inner] = 0
    return refine(full, lab, a, inner, len(cent), island, protect)


def refine(full, lab, a, inner, n, island, protect=()):
    """the same clean-up for every way of finding the parts: islands, thin strips, borders, the edge of the shape"""
    total = float(inner.sum())
    # the small islands join what is around them (never the pattern: its pieces are big enough)
    for _ in range(3):
        for p in range(1, n + 1):
            if p in protect:   # a part made of small pieces on purpose (the tusks and the nails of the elephant): its pieces are kept, as one part
                continue
            comp, m = ndi.label(full == p)
            if not m:
                continue
            sizes = ndi.sum(np.ones_like(comp), comp, index=np.arange(1, m + 1))
            for ci, s in enumerate(sizes, start=1):
                if s < island * total:
                    mask = comp == ci
                    ring = ndi.binary_dilation(mask, iterations=2) & ~mask & (full > 0)
                    if ring.any():
                        vals, cn = np.unique(full[ring], return_counts=True)
                        full[mask] = vals[np.argmax(cn)]
    # the part of small pieces on purpose (the tusks and the nails): each piece is made whole (closed, so no holes and no ragged edge) and the specks around are dropped, so it shows as ONE clean part
    for p in protect:
        m = full == p
        closed = ndi.binary_opening(ndi.binary_closing(m, iterations=2), iterations=1)
        comp, k = ndi.label(closed)
        keep = np.zeros_like(closed)
        for ci in range(1, k + 1):
            if (comp == ci).sum() >= 60:
                keep |= comp == ci
        idx = ndi.distance_transform_edt(~(full != p), return_distances=False, return_indices=True)
        others = np.where(m & ~keep, 0, full)   # the specks go to the part around them
        ring = ndi.binary_dilation(m & ~keep, iterations=2) & (full > 0) & ~m
        if ring.any():
            vals, cn = np.unique(full[ring], return_counts=True)
            others[m & ~keep] = vals[np.argmax(cn)]
        full = np.where(keep & (full > 0), p, others)
    # a lonely piece of a part (the shine on the forehead of the cat, white like the belly): when the part has only two or three pieces and this one is a small fraction of the
    # biggest, and one other part is all around it, it is not a part of its own (a pattern, with many pieces, is left alone)
    for p in range(1, n + 1):
        comp, m = ndi.label(full == p)
        if 2 <= m <= 3:
            sizes = ndi.sum(np.ones_like(comp), comp, index=np.arange(1, m + 1))
            big = sizes.max()
            for ci, sz in enumerate(sizes, start=1):
                if sz < 0.12 * big:
                    mask = comp == ci
                    ring = ndi.binary_dilation(mask, iterations=3) & ~mask & (full > 0)
                    vals, cn = np.unique(full[ring], return_counts=True)
                    if len(vals) and cn.max() >= 0.9 * cn.sum() and vals[np.argmax(cn)] != p:
                        full[mask] = vals[np.argmax(cn)]
    # a thin strip (a reflection on the rim, the dark line between two parts) is not a part: an opening takes it away, the nearest part takes its place
    if THIN:
        disk = ndi.generate_binary_structure(2, 1)
        keep = np.zeros_like(full)
        for p in range(1, n + 1):
            opened = ndi.binary_opening(full == p, structure=disk, iterations=THIN)
            keep[opened] = p
        gone = (full > 0) & (keep == 0)
        if gone.any():
            idx = ndi.distance_transform_edt(keep == 0, return_distances=False, return_indices=True)
            full = np.where(full > 0, keep[idx[0], idx[1]], 0)
    # parts that vanished are renumbered
    used = [p for p in range(1, n + 1) if (full == p).any()]
    remap = np.zeros(n + 2, dtype=int)
    for i, p in enumerate(used, start=1):
        remap[p] = i
    full = remap[full]
    n = len(used)
    # smooth the borders: a blur of every label, the biggest wins
    prob = np.stack([ndi.gaussian_filter((full == p).astype(float), 1.6) for p in range(1, n + 1)], axis=-1)
    sm = np.argmax(prob, axis=-1) + 1
    sm[~inner] = 0
    full = sm
    # the edge of the shape (the part of the picture that was eroded) takes the nearest part
    outer = a > 12
    idx = ndi.distance_transform_edt(full == 0, return_distances=False, return_indices=True)
    full = np.where(outer, full[idx[0], idx[1]], 0)
    return full, lab[:, :, 0], n




def metrics(full, n):
    total = float((full > 0).sum())
    out = {'parts': n, 'areas': [round(float((full == p).sum()) / total, 3) for p in range(1, n + 1)], 'pieces': []}
    tiny = 0.0
    for p in range(1, n + 1):
        comp, m = ndi.label(full == p)
        sizes = ndi.sum(np.ones_like(comp), comp, index=np.arange(1, m + 1)) if m else []
        out['pieces'].append(int(m))
        tiny += float(sum(s for s in sizes if s < 0.003 * total))
    out['tiny'] = round(tiny / total, 3)
    return out


def warnings(m):
    w = []
    if m['parts'] < 2:
        w.append('only one part')
    if m['parts'] > 5:
        w.append(f"{m['parts']} parts (more than 5)")
    if min(m['areas']) < MIN_PART:
        w.append('a part that is a speck')
    if m['tiny'] > 0.03:
        w.append('crumbs (small pieces)')
    return w


PALETTE = [(230, 57, 70), (42, 157, 143), (69, 123, 255), (255, 183, 3), (155, 93, 229), (0, 187, 249), (255, 119, 168), (120, 200, 60)]


def parts():
    shapes = [n for sh in DATA['sheets'] if sh['kind'] == 'shapes' for n in sh['order']]
    os.makedirs('public/squishy/maps', exist_ok=True)
    info = {}
    cells = []
    for name in shapes:
        rgba = np.array(Image.open(f'public/squishy/shapes/{name}.webp').convert('RGBA'))
        ov = OVERRIDE.get(name, {})
        full, L, n = divide(rgba, ov.get('merge', MERGE), ov.get('island', ISLAND), ov.get('k0', 8), ov.get('k'), ov.get('lw', LW), ov.get('seeds'), ov.get('protect', ()), ov.get('white'))
        # the shading: the lightness of every pixel against the median of its own part (so a part keeps its shine and its shade in any colour)
        shade = np.zeros(L.shape)
        spec = np.zeros(L.shape)
        colors = []
        for p in range(1, n + 1):
            m = full == p
            ref = max(float(np.median(L[m])), 8.0)
            shade[m] = np.clip(L[m] / ref, 0.25, 2.0)
            hi = ref + 0.45 * (100 - ref)
            spec[m] = np.clip((L[m] - hi) / max(100 - hi, 1), 0, 1)
            colors.append([int(v) for v in np.median(rgba[:, :, :3][m], axis=0)])
        # the edge of the shape is lit by the white of the page (the antialiasing): it takes the shading of the nearest pixel of the inside, so there is no pale outline in a dark colour
        core = ndi.binary_erosion(rgba[:, :, 3] > 200, iterations=4)
        near = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
        edge = (rgba[:, :, 3] > 0) & ~core
        shade[edge] = shade[near[0][edge], near[1][edge]]
        spec[edge] = spec[near[0][edge], near[1][edge]]
        mp = np.dstack([full.astype(np.uint8), np.clip(shade * 100, 0, 255).astype(np.uint8), (spec * 255).astype(np.uint8), rgba[:, :, 3]])
        Image.fromarray(mp[:, :, :3], 'RGB').save(f'public/squishy/maps/{name}.png', optimize=True)
        m = metrics(full, n)
        m['colors'] = colors
        m['warnings'] = warnings(m)
        info[name] = m
        print(f"{name:10s} {n} parts {m['areas']} pieces {m['pieces']} tiny {m['tiny']} {m['warnings'] or ''}", flush=True)
        cells.append((name, rgba, full, m))
    os.makedirs('src/games/squishy', exist_ok=True)
    json.dump(info, open('src/games/squishy/parts.json', 'w'), ensure_ascii=False, indent=1)
    contact(cells)


def contact(cells):
    W, H = 660, 340
    cols = 2
    rows = (len(cells) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * W, rows * H), (246, 244, 240))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
        small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
    except OSError:
        font = small = ImageFont.load_default()
    for i, (name, rgba, full, m) in enumerate(cells):
        x, y = (i % cols) * W, (i // cols) * H
        bg = Image.new('RGBA', (512, 512), (255, 255, 255, 255))
        bg.alpha_composite(Image.fromarray(rgba, 'RGBA'))
        cl = np.zeros((512, 512, 4), dtype=np.uint8)
        for p in range(1, m['parts'] + 1):
            cl[full == p] = (*PALETTE[(p - 1) % len(PALETTE)], 255)
        c2 = Image.new('RGBA', (512, 512), (255, 255, 255, 255))
        c2.alpha_composite(Image.fromarray(cl, 'RGBA'))
        sheet.paste(bg.convert('RGB').resize((290, 290), Image.LANCZOS), (x + 8, y + 40))
        sheet.paste(c2.convert('RGB').resize((290, 290), Image.LANCZOS), (x + 306, y + 40))
        bad = bool(m['warnings'])
        d.text((x + 8, y + 8), f"{name}: {m['parts']} parts" + ('   !! NOT CLEAN' if bad else ''), fill=(200, 20, 20) if bad else (20, 90, 40), font=font)
        for p in range(m['parts']):
            d.rectangle((x + 640, y + 44 + p * 22, x + 652, y + 56 + p * 22), fill=PALETTE[p % len(PALETTE)])
            d.text((x + 598, y + 43 + p * 22), f"{int(m['areas'][p] * 100)}%", fill=(60, 60, 60), font=small)
        if bad:
            d.rectangle((x + 2, y + 2, x + W - 3, y + H - 3), outline=(220, 30, 30), width=3)
            d.text((x + 8, y + H - 22), '; '.join(m['warnings'])[:60], fill=(200, 20, 20), font=small)
    sheet.save('assets/squishy-parts-contact.png')
    print('contact sheet: assets/squishy-parts-contact.png')


def rim():
    """Cleans the edges of the part maps (public/squishy/maps/<id>.png): a piece of a part that lies only in the outer band of the shape (not deeper than RIM_DEPTH pixels from the edge) and is small
    (under RIM_AREA pixels) is the lighter rim of the picture, not a part (the pink dots under the cookie): it joins the part around it, and its shading and highlight are taken from the nearest pixels that stayed (they were worked out against the lighter part).
      python3 scripts/squishy-art.py rim      (prints what it changed, and leaves a map alone when it has nothing to clean)"""
    RIM_DEPTH, RIM_AREA = 14, 600
    WIDER = {'cookie': (18, 700)}  # the cookie's pale underside breaks into pieces a little deeper than the others
    for sid in sorted(f[:-4] for f in os.listdir('public/squishy/maps') if f.endswith('.png')):
        a = np.array(Image.open(f'public/squishy/shapes/{sid}.webp').convert('RGBA'))[:, :, 3] > 128
        m = np.array(Image.open(f'public/squishy/maps/{sid}.png').convert('RGB'))
        part = m[:, :, 0].copy()
        dist = ndi.distance_transform_edt(a)
        depth_max, area_max = WIDER.get(sid, (RIM_DEPTH, RIM_AREA))
        changed = []
        moved = np.zeros_like(a)
        for k in [int(v) for v in np.unique(part[a]) if v]:
            lab, n = ndi.label(part == k)
            for i in range(1, n + 1):
                c = lab == i
                area = int(c.sum())
                depth = dist[c].max()
                # a small piece in the outer band, or a long thin crescent along the edge (its area is many times its depth squared: a round chip or an ear is not)
                if (area < area_max and depth <= depth_max) or (area < 4000 and depth <= 26 and area > 6 * depth * depth):
                    ring = ndi.binary_dilation(c, iterations=3) & ~c & a & (part != 0)
                    if ring.any():
                        part[c] = np.bincount(part[ring]).argmax()
                        moved |= c
                        changed.append((k, area))
        # the soft edge of the shape (alpha under the half) takes the part and the shading of the nearest pixel inside: a rim of another part there shows as pale dots
        alpha_full = np.array(Image.open(f'public/squishy/shapes/{sid}.webp').convert('RGBA'))[:, :, 3]
        soft = (alpha_full > 12) & ~a
        if soft.any():
            idx = ndi.distance_transform_edt(~a, return_distances=False, return_indices=True)
            nearest = part[idx[0], idx[1]]
            if (part[soft] != nearest[soft]).any():
                part[soft] = nearest[soft]
                for ch in (1, 2):
                    m[:, :, ch][soft] = m[:, :, ch][idx[0][soft], idx[1][soft]]
                changed.append((0, int(soft.sum())))
        if changed:
            m[:, :, 0] = part
            # the shading and the highlight of those pixels were worked out against the other part (a lighter one: the pale rim): they take the values of the nearest pixels that did not move
            if moved.any():
                idx = ndi.distance_transform_edt(moved | ~a, return_distances=False, return_indices=True)
                for ch in (1, 2):
                    src = m[:, :, ch]
                    src[moved] = src[idx[0][moved], idx[1][moved]]
            Image.fromarray(m).save(f'public/squishy/maps/{sid}.png', optimize=True)
            print(sid, 'rim pieces joined their neighbours:', changed)



# the parts of the FRONT picture that exist on the back (their numbers in parts.json, from 1): a part that is only on the front (the belly, the inside of an ear, the muzzle) is not on the back
BACK_PARTS = {'cat': [1, 2, 3], 'dog': [1, 2, 4], 'rabbit': [1, 4], 'fish': [1, 2, 3, 4], 'bird': [1, 3, 4], 'lion': [1, 2, 4], 'monkey': [1, 4], 'elephant': [1, 4], 'giraffe': [1, 2, 3]}


# seeds set by hand (x, y of the 512 picture of the back, like the OVERRIDE of the front) where the colours alone mix two parts: the part -> a few points in it, in the light and in the shade.
# Every pixel of the inside takes the part of the nearest seed colour, so each part is one clean area.
BACK_SEEDS = {
    # the fish: the orange sphere (1), the yellow middle (2), the teal fins (3), the red tail (4)
    'fish': {1: [(100, 200), (190, 180), (205, 205), (120, 120), (75, 270), (60, 330), (230, 435), (170, 300), (90, 150), (125, 135), (115, 140), (135, 130), (110, 125), (75, 350), (80, 365), (70, 340), (85, 320)], 2: [(300, 250), (280, 330), (335, 200), (310, 380), (250, 300), (70, 390)],
             3: [(250, 70), (300, 110), (110, 290), (118, 255), (160, 420), (150, 445), (420, 180), (385, 432)], 4: [(400, 260), (420, 350), (440, 400), (385, 235), (445, 225)]},
    # the dog: the brown body and head (1), the two ears whole (2), the red tail (4)
    'dog': {1: [(250, 200), (250, 330), (150, 350), (330, 330), (250, 100), (260, 430), (200, 150), (300, 150)], 2: [(130, 150), (120, 200), (150, 100), (160, 230), (140, 125), (370, 120), (400, 170), (410, 195), (330, 70), (150, 60), (165, 80), (110, 215), (385, 55), (375, 45), (415, 185), (400, 200)],
            4: [(345, 380), (330, 430), (332, 445)]},
}


# a part that may only be inside these boxes (x0, y0, x1, y1 of the 512 picture): the cream of the ears of the dog is the ears, never the light brown of an arm or of the highlight of the head
BACK_ZONES = {'dog': {2: [(70, 30, 205, 265), (332, 20, 445, 230)]},
              # the teal of the fish is its fins (top, side, bottom, the two small ones at the tail), nothing on the round body
              'fish': {3: [(170, 15, 360, 190), (65, 205, 175, 375), (95, 375, 235, 475), (330, 150, 480, 205), (320, 395, 440, 470)]}}


# parts that show on the picture of a run and not from standing (the pink inside of the ears of the elephant, seen from behind)
RUN_EXTRA = {'elephant': [2]}
# where a part may be in the picture of the first run (the same for the mirror, x -> 512 - x)
RUN_ZONES = {'dog': {2: [(95, 25, 215, 235), (300, 15, 430, 200)]}}


# the pads of the raised foot, as points of the picture of the first run (x, y of the 512 picture; the second picture is the mirror: x -> 512 - x). The pad is small, and a few points in it are enough.
RUN_PAD_SEEDS = {
    'cat': [(353, 457), (350, 461), (357, 453)], 'dog': [(362, 457), (358, 462), (366, 453)], 'rabbit': [(336, 461), (333, 465), (340, 457)],
    'lion': [(362, 461), (358, 465), (366, 457)], 'monkey': [(358, 457), (355, 461), (362, 453)], 'elephant': [(355, 457), (352, 461), (359, 453)],
}


def find_pad(rgba, lab, inner, name='', suffix=''):
    """the colour of the pads of the raised foot: the median of small patches round the points set by hand (see RUN_PAD_SEEDS) -> (rgb, None), or None (the bird has no pads: its feet are yellow)"""
    pts = RUN_PAD_SEEDS.get(name)
    if not pts:
        return None
    patches = []
    for (x, y) in pts:
        if suffix == '-back-run2':
            x = 511 - x
        patches.append(rgba[max(0, y - 2):y + 3, max(0, x - 2):x + 3, :3].reshape(-1, 3))
    return np.median(np.vstack(patches), axis=0), None


def back():
    """the sheet of the animals from behind: the same cut as the front"""
    sh = DATA.get('backs')
    if not sh:
        print('no "backs" in squishy-art.json')
        return
    # the optional pictures of a run (two frames of every animal from behind, 3x3 sheets in the same order): "backRun1" and "backRun2" in squishy-art.json -> <id>-back-run1.webp, <id>-back-run2.webp
    sheets = [(sh, '-back')] + [(DATA[f'backRun{n}'], f'-back-run{n}') for n in (1, 2) if DATA.get(f'backRun{n}')]
    spec = importlib.util.spec_from_file_location('art', os.path.join(os.path.dirname(__file__), 'english-art.py'))
    art = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(art)
    from rembg import new_session
    session = new_session('u2net')
    for sh, suffix in sheets:
        img = Image.open(RAW + sh['file']).convert('RGB')
        objs = art.find_objects(np.array(img), len(sh['order']), 3, None)
        assert len(objs) == len(sh['order']), (sh['file'], len(objs))
        for box, name in zip(objs, sh['order']):
            cut_shape(art, name, img, box, session).save(f'public/squishy/shapes/{name}{suffix}.webp', 'WEBP', quality=90, method=6, exact=True)
        print(sh['file'], suffix, len(objs), flush=True)


def parts_back(shapes_dir='public/squishy/shapes', maps_dir='public/squishy/maps', parts_json='src/games/squishy/parts.json'):
    info = json.load(open(parts_json))
    # the picture from behind and the optional two of a run (for those the parts are found by colour only: the hand-set seeds and zones are for the standing picture)
    todo = [(name, m, suffix) for name, m in info.items() for suffix in ('-back', '-back-run1', '-back-run2')]
    for name, m, suffix in todo:
        path = f'{shapes_dir}/{name}{suffix}.webp'
        if not os.path.exists(path):
            continue
        rgba = np.array(Image.open(path).convert('RGBA'))
        ov = OVERRIDE.get(name, {})
        lw = ov.get('lw', LW)
        a = rgba[:, :, 3]
        lab = rgb2lab(rgba[:, :, :3].astype(float) / 255)
        inner = ndi.binary_erosion(a > 200, iterations=3)
        allowed = BACK_PARTS.get(name, list(range(1, len(m['colors']) + 1)))
        f = np.dstack([lab[:, :, 0] * lw, lab[:, :, 1], lab[:, :, 2]])
        if name in BACK_SEEDS and suffix == '-back':
            # by hand: one colour per seed (the median of a small patch), every pixel to the part of the nearest seed
            sc, sl = [], []
            for part, pts in BACK_SEEDS[name].items():
                for (x, y) in pts:
                    sc.append(np.median(f[max(0, y - 2):y + 3, max(0, x - 2):x + 3].reshape(-1, 3), axis=0))
                    sl.append(part)
            sc, sl = np.array(sc), np.array(sl)
            dist = ((f.reshape(-1, 1, 3) - sc[None]) ** 2).sum(-1)
            for part, boxes in (BACK_ZONES.get(name, {}) if suffix == '-back' else {}).items():
                zone = np.zeros(a.shape, bool)
                for (x0, y0, x1, y1) in boxes:
                    zone[y0:y1, x0:x1] = True
                dist[np.ix_((~zone).reshape(-1), np.where(sl == part)[0])] = 1e9
            full = sl[np.argmin(dist, axis=1)].reshape(a.shape)
        else:
            ref_parts = list(allowed)
            ref_rgb = [m['colors'][i - 1] for i in allowed]
            if suffix != '-back':
                # a picture of a run: more parts show than from standing (the inside of the ears of the elephant), and the pads of the raised foot: each pad goes to the part of the FRONT picture whose original
                # colour is the nearest to its own
                for extra in RUN_EXTRA.get(name, []):
                    if extra not in ref_parts:
                        ref_parts.append(extra)
                        ref_rgb.append(m['colors'][extra - 1])
                pad = find_pad(rgba, lab, inner, name, suffix)
                if pad is not None:
                    pad_rgb, _ = pad
                    front_lab = rgb2lab(np.array(m['colors'], dtype=float)[None] / 255)[0]
                    pad_lab = rgb2lab(np.array(pad_rgb, dtype=float)[None, None] / 255)[0, 0]
                    part = int(np.argmin(((front_lab - pad_lab) ** 2).sum(-1))) + 1
                    ref_parts.append(part)
                    ref_rgb.append([int(v) for v in pad_rgb])
                    print(f"  {name}{suffix}: the pads {tuple(int(v) for v in pad_rgb)} -> part {part} of the front picture (colour {m['colors'][part - 1]})", flush=True)
            ref = rgb2lab(np.array(ref_rgb, dtype=float)[None] / 255)[0] * np.array([lw, 1, 1])
            dist = ((f.reshape(-1, 1, 3) - ref[None]) ** 2).sum(-1)
            if suffix != '-back':
                # the cream of the ears of the dog is the ears only (the second picture is the mirror of the first)
                for part, boxes in RUN_ZONES.get(name, {}).items():
                    zone = np.zeros(a.shape, bool)
                    for (x0, y0, x1, y1) in boxes:
                        if suffix == '-back-run2':
                            x0, x1 = 512 - x1, 512 - x0
                        zone[y0:y1, x0:x1] = True
                    dist[np.ix_((~zone).reshape(-1), [i for i, q in enumerate(ref_parts) if q == part])] = 1e9
            full = np.array(ref_parts)[np.argmin(dist, axis=1)].reshape(a.shape)
        full[~inner] = 0
        n = len(m['colors'])
        # smoothing of the borders and the loose specks (not `refine`: it renumbers the parts, and here the numbers are those of the front)
        stack = np.stack([ndi.gaussian_filter((full == p).astype(float), 3.0) for p in allowed])
        full = np.where(inner, np.array(allowed)[np.argmax(stack, axis=0)], 0)
        # the islands (a piece of a part smaller than 0.5% of the shape) join the part around them: the same rule as in the workshop
        total = float(inner.sum())
        for _ in range(2):
            for part in allowed:
                lab_c, kc = ndi.label(full == part)
                for i in range(1, kc + 1):
                    comp = lab_c == i
                    if comp.sum() < 0.005 * total:
                        ring = ndi.binary_dilation(comp, iterations=2) & ~comp & inner
                        around = full[ring]
                        around = around[around != part]
                        if len(around):
                            full[comp] = np.bincount(around).argmax()
        # thin strips of the body colour inside the zone of another part (the seam of the ear and the head) are that part too: a part must be one clean area
        for part, boxes in (BACK_ZONES.get(name, {}) if suffix == '-back' else {}).items():
            zone = np.zeros(a.shape, bool)
            for (x0, y0, x1, y1) in boxes:
                zone[y0:y1, x0:x1] = True
            for other in allowed:
                if other == part:
                    continue
                m = (full == other) & zone
                thin = m & ~ndi.binary_opening(m, iterations=3)
                # only the strips that touch the part (not the body itself)
                full[thin & ndi.binary_dilation(full == part, iterations=2)] = part
        # the edge of the shape takes the nearest part
        edge = (a > 0) & ~inner
        near = ndi.distance_transform_edt(~inner, return_distances=False, return_indices=True)
        full[edge] = full[near[0][edge], near[1][edge]]
        L = lab[:, :, 0]
        shade = np.zeros(L.shape)
        spec = np.zeros(L.shape)
        for p in range(1, n + 1):
            mk = full == p
            if not mk.any():
                continue
            r0 = max(float(np.median(L[mk])), 8.0)
            shade[mk] = np.clip(L[mk] / r0, 0.25, 2.0)
            hi = r0 + 0.45 * (100 - r0)
            spec[mk] = np.clip((L[mk] - hi) / max(100 - hi, 1), 0, 1)
        core = ndi.binary_erosion(a > 200, iterations=4)
        near = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
        edge = (a > 0) & ~core
        shade[edge] = shade[near[0][edge], near[1][edge]]
        spec[edge] = spec[near[0][edge], near[1][edge]]
        Image.fromarray(np.dstack([full.astype(np.uint8), np.clip(shade * 100, 0, 255).astype(np.uint8), (spec * 255).astype(np.uint8)]), 'RGB').save(f'{maps_dir}/{name}{suffix}.png', optimize=True)
        areas = [int((full == p).sum()) for p in range(1, n + 1)]
        tot = max(sum(areas), 1)
        miss = [p for p in allowed if areas[p - 1] / tot < 0.004]
        print(f"{name}{suffix}  {n} parts, shares {[round(x / tot, 3) for x in areas]}" + (f"  NOT MATCHED (almost nothing found): parts {miss}" if miss else ''), flush=True)


if __name__ == '__main__':
    for step in sys.argv[1:] or ['cut', 'parts', 'rim']:  # `back` and `partsback` are separate (they need the sheet of the backs)
        {'cut': cut, 'parts': parts, 'rim': rim, 'back': back, 'partsback': parts_back}[step]()
