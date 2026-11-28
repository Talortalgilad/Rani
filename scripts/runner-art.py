"""The art of the runner game (the chase of the balloons, SPEC-runner.md). assets/runner-raw/runner-art.json lists the JPG files (kept in assets/runner-raw/).

  python3 scripts/runner-art.py items   the four 3x3 sheets -> public/runner/items/<id>.webp (512 x 512, transparent), shadows of the floor removed
  python3 scripts/runner-art.py bg      the three backgrounds -> public/runner/bg/<id>.webp (1080 x 1920)
  python3 scripts/runner-art.py backs   the nine animals from behind -> public/squishy/shapes/<id>-back.webp (the rabbit from the picture on green: a chroma key),
                                        then `python3 scripts/squishy-art.py partsback` makes the part maps (see there)
  python3 scripts/runner-art.py runs    the two pictures of a run for seven animals (assets/runner-raw/animals-back-run.jpg + the rabbit on green) -> shapes/<id>-back-run1.webp and -run2.webp (the mirror), then `squishy-art.py partsback`
  python3 scripts/runner-art.py sheet   the contact sheets (assets/runner-items-contact.png on a dark ground, assets/runner-backs-contact.png)

The files are JPG: the white of the page is not pure and the shadows under the objects are soft and grey. The page and the shadows are found as the pale, colourless area that touches the edge of the
crop (a flood from the edge), and removed; what is enclosed by the object stays (a white rim, the white of an eye).
"""
import importlib.util, json, os, sys
import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as ndi

RAW = 'assets/runner-raw/'
SIZE = 512
PAD = 0.05
spec = importlib.util.spec_from_file_location('art', os.path.join(os.path.dirname(__file__), 'english-art.py'))
art = importlib.util.module_from_spec(spec)
spec.loader.exec_module(art)
DATA = json.load(open(RAW + 'runner-art.json'))
ANIMALS = ['cat', 'dog', 'rabbit', 'fish', 'bird', 'lion', 'monkey', 'elephant', 'giraffe']
BACK_FILE = 'Gemini_Generated_Image_mkvpqtmkvpqtmkvp.jpg'
RABBIT_FILE = 'Gemini_Generated_Image_g3rym5g3rym5g3ry.jpg'
# the animals running, from behind (assets/runner-raw/animals-back-run.jpg: 3x3 in the order of ANIMALS, the right leg up; the rabbit again on green). The fish and the giraffe are not used (not symmetric in this view): they hop.
RUN_FILE = 'animals-back-run.jpg'
RUN_RABBIT = 'rabbit-back-run-green.jpg'
RUN_ANIMALS = ['cat', 'dog', 'rabbit', 'bird', 'lion', 'monkey', 'elephant']
# per item: what to do beyond the general cut ('soft': keep the soft edge of the rembg mask; 'specks': remove loose specks; 'skip': not used)
ITEM = {'cottontree': {'soft': True}, 'tree': {'holes': 900}, 'cart': {'glass': True}, 'lookback': {'skip': True}, 'magnet': {'specks': 0.02}, 'boost': {'specks': 0.02}, 'gate': {'specks': 0.02}, 'gate_right': {'skip': True}}

# lookback: drawn with two bunches by mistake; erasing the right one cut the face (the face is lighter than the body), so it is NOT used


def light_flood(rgb, grey=30, bright=170):
    """the pale colourless area that touches the edge of the crop: the page and its soft shadows"""
    a = rgb.astype(int)
    light = (a.min(axis=2) > bright) & ((a.max(axis=2) - a.min(axis=2)) < grey)
    lab, _ = ndi.label(light)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    return np.isin(lab, edge[edge > 0])


