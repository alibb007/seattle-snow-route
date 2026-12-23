"""Step 1b. Roads that join up, and past crashes. Usage: fetch_routes.py <work folder>
No names or case numbers are asked for."""
import json, sys, concurrent.futures as cf
from fetch import get, layer
W = sys.argv[1]
layer('https://services.arcgis.com/Ej0PsM5Aw677QF1W/arcgis/rest/services/TRANS_NETWORK_CAR_LINE_1460/FeatureServer/0', '1=1', 'FR_TPOINT,TO_TPOINT,GRADE,CAR_FLOW,SPEED_LIM,CFCC_ID,KC_FCC_ID,FULLNAME_L,CITY_L', 1000, f'{W}/network.json', 6)
layer('https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/SDOT_Collisions_All_Years_1/FeatureServer/0', "ROADCOND IN ('Dry','Wet','Ice','Snow/Slush')", 'INCDATE,ROADCOND,ADDRTYPE,INJURIES,SERIOUSINJURIES,FATALITIES,VEHCOUNT,PEDCOUNT,SEGLANEKEY,LOCATION,SDOT_COLDESC', 2000, f'{W}/crashes.json', 6)
# The state's crash reports for the county, 2018 to 2023, in a public copy that keeps the road surface (the state's own portal gives place and date only)
layer('https://services.arcgis.com/gfpXnknjcY6QHKhU/arcgis/rest/services/COVI0012_Crashes_2019to2023/FeatureServer/0', "COUNTY='King'", 'DATE,JURISDICTION,CITY,ROADWAY_SURFACE_CONDITION,F__INJ,F__FAT', 2000, f'{W}/crashes_state.json', 6)
