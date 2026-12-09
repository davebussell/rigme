import json, math
from shapely.geometry import shape, box, mapping
from shapely.ops import transform
# Albers equal-area conic for North America
lat1, lat2, lat0, lon0 = math.radians(29.5), math.radians(52.5), math.radians(42), math.radians(-98)
n = (math.sin(lat1) + math.sin(lat2)) / 2
C = math.cos(lat1) ** 2 + 2 * n * math.sin(lat1)
rho0 = math.sqrt(C - 2 * n * math.sin(lat0)) / n
def proj(lon, lat):
    la, lo = math.radians(lat), math.radians(lon)
    rho = math.sqrt(C - 2 * n * math.sin(la)) / n
    th = n * (lo - lon0)
    return rho * math.sin(th), rho0 - rho * math.cos(th)
clipbox = box(-135, 23, -55, 61)
def tr(g):
    return transform(lambda x, y, z=None: tuple(zip(*[proj(a, b) for a, b in zip(x, y)])) if hasattr(x, '__len__') else proj(x, y), g)
countries = json.load(open('ne/ne_50m_admin_0_countries.geojson'))['features']
keep = [f for f in countries if f['properties']['ADM0_A3'] in ('CAN', 'USA', 'MEX')]
lakes = [f for f in json.load(open('ne/ne_50m_lakes.geojson'))['features'] if f['properties'].get('scalerank', 9) <= 2]
lines = [f for f in json.load(open('ne/ne_50m_admin_1_states_provinces_lines.geojson'))['features'] if f['properties'].get('ADM0_A3', f['properties'].get('adm0_a3')) in ('CAN', 'USA')]
# view window
corners = [proj(-125, 26), proj(-66, 26), proj(-125, 55), proj(-66, 55), proj(-95, 57), proj(-95, 25)]
xs = [c[0] for c in corners]; ys = [c[1] for c in corners]
minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)
VW = 1000; s = VW / (maxx - minx); VH = round((maxy - miny) * s)
def to_svg(x, y): return ((x - minx) * s, (maxy - y) * s)
def path(g, tol=0.8):
    g = tr(g.intersection(clipbox))
    out = []
    geoms = getattr(g, 'geoms', [g])
    for p in geoms:
        if p.geom_type == 'Polygon':
            for ring in [p.exterior] + list(p.interiors):
                pts = [to_svg(*c) for c in ring.coords]
                from shapely.geometry import LinearRing, Polygon as P
                pr = P(pts)
                if pr.area < 6: continue
                pts = list(pr.exterior.simplify(tol).coords)
                out.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z')
        elif p.geom_type in ('LineString',):
            from shapely.geometry import LineString as L
            pts = list(L([to_svg(*c) for c in p.coords]).simplify(tol).coords)
            if len(pts) > 1: out.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts))
    return ''.join(out)
land = ''.join(path(shape(f['geometry'])) for f in keep)
lk = ''.join(path(shape(f['geometry'])) for f in lakes)
bd = ''.join(path(shape(f['geometry']), 1.0) for f in lines)
ids = json.load(open('ids.json'))
from lakes_cfg import CROPS
pins = {}
for slug in ids:
    d = json.load(open(f'lakes/{slug}.json'))
    lon = d['origin']['lon'] + d['w'] * d['cell'] / d['origin']['kx'] / 2
    lat = d['origin']['lat'] - d['h'] * d['cell'] / d['origin']['ky'] / 2
    pins[slug] = [round(v, 1) for v in to_svg(*proj(lon, lat))] + [round(lon, 4), round(lat, 4)]
json.dump({'w': VW, 'h': VH, 'land': land, 'lakes': lk, 'borders': bd, 'pins': pins}, open('basemap.json', 'w'))
print(VW, VH, len(land), len(lk), len(bd), pins)
