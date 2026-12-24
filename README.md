# Seattle Snow Route

See how steep and how snowy your drive is before you take it.

**[Try it live](https://alibb007.github.io/seattle-snow-route/)** · [Insights](https://alibb007.github.io/seattle-snow-route/findings.html) · [Methods](docs/METHODS.md) · [Data sources](SOURCES.md)

![A route from Queen Anne to West Seattle: the quickest way has a 15% hill, the gentler one 8% and takes 2 minutes more](docs/route.jpg)

Enter a start and a destination anywhere in King County, Washington. You get a slip level, the steepest block on the way, an estimate of the snow there, a gentler way when there is one, and the live traffic cameras along it. It works for walking too.

I built it during the December 2026 storm, when State Patrol counted 204 crashes in the county in less than a day. The site needs no server or account, and the addresses you type stay in your browser.

## Features

| | |
|---|---|
| **Route check** | Quickest and gentlest way side by side, each with a Low, Medium or High slip level |
| **Walk** | The least steep way on foot, with the climb in feet and the minutes |
| **Buses in snow** | What each Metro route near you does on a snow day, with Metro's map for it |
| **Bridges and winter sun** | How many bridges are on your way, and which parts get little sun in December |
| **Rain, rivers and fog** | Live rain, how far you can see, and ten river gauges, for the rest of the year |
| **Your car** | Chains, summer tires and the room under the car can move the level one step |
| **Address search** | 641,739 county addresses. It handles typos, missing directions and nearby house numbers |
| **Live cameras** | 1,076 traffic cameras, 142 of them live video, played in order along your route |
| **3D map** | Steepness of 163,125 street blocks on real terrain |
| **Storm replay** | The December 2026 storm told in steps, from public records and local news |
| **Insights** | Six years of crash records by hill, hour and plow route, plus what the storm did to flights and power |

![The storm replay on the map of King County](docs/storm.jpg)

## What the data shows

For every 1,000 crashes on dry road in King County, this many happened on snow or ice (state reports, 2018 to 2023, no highways):

| Steepness of the street | On snow or ice, per 1,000 dry | Against under 5% |
|---|---|---|
| Under 5% | 20.9 | 1 |
| 5 to 10% | 28.7 | 1.4 times |
| 10 to 15% | 60.3 | 2.9 times |
| 15% or more | 84.7 | 4.1 times (3.0 to 5.1) |

The link holds between streets at the same height (4.6 times) and in Seattle's own longer record (3.6 times). [Methods](docs/METHODS.md) has the counts, the ranges and the limits.

### Does the slip level work?

I tested it on 2,034 snow and ice crashes from other years than the ones it was set on (Seattle, 2004 to 2017 and 2024 to 2026). On the same days and for the same amount of driving, High places had **2.5 times** the crashes of Low ones (2.0 to 3.2), and Medium 1.3 times.

Six in 10 of those crashes were still at Low places, where most driving is, and steepness did most of the work: in these years snow depth on its own told almost nothing.

## How it works

- **Steepness:** Seattle's own number inside the city, and USGS heights everywhere else. On 23,617 Seattle blocks the two are typically 0.45 points apart.
- **Snow:** 35 measured reports adjusted for the height of the street, and NOAA's snowfall grid in the mountains. Leaving each report out in turn, the estimate was off by 1.2 in on average and 5.7 in at worst.
- **Routing:** a shortest-path search over 182,125 pieces of road in the browser. The gentler way makes steep and snowy pieces cost more.
- **Map:** MapLibre GL with vector tiles and terrain built from public data, all served as plain files.
- **Live data:** public feeds read in the browser, and saved every 15 minutes by a GitHub Actions job.

## Run it

```bash
python3 -m http.server 8000 -d site
```

Then visit http://localhost:8000.

## Test it

```bash
node tools/test_site.mjs
```

Set `PYTHON=` to a Python that has numpy. The tests check the snow numbers against Python, one-way streets, walking routes, address search, crash totals and text contrast.

## Project layout

| Folder | What is in it |
|---|---|
| `site/` | The website: plain HTML, CSS and JavaScript modules |
| `tools/` | Python and Node scripts that build and check the data |
| `docs/` | [Methods](docs/METHODS.md) and [how to build the data](docs/BUILD.md) |

## Limits

The snow number is an estimate of what fell, and the road may look different now. Steepness is measured over a whole block, so a short steep bit can be missed. Some towns publish no plow route map. This is made from public records with no promise that it is right.

## Licence

Free to use, change and share, as long as you name **Ali Barfi Bafghi** and link to [the site](https://alibb007.github.io/seattle-snow-route/).

| What | Licence |
|---|---|
| Code | [Apache 2.0](LICENSE), with the [NOTICE](NOTICE) kept |
| Words, drawings, charts | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Map data, cameras, news | The owners' own terms, listed in [SOURCES](SOURCES.md). Bellevue, Kent and King County do not allow theirs to be sold |

This is not an official site of any city, county or state agency. It comes with no warranty.
