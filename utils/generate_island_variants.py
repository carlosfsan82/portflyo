"""Village-style island art (Req 25.1) and the sheet packer (Req 26.3, 26.4). Offline only; see utils/README.md.
Everything is drawn at 1x on the island's 16-px grid, using the island's own palette plus a few accents."""
import argparse, math, json, random, os
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import ConvexHull, Delaunay

N = 16                  # ISLAND_FRAMES in src/lib/world/constants.ts
MAX_TEXTURE_PX = 4096   # MAX_TEXTURE_PX in src/lib/world/constants.ts
SHOAL_RING_PX = 64      # SHOAL_RING_PX in src/lib/world/constants.ts

# ---------- packing ----------
def grid(w, h):
    """columns x rows (product N) with the smallest longer sheet side, both sides <= MAX_TEXTURE_PX"""
    fits = [(c, N // c) for c in range(1, N + 1) if N % c == 0 and c * w <= MAX_TEXTURE_PX and N // c * h <= MAX_TEXTURE_PX]
    if not fits: raise SystemExit(f'{w} x {h} frames do not fit a {MAX_TEXTURE_PX} px sheet')
    return min(fits, key=lambda g: max(g[0] * w, g[1] * h))

assert grid(576, 576) == (4, 4) and grid(1120, 400) == (2, 8) and grid(928, 400) == (2, 8)  # Req 26.3

def pack(frames, out, id):
    """write sheet.png, PixiJS sheet.json (f00..f15 in play order, animations.loop) and frame0.png"""
    assert len(frames) == N, f'expected {N} frames, got {len(frames)}'
    w, h = frames[0].size; cols, rows = grid(w, h)
    names = [f'f{i:02d}' for i in range(N)]
    pos = [(i % cols * w, i // cols * h) for i in range(N)]
    sheet = Image.new('RGBA', (cols * w, rows * h))
    for fr, p in zip(frames, pos): sheet.paste(fr, p)
    os.makedirs(out, exist_ok=True)
    sheet.save(f'{out}/sheet.png', optimize=True)
    frames[0].save(f'{out}/frame0.png', optimize=True)
    data = {'frames': {n: {'frame': {'x': x, 'y': y, 'w': w, 'h': h}} for n, (x, y) in zip(names, pos)},
            'animations': {'loop': names},
            'meta': {'image': 'sheet.png', 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}}
    with open(f'{out}/sheet.json', 'w') as fh: json.dump(data, fh, indent=1)
    print(id, f'{cols} x {rows}', f'{sheet.width} x {sheet.height}', os.path.getsize(f'{out}/sheet.png') // 1024, 'KB')

# ---------- arguments ----------
def xy(s):
    x, y = s.split(','); return int(x), int(y)

ap = argparse.ArgumentParser(description='Draw the 16 Village frames for one island and pack them, pack an existing strip, or pad a flat island.')
src = ap.add_mutually_exclusive_group(required=True)
src.add_argument('--input', help='ringed island PNG to animate')
src.add_argument('--strip', help='existing horizontal strip of 16 frames; skips generation and only packs')
src.add_argument('--pad', help=f'un-ringed island PNG; adds a {SHOAL_RING_PX} px deep-water ring and writes frame0.png only')
ap.add_argument('--out', required=True, help='output folder, e.g. static/islands/xp')
ap.add_argument('--id', required=True, help='island id from src/lib/world/world.ts')
ap.add_argument('--dock', type=xy, metavar='X,Y', help='top of the dock, which runs 30 px south (default: shore at 70 deg)')
ap.add_argument('--lighthouse', type=xy, metavar='X,Y', help='base of the lighthouse (default: shore at -135 deg)')
ap.add_argument('--path-row', type=int, metavar='Y', help='row the villagers walk (default: row with the most path pixels)')
ap.add_argument('--beam', action='store_true', help='also draw the rotating lighthouse beam')
ap.add_argument('--no-lighthouse', action='store_true', help='draw no lighthouse')
args = ap.parse_args()
if args.no_lighthouse and (args.beam or args.lighthouse): ap.error('--no-lighthouse cannot be combined with --beam or --lighthouse')

if args.strip:
    strip = Image.open(args.strip).convert('RGBA')
    if strip.width % N: ap.error(f'strip width {strip.width} is not a multiple of {N}')
    w = strip.width // N
    pack([strip.crop((i * w, 0, i * w + w, strip.height)) for i in range(N)], args.out, args.id)
    raise SystemExit

INK = (67, 74, 95); TREE_INK = (53, 86, 81)
GRASS = (182, 213, 60); GRASS_DOT = (201, 231, 80); GRASS_DARK = (167, 197, 47)
FOAM = (223, 246, 245); SAND = (254, 228, 128); CLAY = (203, 129, 94); CLAY_HI = (243, 171, 102)
SHOAL = [(148, 199, 224), (128, 184, 214), (115, 166, 204), (77, 128, 173)]
DEEP = SHOAL[3] + (255,)   # --deep #4d80ad

if args.pad:   # Req 2.1, 2.9
    img = Image.open(args.pad).convert('RGBA'); r = SHOAL_RING_PX
    a = np.array(Image.new('RGBA', (img.width + 2 * r, img.height + 2 * r), DEEP)); a[r:-r, r:-r] = np.array(img)
    edge = np.ones(a.shape[:2], bool); edge[1:-1, 1:-1] = False
    a[edge & (a[:, :, 3] > 0)] = DEEP   # the outer 1 px border is only --deep or transparent
    os.makedirs(args.out, exist_ok=True); Image.fromarray(a, 'RGBA').save(f'{args.out}/frame0.png', optimize=True)
    print(args.id, f'{a.shape[1]} x {a.shape[0]}'); raise SystemExit

base = np.array(Image.open(args.input).convert('RGBA')).astype(np.int16)
H, W = base.shape[:2]; CX, CY = W // 2, H // 2
rgb = base[:, :, :3]

def near(c, tol=14): return np.all(np.abs(rgb - np.array(c)) <= tol, axis=2)
is_water = np.zeros((H, W), bool)
for c in SHOAL: is_water |= near(c, 6)
is_water |= base[:, :, 3] == 0
land = ~is_water
solid = ndimage.binary_fill_holes(land)         # land plus the water it fully encloses (carved letters)
# Channels that open onto the sea (GitHub's lagoon) are water inside the land's convex hull.
# ponytail: a hull region counts only if it is deeper than one 16-px art tile; that drops the slivers the hull cuts off
# stepped coasts (all <= 8 px deep) but would also drop an open channel shallower than a tile. Upgrade: a channel mask per island.
yx = np.argwhere(land)
in_hull = Delaunay(yx[ConvexHull(yx).vertices]).find_simplex(np.argwhere(np.ones((H, W)))).reshape(H, W) >= 0
bays, n_bays = ndimage.label(in_hull & is_water)
depth = ndimage.maximum(ndimage.distance_transform_edt(bays > 0), bays, range(1, n_bays + 1))
solid |= np.isin(bays, np.flatnonzero(np.array(depth) > 16) + 1)
channel = solid & is_water                      # the carved letters and lagoons
is_grass = (rgb[:, :, 0] > 160) & (rgb[:, :, 0] < 210) & (rgb[:, :, 1] > 190) & (rgb[:, :, 2] < 90) & land
is_dark = (rgb[:, :, 0] < 80) & (rgb[:, :, 1] < 110) & land
is_clay = (rgb[:, :, 0] > 190) & (rgb[:, :, 1] > 115) & (rgb[:, :, 1] < 180) & (rgb[:, :, 2] > 85) & (rgb[:, :, 2] < 112)
is_path = near((224, 142, 103), 10) | near((244, 171, 102), 10)
outside_dist = ndimage.distance_transform_edt(~solid)

# ---------- analysis: trees, clay tiles, path row, shore points ----------
lab, n = ndimage.label(ndimage.binary_dilation(is_dark, iterations=1))
trees = []
for sl in ndimage.find_objects(lab):
    y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
    if (y1 - y0) < 6: continue
    box_dark = is_dark[y0:y1, x0:x1]
    reach = ndimage.binary_fill_holes(box_dark)
    mask = reach | box_dark
    trees.append((y0, y1, x0, x1, mask, base[y0:y1, x0:x1].copy()))

clay_tiles = []
for ty in range(0, H, 16):
    for tx in range(0, W, 16):
        if is_clay[ty:ty + 16, tx:tx + 16].mean() > 0.7: clay_tiles.append((tx, ty))
rows = [(is_path[y].sum(), y) for y in range(H)]
path_y = args.path_row if args.path_row is not None else max(rows)[1]
path_xs = np.where(solid[path_y])[0]
R = random.Random(11)
R.shuffle(clay_tiles)

def grass_spot(w, h, avoid, tries=4000, margin=4, region=None):
    for _ in range(tries):
        x = R.randrange(margin, W - w - margin); y = R.randrange(margin, H - h - margin)
        if region and not region(x, y): continue
        if not is_grass[y - 2:y + h + 2, x - 2:x + w + 2].all(): continue
        if any(abs(x - ax) < (w + aw) / 2 + 3 and abs(y - ay) < (h + ah) / 2 + 3 for ax, ay, aw, ah in avoid): continue
        avoid.append((x, y, w, h)); return x, y
    return None

def shore_point(angle_deg, inset):
    a = math.radians(angle_deg); r = 0
    while True:
        x = int(CX + math.cos(a) * r); y = int(CY + math.sin(a) * r)
        if not (0 <= x < W and 0 <= y < H) or not solid[y, x]: break
        r += 1
    r -= inset
    return int(CX + math.cos(a) * r), int(CY + math.sin(a) * r)

# ---------- drawing helpers ----------
class F:
    """one frame: RGBA numpy canvas with simple pixel ops"""
    def __init__(self, arr): self.a = arr
    def px(self, x, y, c, alpha=1.0):
        x, y = int(round(x)), int(round(y))
        H, W = self.a.shape[:2]
        if 0 <= x < W and 0 <= y < H:
            if alpha >= 1: self.a[y, x, :3] = c; self.a[y, x, 3] = 255
            else:
                o = self.a[y, x]; ia = o[3] / 255; oa = alpha + ia * (1 - alpha)   # "over", so transparent water doesn't darken it
                self.a[y, x, :3] = (np.array(c) * alpha + o[:3] * ia * (1 - alpha)) / oa; self.a[y, x, 3] = int(255 * oa)
    def rect(self, x, y, w, h, c, alpha=1.0):
        for j in range(h):
            for i in range(w): self.px(x + i, y + j, c, alpha)
    def sprite(self, x, y, rows, pal, flip=False):
        for j, row in enumerate(rows):
            if flip: row = row[::-1]
            for i, ch in enumerate(row):
                if ch != '.': self.px(x + i, y + j, pal[ch])
    def line(self, x0, y0, x1, y1, c, alpha=1.0):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for k in range(n):
            t = k / max(1, n - 1); self.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c, alpha)
    def glow(self, x, y, r, c, strength):
        for j in range(-r, r + 1):
            for i in range(-r, r + 1):
                d = math.hypot(i, j) / r
                if d < 1:
                    X, Y = int(x + i), int(y + j)
                    if 0 <= X < self.a.shape[1] and 0 <= Y < self.a.shape[0] and self.a[Y, X, 3] > 0:
                        o = self.a[Y, X, :3].astype(float); k = strength * (1 - d) ** 2
                        self.a[Y, X, :3] = np.minimum(255, o + np.array(c) * k)

PI2 = math.pi * 2
def ph(f, k=1.0, off=0.0): return math.sin(PI2 * (f / N) * k + off)

# ---------- water and trees ----------
lap_band1 = (outside_dist > 0.5) & (outside_dist <= 1.5)
lap_band2 = (outside_dist > 1.5) & (outside_dist <= 2.5)
inner_dist = ndimage.distance_transform_edt(channel)
ch_edge = channel & (inner_dist <= 1.5)
ring_px = np.argwhere(is_water & ~solid & (outside_dist < 60))
chan_px = np.argwhere(channel & (inner_dist > 2)); fish_px = np.argwhere(channel & (inner_dist > 4))
if not len(fish_px): raise SystemExit(f'{args.input}: no water channel at least 9 px wide inside the island, so there is nowhere for glints and fish')
glints = [tuple(ring_px[R.randrange(len(ring_px))]) for _ in range(40)] + [tuple(chan_px[R.randrange(len(chan_px))]) for _ in range(18)]
glint_ph = [R.random() for _ in glints]

def water(fr, f):
    w = (ph(f) + 1) / 2
    for band, k in ((lap_band1, 0.85 * w), (lap_band2, 0.55 * max(0, ph(f, 1, -0.9)))):
        if k > 0.05:
            ys, xs = np.where(band)
            fr.a[ys, xs, :3] = (fr.a[ys, xs, :3] * (1 - k) + np.array(FOAM) * k).astype(np.int16)
    if ph(f, 1, 1.6) > 0.3:
        ys, xs = np.where(ch_edge); fr.a[ys, xs, :3] = (fr.a[ys, xs, :3] * 0.5 + np.array(FOAM) * 0.5).astype(np.int16)
    for (y, x), p in zip(glints, glint_ph):
        t = (f / N + p) % 1
        if t < 0.18: fr.px(x, y, (255, 255, 255)); fr.px(x + 1, y, FOAM, .7); fr.px(x - 1, y, FOAM, .7)
        elif t < 0.28: fr.px(x, y, FOAM, .8)

def trees_sway(fr, f):
    for (y0, y1, x0, x1, mask, pix) in trees:
        dx = round(ph(f, 1, x0 * 0.05) * 1.0)
        if dx == 0: continue
        h = y1 - y0; crown = int(h * 0.62)
        for j in range(crown):
            for i in range(x1 - x0):
                if mask[j, i]: fr.a[y0 + j, x0 + i, :3] = GRASS
        for j in range(crown):
            for i in range(x1 - x0):
                if mask[j, i]: fr.px(x0 + i + dx, y0 + j, tuple(int(v) for v in pix[j, i, :3]))

# ---------- houses, smoke, gardens, flowers, dock ----------
ROOFS = [(196, 74, 62), (92, 112, 178), (224, 142, 103), (122, 86, 150)]
HOUSE = ['..rrrrrrrrrr..', '.rRRRRRRRRRRr.', 'rRRRRRRRRRRRRr', 'kkkkkkkkkkkkkk', '.wwwwwwwwwwww.', '.wWWwwwwwwWWw.',
         '.wWWwwddwwWWw.', '.wwwwwddwwwww.', '.wwwwwddwwwww.', '.kkkkkkkkkkkk.']
houses, gardens = [], []
for idx, (tx, ty) in enumerate(clay_tiles):
    (houses if idx % 3 != 2 else gardens).append((tx, ty, ROOFS[idx % len(ROOFS)]))
windmill_tile = gardens.pop() if gardens else None

def draw_houses(fr, f, limit=None):
    for (tx, ty, roof) in (houses[:limit] if limit else houses):
        fr.rect(tx, ty, 16, 16, GRASS)
        fr.rect(tx + 2, ty + 13, 12, 2, (147, 177, 22))
        dark = tuple(int(c * .72) for c in roof)
        fr.sprite(tx + 1, ty + 3, HOUSE, {'r': dark, 'R': roof, 'k': INK, 'w': (250, 236, 206), 'W': (150, 200, 230), 'd': (128, 80, 60)})
        fr.rect(tx + 10, ty + 1, 2, 3, (150, 110, 96)); fr.px(tx + 10, ty, INK); fr.px(tx + 11, ty, INK)

def smoke(fr, f, limit=None):
    for k, (tx, ty, _) in enumerate(houses[:limit] if limit else houses):
        if k % 2: continue
        for p in range(3):
            t = ((f / N) * 1 + p / 3 + k * .13) % 1
            x = tx + 11 + math.sin(t * 5 + k) * 2 + t * 4; y = ty - t * 18
            s = 1 + int(t * 2); a = 0.85 * (1 - t)
            fr.rect(x - s // 2, y - s // 2, s + 1, s, (242, 242, 240), a)

def draw_gardens(fr, f, limit=None):
    for (tx, ty, _) in (gardens[:limit] if limit else gardens):
        for row in range(3):
            for col in range(4):
                x = tx + 2 + col * 4 + (1 if ph(f, 1, col + row) > 0.6 else 0); y = ty + 3 + row * 5
                fr.px(x, y + 1, (88, 140, 40)); fr.px(x, y, (120, 176, 52)); fr.px(x + 1, y - 1, (120, 176, 52)); fr.px(x - 1, y - 1, (120, 176, 52))
                if (row + col) % 3 == 0: fr.px(x, y - 2, (255, 120, 80))

avoid = [(tx, ty, 16, 16) for (tx, ty, _) in houses + gardens]
for (y0, y1, x0, x1, *_) in trees: avoid.append((x0, y0, x1 - x0, y1 - y0))
FLOWER_C = [(255, 150, 180), (255, 255, 255), (255, 220, 90), (190, 160, 255)]
flowers = []
for _ in range(70):
    s = grass_spot(3, 3, avoid, margin=8)
    if s: flowers.append((s[0], s[1], FLOWER_C[R.randrange(4)], R.random()))

def draw_flowers(fr, f):
    for x, y, c, p in flowers:
        fr.px(x + 1, y + 2, (120, 170, 50))
        sway = 1 if ((f / N + p) % 1) < .25 else 0
        fr.px(x + 1 + sway, y + 1, (255, 236, 150)); fr.px(x + sway, y + 1, c); fr.px(x + 2 + sway, y + 1, c); fr.px(x + 1 + sway, y, c)

dock_x, dock_y = args.dock or shore_point(70, 2)
def draw_dock(fr, f):
    x, y = dock_x - 3, dock_y
    for j in range(30):
        fr.rect(x, y + j, 7, 1, (176, 120, 80) if j % 3 else (138, 90, 60))
    for j in (6, 16, 26): fr.px(x - 1, y + j, (110, 72, 52)); fr.px(x + 7, y + j, (110, 72, 52))
    bob = 1 if ph(f) > 0 else 0
    bx, by = x + 10, y + 18 + bob
    BOAT = ['.....k.....', '.....kS....', '.....kSS...', '.....kSSS..', 'kkkkkkkkkkk', 'kHHHHHHHHHk', '.kHHHHHHHk.', '..kkkkkkk..']
    fr.sprite(bx, by - 3, BOAT, {'k': INK, 'H': (232, 110, 88), 'S': (250, 244, 230)})
    fr.rect(bx - 2, by + 5, 3, 1, FOAM, .6 if bob else .3); fr.rect(bx + 10, by + 5, 3, 1, FOAM, .3 if bob else .6)

# ---------- windmill, villagers, butterflies, fish, campfire, flags, lighthouse ----------
def draw_windmill(fr, f):
    if not windmill_tile: return
    tx, ty, _ = windmill_tile; fr.rect(tx, ty, 16, 16, GRASS)
    fr.sprite(tx + 4, ty + 2, ['..kkkk..', '.kwwwwk.', '.kwwwwk.', 'kwwwwwwk', 'kwwkkwwk', 'kwwkdkwk', 'kwwkdkwk', 'kkkkkkkk'], {'k': INK, 'w': (240, 226, 200), 'd': (128, 80, 60)})
    hx, hy = tx + 8, ty + 4; a0 = PI2 * f / N * 0.5
    for b in range(4):
        a = a0 + b * PI2 / 4; ex, ey = hx + math.cos(a) * 9, hy + math.sin(a) * 9
        fr.line(hx, hy, ex, ey, (110, 72, 52))
        px_, py_ = -math.sin(a), math.cos(a)
        for t in range(4, 10): fr.px(hx + math.cos(a) * t + px_ * 1.2, hy + math.sin(a) * t + py_ * 1.2, (250, 244, 230))
    fr.px(hx, hy, INK)

PEOPLE = [((232, 110, 88), (247, 206, 160)), ((92, 112, 178), (198, 150, 110)), ((255, 211, 107), (247, 206, 160)), ((111, 200, 170), (140, 98, 70))]
PACE_PX = 16   # each villager paces this many px around a fixed home: N / 2 frames out, N / 2 back, so 2 px per frame, seamless at 15 -> 0
def draw_villagers(fr, f):
    x0, x1 = path_xs.min() + 30, path_xs.max() - 30
    for k, (shirt, skin) in enumerate(PEOPLE):
        home = int(x0 + (x1 - x0) * (k + .5) / len(PEOPLE))
        # ponytail: a home whose pacing stretch crosses a gap in the path row snaps to the nearest solid stretch; no check for the other rows
        home = min((h for h in range(x0 + PACE_PX // 2, x1 - PACE_PX // 2) if solid[path_y, h - PACE_PX // 2:h + PACE_PX // 2 + 2].all()), key=lambda h: abs(h - home))
        def tri(g): g = (g + k * 5) % N; return g if g <= N // 2 else N - g   # 0..8..0
        dirn = -1 if tri(f + 1) < tri(f) or (tri(f + 1) == tri(f) and tri(f) == N // 2) else 1
        x = home - PACE_PX // 2 + tri(f) * PACE_PX // (N // 2); y = path_y - 5 + (k % 2) * 3
        step = (f + k) % 2
        fr.px(x, y, skin); fr.px(x + 1, y, skin); fr.px(x, y - 1, (90, 60, 50)); fr.px(x + 1, y - 1, (90, 60, 50))
        fr.rect(x, y + 1, 2, 2, shirt); fr.px(x - (1 if dirn > 0 else -2), y + 1, skin)
        fr.px(x + (0 if step else 1), y + 3, INK)

grass_px = np.argwhere(is_grass)
bflies = [(x, y, R.random(), [(255, 150, 180), (255, 220, 90), (190, 160, 255)][i % 3]) for i, (y, x) in enumerate(grass_px[R.randrange(len(grass_px))] for _ in range(5))]
def draw_butterflies(fr, f):
    for x, y, p, c in bflies:
        X = x + math.sin(PI2 * (f / N + p)) * 14; Y = y + math.sin(PI2 * (f / N * 2 + p)) * 6
        if f % 2: fr.px(X - 1, Y, c); fr.px(X + 1, Y, c)
        else: fr.px(X - 1, Y - 1, c); fr.px(X + 1, Y - 1, c)
        fr.px(X, Y, INK)

fish = []
for k in range(3):
    y, x = fish_px[R.randrange(len(fish_px))]; fish.append((x, y, k * 5))
def draw_fish(fr, f):
    for x, y, start in fish:
        t = (f - start) % N
        if t < 5:
            u = t / 4; fx = x - 6 + u * 12; fy = y - math.sin(u * math.pi) * 9
            fr.rect(fx, fy, 3, 2, (255, 160, 90)); fr.px(fx - 1, fy, (255, 160, 90)); fr.px(fx + 2, fy, INK)
        if 3 <= t < 8:
            r = (t - 3) + 1
            for a in range(0, 360, 30): fr.px(x + 6 + math.cos(math.radians(a)) * r, y + math.sin(math.radians(a)) * r * .6, FOAM, .8 - (t - 3) * .14)

camp = grass_spot(7, 7, avoid, margin=60)
def draw_campfire(fr, f):
    if not camp: return
    x, y = camp
    fr.glow(x + 3, y + 3, 14, (255, 170, 80), .55 + .15 * ph(f, 3))
    fr.rect(x, y + 5, 7, 2, (128, 80, 60)); fr.px(x + 1, y + 4, (110, 72, 52)); fr.px(x + 5, y + 4, (110, 72, 52))
    flick = [['..y..', '.yoy.', 'yooor', '.rrr.'], ['.y...', '.yoy.', 'yoooy', '.ror.'], ['...y.', '.yoy.', 'royoy', '.rrr.']][f % 3]
    fr.sprite(x + 1, y + 1, flick, {'y': (255, 236, 120), 'o': (255, 160, 60), 'r': (226, 82, 60)})
    for p in range(2):
        t = (f / N + p / 2) % 1; fr.px(x + 3 + math.sin(t * 9) * 2, y - t * 10, (255, 200, 90), 1 - t)

flags = [grass_spot(6, 10, avoid, margin=60) for _ in range(3)]
def draw_flags(fr, f):
    cols = [(232, 110, 88), (92, 112, 178), (255, 211, 107)]
    for k, s in enumerate(flags):
        if not s: continue
        x, y = s; fr.rect(x, y, 1, 10, (110, 72, 52))
        wave = [0, 1, 1, 0][(f + k) % 4]
        for j in range(3):
            for i in range(5): fr.px(x + 1 + i, y + j + (wave if i > 2 else 0), cols[k])

lh_x, lh_y = args.lighthouse or shore_point(-135, 18)
def draw_lighthouse(fr, f):
    x, y = lh_x - 4, lh_y - 22
    for j in range(20):
        fr.rect(x, y + j, 8, 1, (232, 84, 76) if (j // 4) % 2 == 0 else (250, 244, 230))
        fr.px(x - 1, y + j, INK); fr.px(x + 8, y + j, INK)
    fr.rect(x - 1, y + 20, 10, 2, (138, 90, 60))
    fr.rect(x - 1, y - 6, 10, 2, INK); fr.rect(x + 1, y - 4, 6, 4, (255, 236, 150)); fr.rect(x - 1, y - 1, 10, 1, INK); fr.px(x + 3, y - 7, INK); fr.px(x + 4, y - 7, INK)
    if args.beam:
        a = PI2 * f / N; lx, ly = x + 4, y - 2
        for r in range(4, 150, 2):
            for s in (-1, 0, 1):
                aa = a + s * 0.06 * (1 + r / 80)
                fr.glow(lx + math.cos(aa) * r, ly + math.sin(aa) * r, 2, (255, 236, 160), .25 * (1 - r / 150))

# ---------- compose the Village frames ----------
def village(f):
    fr = F(base.copy()); water(fr, f); trees_sway(fr, f); draw_gardens(fr, f, 9); draw_flowers(fr, f); draw_houses(fr, f, limit=20); draw_windmill(fr, f); draw_fish(fr, f)
    draw_campfire(fr, f); draw_flags(fr, f); draw_villagers(fr, f); smoke(fr, f, 20); draw_dock(fr, f); draw_butterflies(fr, f)
    if not args.no_lighthouse: draw_lighthouse(fr, f)
    fr.a[border] = base[border]   # Req 2.9: the beam can reach the edge; the ringed input's border is already --deep or transparent
    return fr.a

border = np.ones((H, W), bool); border[1:-1, 1:-1] = False

pack([Image.fromarray(np.clip(village(f), 0, 255).astype(np.uint8), 'RGBA') for f in range(N)], args.out, args.id)
print('channels', ndimage.label(channel)[1], 'trees', len(trees), 'clay', len(clay_tiles), 'houses', len(houses), 'gardens', len(gardens), 'path_y', path_y, 'dock', (dock_x, dock_y), 'lighthouse', (lh_x, lh_y), 'flowers', len(flowers))
