# Methods

How each number is made, how it was checked, and what is not known.

## Data on the map

| | |
|---|---|
| Street blocks | 163,125, of which 17,055 are 10% or steeper |
| Steepness | Seattle's own number inside Seattle. Elsewhere, the height difference between the two ends over the length, from USGS heights |
| Check on that method | On 23,617 Seattle blocks it is typically 0.45 points off the city's number, and within 2 points on 98.3% |
| Snow estimate | Height of the street plus 35 measured reports, nearer ones counting more. Above 1,500 ft, or more than 15 km from a report, NOAA's snowfall grid takes over. Leaving each report out in turn, it was off by 1.2 in on average and 5.7 in at worst |
| Plow routes | Seattle, Bellevue, Kirkland, Redmond, Burien, Kent, King County |
| Plow records | Kept in the storm record only: King County, Redmond. The map does not show where a plow has been |
| Reports | One layer for the whole county: measured snow, county road closures, state road alerts, and Seattle's service requests, 911 wires down and crash calls. We found no other city that publishes those last three, so another town can look quieter than it is |
| News | Local headlines and a count of public Mastodon posts |
| Routes | 182,125 pieces of road, searched in your browser. Where you go is not sent anywhere |
| Past crashes | 3,950 on snow or ice, 2018 to 2023, from the state's reports for the whole county: 446 on Seattle streets, 1,418 on other streets, 2,086 on highways. Findings counts 3,972: the other 22 had no street within 50 ft, so the map leaves them out |
| Live cameras | 1,076 cameras: 482 WSDOT, 323 Seattle, 142 Bellevue (live video), 65 Redmond, 36 King County, 28 Kirkland. Cameras that showed an "unavailable" sign, an old picture or nothing on 22 December were left out |
| Addresses | 641,739 King County addresses on 16,845 streets, searched in the browser. On a test of 894 real addresses, the right one came first 99.9% of the time, and 98.1% with the direction (NE, SW) left out |
| Freeways and ramps | Drawn from King County's road network so the map matches the real roads. They have no steepness, because the height data gives the ground, and bridges would come out wrong |

## Do crashes happen on the hills?

Steep streets get more of them. For every 1,000 crashes on dry road in King County, this many happened on snow or ice (state reports, 2018 to 2023, no highways):

| Steepness of the street | On snow or ice | On dry road | Per 1,000 dry | Against under 5% |
|---|---|---|---|---|
| Under 5% | 1,006 | 48,167 | 20.9 | 1 |
| 5 to 10% | 520 | 18,133 | 28.7 | 1.4 times (1.2 to 1.5) |
| 10 to 15% | 269 | 4,461 | 60.3 | 2.9 times (2.3 to 3.5) |
| 15% or more | 69 | 815 | 84.7 | 4.1 times (3.0 to 5.1) |

Dry-road crashes stand in for how busy a street is. Hills are higher and get more snow, so we also compared only streets at the same height, and 15% or more came out at 4.6 times. Crashes bunch on a few storm days, so the ranges come from redrawing whole days. A crash at a corner counts for the steepest street it touches. Small slides that nobody reported are missing.

Seattle alone gives 5.3 times (3.6 to 7.4), and the rest of the county 5.1 times (3.5 to 7.0). Seattle's own longer record, 2004 to 2026, gives 3.6 times (2.8 to 4.4). The road surface in the state copy matches Seattle's own record on 99.9% of 23,857 crashes that are in both.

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

The page shows now. For three days after a storm it keeps the snow that fell on the map, with its dates. It also asks the Weather Service how cold it gets at the steepest part in the next 12 hours. If it is wet and may reach 32°F, a road counts as if it had 2 in of snow. Where the snow or the steepness is not known, the card says so.

## Does the slip level work?

We set the bands from the county table above, 2018 to 2023, and tested them on other years: Seattle's own records from 2004 to 2017 and 2024 to 2026. It is not a blind test. We had already seen that steep streets get more ice crashes in that record. The snow rule, the freezing rule and the same-day comparison were new to it. For each day with a snow or ice crash, `tools/test_level.py` works the level out again at every place, from its steepness and that day's snow at nearby weather stations. Then it asks whether High places have more of that day's crashes than their share of driving. Dry-road crashes over all the years stand in for driving.

