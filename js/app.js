import { newTripCode, parseTripCode } from './logic.js';
import { createStore, createMemoryBackend, shortReason } from './store.js';
import { firebaseConfig } from './config.js';
import { el, toast } from './ui.js';
import { render as renderSettings } from './views/settings.js';
import { render as renderBookings } from './views/bookings.js';
import { render as renderTodo } from './views/todo.js';
import { render as renderPlaces } from './views/places.js';
import { render as renderToday } from './views/today.js';
import { render as renderItinerary } from './views/itinerary.js';
import { icon } from './icons.js';
import * as mapView from './views/map.js';

export const TABS = [
  ['today', 'Today', 'today'], ['itinerary', 'Itinerary', 'itinerary'], ['map', 'Map', 'map'],
  ['bookings', 'Bookings', 'bookings'], ['places', 'Places', 'places'], ['todo', 'To-do', 'todo'], ['settings', 'Settings', 'settings'],
];
const EMPTY = {
  today: 'Nothing to show yet.', itinerary: 'No itinerary yet.', map: 'The map is coming soon.',
  bookings: 'No bookings yet.', places: 'No places yet.', todo: 'No to-dos yet.',
};
const VIEWS = { today: renderToday, itinerary: renderItinerary, map: mapView.render, settings: renderSettings, bookings: renderBookings, todo: renderTodo, places: renderPlaces };
// Views that can refresh in place (keeping their own state, e.g. map zoom) instead of re-rendering.
const UPDATERS = { map: mapView.update };

const DEFAULT_TRAVELERS = ['Traveler 1', 'Traveler 2', 'Traveler 3', 'Traveler 4', 'Traveler 5'];
const defaultDemoSeed = { settings: { name: 'UK Trip (demo)', travelers: DEFAULT_TRAVELERS } };

const $ = (id) => document.getElementById(id);

function showStart() {
  $('app').hidden = true;
  document.body.append(el('main', { class: 'start' },
    el('h1', { text: 'UK Trip Planner' }),
    el('p', { text: 'Plan flights, lodging, cars, places and to-dos together.' }),
    el('button', { class: 'primary', text: 'Start a new trip', onclick: () => { location.hash = newTripCode(); } }),
    el('p', { class: 'muted' }, 'Or open a trip link someone shared with you.'),
  ));
}

async function makeBackend(code) {
  if (code === 'demo') {
    const seed = window.__seed || defaultDemoSeed;
    seed.settings = { ...(seed.settings || {}) };
    if (seed.settings.travelers === undefined) seed.settings.travelers = DEFAULT_TRAVELERS;
    const b = createMemoryBackend(seed);
    window.__backend = b; // test hook, demo mode only
    return b;
  }
  if (!firebaseConfig) {
    const b = $('banner');
    b.textContent = 'Firebase not set up yet. See README';
    b.hidden = false;
    return createMemoryBackend({ settings: { name: 'My trip', travelers: DEFAULT_TRAVELERS } });
  }
  const { createFirestoreBackend } = await import('./firestore-backend.js');
  return createFirestoreBackend(firebaseConfig, code);
}

async function boot(code) {
  const nameKey = 'tripName:' + code;
  let userName = localStorage.getItem(nameKey) || '';
  const store = createStore(await makeBackend(code), () => userName);
  if (code === 'demo') window.__store = store; // test hook, demo mode only
  store.onError(({ type, error }) => {
    if (type === 'listen') {
      const b = $('banner');
      b.textContent = "Can't reach the trip database. Check the database rules step in the README.";
      b.hidden = false;
    } else toast("Couldn't save that change: " + shortReason(error));
  });
  const view = $('view');
  const nav = $('nav');
  const ctx = {
    userName,
    go(tab, param) { currentTab = tab; ctx.param = param; render(); },
    askIdentity,
  };
  let currentTab = 'today';

  function buildNav() {
    nav.replaceChildren(...TABS.map(([key, label, iconName]) => el('a', {
      href: '#', 'data-tab': key, class: key === currentTab ? 'active' : '',
      'aria-current': key === currentTab ? 'page' : null,
      onclick: (e) => { e.preventDefault(); currentTab = key; render(); },
    }, el('span', { class: 'icon', 'aria-hidden': 'true' }, icon(iconName, 22)), el('span', { class: 'label', text: label }))));
  }

  function render() {
    buildNav();
    ctx.userName = userName;
    view.replaceChildren();
    const fn = VIEWS[currentTab];
    if (fn) fn(view, store, ctx);
    else {
      const label = TABS.find((t) => t[0] === currentTab)[1];
      view.append(el('h1', { text: label }), el('p', { class: 'muted', text: EMPTY[currentTab] }));
    }
  }

  function refresh() {
    const up = UPDATERS[currentTab];
    if (up) up(view, store, ctx); else render();
  }

  // Identity dialog lives on body so view re-renders never touch it.
  let identityDlg = null;
  const travelerNames = () => (store.data.settings.travelers || []).filter(Boolean);
  function askIdentity() {
    if (identityDlg) return;
    const names = travelerNames();
    const closeDlg = () => { dlg.close(); dlg.remove(); identityDlg = null; };
    const dlg = el('dialog', { class: 'form-dialog', 'aria-label': 'Who are you?' },
      el('h2', { text: 'Who are you?' }),
      names.length
        ? el('p', { class: 'muted', text: 'Edits you make will be labelled with this name on this device.' })
        : el('p', { text: "Add your group's names in Settings first" }),
      el('div', { class: 'actions stack' }, names.length
        ? names.map((n) => el('button', { type: 'button', text: n, onclick: () => {
          userName = n;
          localStorage.setItem(nameKey, n);
          closeDlg();
          render();
        } }))
        : [el('button', { type: 'button', class: 'primary', text: 'Go to Settings', onclick: () => { closeDlg(); ctx.go('settings'); } }),
          el('button', { type: 'button', text: 'Close', onclick: closeDlg })]),
    );
    document.body.append(dlg);
    dlg.addEventListener('cancel', (e) => { if (!userName && names.length) e.preventDefault(); else { dlg.remove(); identityDlg = null; } });
    identityDlg = dlg;
    dlg.showModal();
  }

  let askedOnce = false;
  let renderPending = false;
  view.addEventListener('focusout', () => {
    setTimeout(() => {
      if (renderPending && !view.contains(document.activeElement)) { renderPending = false; refresh(); }
    }, 0);
  });
  store.subscribe(() => {
    const a = document.activeElement;
    if (a && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) renderPending = true;
    else refresh();
    if (!userName && !askedOnce && travelerNames().length) { askedOnce = true; askIdentity(); }
  });
  render();
  if (!userName && travelerNames().length) { askedOnce = true; askIdentity(); }

  // A home-screen app resumed the next morning should show the right day.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const a = document.activeElement;
    if (a && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) renderPending = true;
    else refresh();
  });

  const badge = $('offline');
  store.onStatus((s) => { badge.hidden = s !== 'offline'; });
  window.addEventListener('offline', () => { badge.hidden = false; });
  window.addEventListener('online', () => { badge.hidden = true; });
}

function main() {
  const code = parseTripCode(location.hash);
  if (!code) { showStart(); }
  else boot(code).catch((e) => {
    console.error(e);
    const b = $('banner');
    b.textContent = 'Could not load the trip: ' + e.message;
    b.hidden = false;
  });
  window.addEventListener('hashchange', () => location.reload());
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
main();
