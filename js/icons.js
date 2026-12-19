// Drawn line icons (24x24, stroke 1.7, round caps). icon(name, size) -> SVGSVGElement.
const NS = 'http://www.w3.org/2000/svg';

// Each icon is a list of [tag, attrs] shapes.
const p = (d, extra = {}) => ['path', { d, ...extra }];
const SHAPES = {
  today: [['circle', { cx: 12, cy: 12, r: 4 }], p('M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4')],
  itinerary: [['rect', { x: 3, y: 4, width: 18, height: 17, rx: 2 }], p('M3 9h18M8 2v4M16 2v4')],
  map: [p('M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14')],
  bookings: [p('M3 11V6h18v5a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z'), p('M14 6v12', { 'stroke-dasharray': '2 2' })],
  places: [p('M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6M10 10h4')],
  todo: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 3 }], p('m8 12 3 3 5-6')],
  settings: [p('M4 7h9M17 7h3M4 17h3M11 17h9'), ['circle', { cx: 15, cy: 7, r: 2 }], ['circle', { cx: 9, cy: 17, r: 2 }]],
  sight: [p('M4 21V9h3V6h2v3h2V6h2v3h2V6h2v3h3v12zM10 21v-4a2 2 0 0 1 4 0v4')],
  food: [p('M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M17 3c-2 2-2 6 0 8v10')],
  lodging: [p('M3 18V7M21 18v-5a3 3 0 0 0-3-3h-8v8M3 14h18'), ['circle', { cx: 7, cy: 11, r: 1.5 }]],
  flight: [p('M10.5 13.5 3 11l1.5-1.5 8-1L16 4.5a1.6 1.6 0 0 1 2.5 2.5l-4 3.5-1 8L12 20l-2.5-7.5z')],
  car: [p('M4 16v-4l2-5h12l2 5v4M3 16h18M4 16v2h3v-2M17 16v2h3v-2'), ['circle', { cx: 7.5, cy: 13, r: .6 }], ['circle', { cx: 16.5, cy: 13, r: .6 }]],
  other: [['circle', { cx: 12, cy: 12, r: 9 }], p('M8 12h.01M12 12h.01M16 12h.01', { 'stroke-width': 2.4 })],
  pin: [p('M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z'), ['circle', { cx: 12, cy: 10, r: 2.5 }]],
  ext: [p('M14 4h6v6M20 4l-9 9M18 14v6H4V6h6')],
  bed: [p('M3 18V7M21 18v-5a3 3 0 0 0-3-3h-8v8M3 14h18'), ['circle', { cx: 7, cy: 11, r: 1.5 }]],
};

export function icon(name, size = 20) {
  const shapes = SHAPES[name] || SHAPES.other;
  const svg = document.createElementNS(NS, 'svg');
  const attrs = {
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
    'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
  };
  for (const [k, v] of Object.entries(attrs)) svg.setAttribute(k, v);
  for (const [tag, a] of shapes) {
    const s = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(a)) s.setAttribute(k, v);
    svg.append(s);
  }
  return svg;
}
