// The CLOVERT mark, as one source for the app icon, the favicon and the PNG logos.
//
// Meaning (read from the inside out):
//   • three concentric arcs form the "C" and stand for the three values:
//       inner  = Understand the technology
//       middle = Challenge the output
//       outer  = Engineer the experience
//     They are also the radar's level rings: depth grows outward, and each ring opens a little less.
//   • the electric sweep is Clovert Dev Radar scanning the industry;
//   • the blip that has left the "C" through its opening is the work that ships: verified, then published.
//
// Brand palette only (ID-05): navy #1E3A8A, electric #FBBF24, paper #F9FAFB, abyss #0A1438.

const C = 60;
const pt = (r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [+(C + r * Math.cos(a)).toFixed(2), +(C - r * Math.sin(a)).toFixed(2)];
};
// An arc from +open° round the back (through west) to −open°: a "C" opening to the east.
const arc = (r, open) => {
  const [x1, y1] = pt(r, open);
  const [x2, y2] = pt(r, -open);
  return `M${x1} ${y1} A${r} ${r} 0 1 0 ${x2} ${y2}`;
};
const wedge = (r, from, to) => {
  const [x1, y1] = pt(r, from);
  const [x2, y2] = pt(r, to);
  return `M${C} ${C} L${x1} ${y1} A${r} ${r} 0 0 0 ${x2} ${y2} Z`;
};

/**
 * @param {object} o
 * @param {boolean} [o.tile=true]  draw the navy tile behind the mark
 * @param {'dark'|'light'} [o.on='dark']  ring colour when there is no tile (light = navy rings for paper backgrounds)
 * @param {string} [o.id='cm']  prefix for gradient ids (unique per page)
 */
export function markSvg({ tile = true, on = 'dark', id = 'cm' } = {}) {
  const ring = tile || on === 'dark' ? '#F9FAFB' : '#1E3A8A';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs>
    <linearGradient id="${id}-tile" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1E3A8A"/><stop offset="0.55" stop-color="#13265F"/><stop offset="1" stop-color="#0A1438"/>
    </linearGradient>
    <radialGradient id="${id}-glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FBBF24" stop-opacity="0.55"/><stop offset="1" stop-color="#FBBF24" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${id}-sweep" cx="${C}" cy="${C}" r="52" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#FBBF24" stop-opacity="0"/><stop offset="0.55" stop-color="#FBBF24" stop-opacity="0.12"/>
      <stop offset="0.8" stop-color="#FBBF24" stop-opacity="0.42"/><stop offset="1" stop-color="#FBBF24" stop-opacity="0"/>
    </radialGradient>
  </defs>
  ${tile ? `<rect x="2" y="2" width="116" height="116" rx="30" fill="url(#${id}-tile)"/>
  <rect x="2.75" y="2.75" width="114.5" height="114.5" rx="29.25" fill="none" stroke="#F9FAFB" stroke-opacity="0.14" stroke-width="1.5"/>` : ''}
  <path d="${wedge(52, -4, 30)}" fill="url(#${id}-sweep)"/>
  <g fill="none" stroke="${ring}" stroke-linecap="round">
    <path d="${arc(14, 62)}" stroke-width="7" stroke-opacity="0.55"/>
    <path d="${arc(27, 48)}" stroke-width="8" stroke-opacity="0.8"/>
    <path d="${arc(40.5, 40)}" stroke-width="9.5"/>
  </g>
  <circle cx="${C}" cy="${C}" r="4.5" fill="#FBBF24"/>
  <circle cx="${pt(41, 11)[0]}" cy="${pt(41, 11)[1]}" r="13" fill="url(#${id}-glow)"/>
  <circle cx="${pt(41, 11)[0]}" cy="${pt(41, 11)[1]}" r="6" fill="#FBBF24"/>
</svg>`;
}
