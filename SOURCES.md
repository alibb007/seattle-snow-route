# Sources

Read on 22 December 2026. The quoted sentence is the one that decides what may be done with the data. "No terms found" means none on the service itself; it does not mean free to use.

| Source | Used for | Deciding sentence | Where |
|---|---|---|---|
| City of Seattle, streets and plow layers | Steepness, routes, plow positions | "The City of Seattle makes no representation or warranty as to its accuracy" (no licence text on the route and plow layers) | [open data](https://data-seattlecitygis.opendata.arcgis.com/) |
| City of Seattle, collisions (SDOT, all years) | Past crashes: date, road surface, place, how many hurt. No case number and nothing about people | "The City of Seattle makes no representation or warranty as to its accuracy, and in particular, its accuracy as to labeling, dimensions, contours, property boundaries, or placement or location of any map feature thereof." | [collisions](https://data-seattlecitygis.opendata.arcgis.com/datasets/SeattleCityGIS::sdot-collisions-all-years/about) |
| Seattle service requests | Snow and ice, branches | "Public Domain" | [5ngg-rpne](https://data.seattle.gov/d/5ngg-rpne) |
| Seattle Fire 911 | Wires down | "Public Domain" | [kzjm-xkqj](https://data.seattle.gov/d/kzjm-xkqj) |
| King County GIS | Streets, the road network for routes, routes, plows, closures, cameras, shapes | "Any sale of this map or information on this map is prohibited except by written permission of King County." | [terms](https://kingcounty.gov/en/dept/kcit/data-information-services/gis-center/about/terms-conditions-copyrights) |
| King County Metro | Number of snow notices | The page must show: "Transit scheduling, geographic, and real-time data provided by permission of King County" | [terms](https://kingcounty.gov/en/dept/metro/rider-tools/mobile-and-web-apps) |
| City of Redmond | Routes, plows, cameras | No terms found | [service](https://gis.redmond.gov/arcgis/rest/services/SnowPlow/SnowRoutes/MapServer) |
| City of Kirkland | Routes, cameras | None found on the routes. Its street status feed says "all rights reserved", so it is switched off | [service](https://services2.arcgis.com/loGMwowmR0OPlOQb/arcgis/rest/services/AVL_Street_Status/FeatureServer) |
| City of Bellevue | Routes | "Any commercial use or sale of this data, or portions thereof, is prohibited without express written authorization" | [service](https://services1.arcgis.com/EYzEZbDhXZjURPbP/arcgis/rest/services/SnowRoutes/FeatureServer) |
| City of Kent | Routes | "you are hereby permitted by the City to copy, distribute, and otherwise use the information" (not to sell) | [service](https://services3.arcgis.com/AME2ELqJ7UG0JjrU/arcgis/rest/services/PUB_TRAN_SnowIceRoutes/FeatureServer) |
| City of Burien | Routes | No terms found | [service](https://services6.arcgis.com/pZ4CUxkTrr0NFJXS/arcgis/rest/services/Snow_Plowing_Routes/FeatureServer) |
| Iowa Environmental Mesonet | Snow reports | "in the public domain and may be used freely by anyone for any lawful purpose" | [disclaimer](https://mesonet.agron.iastate.edu/disclaimer.php) |
| CoCoRaHS | Snow measurements | Creative Commons Attribution 4.0 | [data usage](https://www.cocorahs.org/Content.aspx?page=DataUsage) |
| National Weather Service | Warnings | "may be used without charge for any lawful purpose" | [disclaimer](https://www.weather.gov/disclaimer) |
| US Geological Survey | Heights | "considered to be in the U.S. Public Domain" | [credits](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits) |
| Seattle City Light, Puget Sound Energy | Totals only | No terms found | [City Light](https://www.seattle.gov/city-light/outages), [PSE](https://www.pse.com/outage/outage-map) |
| Washington State DOT | Camera pictures | "Copyright WSDOT © 2026"; no sentence found about showing the pictures | [traffic services](https://wsdot.wa.gov/traffic/api/) |
| MapLibre GL, Overpass | Map drawing, lettering | BSD 3-Clause; SIL Open Font License 1.1 (both files are in `site/`) | [MapLibre](https://github.com/maplibre/maplibre-gl-js) |

## Ask before going public

- **Kirkland:** its street status feed says "all rights reserved". Ask the city, or switch it off (README, step 1).
- **Bellevue and King County:** fine for a free page with no sales. No adverts and no paid version without their written yes.
- **WSDOT, Redmond, Burien, City Light, PSE:** no sentence that allows or forbids. A short e-mail to each would settle it.

## Tried, not used

| Source | Result |
|---|---|
| X, Reddit | Need a key. An adapter is ready in `tools/people_sources.py`; the page says "Not connected" |
| SeeClickFix | Answered 403 to our reader. Left alone. Its data is CC BY-NC-SA 3.0 |
| Bluesky, Mastodon | Public, but posts carry no place |
| Bellevue cameras | 235 cameras, all video or a web page, no still picture |
| Statewide crash files | Copies kept by a private firm, with no terms. Crashes are shown for Seattle only |
| Seattle plow map | Answers, but had no rows on 22 December. Its record of this storm is gone |
| Kirkland vehicle feed | Shows vehicle numbers. Never used |
| PSE, Metro alerts | A web page may not read them directly, so only the 15-minute saver can |

## What is kept

Reports are saved as time, place on the map and kind. No name, handle, street address or request number. Outages are saved as totals.
