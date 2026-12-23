// How slippery a way could get, from what was measured: the steepest part, the snow estimate there, and in "Now" whether it may freeze.
// The bands are ours, set where the crash records step up (10% and 15%). It is never an all-clear: the lowest level says flat roads can hold ice.
// The car comes in last and moves the level one step at most. It never takes a hilly, snowy way down to Low.
import { gapIn } from './car.js';
const say = s => `${Math.round(s)}%`;
export function rate(R, shut = 0, car = null, sky = null) {
  const cold = !!(sky?.wet && sky.low <= 32), ice = i => cold ? Math.max(i ?? 0, 2) : i ?? 0;
  let n = 0, at = null, best = -1;
  for (const s of R.steps) {
    const h = s.s === null ? 0 : Math.abs(s.s), i = ice(s.inch), l = h >= 15 || (h >= 10 && i >= 2) ? 2 : h >= 10 || (h >= 5 && i >= 2) || i >= 4 ? 1 : 0, w = l * 100 + h + i;
    if (w > best) { best = w; at = s; n = l; }
  }
  const h = at?.s == null ? null : Math.abs(at.s), where = at?.name && !/Unnamed/.test(at.name) ? ` on ${at.name}` : '', snow = at?.inch != null ? at.inch < .25 ? '' : `, with about ${at.inch.toFixed(1)} in of snow` : cold ? '' : ', snow not known';
  const blind = R.unknownM > R.m * .5 ? ' More than half of it is highway or bridge, with no steepness worked out.' : '', frost = cold ? ` It may freeze there: ${sky.low}°F by ${sky.when}.` : '';
  const why = (n === 0 ? `Nothing at 10% or more. Flat roads can hold ice too.${R.deep == null ? ' Snow is not known.' : ''}` : h != null && h >= 5 ? `${h}% ${at.s > 0 ? 'up' : 'down'}${where}${snow}.` : `About ${at.inch.toFixed(1)} in of snow${where}${where && h >= 1 ? `, which ${at.s > 0 ? 'climbs' : 'drops'} ${h}%` : ''}.`) + frost + blind;
  const road = shut ? 2 : n, mine = forCar(road, R, car, !!shut, cold);
  return { n: mine.n, road, why, shut: !!shut, at, car: mine.say };
}
// What this car changes. Chains: a 1981 test (WSDOT WA-RD 551.1, table 3) gave them a grip of .27 on snow against .15 for plain tires. The gap, 12 points,
// is as much as a 12% hill takes away, so under 20% a chained car has the grip plain tires have on a hill of 8% or less: one level down.
// Snow deeper than the room under the car, or summer tires on snow, is one level up.
function forCar(n, R, c, shut, cold) {
  if (!c || !(c.gap || c.tires || c.drive)) return { n, say: '' };
  const deep = R.deep, gap = gapIn(c), snowy = deep >= 2 || cold;
  if (shut) return { n, say: 'No car changes a closed road.' };
  if (gap && deep > gap) return { n: Math.min(2, n + 1), say: `Snow on your way gets ${deep.toFixed(1)} in deep, more than the ${gap} in under your car${c.tires === 'chains' ? ', so chains do not lower it' : ''}.` };
  if (c.tires === 'chains') return !snowy ? { n, say: deep == null ? 'We do not know the snow here, so chains do not change it.' : 'Chains only count on snow, and there is little here.' }
    : n < 2 ? { n, say: 'Chains grip snow better, but not enough to lower this level.' }
    : R.steep >= 20 ? { n, say: `Chains help, but ${say(R.steep)} is too steep for them to lower it.` } : { n: 1, say: 'Chains take it from High to Medium.' };
  if (c.tires === 'summer' && snowy) return { n: Math.min(2, n + 1), say: 'Summer tires grip snow the worst.' };
  if (c.tires === 'winter') return { n, say: 'Winter tires help, but tests disagree on how much, so the level stays.' };
  if (c.drive === 'four') return { n, say: 'All-wheel drive helps you start. It does not help you stop, so the level stays.' };
  return { n, say: c.tires ? 'Your tires do not change the level.' : 'Add your tires: chains and summer tires change the level.' };
}
// The hill on the first card and in the car panel before a route is picked: 18%, 3 in of snow
export const EXAMPLE = { slope: 18, inches: 3 };
export const example = car => rate({ steps: [{ s: EXAMPLE.slope, inch: EXAMPLE.inches, d: 100, name: '' }], m: 100, unknownM: 0, steep: EXAMPLE.slope, deep: EXAMPLE.inches }, 0, car);
