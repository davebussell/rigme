# Lake map pipeline

Builds the playable lake maps in `public/game/lakes/` (a JSON file and a PNG per lake).

1. `pip install shapely scipy numpy pillow scikit-image`
2. `python3 fetch_shapes.py` downloads each OpenStreetMap outline listed in `ids.json` into `raw/` (not committed; Lake of the Woods alone is 10 MB).
3. `python3 fetch_extras.py` asks Nominatim for slipways, islands, bays and reefs in each play area (1 request a second, as Nominatim asks).
4. `python3 build_lakes.py lakes` builds the maps. Depth is modelled: a distance-to-shore profile with shelves, breaklines, reefs and flats, calibrated to the `maxD`/`meanD` targets in `P`. They follow published figures (sources in `src/data/lakes.js`) only where those fit the play area; otherwise they are estimated or tuned to it (Lake of the Woods, Okanagan, Champlain). Public copy must not say the depths come from published figures. Launches snap to the main connected water body.
5. Natural Earth layers for the picker map: download `ne_50m_admin_0_countries`, `ne_50m_lakes` and `ne_50m_admin_1_states_provinces_lines` GeoJSON into `ne/` from github.com/nvkelso/natural-earth-vector, then `python3 basemap.py`.
6. `python3 export_site.py` copies everything into the site.

Play areas (`lakes_cfg.py`) crop the very large lakes to one fishable region. The PNG holds depth in red (0 = land, 1..254 = sqrt-scaled depth up to `maxD`) and bottom type in green (0 mud, 1 sand, 2 rock, 3 weeds, 4 timber, 5 reeds, 6 gravel).
