import json, time, urllib.request, urllib.parse
from shapely.geometry import shape
from lakes_cfg import CROPS
UA = "rigme.com-lake-builder/1.0 (+https://rigme.com)"
def q(params):
    for a in range(4):
        try:
            url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(params)
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30))
        except Exception as e:
            time.sleep(6)
    return []
out = {}
for slug, crop in CROPS.items():
    if crop is None:
        crop = shape(json.load(open(f'raw/{slug}.geojson'))).bounds
    a,b,c,d = crop
    vb = f"{a-0.01},{d+0.01},{c+0.01},{b-0.01}"
    res = {}
    for term in ['slipway', 'boat launch', 'island', 'bay', 'point', 'reef', 'shoal', 'marina']:
        r = q({'q': term, 'format': 'json', 'limit': 40, 'bounded': 1, 'viewbox': vb, 'addressdetails': 1})
        res[term] = r
        time.sleep(1.3)
    out[slug] = res
    print(slug, {k: len(v) for k, v in res.items()}, flush=True)
json.dump(out, open('raw/extras.json', 'w'))
