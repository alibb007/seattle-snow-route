# Sources

Read on 22 December 2026. The quoted sentence is the one that decides what may be done with the data. "No terms found" means none on the service itself; it does not mean free to use.

| Source | Used for | Deciding sentence | Where |
|---|---|---|---|
| City of Seattle, streets and plow layers | Steepness, routes, plow positions | "The City of Seattle makes no representation or warranty as to its accuracy" (no licence text on the route and plow layers) | [open data](https://data-seattlecitygis.opendata.arcgis.com/) |
| City of Seattle, collisions (SDOT, all years) | The hill question asked a second time, 2004 to 2026: date, road surface, place. No case number and nothing about people | "The City of Seattle makes no representation or warranty as to its accuracy, and in particular, its accuracy as to labeling, dimensions, contours, property boundaries, or placement or location of any map feature thereof." | [collisions](https://data-seattlecitygis.opendata.arcgis.com/datasets/SeattleCityGIS::sdot-collisions-all-years/about) |
| State crash reports, 2018 to 2023 | Past crashes in the whole county: date, hour, road surface, weather, place, first thing hit, kind of vehicle, how many hurt | "makes no warranty as to the accuracy of these data". Read from a public copy kept by an engineering firm, David Evans and Associates, because the state's own portal leaves out the road surface | [table](https://services.arcgis.com/gfpXnknjcY6QHKhU/arcgis/rest/services/COVI0012_Crashes_2019to2023/FeatureServer) |
| Seattle service requests | Snow and ice, branches | "Public Domain" | [5ngg-rpne](https://data.seattle.gov/d/5ngg-rpne) |
| Seattle Fire 911 | Wires down, crash calls | "Public Domain" | [kzjm-xkqj](https://data.seattle.gov/d/kzjm-xkqj) |
| King County GIS | Streets, the road network for routes, routes, plows, closures, cameras, shapes | "you are hereby permitted by King County to copy, distribute, and otherwise use the information with one exception: no one is permitted to sell this information except in accordance with a written agreement" | [terms](https://kingcounty.gov/en/dept/kcit/data-information-services/gis-center/about/terms-conditions-copyrights) |
| King County Metro | What each route does when it snows ([snow routes page](https://kingcounty.gov/en/dept/metro/routes-and-service/snow-routes)), stops from its schedule file, number of snow notices | The page must show: "Transit scheduling, geographic, and real-time data provided by permission of King County" | [terms](https://kingcounty.gov/en/dept/metro/rider-tools/mobile-and-web-apps) |
| National Bridge Inventory, US DOT | Bridges | "available for unrestricted public use" | [layer](https://geodata.bts.gov/datasets/national-bridge-inventory) |
| Seattle and WSDOT bridge lines | Ramps and long bridges the federal list leaves out | No terms found on the layers | [Seattle](https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/Bridges_(Active)/FeatureServer), [WSDOT](https://data.wsdot.wa.gov/arcgis/rest/services/Shared/BridgeData/MapServer) |
| Meta and World Resources Institute, High Resolution Canopy Height Maps (2024) | Tree heights, turned into hours of winter sun. Source imagery © 2016 Maxar | CC BY 4.0 | [data](https://registry.opendata.aws/dataforgood-fb-forests/) |
| City of Redmond | Routes, plows, cameras | No terms found | [service](https://gis.redmond.gov/arcgis/rest/services/SnowPlow/SnowRoutes/MapServer) |
| City of Kirkland | Routes, cameras | None found on the routes. Its street status feed says "all rights reserved", so it is switched off | [service](https://services2.arcgis.com/loGMwowmR0OPlOQb/arcgis/rest/services/AVL_Street_Status/FeatureServer) |
| City of Bellevue, traffic cameras | Live video from 142 cameras, played from the city's own server and stopped after 30 seconds, as on its own page | No terms found | [traffic map](https://trafficmap.bellevuewa.gov/) |
| King County address points | Address search: number, street, city and place. No names of people | Same terms as King County GIS | [open data](https://gis-kingcounty.opendata.arcgis.com/) |
| News reports, December 2026 | Counts in the storm replay and in Insights, in our own words with a link | Each site keeps its own rights | listed in `site/data/news.json` |
| City of Bellevue | Routes | "Any commercial use or sale of this data, or portions thereof, is prohibited without express written authorization" | [service](https://services1.arcgis.com/EYzEZbDhXZjURPbP/arcgis/rest/services/SnowRoutes/FeatureServer) |
| City of Kent | Routes | "you are hereby permitted by the City to copy, distribute, and otherwise use the information" (not to sell) | [service](https://services3.arcgis.com/AME2ELqJ7UG0JjrU/arcgis/rest/services/PUB_TRAN_SnowIceRoutes/FeatureServer) |
| City of Burien | Routes | No terms found | [service](https://services6.arcgis.com/pZ4CUxkTrr0NFJXS/arcgis/rest/services/Snow_Plowing_Routes/FeatureServer) |
| Iowa Environmental Mesonet | Snow reports, and rain and fog at five stations | "in the public domain and may be used freely by anyone for any lawful purpose" | [disclaimer](https://mesonet.agron.iastate.edu/disclaimer.php) |
| CoCoRaHS | Snow measurements | Creative Commons Attribution 4.0 | [data usage](https://www.cocorahs.org/Content.aspx?page=DataUsage) |
| NOAA daily weather records (GHCN-Daily) | Snow and cold on each day of the slip level test | Asks to be cited: "Menne, M.J. et al., 2012: Global Historical Climatology Network - Daily (GHCN-Daily), Version 3. NOAA National Climatic Data Center. doi.org/10.7289/V5D21VHZ". Read 23 December 2026 | [readme](https://www.ncei.noaa.gov/pub/data/ghcn/daily/readme.txt) |
| National Weather Service | Warnings, hourly forecast, river gauges | "may be used without charge for any lawful purpose" | [disclaimer](https://www.weather.gov/disclaimer) |
| NOAA National Snowfall Analysis | Snow in the mountains, and how it built up every 6 hours | "may be used without charge for any lawful purpose" | [maps](https://www.nohrsc.noaa.gov/snowfall_v2/) |
| US Geological Survey | Heights | "considered to be in the U.S. Public Domain" | [credits](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits) |
| Washington State DOT | Camera pictures | "Third-party applications, websites, and other information services are granted permission to display data obtained from WSDOT's publicly available camera image feeds". The page must show "Camera image provided by WSDOT" and may not suggest the state backs it | [use of travel information](https://wsdot.wa.gov/about/policies/use-travel-information) |
| Washington State DOT, road alerts | Trees down, crashes, closures on state roads | No terms found | [service](https://data.wsdot.wa.gov/arcgis/rest/services/TravelInformation/TravelInfoRoadAlerts/FeatureServer) |
| Local news feeds | Title, time and link of eight sites' winter stories | Each site keeps its own rights | listed in `tools/snapshot.py` |
| Mastodon | A count of public posts | Public timeline, read without an account | [timelines](https://docs.joinmastodon.org/methods/timelines/) |
| MapLibre GL, hls.js, Overpass | Map drawing, live video, lettering | BSD 3-Clause; Apache 2.0; SIL Open Font License 1.1 (the files are in `site/`) | [MapLibre](https://github.com/maplibre/maplibre-gl-js) |

## Still worth asking

- **Kirkland:** its street status feed says "all rights reserved". Ask the city, or switch it off (`"off": ["kir"]` in `site/config.json`).
- **Bellevue and King County:** fine for a free page with no sales. No adverts and no paid version without their written yes.
- **Redmond, Burien, Bellevue cameras:** no sentence that allows or forbids. A short e-mail to each would settle it.

## Tried, not used

| Source | Result |
|---|---|
| SeeClickFix | Answered 403 to our reader. Left alone. Its data is CC BY-NC-SA 3.0 |
| Bluesky | Its public search answered 403 to our reader. Left alone |
| State crash portal | Gives date and place, not the road surface. Used to check the copy: 34,847 of 34,848 crashes in 2019 are in both, about 1 m apart |
| Seattle road temperature | Its newest row is from June 2026 |
| Seattle plow map | Answers, but had no rows on 22 December. Its record of this storm is gone |
| Kirkland vehicle feed | Shows vehicle numbers. Never used |
| Puget Sound Energy outage map | Its terms do not allow programs to read it, so it is not used. City Light covers Seattle only, so power is left out |
| WSDOT traffic events map | Marked "not for sharing publicly". Not used |
| Metro's layer of snow reroute lines | Matches the printed maps where checked, but marks only 25 of the 105 routes that change. Each bus links to Metro's own map |
| Metro alerts | A web page may not read them directly, so only the 15-minute saver can |

## What is kept

Residents' reports and 911 calls are saved as time, place on the map and kind. No name, handle, street address or request number. State road alerts and county closures keep the agency's own public text, which names the road.
