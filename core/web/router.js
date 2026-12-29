import { t } from './i18n.js';
import { toUnicodeSearch, LEGACY_TAB_MAP, LEGACY_TAB_PARAMS, currentParams } from './lib/url.js';
import { isPremiumLocked, requireLogin } from './auth.js';
import { renderContributors } from './contributors.js';
import { renderStatsPage } from './stats/index.js';
import { renderTreePage } from './tree/index.js';
import { renderComparePage } from './tree/compare.js';
import { renderMatriculaStatsPage } from './contributors/matricula-stats.js';
import { renderGeneanetStatsPage } from './contributors/geneanet-stats.js';
import siteConfig from '@site-config';
import { getTabURLParams, restoreFromURL, clearAllSearchForms } from './search.js';
import { hideIntro, showIntros } from './intros.js';
import { tabsWithResults } from './tab-state.js';
import { leaveCurrentView, evictView } from './lib/view-cache.js';

const sidebar = document.getElementById('sidebar');

const SEARCH_TABS = ['tab-general', 'tab-person', 'tab-family'];
// The navbar's single "Search" entry (data-target="tab-search") opens the
// search type used last; the panel's switcher picks between them.
const SEARCH_NAV_TARGET = 'tab-search';
let lastSearchTab = 'tab-general';

// URL ?t= value → DOM tab id (and the inverse used when serializing).
const TAB_BY_TYPE = {
  general:      'tab-general',
  person:       'tab-person',
  family:       'tab-family',
  contributors: 'tab-contributors',
  stats:        'tab-stats',
  tree:         'tab-tree',
};

// Tab ids that need a valid JWT when auth is configured.
const PREMIUM_TABS = new Set(['tab-tree']);
// URL ?t= values (current + legacy) that lead to premium views.
const PREMIUM_TYPES = new Set(['tree', 'ancestors', 'descendants', 'compare']);
const TYPE_BY_TAB = Object.fromEntries(Object.entries(TAB_BY_TYPE).map(([type, tab]) => [tab, type]));

/** DOM tab id implied by the current URL's ?t= value (defaults to general). */
export function tabIdFromParams(params) {
  return TAB_BY_TYPE[params.get('t')] || 'tab-general';
}

/** Rewrite legacy ?t= values to their canonical tab via replaceState:
 *  ?t=birth / ?t=death → ?t=person, and ?t=ancestors / ?t=descendants →
 *  ?t=tree&dir=anc|desc. Runs at app load and when SPA-navigating into a legacy
 *  URL so the address bar always shows the canonical form.  Other params (n,
 *  sn, dob, pob, dod, pod…) already line up so nothing else needs renaming. */
export function normalizeLegacyURL() {
  const params = currentParams();
  const tParam = params.get('t');
  const mapped = tParam && LEGACY_TAB_MAP[tParam];
  if (!mapped) return;
  params.set('t', mapped);
  for (const [k, v] of Object.entries(LEGACY_TAB_PARAMS[tParam] || {})) {
    if (!params.has(k)) params.set(k, v);
  }
  const url = window.location.pathname + '?' + toUnicodeSearch(params);
  history.replaceState(null, '', url);
}

/** Side route: ?t=matricula renders the global Matricula stats page outside
 *  of the regular tab system (no nav entry, no sidebar search — its filter
 *  lives inline in the books table's header instead). Returns true when
 *  handled so the caller can skip the normal tab routing. */
export function maybeRouteMatricula(urlParams) {
  if (urlParams.get('t') !== 'matricula') return false;
  if (siteConfig.gatedFeatures?.includes('matricula')) return false;
  leaveCurrentView();

  document.body.classList.remove('contributors-view', 'tree-view');

  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelectorAll('.sidebar-section').forEach(s => s.classList.remove('active'));

  const sectionEl = document.getElementById('tab-matricula');
  if (sectionEl) sectionEl.classList.add('active');

  sidebar?.classList.remove('open');

  renderMatriculaStatsPage();
  return true;
}

/** Side route: ?t=geneanet renders the global Geneanet Cemeteries index page
 *  (with map) outside the regular tab system. Mirrors maybeRouteMatricula. */
