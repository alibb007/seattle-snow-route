"""Step 4b. House number ranges and zip codes for the search box. Usage: build_search.py <zips.json> <site/data>
zips.json is King County's address points averaged by ZIP5 (la, lo, n), asked from gismaps.kingcounty.gov/.../KingCo_AddressPoints."""
import glob, json, sys
D = sys.argv[2] + '/search/'; N = json.load(open(D + 'names.json')); at = {}
for f in glob.glob(D + 's_*.json'):
    for k, v in json.load(open(f)).items():
        n = sorted(b[0] for b in v if b[0]); xy = [sum(b[i] for b in v) / len(v) for i in (1, 2)]
        at[k] = ([n[0], n[-1]] if n else [0, 0]) + [round(xy[0], 3), round(xy[1], 3)]
N['streets'] = [[s[0], s[1], *at.get(f'{s[0]}|{s[1]}', [0, 0, 0, 0])] for s in N['streets']]
N['zips'] = {z['ZIP5']: [round(z['lo'], 4), round(z['la'], 4)] for z in json.load(open(sys.argv[1])) if z['ZIP5'] and z['n'] >= 200}
json.dump(N, open(D + 'names.json', 'w'), separators=(',', ':')); print(len(N['streets']), 'streets', len(N['zips']), 'zip codes')
