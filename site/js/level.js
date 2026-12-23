// How slippery a way could get, from what was measured: the steepest part and the snow estimate there. The bands are ours,
// set where the city's crash records step up (10% and 15%). It is never an all-clear: the lowest level says flat roads can hold ice.
export function rate(R, shut = 0) {
  let n = 0, at = null, best = -1;
  for (const s of R.steps) {
    const h = s.s === null ? 0 : Math.abs(s.s), i = s.inch ?? 0, l = h >= 15 || (h >= 10 && i >= 2) ? 2 : h >= 10 || (h >= 5 && i >= 2) || i >= 4 ? 1 : 0, w = l * 100 + h + i;
    if (w > best) { best = w; at = s; n = l; }
  }
  const h = at?.s == null ? null : Math.abs(at.s), where = at?.name && !/Unnamed/.test(at.name) ? ` on ${at.name}` : '', snow = at?.inch != null ? at.inch < .25 ? '' : `, with about ${at.inch.toFixed(1)} in of snow` : ', snow not known';
  const blind = R.unknownM > R.m * .5 ? ' More than half of it is highway or bridge, with no steepness worked out.' : '';
  const why = (n === 0 ? `Nothing at 10% or more. Flat roads can hold ice too.${R.deep == null ? ' Snow is not known.' : ''}` : h != null && h >= 5 && (h >= 15 ? 2 : h >= 10 ? 1 : 0) === n ? `${h}% ${at.s > 0 ? 'up' : 'down'}${where}${snow}.` : `About ${at.inch.toFixed(1)} in of snow${where}${where && h >= 1 ? `, which ${at.s > 0 ? 'climbs' : 'drops'} ${h}%` : ''}.`) + blind;
  return { n: shut ? 2 : n, why, shut: !!shut, at };
}
