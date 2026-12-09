"""Build playable lake maps for rigme's fishing game.

Shorelines, islands, launches and named features come from OpenStreetMap
(ODbL). Depths are MODELLED: a distance-to-shore profile with shelves,
breaklines, reefs and flats, calibrated to the maxD and meanD targets in P
below. Those targets follow published figures where they fit the play area,
and are estimated or tuned to the play area otherwise (Lake of the Woods uses
the Big Traverse Bay basin, Okanagan and Champlain are tuned to their sections).
They teach how structure works; they are not a navigation chart, and public
copy must not say the depths come from published figures.

Usage: python3 build_lakes.py OUT_DIR [slug ...]
"""
import json, math, sys, base64, re
import numpy as np
from PIL import Image, ImageDraw, ImageChops
from shapely.geometry import shape, box, Polygon, LineString, Point
from scipy import ndimage
from skimage import measure
from lakes_cfg import CROPS

FT = 3.28084

# Model parameters. maxD/meanD in metres: calibration targets for the play
# area, not published whole-lake figures (see the module docstring).
P = {
 'lake-simcoe': dict(maxD=41, meanD=15, shelf=3.5, Ls=120, Ws=700, Wvar=0.7, reefs=10, reefTop=(4, 9), flats=4,
     weedMax=6, weedDen=0.55, rock=0.45, rockSlope=0.08, thermo=9, clarity=6, seed=11,
     levels_ft=[5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 100, 120]),
 'lake-of-the-woods': dict(maxD=11.58, meanD=7.9, shelf=3.0, Ls=300, Ws=2500, Wvar=0.6, p_hint=0.6, reefs=14, reefTop=(1.5, 4), flats=0,
     weedMax=0.0, weedDen=0.0, rock=0.35, rockSlope=0.006, thermo=None, clarity=1.6, seed=12,
     levels_ft=[5, 10, 15, 20, 25, 30, 33, 36]),
 'lac-saint-jean': dict(maxD=63.1, meanD=11.4, shelf=3.0, Ls=400, Ws=2600, Wvar=0.7, reefs=8, reefTop=(3, 8), flats=3,
     weedMax=3.0, weedDen=0.35, rock=0.3, rockSlope=0.02, thermo=None, clarity=2.2, seed=13,
     levels_ft=[5, 10, 20, 30, 40, 50, 75, 100, 150, 200]),
 'okanagan-lake': dict(maxD=232, meanD=95, shelf=4, Ls=40, Ws=120, Wvar=0.8, reefs=3, reefTop=(8, 25), flats=0,
     weedMax=4.5, weedDen=0.35, rock=0.6, rockSlope=0.12, thermo=12, clarity=8, seed=14,
     levels_ft=[10, 25, 50, 100, 200, 300, 400, 500, 600, 700]),
 'lake-st-clair': dict(maxD=7.0, meanD=3.4, shelf=2.3, Ls=450, Ws=2000, Wvar=0.6, reefs=6, reefTop=(1.5, 3), flats=0,
     weedMax=6.5, weedDen=0.6, rock=0.08, rockSlope=0.02, thermo=None, clarity=3.0, seed=15,
     channel=dict(depth=8.2, width=140, pts=[(-82.693, 42.588), (-82.760, 42.520), (-82.860, 42.420), (-82.930, 42.352)]),
     levels_ft=[3, 6, 9, 12, 15, 18, 21, 24]),
 'mille-lacs-lake': dict(maxD=12.8, meanD=7.4, shelf=2.6, Ls=250, Ws=1600, Wvar=0.7, p_hint=0.55, reefs=16, reefTop=(1.5, 5), flats=10,
     flatsNorth=True, reefsSouth=True,
     weedMax=3.6, weedDen=0.5, rock=0.35, rockSlope=0.01, thermo=None, clarity=3.0, seed=16,
     levels_ft=[5, 10, 15, 20, 25, 30, 35, 40]),
 'lake-champlain': dict(maxD=121.9, meanD=40, shelf=3.5, Ls=90, Ws=400, Wvar=0.8, reefs=7, reefTop=(3, 12), flats=0,
     weedMax=5.0, weedDen=0.45, rock=0.5, rockSlope=0.06, thermo=10, clarity=5, seed=17,
     levels_ft=[5, 10, 20, 30, 50, 75, 100, 150, 200, 250, 300, 350]),
 'lake-fork': dict(maxD=21.3, meanD=6.0, shelf=1.5, Ls=60, Ws=90, Wvar=0.6, reefs=10, reefTop=(1.5, 5), flats=0,
     weedMax=4.0, weedDen=0.45, rock=0.08, rockSlope=0.08, thermo=6, clarity=1.5, timber=True, seed=18,
     dam=(-95.5547, 32.8045),
     levels_ft=[5, 10, 15, 20, 25, 30, 40, 50, 60]),
 'lake-okeechobee': dict(maxD=3.7, meanD=2.7, snapM=2600, shelf=1.4, Ls=400, Ws=2500, Wvar=0.7, p_hint=0.5, reefs=0, reefTop=(1, 2), flats=0,
     weedMax=3.0, weedDen=0.5, rock=0.0, rockSlope=1.0, thermo=None, clarity=1.0, reeds=1.2, seed=19,
     levels_ft=[2, 4, 6, 8, 10, 11]),
 'lake-tahoe': dict(maxD=501, meanD=300, shelf=6, Ls=60, Ws=250, Wvar=0.9, reefs=0, reefTop=(10, 30), flats=0,
     weedMax=6, weedDen=0.12, rock=0.75, rockSlope=0.08, thermo=15, clarity=19.6, seed=20,
     levels_ft=[10, 25, 50, 100, 200, 400, 600, 800, 1000, 1200, 1400, 1600]),
}

