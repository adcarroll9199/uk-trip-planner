// The "Weather" card on the Today screen.
// Uses the device's location (with permission); falls back to tonight's hotel if location is off.
// The last forecast is kept on the device so it still shows (marked as older) without signal.
import { el } from '../ui.js';
import { summarizeForecast, formatTemp, defaultUnit, distanceKm, fetchForecast, coordsLabel } from '../weather.js';
import { placeName } from '../geocode.js';
import { hasLoc } from '../pins.js';

const CACHE_KEY = 'weather:last';
const UNIT_KEY = 'weather:unit';
const FRESH_MS = 30 * 60 * 1000; // refetch after 30 minutes
const MOVED_KM = 5;              // ...or after moving 5 km

// Module-level state survives the Today screen re-rendering on every data change.
const state = { status: 'idle', source: null, loc: null, place: '', json: null, at: 0, stale: false, note: '' };
let started = false;
let node = null;
let getFallback = () => null;
let naming = false;      // a town-name lookup is in progress
let lastNameTry = 0;     // when we last tried (so a failed lookup is retried, but not constantly)

// Looks up the town name for the current forecast location if we don't have one yet
async function ensureName() {
  if (state.place || !state.loc || naming || Date.now() - lastNameTry < 60 * 1000) return;
  naming = true; lastNameTry = Date.now();
  const loc = state.loc;
  try {
    const place = await placeName(loc);
    if (place && state.loc === loc) { set({ place }); writeCache(); }
  } finally { naming = false; }
}

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { return null; }
}
function writeCache() {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ source: state.source, loc: state.loc, place: state.place, json: state.json, at: state.at })); } catch { /* storage full: skip */ }
}
function unit() {
  return localStorage.getItem(UNIT_KEY) || defaultUnit(navigator.language);
}
function set(patch) {
  Object.assign(state, patch);
  if (node && node.isConnected) { const fresh = build(); node.replaceWith(fresh); node = fresh; } // redraw just the card
}

async function loadFor(loc, source) {
  const fresh = state.json && state.source === source && Date.now() - state.at < FRESH_MS
    && state.loc && distanceKm(state.loc, loc) < MOVED_KM;
  if (fresh) { set({ status: 'ready', stale: false }); return ensureName(); }
  set({ status: state.json ? 'ready' : 'loading', note: 'Updating…' });
  try {
    const json = await fetchForecast(loc);
    const samePlace = state.loc && distanceKm(state.loc, loc) < MOVED_KM;
    set({ status: 'ready', source, loc, json, at: Date.now(), stale: false, note: '', place: samePlace ? state.place : '' });
    writeCache();
    if (!samePlace) lastNameTry = 0; // new spot: look its name up straight away
    ensureName();
  } catch {
    if (state.json) set({ status: 'ready', stale: true, note: '' });
    else set({ status: 'error', note: 'Couldn\u2019t get the forecast. Check your connection and try again.' });
  }
}

function useFallback(reason) {
  const hotel = getFallback();
  if (hotel) loadFor(hotel.loc, 'hotel:' + (hotel.name || ''));
  else set({ status: 'denied', note: reason });
}

export function locate() {
  if (!('geolocation' in navigator)) return useFallback('This browser can\u2019t share your location.');
  set({ status: state.json ? 'ready' : 'locating', note: 'Finding your location…' });
  navigator.geolocation.getCurrentPosition(
    (pos) => loadFor({ lat: pos.coords.latitude, lng: pos.coords.longitude }, 'here'),
    (err) => useFallback(err.code === 1
      ? 'Location is turned off for this site. Turn it on in your browser\u2019s settings to see local weather.'
      : 'Couldn\u2019t find your location right now.'),
    { timeout: 15000, maximumAge: 10 * 60 * 1000 },
  );
}

