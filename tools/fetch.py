"""Step 1. Download the street, route, place and water layers. Usage: fetch.py <work folder>
Every layer answers without a key. Elevation is two USGS files (about 890 MB), see README."""
import json,urllib.parse,urllib.request,concurrent.futures as cf,time,sys
def get(u,p,tries=4):
    for k in range(tries):
        try:
            d=json.load(urllib.request.urlopen(urllib.request.Request(u+'?'+urllib.parse.urlencode(p),headers={'User-Agent':'seattle-snow-route'}),timeout=60))
            if 'error' in d: raise Exception(d['error'])
            return d
        except Exception as e:
            err=e;time.sleep(1+2*k)
    raise err
def layer(u,where,fields,page,out,prec=6):
    ids=get(u+'/query',{'where':where,'returnIdsOnly':'true','f':'json'});oid=ids['objectIdFieldName'];ids=sorted(ids['objectIds'] or [])
    ch=[ids[i:i+page] for i in range(0,len(ids),page)]
    def one(c): return get(u+'/query',{'where':f'({where}) AND {oid}>={c[0]} AND {oid}<={c[-1]}','outFields':fields,'outSR':4326,'geometryPrecision':prec,'f':'geojson'})['features']
    with cf.ThreadPoolExecutor(6) as ex: f=[x for r in ex.map(one,ch) for x in r]
    json.dump(f,open(out,'w'));print(out,len(ids),len(f),flush=True);assert len(ids)==len(f)

if __name__ == '__main__':
    import os
    W = sys.argv[1]; os.makedirs(W, exist_ok=True)
    S = 'https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/'; K = 'https://services.arcgis.com/Ej0PsM5Aw677QF1W/arcgis/rest/services/'
    KIR = 'https://services2.arcgis.com/loGMwowmR0OPlOQb/arcgis/rest/services/'
    for url, where, fields, page, name, prec in [
        (S + 'Seattle_Streets_1/FeatureServer/0', '1=1', 'COMPKEY,UNITDESC,ONSTREET,XSTRLO,XSTRHI,BLOCKNBR,ARTCLASS,SEGLENGTH,SLOPE_PCT,STATUS,STREETTYPE', 2000, 'seattle', 6),
        (S + 'StormResponse_PlannedResponseRoutes/FeatureServer/0', '1=1', 'ROUTE_NAME,SI_LOS', 1000, 'plow_sea', 6),
        (S + 'Road_Closure_(Active)/FeatureServer/2', "PotentialClosure='Yes'", 'COMPKEY,UNITDESC,SLOPE_PCT', 2000, 'potclose', 6),
        (S + 'nma_nhoods_sub/FeatureServer/0', '1=1', 'S_HOOD', 200, 'hoods', 5),
        (K + 'TRANS_NETWORK_CAR_LINE_1460/FeatureServer/0', '1=1', 'KC_FCC_ID,CFCC_ID,FR_ADD_L_T,TO_ADD_L_T,FR_ADD_R_T,TO_ADD_R_T,FULLNAME_L,CITY_L', 1000, 'kc', 6),
        (K + 'SANDING_ROUTE_LINE_1257/FeatureServer/0', '1=1', 'RouteName,Categories', 1000, 'plow_kc', 6),
        (K + 'WTRBDY_AREA_485/FeatureServer/0', 'Shape__Area>60000', 'NAME,WATER', 500, 'water', 5),
        (K + 'CITY_KC_AREA_446/FeatureServer/0', '1=1', 'CITYNAME', 20, 'cities', 5),
        (K + 'PARK_AREA_228/FeatureServer/0', 'Shape__Area>200000', 'SITENAME', 300, 'parks', 5),
        (K + 'COMMON_INTEREST_POINT_731/FeatureServer/0', '1=1', 'NAME,CODE', 1000, 'poi', 5),
        ('https://services1.arcgis.com/EYzEZbDhXZjURPbP/arcgis/rest/services/SnowRoutes/FeatureServer/9', '1=1', 'SnowResponsePriorityCode', 2000, 'plow_bel', 6),
        (KIR + 'ST_SnowRoutes/FeatureServer/0', '1=1', 'SNOWROUTET', 1000, 'plow_kir', 6),
        ('https://services6.arcgis.com/pZ4CUxkTrr0NFJXS/arcgis/rest/services/Snow_Plowing_Routes/FeatureServer/0', '1=1', 'RTE_PRIOR', 1000, 'plow_bur', 6),
        ('https://services3.arcgis.com/AME2ELqJ7UG0JjrU/arcgis/rest/services/PUB_TRAN_SnowIceRoutes/FeatureServer/3', '1=1', 'RouteCategory', 1000, 'plow_kent', 6),
    ]: layer(url, where, fields, page, f'{W}/{name}.json', prec)
