"""Download each lake's OpenStreetMap outline (relation ids in ids.json) into raw/.
polygons.openstreetmap.fr serves the full multipolygon; islands arrive as extra rings."""
import json, time, urllib.request, os
os.makedirs('raw', exist_ok=True)
ids = json.load(open('ids.json'))
for slug, i in ids.items():
    for attempt in range(3):
        try:
            data = urllib.request.urlopen(urllib.request.Request(f"https://polygons.openstreetmap.fr/get_geojson.py?id={i}&params=0", headers={'User-Agent': 'rigme.com-lake-builder/1.0'}), timeout=180).read()
            open(f'raw/{slug}.geojson', 'wb').write(data); print(slug, len(data)); break
        except Exception as e:
            print('retry', slug, e); time.sleep(5)
    time.sleep(1)