async function start() {
  started = true;
  const cached = readCache();
  if (cached && cached.json) Object.assign(state, cached, { status: 'ready', stale: Date.now() - cached.at > FRESH_MS });
  let perm = 'prompt';
  try { perm = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch { /* Safari may not support it */ }
  if (perm === 'granted' || (cached && cached.source === 'here')) locate();
  else if (perm === 'denied') useFallback('Location is turned off for this site. Turn it on in your browser\u2019s settings to see local weather.');
  else if (cached && cached.source?.startsWith('hotel')) useFallback('');
  else set({});
}

// fallback: () => ({ name, loc }) | null — tonight's hotel, used when location is unavailable
export function weatherCard(fallback) {
  getFallback = () => { const h = fallback(); return h && hasLoc(h.loc) ? h : null; };
  if (!started) start();
  else if (state.status === 'ready' && Date.now() - state.at > FRESH_MS && state.note === '') {
    // Coming back to the screen later: refresh quietly
    if (state.source === 'here') locate(); else useFallback('');
  }
  ensureName(); // retry a missing town name (e.g. it failed while offline)
  node = build();
  return node;
}

function timeOf(ms) {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function build() {
  const u = unit();
  const card = el('section', { class: 'card weather', 'aria-label': 'Weather' });
  const unitBtn = el('button', {
    type: 'button', class: 'small wx-unit', 'aria-label': 'Switch to °' + (u === 'C' ? 'F' : 'C'),
    text: u === 'C' ? '°C → °F' : '°F → °C',
    onclick: () => { localStorage.setItem(UNIT_KEY, u === 'C' ? 'F' : 'C'); set({}); },
  });
  // Name the place: "Bath, England"; while unknown, the coordinates (never a vague "Your location")
  const placeText = state.place || (state.loc ? coordsLabel(state.loc) : '');
  const where = state.source === 'here' ? placeText
    : state.source ? 'Tonight\u2019s hotel' + (placeText ? ' · ' + placeText : '') : '';
  card.append(el('div', { class: 'wx-head' },
    el('h2', { text: 'Weather' }),
    where ? el('span', { class: 'wx-where muted', text: '📍 ' + where }) : null,
    state.json ? unitBtn : null));

  const s = state.status === 'ready' ? summarizeForecast(state.json) : null;
  if (s) {
    const t = s.today;
    card.append(el('div', { class: 'wx-now' },
      el('span', { class: 'wx-icon', 'aria-hidden': 'true', text: s.current.icon }),
      el('span', { class: 'wx-temp', text: formatTemp(s.current.temp, u) }),
      el('div', { class: 'wx-desc' },
        el('div', { class: 'wx-label', text: s.current.label }),
        t ? el('div', { class: 'muted', text: `High\u00a0${formatTemp(t.hi, u)} · Low\u00a0${formatTemp(t.lo, u)}` }) : null, // \u00a0 keeps label + number together
        t && t.rain != null ? el('div', { class: 'muted', text: `Chance of rain\u00a0${t.rain}%` }) : null)));
    if (s.hours.length) {
      card.append(el('ol', { class: 'wx-hours', 'aria-label': 'Next hours' }, s.hours.map((h, i) => (i === 0 ? { ...h, temp: s.current.temp, icon: s.current.icon, label: s.current.label } : h)).map((h, i) => el('li', {},
        el('span', { class: 'wx-h-time', text: i === 0 ? 'Now' : h.time }),
        el('span', { class: 'wx-h-icon', title: h.label, 'aria-label': h.label, text: h.icon }),
        el('span', { class: 'wx-h-temp', text: formatTemp(h.temp, u).replace(/[CF]$/, '') }),
        el('span', { class: 'wx-h-rain', text: h.rain != null ? `💧${h.rain}%` : '' })))));
    }
    card.append(el('div', { class: 'wx-foot muted' },
      el('span', { text: state.note || (state.stale ? `No signal: showing the forecast from ${timeOf(state.at)}` : `Updated ${timeOf(state.at)}`) }),
      el('button', { type: 'button', class: 'small', text: 'Refresh', onclick: () => { state.at = 0; locate(); } })));
  } else if (state.status === 'locating' || state.status === 'loading') {
    card.append(el('p', { class: 'muted', text: state.note || 'Loading the forecast…' }));
  } else if (state.status === 'error' || state.status === 'denied') {
    card.append(el('p', { class: 'muted', text: state.note }),
      el('button', { type: 'button', text: 'Try again', onclick: locate }));
  } else {
    card.append(el('p', { text: 'See today\u2019s forecast for wherever you are.' }),
      el('button', { type: 'button', class: 'primary', text: 'Show my local weather', onclick: locate }),
      el('p', { class: 'muted wx-hint', text: 'Your phone will ask to share your location. It\u2019s only used to look up the weather.' }));
  }
  return card;
}

