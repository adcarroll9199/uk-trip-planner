import { el } from './ui.js';
import { fieldRenderers } from './ui.js';
import { hasLoc } from './pins.js';
import { placeLabelFromNominatim, placeLabelFromBigDataCloud } from './weather.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastReq = -Infinity;

// Spaces all Nominatim requests >= 1s apart (their usage policy).
async function nominatimSlot() {
  const wait = lastReq + 1100 - performance.now();
  lastReq = performance.now() + Math.max(0, wait);
  if (wait > 0) await sleep(wait);
}

// "Town, Region" for a point, e.g. "Bath, England". Tries OpenStreetMap's Nominatim first,
// then BigDataCloud's free lookup as a backup. Resolves '' if neither answers.
export async function placeName({ lat, lng }) {
  try {
    await nominatimSlot();
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=${lat}&lon=${lng}`, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const name = placeLabelFromNominatim((await res.json()).address);
      if (name) return name;
    }
  } catch { /* try the backup */ }
  try {
    const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`);
    if (res.ok) return placeLabelFromBigDataCloud(await res.json());
  } catch { /* no name available */ }
  return '';
}

// Throws on network/HTTP failure.
async function searchRaw(q) {
  await nominatimSlot();
  const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=gb&q=' + encodeURIComponent(q);
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const rows = await res.json();
  return rows.map((r) => ({ name: r.display_name || r.name || '', lat: parseFloat(r.lat), lng: parseFloat(r.lon) }))
    .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
}

export async function searchPlaces(q) {
  try { return await searchRaw(q); } catch { return []; }
}

fieldRenderers.location = (field, value) => {
  let cur = hasLoc(value) ? { lat: +value.lat, lng: +value.lng } : null;
  let label = '';
  let timer = null;
  let seq = 0;
  let pick = null; // { map, marker, div }

  const summary = el('div', { class: 'loc-summary' });
  const input = el('input', { id: 'f_' + field.key, type: 'search', 'aria-label': 'Search places', placeholder: 'Search UK places', autocomplete: 'off' });
  const status = el('div', { class: 'muted', role: 'status' });
  const results = el('ul', { class: 'loc-results' });
  const mapHost = el('div', { class: 'loc-map-host' });
  const pickBtn = el('button', { type: 'button', text: 'Pick on map' });
  const clearBtn = el('button', { type: 'button', text: 'Clear' });

  const refresh = () => {
    summary.textContent = cur ? `${label ? label + ' · ' : ''}${cur.lat.toFixed(4)}, ${cur.lng.toFixed(4)}` : 'No location set';
    summary.classList.toggle('muted', !cur);
    clearBtn.disabled = !cur;
  };
  const closePick = () => { if (pick) { pick.map.remove(); pick = null; mapHost.replaceChildren(); pickBtn.textContent = 'Pick on map'; } };

  const doSearch = async (q) => {
    const mine = ++seq;
    status.textContent = 'Searching…';
    results.replaceChildren();
    let rows;
    try { rows = await searchRaw(q); } catch { if (mine === seq) status.textContent = 'Search needs a connection'; return; }
    if (mine !== seq) return;
    status.textContent = rows.length ? '' : 'No matches';
    results.replaceChildren(...rows.map((r) => el('li', {}, el('button', { type: 'button', class: 'loc-result', text: r.name, onclick: () => {
      cur = { lat: r.lat, lng: r.lng }; label = r.name;
      results.replaceChildren(); status.textContent = ''; input.value = '';
      closePick(); refresh();
    } }))));
  };

  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    seq++;
    if (q.length < 3) { results.replaceChildren(); status.textContent = ''; return; }
    timer = setTimeout(() => doSearch(q), 400);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); const q = input.value.trim(); if (q.length >= 3) doSearch(q); }
  });

  pickBtn.addEventListener('click', () => {
    if (pick) { closePick(); return; }
    const L = window.L;
    if (!L) { status.textContent = 'Map not available'; return; }
    const div = el('div', { class: 'loc-map', 'aria-label': 'Tap the map to set the location' });
    mapHost.append(div);
    const map = L.map(div).setView(cur ? [cur.lat, cur.lng] : [54.5, -3], cur ? 13 : 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    const marker = cur ? L.marker([cur.lat, cur.lng]).addTo(map) : null;
    pick = { map, marker, div };
    map.on('click', (e) => {
      cur = { lat: e.latlng.lat, lng: e.latlng.lng }; label = 'Picked on map';
      if (pick.marker) pick.marker.setLatLng(e.latlng); else pick.marker = L.marker(e.latlng).addTo(map);
      refresh();
    });
    pickBtn.textContent = 'Close map';
    setTimeout(() => map.invalidateSize(), 0);
  });
  clearBtn.addEventListener('click', () => { cur = null; label = ''; if (pick?.marker) { pick.marker.remove(); pick.marker = null; } refresh(); });

  refresh();
  const node = el('div', { class: 'loc-widget' }, summary, input, status, results,
    el('div', { class: 'row' }, pickBtn, clearBtn), mapHost);
  // Taps inside the widget must not be forwarded by the surrounding <label> to the search box.
  for (const n of [results, mapHost]) n.addEventListener('click', (e) => e.preventDefault());
  return { node, get: () => (cur ? { lat: cur.lat, lng: cur.lng } : null) };
};