export function maybeRouteGeneanet(urlParams) {
  if (urlParams.get('t') !== 'geneanet') return false;
  if (siteConfig.gatedFeatures?.includes('geneanet')) return false;
  leaveCurrentView();

  document.body.classList.remove('contributors-view', 'tree-view');

  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelectorAll('.sidebar-section').forEach(s => s.classList.remove('active'));

  const sectionEl = document.getElementById('tab-geneanet');
  if (sectionEl) sectionEl.classList.add('active');

  sidebar?.classList.remove('open');

  renderGeneanetStatsPage();
  return true;
}

/** Side route: ?t=compare&a=<id>&b=<id> renders the tree-comparison page for a
 *  matched person pair. Premium-gated like the tree tabs — when locked we
 *  surface the login prompt and fall back to the general tab. Returns true when
 *  handled so the caller can skip normal tab routing. */
export function maybeRouteCompare(urlParams) {
  if (urlParams.get('t') !== 'compare') return false;
  leaveCurrentView();

  if (isPremiumLocked()) {
    requireLogin('premium_gated_desc');
    activateTab('tab-general', { initial: true });
    return true;
  }

  document.body.classList.remove('contributors-view');
  document.body.classList.add('tree-view');

  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelectorAll('.sidebar-section').forEach(s => s.classList.remove('active'));

  const sectionEl = document.getElementById('tab-compare');
  if (sectionEl) sectionEl.classList.add('active');

  sidebar?.classList.remove('open');

  renderComparePage();
  return true;
}

/** Switch the active tab. `initial: true` (startup routing) suppresses the
 *  history write and lets a deep-linked premium tab fall back to general
 *  instead of prompting for login. */
export function activateTab(targetTab, { skipHistory = false, initial = false } = {}) {
  if (targetTab === SEARCH_NAV_TARGET) targetTab = lastSearchTab;
  // Intercept if trying to open a premium tab without being logged in.
  const isPremium = PREMIUM_TABS.has(targetTab);
  if (isPremium && isPremiumLocked()) {
    if (!initial) {
      requireLogin('premium_gated_desc');
      return false; // Do not switch tab — nothing left, so leave the view cache alone
    }
    // Direct URL into a premium tab while logged out: fall back to general, but
    // still surface the login prompt so the deep-link isn't silently dropped.
    requireLogin('premium_gated_desc');
    targetTab = 'tab-general';
  }

  // Only past this point are we guaranteed to actually switch views.
  leaveCurrentView();

  const urlT = TYPE_BY_TAB[targetTab];
  if (urlT && !initial && !skipHistory) {
    const params = ['contributors', 'stats', 'tree'].includes(urlT) ? { t: urlT } : getTabURLParams(urlT);
    const url = new URL(window.location);
    url.search = '';
    for (const [k, v] of Object.entries(params)) {
      if (v) url.searchParams.set(k, v);
    }
    const newUrlStr = url.pathname + (url.searchParams.toString() ? '?' + toUnicodeSearch(url.searchParams) : '');
    const currentT = currentParams().get('t') || 'general';
    if (currentT !== urlT) {
      history.pushState(null, '', newUrlStr);
    } else {
      history.replaceState(null, '', newUrlStr);
    }
  }

  if (targetTab === 'tab-contributors') {
    document.body.classList.add('contributors-view');
    renderContributors();
  } else {
    document.body.classList.remove('contributors-view');
  }

  const isTreeTab = targetTab === 'tab-tree';
  document.body.classList.toggle('tree-view', isTreeTab);

  if (isTreeTab) {
    renderTreePage();
  } else if (targetTab === 'tab-stats') {
    renderStatsPage();
  } else if (targetTab !== 'tab-contributors') {
    document.title = t('site_title');
  }

  const resultsMap = {
    'tab-general': 'general-results',
    'tab-person':  'person-results',
    'tab-family':  'family-results',
    'tab-tree':    'tree-results',
  };
  ['tab-general', 'tab-person', 'tab-family', 'tab-tree'].forEach(tab => {
    if (tab !== targetTab) document.getElementById(resultsMap[tab])?.style.setProperty('display', 'none');
  });
  const introMap = {
    'tab-general': 'intro-general',
    'tab-person':  'intro-person',
    'tab-family':  'intro-family',
    'tab-tree':    null,
  };
  if (tabsWithResults.has(targetTab) || isTreeTab) {
    const resEl = document.getElementById(resultsMap[targetTab]);
    // Tree tabs let the CSS flex layout decide (`body.tree-view .results-container`);
    // other tabs need explicit display:block to override the initial inline display:none.
    if (resEl) resEl.style.display = isTreeTab ? '' : 'block';
    if (introMap[targetTab]) hideIntro(introMap[targetTab]);
  } else {
    showIntros(introMap[targetTab]);
  }

  if (SEARCH_TABS.includes(targetTab)) {
    sidebar.classList.add('open');
  } else {
    sidebar.classList.remove('open');
  }

  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelectorAll('.sidebar-section').forEach(s => s.classList.remove('active'));

  const sidebarSectionMap = {
    'tab-general': 'general-search-sidebar',
    'tab-person':  'person-search-sidebar',
    'tab-family':  'family-search-sidebar',
  };
  const sidebarSection = sidebarSectionMap[targetTab];
  if (sidebarSection) {
    const section = document.getElementById(sidebarSection);
    section.classList.add('active');
    const inputs = Array.from(section.querySelectorAll('input[type="text"]'));
    const target = inputs.find(i => i.value.trim()) || inputs[0];
    // preventScroll: focusing this input would otherwise scroll it into view,
    // undoing the scroll position the view cache just restored on Back/Forward.
    if (target && window.innerWidth > 768) setTimeout(() => target.focus({ preventScroll: true }), 0);
  }

  document.querySelectorAll(`.tab-btn[data-target="${targetTab}"]`).forEach(b => b.classList.add('active'));
  if (SEARCH_TABS.includes(targetTab)) {
    lastSearchTab = targetTab;
    document.querySelectorAll(`.tab-btn[data-target="${SEARCH_NAV_TARGET}"]`).forEach(b => b.classList.add('active'));
  }
  const tabEl = document.getElementById(targetTab);
  if (tabEl) tabEl.classList.add('active');

  return true;
}

