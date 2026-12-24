"""Bridges: the federal list for King County, and the lines Seattle and the state draw. Usage: fetch_bridges.py <folder>"""
import json, os, subprocess, sys, urllib.parse as U
D = sys.argv[1]; os.makedirs(D, exist_ok=True)
def q(base,where,fields,n,**k):
    out=[];o=0
    while 1:
        a={'where':where,'outFields':fields,'outSR':4326,'f':'geojson','resultOffset':o,'resultRecordCount':n,**k}
        r=subprocess.run(['curl','-s','-g','-m','50','-A','seattle-snow-route',base+'/query?'+U.urlencode(a)],capture_output=True,text=True).stdout
        f=json.loads(r).get('features',[]); out+=f; o+=n
        if len(f)<n: return out
for name,a in {'nbi':('https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Bridge_Inventory/FeatureServer/0',"STATE_CODE_001='53' AND COUNTY_CODE_003='033'",'*',1000),
 'sea':('https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/Bridges_(Active)/FeatureServer/0','1=1','*',1000),
 'wsdot':('https://data.wsdot.wa.gov/arcgis/rest/services/Shared/BridgeData/MapServer/0',"CountyName LIKE '%King%'",'StructureId,StructureName,StructureLengthByFeet,CountyName,CrossingDescription,FeatureName,FeatureType,OnUnderCode',1000)}.items():
    try: d=q(*a)
    except Exception as e: print(name,repr(e)); continue
    json.dump(d, open(f'{D}/{name}.json', 'w')); print(name, len(d))
