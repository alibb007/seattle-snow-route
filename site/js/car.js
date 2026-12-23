// What a car changes on snow. Every number is from a test, named beside it; nothing here says a street can be driven.
export const GAP = [['low', 'Car', 5], ['high', 'SUV or truck', 8]];
export const DRIVE = [['front', 'Front'], ['rear', 'Rear'], ['four', 'All-wheel']];
export const TIRES = [['summer', 'Summer'], ['all', 'All-season'], ['winter', 'Winter'], ['chains', 'Chains']];
// Room to stop on packed snow, all-season = 1. University of Michigan SWT-2016-10: winter tires stop about 35% shorter than
// all-season and 50% shorter than summer, so summer = .65 / .5.
// Chains are from another test with another starting point, so they stay out of the page's all-season chart:
// WSDOT WA-RD 551.1, table 3, sliding stop on snow, plain highway tires .15, chains on the rear .27, so .15 / .27 of the room.
export const STOP = { winter: .65, all: 1, summer: 1.3, chains: .56 };
// Pull when starting on snow, same table: rear-wheel drive .03, four-wheel drive .12. Front-wheel drive was not in that test.
export const PULL = { rear: 1, four: 4, front: null };
export const empty = c => !c || !(c.drive || c.tires || c.gap);
export const gapIn = c => GAP.find(g => g[0] === c?.gap)?.[2];
const has = (list, id) => list.find(x => x[0] === id)?.[1];
export const sum = c => [has(GAP, c?.gap), c?.tires && has(TIRES, c.tires) + (c.tires === 'chains' ? '' : ' tires'), c?.drive && (c.drive === 'four' ? 'all-wheel drive' : has(DRIVE, c.drive).toLowerCase() + '-wheel drive')].filter(Boolean).join(', ');
// What the tires do, in a few words. Winter: three tests in that report and the Michigan one gave 0, 25 and 35% less than all-season.
export const stopSay = c => ({ summer: 'Slides about 30% farther than all-season', all: 'The usual slide on snow', winter: 'Slides 0 to 35% less, tests disagree', chains: 'Slides about 44% less than plain tires' })[c?.tires] || '';
// How far a car slides from 25 mph. Snow and ice: all-season tires on a flat road, WSDOT WA-RD 551.1, table 16 (Fairbanks). Dry road: worked out from an ordinary grip of .7.
// A hill takes its steepness off the grip: feet = mph squared / (30 x (grip - slope)).
const GRIP = { dry: .7, snow: 625 / 30 / 63.6, ice: 625 / 30 / 128.6 };
export const slide = (on, slope = 0) => { const g = GRIP[on] - slope / 100; return g <= .01 ? Infinity : 625 / 30 / g; };

