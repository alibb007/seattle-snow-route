# Seattle Snow Route

**[Look at your route](https://alibb007.github.io/seattle-snow-route/)**

Seattle had a really bad snow storm in December 2026. Many people don't know how steep their route is until it turns to ice. Type From and To, and the page shows a slip level, the steepest part and a gentler way if there is one.

The map covers King County, Washington. Tap a street to see how steep it is, about how much snow fell there, and whether a plow was seen.

It is a folder of plain files (`site/`, 37 MB). It needs no server, account or key.

## What is in it

| | |
|---|---|
| Street blocks | 163,125, of which 17,055 are 10% or steeper |
| Steepness | Seattle's own number inside Seattle. Elsewhere, the height difference between the two ends over the length, from USGS heights |
| Check on that method | On 23,617 Seattle blocks it is typically 0.45 points off the city's number, and within 2 points on 98.3% |
| Snow estimate | Height of the street plus 26 measured reports, nearer ones counting more. Leaving each report out in turn, it was off by 1.3 in on average and 5.9 in at worst |
| Plow routes | Seattle, Bellevue, Kirkland, Redmond, Burien, Kent, King County |
| Plow records | King County, Redmond. Seattle's map was already empty on 22 December, when we first read it |
| Reports | Seattle service requests, Seattle 911 wires down and crash calls, state road alerts, trained snow watchers. Also local headlines and a count of public Mastodon posts |
| Routes | 182,125 pieces of road, searched in your browser. Where you go is not sent anywhere |
| Past crashes | 6,021 on snow or ice: 2,548 on Seattle streets, 2004 to 2026, then 1,418 on other streets and 2,055 on highways, 2018 to 2023. The heat map uses 2018 to 2023 for everyone |
| Cameras | 740 pictures from Seattle, WSDOT, Redmond, King County and Kirkland |

## Do crashes happen on the hills?

Steep streets get more of them. For every 1,000 crashes on dry road in Seattle, this many happened on snow or ice:

| Steepness of the street | On snow or ice, per 1,000 dry | Against under 5% |
|---|---|---|
| Under 5% | 14.4 | 1 |
| 5 to 10% | 17.2 | 1.2 times |
| 10 to 15% | 31.4 | 2.2 times (1.8 to 2.6) |
| 15% or more | 51.5 | 3.6 times (2.8 to 4.4) |

Dry-road crashes stand in for how busy a street is. Hills are higher and get more snow, so we also compared only streets at the same height, and 15% or more still came out at 3.3 times. Crashes bunch on a few storm days. The ranges come from redrawing whole days, and with the ten worst days taken out it is 3.7 times. A crash at a corner counts for the steepest street it touches. Small slides that nobody reported are missing.

Outside Seattle the link shows up again, in other records from other years (state reports, 2018 to 2023):

| Steepness of the street | Crashes on snow or ice | On dry road | Against under 5% |
|---|---|---|---|
| Under 5% | 830 | 33,780 | 1 |
| 5 to 10% | 397 | 10,813 | 1.5 times (1.3 to 1.7) |
| 10 to 15% | 158 | 1,994 | 3.2 times (2.6 to 3.9) |
| 15% or more | 33 | 263 | 5.1 times (3.4 to 7.0) |

Comparing only streets at the same height, 15% or more is 4.6 times. The road surface in the state copy matches Seattle's own record on 99.9% of 23,857 crashes that are in both.

## The slip level

Low, Medium or High, from the steepest part of the way and the snow estimate there.

| | |
|---|---|
| High | 15% or steeper. Or 10% with 2 in of snow. Or the county closed a road on the way |
| Medium | 10% or steeper. Or 5% with 2 in of snow. Or 4 in of snow anywhere |
| Low | None of these. Flat roads can hold ice too |

We chose the bands. The crash table above steps up at the same 10% and 15%. The route is the same for every car. The level can move one step for yours:

| Your car | What it does |
|---|---|
| Chains, on a snowy way under 20% | High to Medium. In a 1981 test they gripped snow .27 against .15 for plain tires. The gap is about what a 12% hill takes away |
| Snow deeper than the room under the car (5 in for a car, 8 in for an SUV) | One step up, chains or not |
| Summer tires on snow | One step up |
| Winter tires | No change. Three tests gave 0, 25 and 35% less room to stop than all-season |
| All-wheel drive | No change. It helps a car start and did not help it stop |

In "Now", the page also asks the Weather Service how cold it gets at the steepest part in the next 12 hours. If it is wet and may reach 32°F, a road counts as if it had 2 in of snow. Where the snow or the steepness is not known, the card says so.

## The storm record

The Storm button shows the storm hour by hour: when each Weather Service warning went out, the reports, the plow records and the power outages. The advisory for Seattle went out on 19 December at 12:14 PM, 27 hours before the first "Snow and Ice" request.

The page was not public on 20 and 21 December. Those days are rebuilt from public records. Since 22 December, 6:43 PM, the feeds have been saved every 15 minutes. `tools/record.py` keeps the count for each hour in `site/data/record.json`, and the saver on GitHub carries on from that file.

## How a route is picked

The quickest route uses speed limits, a little less on streets, and four seconds a corner. The gentler route makes steep pieces count for more: nothing under 4%, then growing fast. More snow raises that further. We chose the weighting ourselves. On seven trips the distance was within 10% of the public OSRM router.

The car numbers come from two tests. [University of Michigan, 2016](https://public.websites.umich.edu/~umtriswt/PDF/SWT-2016-10.pdf): on packed snow, winter tires stop about 35% shorter than all-season and 50% shorter than summer, which it calls an estimate from limited data. [Washington State DOT report 551.1](https://www.wsdot.wa.gov/research/reports/fullreports/551.1.pdf), table 3, a 1981 test: all-wheel drive pulls four times as hard as rear-wheel drive when starting on snow and is no better at braking. Chains on the rear wheels stopped in 56% of the room plain highway tires needed. Plain tires are not all-season tires, so the page names both. How far a car slides from 25 mph (64 ft on packed snow, 129 ft on ice, all-season tires, flat road) is from table 16 of the same report. Dry road and hills are worked out from grip and slope.

Not known: turn limits, road work, tolls, and steepness on 853 pieces (bridges, highway cuts, and anything that came out over 35%). Reversible express lanes are left out. Plow routes are known for seven areas; the route card says so. A highway crash counts when it sits within 130 ft of the way, in either direction. Heights are of the ground, so a bridge or tunnel looks like the land under or over it. Steepness is measured over a whole block, so a short steep bit inside a long block can be missed.

## Does it match what people reported?

Seattle, 20 to 22 December 2026: 69 "Snow and Ice" requests against 1,182 other requests. "Near" means within 100 m (330 ft).

| Near a block that is | Snow requests | Other requests | Any Seattle block |
|---|---|---|---|
| steep (10% or more) | 42% | 29% | 36% |
| 2 in of snow or more (estimate) | 84% | 50% | 47% |
| both | 36% | 12% | 15% |

For requests, steepness alone says little. Snow depth is the stronger one. County road closures show no link to steep blocks: 2 of 17, where about 10 in 100 roads touch one. This is one storm and one city's requests.

## What was left out

From the street map: highways and ramps (1,517; routes do use them), alleys, walkways and parking lanes (1,194), ferry routes, streets outside the county (2,829), and the county's second copy of Seattle's streets (31,087). 2,751 blocks have no steepness: too short, a bridge, or a number we did not trust. Ground heights are cut to 10 m squares. 31,778 blocks have no snow estimate, because the nearest report is over 15 km away or the street is above 1,500 ft.

Not connected: X and Reddit (they need a key), SeeClickFix and Bluesky (they refused our reader), Bellevue cameras (video only). We found no plow route file for Renton, Sammamish, Issaquah, Shoreline, Bothell, Federal Way, Auburn or Woodinville.

## Try it on your computer

```bash
python3 -m http.server 8000 -d site
```

Then visit http://localhost:8000.

## How it runs

Two workflows in `.github/workflows`. `pages.yml` puts the `site` folder online after every change. `save-feeds.yml` reads the feeds every 15 minutes (GitHub may start it late) and keeps them on the branch named `saves`, which the Storm and Now buttons read. The address is in `site/config.json`.

Kirkland's street status feed says "all rights reserved", so `"off": ["kir"]` keeps it out of the page and the saver until the city says yes.

GitHub pauses a scheduled workflow after 60 days with no activity in a public repository.

## Add a storm

Needs a clone of the `saves` branch and the work folders from the build below.

```bash
python tools/storm_from_saves.py saves 2027-01-05 2027-01-06 raw
python tools/build_storm.py work dem site/data raw 2027-01-05 "5–6 Jan 2027" 1799136000 1799308799
```

The two long numbers are the storm's first and last second (Unix time). The page then lists both storms.

## Build it again

Python 3.12 with numpy, scipy, shapely, pyproj, rasterio and pillow. Node 18 or newer with `geojson-vt`, `vt-pbf` and `@mapbox/geojson-rewind` installed in a folder named `mods`.

1. `python tools/fetch.py work` downloads the streets, routes and places.
2. Save the two USGS height files as `dem/w122.tif` and `dem/w123.tif`, about 890 MB together: [n48w122](https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/n48w122/USGS_13_n48w122.tif), [n48w123](https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/n48w123/USGS_13_n48w123.tif).
3. `python tools/build_blocks.py work dem site/data`
4. `python tools/build_base.py work dem site/data`
5. `node tools/build_tiles.mjs work site/data mods`
6. `python tools/build_storm.py work dem site/data`
7. `python tools/build_cameras.py lists site/data` (the file says which lists it needs), then `python tools/check_cameras.py site/data` to take out the ones that give no picture
8. `python tools/fetch_routes.py work` downloads the road network and both sets of crash records
9. `python tools/build_roads.py work dem site/data`
10. `python tools/build_crashes.py work site/data`

## Test it

```bash
node tools/test_site.mjs
```

Set `PYTHON=` to a Python that has numpy. It checks that the page and Python give the same snow numbers, that every map file is there, that search finds real addresses, that no route goes the wrong way on a one-way street, that no banned word is on the page, and that text contrast is 7 to 1 or better.

## No promise

Made from public records, with no promise that it is right. See [SOURCES.md](SOURCES.md).