def finish(crop, alpha):
    """alpha (0..255) -> a 512 x 512 WebP picture with the object in the middle"""
    out = Image.fromarray(np.dstack([np.array(crop), alpha.astype(np.uint8)]), 'RGBA')
    ys, xs = np.where(alpha > 12)
    tight = out.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    w, h = tight.size
    side = int(round(max(w, h) / (1 - 2 * PAD)))
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.paste(tight, ((side - w) // 2, (side - h) // 2))
    return canvas.resize((SIZE, SIZE), Image.LANCZOS)


def erase_right_bunch(rgb, alpha):
    """lookback: the right-hand bunch of balloons (and its strings) was drawn by mistake. Everything on the right of the bird that is not the bird (dark purple body, its eyes, the orange beak) goes."""
    h, w = alpha.shape
    a = rgb.astype(int)
    lum = a.sum(axis=2) / 3
    purple = (lum < 120) & (a[:, :, 2] > a[:, :, 1] + 15)
    lab, k = ndi.label(purple)
    areas = ndi.sum(purple, lab, index=np.arange(1, k + 1))
    body = lab == (1 + int(np.argmax(areas)))
    prot = ndi.binary_fill_holes(ndi.binary_dilation(body, iterations=10))
    beak = (a[:, :, 0] > 200) & (a[:, :, 1] > 90) & (a[:, :, 1] < 215) & (a[:, :, 2] < 120) & (a[:, :, 0] - a[:, :, 2] > 110)
    near_body = ndi.binary_dilation(prot, iterations=45)
    bk = ndi.binary_dilation(beak & near_body, iterations=3)
    prot |= ndi.binary_fill_holes(ndi.binary_closing(bk, iterations=12)) & near_body
    region = np.zeros((h, w), bool)
    region[: int(0.62 * h), int(0.485 * w):] = True
    return region & ~prot


def cut_one(img, box, session, name='', soft=False, specks=0.0, grey=30, bright=170, erase=None, holes=0, close=0, glass=False):
    from rembg import remove
    y0, y1, x0, x1 = box
    m = int(0.04 * max(y1 - y0, x1 - x0)) + 8
    crop = img.crop((max(0, x0 - m), max(0, y0 - m), min(img.width, x1 + m), min(img.height, y1 + m)))
    rgb = np.array(crop)
    pa = np.array(remove(crop, session=session, post_process_mask=True))[:, :, 3]
    flood = light_flood(rgb, grey, bright)
    # the object: what rembg found (grown a little, so that a white part that it ate comes back) and that is not page or shadow
    near = ndi.binary_dilation(pa > 40, iterations=6)
    core = near & ~flood
    # a pale fringe on the outside edge (the white of the page that the JPG smeared into the edge): pale pixels near the page go
    pale = (rgb.astype(int).min(axis=2) > 200) & ((rgb.astype(int).max(axis=2) - rgb.astype(int).min(axis=2)) < min(35, grey + 2))
    core &= ~(pale & ndi.binary_dilation(flood, iterations=4))
    if holes:
        # small pale gaps that are shut in (between the leaves and the trunk) are page too
        lightin = (rgb.astype(int).min(axis=2) > 200) & ((rgb.astype(int).max(axis=2) - rgb.astype(int).min(axis=2)) < 35) & core
        lab, k = ndi.label(lightin)
        for i, a in enumerate(ndi.sum(lightin, lab, index=np.arange(1, k + 1))):
            if a < holes:
                core &= ~ndi.binary_dilation(lab == i + 1, iterations=1)
    if close:
        # a part that is glass (the pale panes of the cart) was taken for page: the gap between the parts is shut again, with the colours of the picture
        shut = ndi.binary_closing(core, structure=np.ones((close, 3)))
        core |= shut & ~flood
    # the shadow that rembg kept inside its mask: pale and colourless and far from the middle of the object is flooded already; what remains is the object
    alpha = np.where(core, 255, 0).astype(float)
    if soft:
        alpha = np.where(core, np.maximum(pa, 160), 0).astype(float)
    else:
        alpha = ndi.gaussian_filter(alpha, 0.8)
    alpha = np.where(core | (alpha > 0), alpha, 0)
    # no white fringe: the edge is taken in by one pixel
    alpha = np.minimum(alpha, ndi.grey_erosion(alpha, size=(3, 3)) + 40 if not soft else alpha)
    alpha[~ndi.binary_dilation(core, iterations=1)] = 0
    if erase == 'bunch':
        alpha[erase_right_bunch(rgb, alpha)] = 0
    if glass:
        # the pale glass panes of the popcorn cart were taken for page: the two parts get posts and a faint pane between them
        lab, k = ndi.label(alpha > 40)
        areas = ndi.sum(alpha > 40, lab, index=np.arange(1, k + 1))
        top, bot = sorted(np.argsort(-areas)[:2] + 1, key=lambda i: ndi.center_of_mass(lab == i)[0])
        ys, xs = np.where(lab == top)
        ys2, xs2 = np.where(lab == bot)
        ya, yb = ys.max(), ys2.min()
        xa = max(xs.min(), xs2.min()) + int(0.04 * (xs.max() - xs.min()))
        xb = min(xs.max(), xs2.max()) - int(0.04 * (xs.max() - xs.min()))
        for x in range(xa, xb):
            for y in range(ya, yb + 1):
                alpha[y, x] = max(alpha[y, x], 70)
        for x0_ in (xa, xb - 9):
            alpha[ya:yb + 1, x0_:x0_ + 9] = 255
        rgb2 = np.array(crop)
        rgb2[ya:yb + 1, xa:xb] = (205, 228, 246)
        for x0_ in (xa, xb - 9):
            rgb2[ya:yb + 1, x0_:x0_ + 9] = (160, 195, 225)
        crop = Image.fromarray(rgb2)
    if specks:
        lab, k = ndi.label(alpha > 40)
        if k > 1:
            areas = ndi.sum(alpha > 40, lab, index=np.arange(1, k + 1))
            keep = np.isin(lab, [i + 1 for i, a in enumerate(areas) if a >= specks * areas.max() * 8 or a == areas.max()])
            alpha[~ndi.binary_dilation(keep, iterations=2)] = 0
    return finish(crop, alpha), crop, alpha


def sheet_objects(img, n=9):
    return art.find_objects(np.array(img), n, 3, None)


def items():
    from rembg import new_session
    session = new_session('u2net')
    os.makedirs('public/runner/items', exist_ok=True)
    for sh in DATA['sheets']:
        img = Image.open(RAW + sh['file']).convert('RGB')
        objs = sheet_objects(img, len(sh['order']))
        assert len(objs) == len(sh['order']), (sh['file'], len(objs))
        for box, name in zip(objs, sh['order']):
            o = ITEM.get(name, {})
            if o.get('skip'):
                continue
            res, _, _ = cut_one(img, box, session, name, o.get('soft', False), o.get('specks', 0.0), erase=o.get('erase'), holes=o.get('holes', 0), close=o.get('close', 0), glass=o.get('glass', False))
            res.save(f'public/runner/items/{name}.webp', 'WEBP', quality=90, method=6, exact=True)
        print(sh['name'], len(objs), flush=True)


def chroma(path, key=(10, 200, 90)):
    """the rabbit on green: a key by colour, with the green spill taken out of the edges (the edge of a white body on green is greenish)"""
    img = Image.open(path).convert('RGB')
    a = np.array(img).astype(float)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    green = g - np.maximum(r, b)                      # how much greener than the others: the page is about 120, white is 0
    alpha = np.clip(1 - (green - 25) / 55, 0, 1)        # a soft edge between 25 (object) and 80 (page)
    alpha = ndi.grey_erosion(alpha, size=(3, 3))        # one pixel in: the mixed edge goes
    alpha = ndi.gaussian_filter(alpha, 0.6)
    # the spill: no pixel is greener than its red and blue
    g2 = np.minimum(g, np.maximum(r, b))
    out = np.dstack([r, g2, b]).clip(0, 255).astype(np.uint8)
    # what remains of the page as loose specks goes
    lab, k = ndi.label(alpha > 0.5)
    if k > 1:
        areas = ndi.sum(alpha > 0.5, lab, index=np.arange(1, k + 1))
        alpha[~ndi.binary_dilation(lab == 1 + int(np.argmax(areas)), iterations=3)] = 0
    box = np.where(alpha > 0.05)
    crop = Image.fromarray(out)
    return finish(crop, (alpha * 255))


def backs():
    from rembg import new_session
    session = new_session('u2net')
    img = Image.open(RAW + BACK_FILE).convert('RGB')
    objs = sheet_objects(img, 9)
    assert len(objs) == 9, len(objs)
    for box, name in zip(objs, ANIMALS):
        if name == 'rabbit':
            res = chroma(RAW + RABBIT_FILE)     # white on white in the sheet: the one on green is used
        else:
            # the grey elephant has pale highlights that look like the shadows of the page: a stricter test for it
            res, _, _ = cut_one(img, box, session, name, grey=18 if name == 'elephant' else 14, bright=212 if name == 'elephant' else 175)
        res.save(f'public/squishy/shapes/{name}-back.webp', 'WEBP', quality=90, method=6, exact=True)
    print('backs', len(objs), flush=True)


def _axis(a):
    """the axis of the body and the head: the middle of what is opaque in the upper part (the head and the body; the raised leg and the arms are lower or small)"""
    ys, xs = np.where(a > 40)
    y0, y1 = ys.min(), ys.max()
    sel = (ys >= y0 + 0.04 * (y1 - y0)) & (ys <= y0 + 0.5 * (y1 - y0))
    return float(xs[sel].mean())


def _head_width(a):
    ys, xs = np.where(a > 40)
    y0, y1 = ys.min(), ys.max()
    ws = []
    for y in range(int(y0 + 0.06 * (y1 - y0)), int(y0 + 0.28 * (y1 - y0))):
        row = np.where(a[y] > 40)[0]
        if len(row):
            ws.append(row.max() - row.min())
    return float(np.median(ws))


def _bottom(a):
    return int(np.where(a > 40)[0].max())


def runs():
    """the two pictures of a run: the picture as it is, and its mirror. Both are brought to the size of the standing picture from behind (by the width of the head), the bottom of the planted foot
    stands where the bottom of the standing one stands, and the AXIS of the body and the head is at the middle of the 512 picture: the mirror is made round it, so that the squishy does not jump
    sideways between the steps."""
    from rembg import new_session
    session = new_session('u2net')
    sheet = Image.open(RAW + RUN_FILE).convert('RGB')
    objs = sheet_objects(sheet, 9)
    assert len(objs) == 9, len(objs)
    for box, name in zip(objs, ANIMALS):
        if name not in RUN_ANIMALS:
            continue
        if name == 'rabbit':
            res = chroma(RAW + RUN_RABBIT)
        else:
            res, _, _ = cut_one(sheet, box, session, name, grey=18 if name == 'elephant' else 14, bright=212 if name == 'elephant' else 175)
        run = np.array(res)
        ax = _axis(run[:, :, 3])
        im = Image.fromarray(run, 'RGBA')
        # the axis of the body and the head at the middle of the picture (the picture itself stays as it is: the size of the standing picture is matched at run time, by the head)
        shift = int(round(256 - ax))
        canvas = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
        canvas.paste(im, (shift, 0), im)
        a2 = np.array(canvas)[:, :, 3]
        ys, xs = np.where(a2 > 12)
        k = 1.0
        while xs.min() <= 3 or xs.max() >= 508:
            # it would reach the edge: a little smaller, round the axis, and the same for the other frame (it is its mirror)
            k *= 0.96
            sm = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            canvas = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
            canvas.paste(sm, (int(round(256 - ax * k)), int(round((512 - sm.height) / 2))), sm)
            ys, xs = np.where(np.array(canvas)[:, :, 3] > 12)
        canvas.save(f'public/squishy/shapes/{name}-back-run1.webp', 'WEBP', quality=90, method=6, exact=True)
        ImageOps.mirror(canvas).save(f'public/squishy/shapes/{name}-back-run2.webp', 'WEBP', quality=90, method=6, exact=True)
        print(f'{name}: axis {ax:.0f} -> 256 (shifted {shift}), scale {k:.2f}, x {xs.min()}..{xs.max()}', flush=True)


def bg():
    os.makedirs('public/runner/bg', exist_ok=True)
    for b in DATA['backgrounds']:
        im = Image.open(RAW + b['file']).convert('RGB')
        im = im.resize((1080, int(round(im.height * 1080 / im.width))), Image.LANCZOS)
        if im.height != 1920:
            top = (im.height - 1920) // 2
            im = im.crop((0, top, 1080, top + 1920))
        im.save(f"public/runner/bg/{b['id']}.webp", 'WEBP', quality=82, method=6)
        print(b['id'], im.size, flush=True)


if __name__ == '__main__':
    for step in sys.argv[1:] or ['items', 'bg']:
        {'items': items, 'bg': bg, 'backs': backs, 'runs': runs}[step]()