const BODY = {
  low: { shell: 'M8 58c-3-1-4-4-4-8 0-9 4-13 14-15l34-6C68 15 80 9 102 9h14c18 0 30 5 45 19l28 4c12 2 17 8 17 18 0 5-1 8-5 8z', sill: 'M5 49h200c0 5-1 8-4 9H8c-2-1-3-4-3-9z', glass: 'M62 29C74 19 84 15 99 15v14zM105 15h11c13 0 23 4 34 14h-45z', line: 'M102 30v19M24 40h170', lamp: 'M192 37c6 1 10 3 12 7h-9c-3 0-4-3-3-7z', tail: 'M7 40c2-2 5-3 9-3v6H6z', wheels: [48, 163] },
  high: { shell: 'M10 58c-4 0-5-3-5-7V28C5 20 8 9 12 5c2-3 5-4 9-4h95c8 0 13 2 18 7l19 20 36 6c10 2 14 7 14 15v2c0 5-2 7-6 7z', sill: 'M5 48h198v3c0 5-2 7-6 7H10c-4 0-5-3-5-7z', glass: 'M16 26c1-8 2-13 4-16 1-2 2-2 4-2h29v18zM59 8h32v18H59zM97 8h18c6 0 9 1 12 5l13 13H97z', line: 'M56 8v40M94 8v40M100 34h10', lamp: 'M184 36c9 1 14 3 17 8h-14c-3 0-4-3-3-8z', tail: 'M5 31h6v11H5z', wheels: [44, 165] },
};
const TREAD = { summer: '', all: 'stroke-dasharray="7 2.500"', winter: 'stroke-dasharray="3 3"', chains: 'stroke-dasharray="3 3"' };
const wheel = (x, y, r, on, t) => `<g transform="translate(${x} ${y})"><circle r="${r}" class="tire"/>${t === 'summer' ? '' : `<circle r="${r}" class="tread" ${TREAD[t]}/>`}<circle r="${r * .62}" class="${on ? 'pulls' : 'rolls'}"/><path d="${[0, 72, 144, 216, 288].map(a => { const q = a * Math.PI / 180; return `M0 0L${(Math.sin(q) * r * .54).toFixed(1)} ${(-Math.cos(q) * r * .54).toFixed(1)}`; }).join('')}" class="spoke"/><circle r="${r * .14}" class="hub"/>${t === 'chains' ? `<circle r="${r * .84}" class="chain"/>` : ''}</g>`;
export const bodyArt = (k, extra = '') => { const b = BODY[k]; return `<path d="${b.shell}" class="shell"/><path d="${b.sill}" class="sill"/><path d="${b.glass}" class="glass"/><path d="${b.line}" class="seam"/><path d="${b.lamp}" class="lamp"/><path d="${b.tail}" class="tail"/>${extra}`; };
// The car on its snow. Lit wheels are the ones that pull; the tread and the height follow the choice.
export function draw(c, inches) {
  const k = c?.gap === 'high' ? 'high' : 'low', b = BODY[k], gap = gapIn(c) ?? 5, t = c?.tires || 'all', r = k === 'high' ? 20 : 17, y = 128, u = 3.2, up = y - gap * u - 58, deep = Math.min(14, inches || 0) * u, d = c?.drive;
  return `<svg class="car-pic" viewBox="0 0 320 158" role="img" aria-label="${esc_(`Your car from the side${sum(c) ? ': ' + sum(c) : ''}${inches ? `, in about ${inches.toFixed(1)} inches of snow` : ''}`)}">
    <path d="M0 ${y - 16}L320 ${y - 62}V${y}H0z" class="far"/><ellipse cx="160" cy="${y + 1}" rx="112" ry="6" class="under"/><path d="M0 ${y}H320V158H0z" class="road"/>
    <g transform="translate(55 ${up.toFixed(1)})">${bodyArt(k)}${b.wheels.map(x => `<path d="M${x - r - 4} 58a${r + 4} ${r + 4} 0 0 1 ${2 * r + 8} 0z" class="arch"/>`).join('')}</g>
    ${wheel(55 + b.wheels[0], y - r, r, d === 'rear' || d === 'four', t)}${wheel(55 + b.wheels[1], y - r, r, d === 'front' || d === 'four', t)}
    ${deep ? `<path d="M0 ${y}V${(y - deep).toFixed(1)}q40-4 80 0t80 0t80 0t80 0V${y}z" class="drift"/>` : ''}</svg>`;
}
const esc_ = s => s.replace(/"/g, '');
// Small pictures for the buttons
export const pic = {
  gap: k => `<svg viewBox="0 0 210 ${k === 'high' ? 84 : 78}" aria-hidden="true">${bodyArt(k)}${BODY[k].wheels.map(x => `<circle cx="${x}" cy="60" r="${k === 'high' ? 20 : 17}" class="tire gapped"/><circle cx="${x}" cy="60" r="9" class="rolls"/>`).join('')}</svg>`,
  tires: k => `<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="13" y="4" width="34" height="52" rx="9" class="tire"/>${k === 'summer' ? '<path d="M23 6V54M30 6V54M37 6V54" class="groove"/>' : k === 'all' ? '<path d="M30 6V54M14 14l12 6M14 27l12 6M14 40l12 6M46 14l-12 6M46 27l-12 6M46 40l-12 6" class="groove"/>' : k === 'winter' ? '<path d="M14 12l8 5-8 5M14 28l8 5-8 5M46 12l-8 5 8 5M46 28l-8 5 8 5M14 44l8 5M46 44l-8 5" class="groove"/><path d="M30 14V46M16 22L44 38M44 22L16 38M26 17l4 4 4-4M26 43l4-4 4 4" class="flake"/>' : '<path d="M9 14L51 26M51 14L9 26M9 34L51 46M51 34L9 46M9 14V26M51 14V26M9 34V46M51 34V46" class="link"/>'}</svg>`,
  drive: k => `<svg viewBox="0 0 90 60" aria-hidden="true"><rect x="14" y="14" width="62" height="32" rx="13" class="shell"/><path d="M52 18c6 5 6 19 0 24l-7-3c2-6 2-12 0-18zM30 21c-2 6-2 12 0 18l-5 2c-3-6-3-16 0-22z" class="glass"/>${[[22, 7, 'rear'], [22, 45, 'rear'], [57, 7, 'front'], [57, 45, 'front']].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="15" height="8" rx="3" class="${k === 'four' || k === w ? 'pulls' : 'idle'}"/>`).join('')}</svg>`,
};