| Against Low, on the same day | Medium | High |
|---|---|---|
| **Slip level**, 2,034 crashes on 446 days | 1.3 times (1.1 to 1.4) | **2.5 times (2.0 to 3.2)** |
| Only days with 1 in of snow or more, 851 crashes | 1.2 times (1.0 to 1.5) | 3.0 times (2.2 to 4.0) |
| Steepness alone | 1.8 times | 3.2 times (2.4 to 4.0) |
| Snow depth alone | 1.2 times (0.9 to 1.6) | 1.4 times (0.4 to 2.5) |
| Whole county, 2018 to 2023, the years the bands came from | 1.7 times | 3.6 times (2.8 to 4.3) |

What it does not show:

- **Low is not an all-clear.** 60% of the crashes were at Low places, which also have 67% of the driving.
- **It is a weak guide to any single place.** Take one crash and one ordinary bit of driving on the same day: the crash has the higher level 55 times in 100, where a coin would give 50.
- **In these years snow depth alone told us almost nothing.** Steepness alone gives a bigger gap, but it flags fewer crashes (4% at High, against 14% for the whole level). Without the freezing rule High comes out at 3.3 times. In the whole county, 2018 to 2023, deep snow did go with more crashes (3.2 times), so we kept it.
- **Whole routes are untested,** and so are the steps for your car. We tested places.
- The link does not prove that the hill caused the crash.

All numbers are in `site/data/level_test.json`.

## On foot

The walking route uses the same streets, without freeways, ramps, state roads built as freeways, or anything with a limit of 50 mph or more. One-way streets work both ways. The pace is Tobler's hiking function (1993): about 5 km an hour on the flat, slower uphill and steeply down. The gentler way uses the same weights for steep and snowy pieces as driving. There is no Low, Medium or High on foot, because those bands come from car crashes.

Not known: sidewalks, stairs, trails and the paths on the I-90 and SR 520 bridges. From Leschi to Mercer Island the page says it knows no way on foot and shows the drive.

## Buses

Metro's snow routes page says what each route does when it snows and whether it runs in a snow emergency. `tools/build_metro.py` reads it, with the stops from Metro's schedule file. The card lists up to ten routes that stop within a quarter mile and links each to Metro's own map. It is a plan, read on 24 December 2026.

## Rain, rivers and fog

Rain and fog come from five airport and weather stations, and river levels from ten Weather Service gauges that have a flood level. Both are read for the whole county, and the page picks what is near your route itself. The layer comes on by itself when a river is near flood level.

Rain does not change the slip level. For every 1,000 crashes on dry road there were 386 on wet road on streets under 5%, and 414 on streets of 15% or more: 1.1 times (0.9 to 1.2). On snow or ice the same comparison gives 4.1. In December, 54% of all crashes were on wet road, in July 5% (state reports, 2018 to 2023).

## Bridges and winter sun

A route shows how many bridges are on it and how much of it gets little winter sun. Neither one changes the slip level.

**Bridges.** The list is the National Bridge Inventory: 1,252 records for the county. Culverts, which have earth on top, are left out. A bridge is matched to a road by the name of the road it carries, so the road below it does not count. That placed 978 of the 1,175 that were left. Lines from Seattle and the state add ramps and long bridges. In all, 2,051 pieces of road are on a bridge. Some small ones are missing.

**Winter sun.** For points about 25 m apart along each road, we look toward the sun every 20 minutes of 21 December, and check whether a hill (USGS heights) or a tree (canopy height map) is in the way. Open flat ground gets 8.3 hours. A road counts as shaded under 2 hours, which is about 3 in 10 pieces of street. It is an estimate. Buildings are not in it, so downtown looks sunnier than it is. Bare trees count like evergreens, and the tree heights come from a computer model of satellite pictures.

**Do they have more ice crashes?** State reports, 2018 to 2023. Dry-road crashes stand in for how much a place is driven. The rules were written down before the first run. One was added after it: the first run had put 691 freeway crashes on the street bridges above them, so a crash now counts only when the police report agrees that it was on a street or on a state route. Before that fix, bridges on city streets came out at 1.9 times.