// --- SPA navigation (shared by link clicks and popstate) ---
// `triggerSearch` false on browser Back/Forward: when the results on screen
// are the returned-to URL's, the fetch is skipped and only the tab / form
// change; when they belong to another search, restoreFromURL runs it again.
function navigateToURL({ triggerSearch = true } = {}) {
  // If the user followed a legacy ?t=birth / ?t=death link, rewrite it before doing anything.
  normalizeLegacyURL();
  const urlParams = currentParams();
  if (maybeRouteMatricula(urlParams)) return;
  if (maybeRouteGeneanet(urlParams)) return;
  if (maybeRouteCompare(urlParams)) return;

  // Clear stale form state before activateTab renders the new view.
  clearAllSearchForms();
  if (!activateTab(tabIdFromParams(urlParams), { skipHistory: true })) {
    return;
  }
  restoreFromURL({ triggerSearch });
}

/** Attach tab-button, intro-link, SPA-link and popstate handlers. Call once. */
export function initRouter() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      // .tab-btn is an <a href="?t=X"> — middle/ctrl/cmd-click keeps the default
      // behavior (open the deep-linked URL in a new tab); plain clicks switch
      // tabs in-place without a page reload.
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      e.stopPropagation();
      activateTab(btn.dataset.target);
    });
  });

  // Intro links to the contributors tab switch tabs without a page reload.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href="?t=contributors"]');
    if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button !== 1) {
      e.preventDefault();
      activateTab('tab-contributors');
    }
  });

  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-spa-nav]');
    if (!link) return;
    // Let browser handle Ctrl/Cmd/middle-click natively (opens new tab)
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    const href = typeof link.href === 'string' ? link.href : link.getAttribute('href');
    const url = new URL(href, window.location.href);

    const urlT = url.searchParams.get('t');
    const hasWith = url.searchParams.has('w') || url.searchParams.has('with');
    if ((PREMIUM_TYPES.has(urlT) || (urlT === 'contributors' && hasWith)) && isPremiumLocked()) {
      requireLogin('premium_gated_desc');
      return;
    }

    const newUrlStr = url.pathname + (url.searchParams.toString() ? '?' + toUnicodeSearch(url.searchParams) : '');
    history.pushState(null, '', newUrlStr);
    // Drop the destination from the cache so a forward navigation always
    // starts at the top of the page rather than restoring a stale scroll
    // position from a previous visit. Back/forward (popstate) still hits the
    // cache and restores scroll as intended.
    evictView(window.location.pathname + window.location.search);
    navigateToURL();
  });

  window.addEventListener('popstate', () => {
    navigateToURL({ triggerSearch: false });
  });
}
