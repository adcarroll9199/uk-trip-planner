import { el, toast, linkOrText } from '../ui.js';
import { PIN_TYPES } from '../schema.js';
import { allPins, directionsUrl } from '../pins.js';
import { tripDays } from '../logic.js';
import { fmtDay } from '../entries.js';
import { editItem } from '../edit.js';
import '../geocode.js'; // registers the location field widget

const UK_CENTER = [54.5, -3];

function popupFor(pin, onEdit) {
  const kids = [
    el('strong', { class: 'pop-title', text: (pin.mustSee ? '★ ' : '') + pin.title }),
    el('div', { class: 'muted', text: [pin.type, pin.day].filter(Boolean).join(' · ') }),
  ];
  if (pin.link) kids.push(linkOrText(pin.link, { class: 'pop-link' }));
  const row = el('div', { class: 'pop-actions' });
  if (onEdit) row.append(el('button', { type: 'button', class: 'small', text: 'Edit', onclick: () => onEdit(pin) }));
  row.append(el('a', { class: 'button-link', href: directionsUrl(pin), target: '_blank', rel: 'noopener', text: 'Directions' }));
  kids.push(row);
  return el('div', { class: 'pop' }, ...kids);
}

// Mounts a Leaflet map in `div`. Returns { map, setPins(pins, {fit}), locate(), destroy() }.
// opts: interactive (default true), onEdit(pin), onLongPress(latlng).
export function mountMap(div, pins, opts = {}) {
  const L = window.L;
  const interactive = opts.interactive !== false;
  const map = L.map(div, interactive ? {} : {
    dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, zoomControl: false,
  });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  const layer = L.layerGroup().addTo(map);
  let you = null;

  function fit(list) {
    if (list.length === 1) map.setView([list[0].lat, list[0].lng], 14);
    else if (list.length) map.fitBounds(L.latLngBounds(list.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 15 });
    else map.setView(UK_CENTER, 5);
  }
  function setPins(list, { fit: doFit = false } = {}) {
    layer.clearLayers();
    for (const p of list) {
      const icon = L.divIcon({
        className: `pin pin-${p.type}${p.mustSee ? ' must' : ''}`, html: p.mustSee ? '★' : '', iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14],
      });
      const m = L.marker([p.lat, p.lng], { icon, title: p.title, keyboard: interactive });
      if (interactive) m.bindPopup(() => popupFor(p, opts.onEdit));
      m.addTo(layer);
    }
    if (doFit) fit(list);
  }
  setPins(pins, { fit: true });

  if (interactive && opts.onLongPress) {
    let lastFire = 0;
    const fire = (latlng) => {
      if (Date.now() - lastFire < 800) return;
      lastFire = Date.now();
      opts.onLongPress(latlng);
    };
    map.on('contextmenu', (e) => fire(e.latlng));
    let timer = null; let start = null;
    const cancel = () => { clearTimeout(timer); timer = null; };
    div.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || e.target.closest('.leaflet-marker-icon, .leaflet-control, .leaflet-popup')) return;
      if (timer) { cancel(); return; } // second finger: pinch
      start = { x: e.clientX, y: e.clientY };
      const ll = map.mouseEventToLatLng(e);
      timer = setTimeout(() => { timer = null; fire(ll); }, 500);
    });
    div.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel(); });
    for (const t of ['pointerup', 'pointercancel']) div.addEventListener(t, cancel);
  }

  function locate() {
    if (!navigator.geolocation) { toast('Location is not available on this device'); return; }
    navigator.geolocation.getCurrentPosition((pos) => {
      const ll = [pos.coords.latitude, pos.coords.longitude];
      if (you) you.remove();
      you = L.marker(ll, { icon: L.divIcon({ className: 'you-dot', iconSize: [18, 18] }), interactive: false, keyboard: false }).addTo(map);
      map.setView(ll, Math.max(map.getZoom(), 14));
    }, (err) => toast(err && err.code === 1 ? 'Location permission denied' : 'Could not get your location'), { enableHighAccuracy: true, timeout: 15000 });
  }

  return { map, setPins, locate, fit, destroy: () => map.remove() };
}

// ---- Map tab. The Leaflet map and its host div live in module scope so a store change never resets zoom/position.
let ctl = null;
let mapDiv = null;
let hidden = new Set(); // hidden pin types
let dayFilter = ''; // '' all, 'none' unscheduled, or ISO date

function visiblePins(store) {
  return allPins(store.data).filter((p) => !hidden.has(p.type)
    && (dayFilter === '' || (dayFilter === 'none' ? p.day === null : p.day === dayFilter)));
}

function refreshPins(store) { if (ctl) ctl.setPins(visiblePins(store)); }

export function update(root, store) { refreshPins(store); }

export function render(root, store, ctx) {
  const onEdit = (pin) => {
    const item = (store.data[pin.coll] || []).find((x) => x.id === pin.itemId);
    if (item) editItem(store, pin.coll, item);
  };
  const days = tripDays(store.data.settings.start, store.data.settings.end);
  if (dayFilter && dayFilter !== 'none' && !days.includes(dayFilter)) dayFilter = '';

  const chips = el('div', { class: 'chips' }, PIN_TYPES.map(([key, label]) => {
    const b = el('button', {
      type: 'button', class: `chip pin-${key}`, 'aria-pressed': hidden.has(key) ? 'false' : 'true', text: label,
      onclick: () => {
        if (hidden.has(key)) hidden.delete(key); else hidden.add(key);
        b.setAttribute('aria-pressed', hidden.has(key) ? 'false' : 'true');
        refreshPins(store);
      },
    });
    return b;
  }));
  const daySel = el('select', { 'aria-label': 'Day', onchange: (e) => { dayFilter = e.target.value; refreshPins(store); } },
    el('option', { value: '', text: 'All days' }),
    days.map((d) => el('option', { value: d, text: fmtDay(d) })),
    el('option', { value: 'none', text: 'Unscheduled' }));
  daySel.value = dayFilter;

  const first = !mapDiv;
  if (first) mapDiv = el('div', { class: 'map-host', role: 'application', 'aria-label': 'Trip map' });
  root.append(
    el('h1', { text: 'Map' }),
    el('div', { class: 'map-controls' }, chips, daySel,
      el('button', { type: 'button', text: 'Locate me', onclick: () => ctl && ctl.locate() })),
    mapDiv,
  );
  if (first) {
    ctl = mountMap(mapDiv, visiblePins(store), {
      onEdit,
      onLongPress: (ll) => editItem(store, 'places', null, { type: 'sight', loc: { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) } }),
    });
  } else {
    ctl.setPins(visiblePins(store));
  }
  // The host div was detached while another tab was showing; tell Leaflet its size may have changed.
  setTimeout(() => ctl && ctl.map.invalidateSize(), 0);
}