| Compared | Crashes on snow or ice | Times | Likely range |
|---|---|---|---|
| Streets with under 2 hours of sun against 4 or more, equally steep | 289 and 1,055 | 2.2 | 1.8 to 2.7 |
| The same, on the same road too | | 1.6 | 1.3 to 2.3 |
| The same, at the same height above the sea | | 1.9 | 1.6 to 2.3 |
| All bridges against the rest of the same road | 565 and 3,241 | 1.0 | 0.9 to 1.1 |
| Bridges on city streets | 61 and 1,747 | 2.3 | 1.5 to 3.3 |
| Bridges on highways | 504 and 1,494 | 0.9 | 0.8 to 1.0 |

So shade stands out, and bridges do on streets only. Crews may treat highway bridges first; the records do not say. Shaded streets may differ in other ways, such as less traffic or later plowing.

## The storm record

The Storm button shows the storm hour by hour: when each Weather Service warning went out, the snow, the road closures and the plow records. The advisory for Seattle went out on 20 December at 3:48 PM, 3 hours and 32 minutes after Sea-Tac airport wrote down its first snow. The one for the mountains and foothills was out a day earlier.

When you play it, the snow builds up the way NOAA's 6-hour maps say it did. In the lowlands it starts at 12:16 PM on 20 December, because it rained until then.

The page was not public on 20 and 21 December. Those days are rebuilt from public records. Since 22 December, 6:43 PM, the feeds have been saved every 15 minutes. `tools/record.py` keeps the count for each hour in `site/data/record.json`, and the saver on GitHub carries on from that file.

## How a route is picked

The quickest route uses speed limits, a little less on streets, and four seconds a corner. The gentler route makes steep pieces count for more: nothing under 4%, then growing fast. More snow raises that further. We chose the weighting ourselves. On seven trips the distance was within 10% of the public OSRM router.

The car numbers come from two tests. [University of Michigan, 2016](https://public.websites.umich.edu/~umtriswt/PDF/SWT-2016-10.pdf): on packed snow, winter tires stop about 35% shorter than all-season and 50% shorter than summer, which it calls an estimate from limited data. [Washington State DOT report 551.1](https://www.wsdot.wa.gov/research/reports/fullreports/551.1.pdf), table 3, a 1981 test: all-wheel drive pulls four times as hard as rear-wheel drive when starting on snow and is no better at braking. Chains on the rear wheels stopped in 56% of the room plain highway tires needed. Plain tires are not all-season tires, so the page names both. The moving car on the page is a drawing that follows the slip level.

Not known: turn limits, road work, tolls, and steepness on 853 pieces (bridges, highway cuts, and anything that came out over 35%). Reversible express lanes are left out. Plow routes are known for seven areas; the route card says so. A highway crash counts when it sits within 130 ft of the way, in either direction. Heights are of the ground, so a bridge or tunnel looks like the land under or over it. Steepness is measured over a whole block, so a short steep bit inside a long block can be missed.

## Does it match what people reported?

Seattle, 20 to 22 December 2026: 69 "Snow and Ice" requests against 1,182 other requests. "Near" means within 100 m (330 ft).

| Near a block that is | Snow requests | Other requests | Any Seattle block |
|---|---|---|---|
| steep (10% or more) | 42% | 29% | 36% |
| 2 in of snow or more (estimate) | 91% | 58% | 56% |
| both | 36% | 15% | 18% |

For requests, steepness alone says little. Snow depth is the stronger one. County road closures show no link to steep blocks: 2 of 17, where about 10 in 100 roads touch one. This is one storm and one city's requests.

## What was left out

From the street map: highways and ramps (1,517; routes do use them), alleys, walkways and parking lanes (1,194), ferry routes, streets outside the county (2,829), and the county's second copy of Seattle's streets (31,087). 2,751 blocks have no steepness: too short, a bridge, or a number we did not trust. Ground heights are cut to 10 m squares.

We found no plow route file for Renton, Sammamish, Issaquah, Shoreline, Bothell, Federal Way, Auburn or Woodinville.
