# Building the data

## Add a storm

Needs a clone of the `saves` branch and the work folders from the build below.

```bash
python tools/storm_from_saves.py saves 2027-01-05 2027-01-06 raw
python tools/fetch_snow.py raw 2027010512 2027010700 2027-01-06
python tools/build_storm.py work dem site/data raw 2027-01-05 "5–6 Jan 2027" 1799136000 1799308799
```

`fetch_snow.py` takes the first and last 6-hour step of NOAA's maps (UTC) and the morning the volunteers measured. The two long numbers are the storm's first and last second (Unix time). The page then lists both storms.

## Build it again

Python 3.12 with numpy, scipy, shapely, pyproj, rasterio and pillow. Node 18 or newer with `geojson-vt`, `vt-pbf` and `@mapbox/geojson-rewind` installed in a folder named `mods`.

1. `python tools/fetch.py work` downloads the streets, routes and places.
2. Save the two USGS height files as `dem/w122.tif` and `dem/w123.tif`, about 890 MB together: [n48w122](https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/n48w122/USGS_13_n48w122.tif), [n48w123](https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/n48w123/USGS_13_n48w123.tif).
3. `python tools/build_blocks.py work dem site/data`
4. `python tools/build_base.py work dem site/data`
5. `python tools/fetch_addresses.py work`, then `python tools/build_search.py zips.json site/data` (its first lines say what `zips.json` holds) and `python tools/build_addresses.py work site/data`
6. `python tools/build_freeways.py work site/data`, then `node tools/build_tiles.mjs work site/data mods`
7. `python tools/build_storm.py work dem site/data`
8. `python tools/build_cameras.py lists site/data` (the file says which lists it needs), then `python tools/check_cameras.py site/data` to take out the ones that are not live
9. `python tools/fetch_routes.py work` downloads the road network and both sets of crash records
10. `python tools/build_roads.py work dem site/data`
11. `python tools/build_crashes.py work site/data`, then `python tools/build_findings.py work site/data`
12. `python tools/build_rain.py work site/data`
13. `python tools/build_metro.py gtfs site/data/metro.json`, where `gtfs` is Metro's [schedule file](https://metro.kingcounty.gov/GTFS/google_transit.zip) unzipped
14. `python tools/fetch_bridges.py bridges`, then `python tools/build_bridges.py bridges site/data`
15. Winter sun: save the six files `021230021`, `021230023`, `021230030`, `021230031`, `021230032` and `021230033` of the [canopy height maps](https://registry.opendata.aws/dataforgood-fb-forests/) in a folder named `canopy` (5 GB), then `python tools/build_canopy.py canopy canopy.npy` and `python tools/build_shade.py dem canopy.npy site/data shade.npz`
16. `python tools/build_spots.py bridges/bridges.json shade.npz site/data`. Do this again after step 10: it numbers the same pieces of road
17. `python tools/test_ice_spots.py work bridges/bridges.json shade.npz site/data --save` compares ice crashes on bridges and in the shade
18. `python tools/test_level.py work ghcn site/data --save` runs the slip level test. `ghcn` holds NOAA's `ghcnd-stations.txt`, `ghcnd-inventory.txt` and the station files in `st/`, from [GHCN-Daily](https://www.ncei.noaa.gov/pub/data/ghcn/daily/)

## The saver

`workflow/save-feeds.yml` reads the public feeds every 15 minutes and keeps them on the branch named `saves`, which the page reads. The address is in `site/config.json`. GitHub may start a scheduled job late, and pauses it after 60 days with no activity in a public repository.