def fbm(shape_, scale_cells, rng, octaves=3):
    out = np.zeros(shape_)
    amp, s = 1.0, scale_cells
    for _ in range(octaves):
        n = ndimage.gaussian_filter(rng.standard_normal(shape_), max(s, 0.6), mode='nearest')
        n /= (n.std() + 1e-9)
        out += amp * n
        amp *= 0.5; s /= 2.2
    return out / (out.std() + 1e-9)

def rasterize(parts, to_px, W, H):
    img = Image.new('1', (W, H), 0)
    for p in parts:
        layer = Image.new('1', (W, H), 0)
        ImageDraw.Draw(layer).polygon([to_px(*c) for c in p.exterior.coords], fill=1)
        img = ImageChops.logical_xor(img, layer)
    return np.array(img, dtype=bool)

def build(slug, out_dir):
    prm = P[slug]
    rng = np.random.default_rng(prm['seed'])
    geom = shape(json.load(open(f'raw/{slug}.geojson')))
    parts = list(geom.geoms) if geom.geom_type == 'MultiPolygon' else [geom]
    crop = CROPS[slug] or geom.bounds
    lon_a, lat_a, lon_b, lat_b = crop
    lon0, lat0 = (lon_a + lon_b) / 2, (lat_a + lat_b) / 2
    kx = 111320 * math.cos(math.radians(lat0)); ky = 110574
    Wm, Hm = (lon_b - lon_a) * kx, (lat_b - lat_a) * ky
    cell = max(max(Wm, Hm) / 470.0, 22.0)
    margin_m = 14000 if CROPS[slug] else 600
    mc = int(margin_m / cell)
    gw, gh = int(math.ceil(Wm / cell)), int(math.ceil(Hm / cell))
    W, H = gw + 2 * mc, gh + 2 * mc
    def to_px(lon, lat):
        return ((lon - lon_a) * kx / cell + mc, (lat_b - lat) * ky / cell + mc)
    # parts touching the compute window
    win = box(lon_a - margin_m / kx, lat_a - margin_m / ky, lon_b + margin_m / kx, lat_b + margin_m / ky)
    parts_w = [p for p in parts if p.envelope.intersects(win)]
    water = rasterize(parts_w, to_px, W, H)
    # Fill the outside of the polygon window as water only if crop: edt treats array edge as non-land (good)
    dist = ndimage.distance_transform_edt(water) * cell
    crop_sl = (slice(mc, mc + gh), slice(mc, mc + gw))
    cw = water[crop_sl]

    nA = fbm((H, W), 2500 / cell, rng)            # shelf width variation (points vs flats)
    Wsh = prm['Ws'] * np.clip(1 + prm['Wvar'] * 0.6 * nA, 0.15, 3.0)
    shelf = prm['shelf'] * (1 - np.exp(-dist / prm['Ls']))
    beyond = np.clip(dist - Wsh, 0, None)
    # reservoir: shallower away from the dam, measured along the water
    fdam = np.ones((H, W))
    if prm.get('dam'):
        dx, dy = to_px(*prm['dam'])
        dx, dy = int(dx), int(dy)
        ys, xs = np.nonzero(water)
        k = np.argmin((xs - dx) ** 2 + (ys - dy) ** 2)
        geo = geodesic(water, ys[k], xs[k]) * cell
        gmax = np.nanmax(np.where(water, geo, np.nan))
        fdam = 0.22 + 0.78 * np.clip(1 - geo / gmax, 0, 1) ** 1.3
        fdam[~water] = 0
    Dn = np.max(np.where(water, beyond * fdam, 0)[crop_sl]) + 1e-6

    def make(p):
        basin = (np.clip(beyond * fdam / Dn, 0, 1)) ** p
        d = shelf * np.where(fdam < 1, np.clip(fdam * 1.6, 0.4, 1), 1) + (prm['maxD'] - prm['shelf']) * basin
        return np.where(water, d, 0)

    lo, hi = 0.12, 5.0
    for _ in range(40):
        mid = (lo + hi) / 2
        m = make(mid)[crop_sl][cw].mean()
        if m > prm['meanD']: lo = mid
        else: hi = mid
    p = (lo + hi) / 2
    depth = make(p)

    # reefs / humps (rock) and flats (mud)
    feats = []
    def bumps(n, top_rng, sigma_rng, kind, region=None):
        tries = 0
        while n > 0 and tries < 5000:
            tries += 1
            y = rng.integers(mc, mc + gh); x = rng.integers(mc, mc + gw)
            if not water[y, x]: continue
            if region == 'north' and y > mc + gh * 0.5: continue
            if region == 'south' and y < mc + gh * 0.45: continue
            top = rng.uniform(*top_rng)
            if depth[y, x] < top + 2: continue
            if dist[y, x] < 300: continue
            sig = rng.uniform(*sigma_rng) / cell
            r0 = int(sig * 3) + 1
            ys0, ys1 = max(0, y - r0), min(H, y + r0 + 1)
            xs0, xs1 = max(0, x - r0), min(W, x + r0 + 1)
            yy, xx = np.mgrid[ys0:ys1, xs0:xs1]
            # irregular footprint
            g = np.exp(-(((yy - y) ** 2) / (2 * sig ** 2) + ((xx - x) ** 2) / (2 * (sig * rng.uniform(0.6, 1.6)) ** 2)))
            sub = depth[ys0:ys1, xs0:xs1]
            newd = sub - np.clip(sub - top, 0, None) * g
            depth[ys0:ys1, xs0:xs1] = np.where(water[ys0:ys1, xs0:xs1], newd, sub)
            feats.append((kind, y, x, sig))
            n -= 1
    bumps(prm['reefs'], prm['reefTop'], (90, 260), 'reef', 'south' if prm.get('reefsSouth') else None)
    if prm.get('flats'):
        top_f = (prm['maxD'] * 0.55, prm['maxD'] * 0.75)
        bumps(prm['flats'], top_f, (300, 700), 'flat', 'north' if prm.get('flatsNorth') else None)
    if prm.get('channel'):
        ch = prm['channel']
        line = LineString([to_px(*c) for c in ch['pts']])
        ys, xs = np.nonzero(water)
        wc = ch['width'] / cell
        # vectorised distance to polyline
        pts = np.array(line.coords)
        dmin = np.full(ys.shape, 1e9)
        for (x1, y1), (x2, y2) in zip(pts[:-1], pts[1:]):
            vx, vy = x2 - x1, y2 - y1
            t = np.clip(((xs - x1) * vx + (ys - y1) * vy) / (vx * vx + vy * vy), 0, 1)
            dmin = np.minimum(dmin, np.hypot(xs - (x1 + t * vx), ys - (y1 + t * vy)))
        g = np.exp(-(dmin / wc) ** 2)
        dv = depth[ys, xs]
        depth[ys, xs] = dv * (1 - g) + np.maximum(dv, ch['depth']) * g
        feats.append(('channel', 0, 0, 0))

    depth = np.where(water, ndimage.gaussian_filter(depth, 0.7), 0)
    cd = depth[crop_sl]
    scale = prm['maxD'] / cd[cw].max()
    depth *= scale
    depth = np.where(water, np.maximum(depth, 0.3), 0)
    cd = depth[crop_sl]

    # bottom types
    gy, gx = np.gradient(depth, cell)
    slope = np.hypot(gx, gy)
    nW = fbm((H, W), 350 / cell, rng); nR = fbm((H, W), 500 / cell, rng); nT = fbm((H, W), 250 / cell, rng)
    bt = np.zeros((H, W), np.uint8)  # 0 mud
    sandD = min(3.0, prm['maxD'] * 0.35)
    bt[(depth < sandD)] = 1
    rockmask = ((slope > prm['rockSlope']) & (nR > -0.6)) | ((nR > 1.4 - prm['rock'] * 2.2) & (depth < prm['maxD'] * 0.5))
    for kind, y, x, sig in feats:
        if kind == 'reef':
            r0 = int(sig * 1.3) + 1
            yy, xx = np.ogrid[-y:H - y, -x:W - x]
            rockmask |= (yy ** 2 + xx ** 2) <= r0 ** 2
    if prm['rock'] > 0:
        bt[rockmask] = 2
        bt[(bt == 2) & (nR < -0.2) & (depth > 2)] = 6  # gravel
    if prm['weedMax'] > 0:
        wl = prm['weedMax'] * (1 + 0.15 * nW)
        weeds = (depth < wl) & (nW > 1.1 - prm['weedDen'] * 2.4) & (slope < 0.25) & (depth > 0.6)
        bt[weeds] = 3
    if prm.get('timber'):
        tim = (depth > 1.2) & (depth < 14) & (nT > 0.25) & (dist > 40)
        bt[tim] = 4
    if prm.get('reeds'):
        bt[(depth < prm['reeds']) & (nT > -0.3)] = 5
    bt[~water] = 255
    cb = bt[crop_sl]

    # encode
    enc = np.zeros(cd.shape, np.uint8)
    enc[cw] = (1 + np.round(253 * np.sqrt(np.clip(cd[cw] / prm['maxD'], 0, 1)))).astype(np.uint8)
    benc = np.where(cw, cb, 255).astype(np.uint8)

    # contours (in feet), grid units of crop
    contours = []
    dft = cd * FT
    for lv in prm['levels_ft']:
        if lv >= dft.max(): continue
        for c in measure.find_contours(np.where(cw, dft, -1), lv):
            if len(c) < 6: continue
            ls = LineString([(pt[1], pt[0]) for pt in c]).simplify(0.4)
            coords = [round(v, 1) for xy in ls.coords for v in xy]
            if len(coords) >= 6:
                contours.append({'ft': lv, 'p': coords})

    # vector shoreline (even-odd rings), crop window, grid units
    cbox = box(lon_a, lat_a, lon_b, lat_b)
    rings = []
    def to_g(lon, lat):
        return ((lon - lon_a) * kx / cell, (lat_b - lat) * ky / cell)
    for part in parts:
        if not part.envelope.intersects(cbox): continue
        pp = Polygon(part.exterior.coords).buffer(0)
        clip = pp.intersection(cbox)
        polys = [clip] if clip.geom_type == 'Polygon' else [g for g in getattr(clip, 'geoms', []) if g.geom_type == 'Polygon']
        for g in polys:
            if g.is_empty: continue
            ring = [to_g(*c) for c in g.exterior.coords]
            pr = Polygon(ring)
            if pr.area < 1.5: continue
            ring = list(pr.exterior.simplify(0.3).coords)
            rings.append([round(v, 1) for xy in ring for v in xy])
            for hole in g.interiors:
                hr = Polygon([to_g(*c) for c in hole.coords])
                if hr.area < 1.5: continue
                rings.append([round(v, 1) for xy in hr.exterior.simplify(0.3).coords for v in xy])

    extras = json.load(open('raw/extras.json'))[slug]

    lab, nlab = ndimage.label(cw, structure=np.ones((3, 3)))
    main = np.argmax(np.bincount(lab.ravel())[1:]) + 1 if nlab else 0
    mainmask = lab == main

    def snap(lon, lat, max_m=900):
        x, y = to_g(lon, lat)
        xi, yi = int(x), int(y)
        r = int(max_m / cell) + 1
        best = None
        for yy in range(max(0, yi - r), min(gh, yi + r + 1)):
            for xx in range(max(0, xi - r), min(gw, xi + r + 1)):
                if mainmask[yy, xx] and cd[yy, xx] > 0.6:
                    d2 = (xx - x) ** 2 + (yy - y) ** 2
                    if best is None or d2 < best[0]: best = (d2, xx, yy)
        return best

    def place_name(r):
        a = r.get('address', {})
        town = a.get('city') or a.get('town') or a.get('village') or a.get('hamlet') or a.get('municipality') or a.get('county') or ''
        town = re.sub(r'\s*(Township|County)$', '', town)
        return town

    launches = []
    cands = extras.get('slipway', []) + extras.get('boat launch', [])
    seen = set()
    for r in cands:
        if r.get('class') != 'leisure' or r.get('type') != 'slipway':
            continue
        lon, lat = float(r['lon']), float(r['lat'])
        if not (lon_a <= lon <= lon_b and lat_a <= lat <= lat_b): continue
        sm = prm.get('snapM', 1500)
        s = snap(lon, lat, sm)
        if not s or s[0] * cell * cell > sm ** 2: continue
        _, xx, yy = s
        if any(math.hypot(xx - l['x'], yy - l['y']) * cell < 2500 for l in launches): continue
        name = (r.get('name') or '').strip()
        a = r.get('address', {})
        town = place_name(r)
        road = a.get('road', '')
        if 'private' in road.lower() or 'private' in name.lower():
            continue
        if not name or name.lower() in ('boat launch', 'boat ramp', 'slipway', 'public access'):
            name = f"{town} launch" if town else (f"{road} launch" if road else 'Public launch')
        name = name.replace('Boat launch', 'Boat Launch')
        # heading toward deeper water
        best = (cd[yy, xx], xx, yy)
        R = int(500 / cell) + 1
        for y2 in range(max(0, yy - R), min(gh, yy + R + 1)):
            for x2 in range(max(0, xx - R), min(gw, xx + R + 1)):
                if mainmask[y2, x2] and cd[y2, x2] > best[0]: best = (cd[y2, x2], x2, y2)
        hd = math.degrees(math.atan2(best[2] - yy, best[1] - xx))
        launches.append({'name': name, 'town': town, 'road': road, 'x': xx, 'y': yy, 'heading': round(hd), 'lon': round(lon, 5), 'lat': round(lat, 5), 'osm': f"{r.get('osm_type')}/{r.get('osm_id')}", 'named': bool(r.get('name'))})
    launches.sort(key=lambda l: (not l['named']))
    launches = launches[:5]

    labels = []
    for term in ['island', 'bay', 'reef', 'shoal']:
        for r in extras.get(term, []):
            nm = r.get('name')
            if not nm: continue
            if r.get('type') not in ('island', 'islet', 'bay', 'reef', 'shoal', 'cape', 'strait'): continue
            lon, lat = float(r['lon']), float(r['lat'])
            if not (lon_a <= lon <= lon_b and lat_a <= lat <= lat_b): continue
            x, y = to_g(lon, lat)
            if any(l['name'] == nm for l in labels): continue
            labels.append({'name': nm, 'kind': r.get('type'), 'x': round(x, 1), 'y': round(y, 1)})
    labels = labels[:24]

    data = {
        'slug': slug, 'w': gw, 'h': gh, 'cell': round(cell, 2),
        'origin': {'lon': lon_a, 'lat': lat_b, 'kx': round(kx, 3), 'ky': ky},
        'crop': crop, 'maxD': prm['maxD'], 'maxDft': round(prm['maxD'] * FT),
        'model': {'p': round(p, 3), 'meanTarget': prm['meanD']},
        'thermo': prm['thermo'], 'clarity': prm['clarity'], 'weedMax': prm['weedMax'],
        'shore': rings, 'contours': contours, 'launches': launches, 'labels': labels,
        'attribution': 'Shoreline, islands, launches and names: OpenStreetMap contributors (ODbL). Depths modelled by RigMe, not surveyed; not for navigation.',
    }
    json.dump(data, open(f'{out_dir}/{slug}.json', 'w'), separators=(',', ':'))
    rgba = np.zeros((gh, gw, 4), np.uint8)
    rgba[..., 0] = enc; rgba[..., 1] = benc; rgba[..., 3] = 255
    Image.fromarray(rgba, 'RGBA').save(f'{out_dir}/{slug}.png', optimize=True)
    import os
    print('   png', os.path.getsize(f'{out_dir}/{slug}.png') // 1024, 'KB')

    # site outline + preview image
    svg_rings = []
    for part in parts:
        if not part.envelope.intersects(cbox): continue
        clip = Polygon(part.exterior.coords).buffer(0).intersection(cbox)
        polys = [clip] if clip.geom_type == 'Polygon' else [g for g in getattr(clip, 'geoms', []) if g.geom_type == 'Polygon']
        for g in polys:
            pr = Polygon([to_g(*c) for c in g.exterior.coords])
            if pr.area < 12: continue
            s = pr.exterior.simplify(1.2)
            svg_rings.append('M' + ' '.join(f'{x:.0f},{y:.0f}' for x, y in s.coords) + 'Z')
    summary = {'slug': slug, 'w': gw, 'h': gh, 'outline': ' '.join(svg_rings),
               'contours': [{'ft': c['ft'], 'd': 'M' + ' '.join(f"{c['p'][i]:.0f},{c['p'][i+1]:.0f}" for i in range(0, len(c['p']), 2))} for c in contours if len(c['p']) > 40],
               'launches': [{k: l[k] for k in ('name', 'town', 'x', 'y', 'lon', 'lat')} for l in launches],
               'cellm': round(cell, 1), 'areaPlayKm2': round(cw.sum() * cell * cell / 1e6, 1)}
    img = np.zeros((gh, gw, 3), np.uint8)
    img[:] = (226, 220, 204)
    t = np.sqrt(np.clip(cd / prm['maxD'], 0, 1))
    col = np.stack([200 - 170 * t, 232 - 160 * t, 240 - 120 * t], -1)
    img[cw] = col[cw].astype(np.uint8)
    img[(cb == 3) & cw] = (120, 170, 110)
    img[(cb == 2) & cw] = (150, 140, 130)
    img[(cb == 4) & cw] = (110, 120, 80)
    Image.fromarray(img).save(f'preview/model-{slug}.png')
    print(f"{slug}: grid {gw}x{gh} cell {cell:.0f} m, p={p:.2f}, mean {cd[cw].mean():.1f} m (target {prm['meanD']}), max {cd[cw].max():.1f}, launches {len(launches)}, labels {len(labels)}, rings {len(rings)}, contours {len(contours)}, json {len(json.dumps(data, separators=(',', ':')))//1024} KB")
    return summary

def geodesic(water, sy, sx):
    from collections import deque
    H, W = water.shape
    dist = np.full((H, W), np.inf)
    dist[sy, sx] = 0
    q = deque([(sy, sx)])
    while q:
        y, x = q.popleft()
        d = dist[y, x] + 1
        for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= yy < H and 0 <= xx < W and water[yy, xx] and dist[yy, xx] > d:
                dist[yy, xx] = d
                q.append((yy, xx))
    dist[~np.isfinite(dist)] = 0
    return dist

if __name__ == '__main__':
    out = sys.argv[1]
    slugs = sys.argv[2:] or list(P)
    import os; os.makedirs(out, exist_ok=True)
    summ = {}
    for s in slugs:
        summ[s] = build(s, out)
    try:
        allsum = json.load(open('summaries.json'))
    except Exception:
        allsum = {}
    allsum.update(summ)
    json.dump(allsum, open('summaries.json', 'w'))
