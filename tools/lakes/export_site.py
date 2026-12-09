"""After build_lakes.py: copy lake data into the site and write the small outlines the
picker and lake pages use. Run from tools/lakes: python3 export_site.py"""
import json, shutil, glob, os
from shapely.geometry import Polygon
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
for f in glob.glob('lakes/*'):
    shutil.copy(f, os.path.join(ROOT, 'public/game/lakes', os.path.basename(f)))
shutil.copy('basemap.json', os.path.join(ROOT, 'src/game/basemap.json'))
s = json.load(open('summaries.json'))
out = {k: {'w': v['w'], 'h': v['h'], 'outline': v['outline'], 'contours': v['contours'][:60], 'launches': v['launches'], 'cellm': v['cellm'], 'areaPlayKm2': v['areaPlayKm2']} for k, v in s.items()}
json.dump(out, open(os.path.join(ROOT, 'src/data/lakeMaps.json'), 'w'), separators=(',', ':'))
mini = {}
for slug in s:
    d = json.load(open(f'lakes/{slug}.json'))
    paths = []
    for r in d['shore']:
        pts = list(zip(r[0::2], r[1::2]))
        if len(pts) < 4: continue
        p = Polygon(pts)
        if p.area < 60: continue
        paths.append('M' + ' '.join(f'{x:.0f} {y:.0f}' for x, y in p.exterior.simplify(2.2).coords) + 'Z')
    mini[slug] = {'w': d['w'], 'h': d['h'], 'd': ''.join(paths), 'maxFt': d['maxDft'], 'launches': [l['name'] for l in d['launches']]}
json.dump(mini, open(os.path.join(ROOT, 'src/game/lakeMini.json'), 'w'), separators=(',', ':'))
print('exported', len(mini), 'lakes')
