import { inputWithClear } from './utils.js';
import { currentParams, toUnicodeSearch } from './url.js';
import { updateCurrentKey } from './view-cache.js';

// Generic per-table text filter, used by every table on the site (contributors
// list, search results, matches summary, Matricula/Geneanet stats tables).
// Each table gets its own URL param so multiple tables on the same page filter
// independently and a shared link reproduces the exact filtered view.
// `match-detail.js` keeps its own bespoke per-section filter (tightly coupled
// to its rebuild pipeline, with its own short `mqp`/`mqf` params) — this
// module is for every other table.

/** Short URL codes for each table's filter slug, mirroring match-detail.js's
 *  `mqp`/`mqf` so shared links stay as compact for every table as they
 *  already are on the Matches page. Falls back to `q_<slug>` for any table
 *  not listed here. */
const SHORT_PARAM_MAP = {
  'contributors':         'qc',
  'general-persons':      'qgp',
  'general-families':     'qgf',
  'person-results':       'qpr',
  'family-results':       'qfr',
  'matches-summary':      'qms',
  'matricula-books':      'qmb',
  'geneanet-cemeteries':  'qgc',
};

/** Every short URL code a per-table text filter can use — table-csv.js reads
 *  this so these show up in the CSV's search-criteria footer as a plain
 *  "Filter" row instead of the raw param code. Includes match-detail.js's
 *  own `mqp`/`mqf`, which predate and aren't part of `SHORT_PARAM_MAP`. */
export const TABLE_FILTER_PARAM_KEYS = new Set([...Object.values(SHORT_PARAM_MAP), 'mqp', 'mqf']);

/** Normalizes a filter query to `group[,group…]`, each group a single-spaced
 *  run of words, all lowercased.
 *
 *  Commas and whitespace mean different things (see `queryMatchesText`):
 *  a comma separates alternatives, whitespace joins words that must all
 *  appear. So "Luka Renko" stays one two-word group, while "Ramuta, Simonič"
 *  becomes two one-word groups. They used to be interchangeable, which left
 *  no way to ask for either-of — the case that matters when a list of
 *  surnames is fed in from the matches page's surname scope.
 *
 *  Spaces survive into the stored (URL) form: `toUnicodeSearch` renders
 *  `%20`/`+` back to a literal space, so shared links stay readable. */
export function normalizeQuery(raw) {
  return String(raw ?? '')
    .toLowerCase()
    .split(',')
    .map(group => group.split(/\s+/).filter(Boolean).join(' '))
    .filter(Boolean)
    .join(',');
}

/** True when `haystack` (already lowercased) satisfies a `normalizeQuery`
 *  form: **any** comma-separated group matches, and a group matches when
 *  **all** of its words appear somewhere in the haystack, in any order.
 *
 *  So "novak kovač" wants both words on one row, "novak,kovač" wants either,
 *  and "luka renko,marija novak" wants either whole pair. Shared by the
 *  generic table filter and the matches detail view so the two never drift. */
export function queryMatchesText(haystack, query) {
  if (!query) return true;
  return query.split(',').some(group => {
    const terms = group.split(' ').filter(Boolean);
    return terms.length > 0 && terms.every(term => haystack.includes(term));
  });
}

/** Mirrors `value` into the URL under `paramKey` via replaceState, keeping
 *  other params untouched — the same idiom used by match-detail.js's own
 *  per-section filter. */
function syncParamToUrl(paramKey, value) {
  const u = new URL(window.location.href);
  if (value) u.searchParams.set(paramKey, value);
  else u.searchParams.delete(paramKey);
  const search = toUnicodeSearch(u.searchParams);
  const newUrl = u.pathname + (search ? '?' + search : '');
  history.replaceState(null, '', newUrl);
  // This view typically stays mounted across the edit — keep the view
  // cache's idea of "where this view lives" in sync, or a later cache write
  // (e.g. navigating away and back) would store it under the pre-filter URL
  // and a Back navigation to the post-filter URL would miss the cache.
  updateCurrentKey(newUrl);
}

// Each keystroke would otherwise trigger a full table re-render; wait for a
// typing pause instead (mirrors match-detail.js's per-section filter).
const FILTER_DEBOUNCE_MS = 500;

/** How long `revealOnFirstInput` keeps a just-revealed filter pinned under the
 *  navbar while sections above it are still loading in. Long enough to outlast
 *  the slowest of them (surname clouds, Matricula/Geneanet tables), short
 *  enough that it never interferes with normal reading afterwards. */
const PIN_AFTER_TYPING_MS = 5000;

/** Scrolls a filter input's section into view the first time the user types
 *  in it, and keeps it there while the page above is still growing.
 *
 *  Pairs with the `preventScroll` auto-focus below: the caret can legitimately
 *  land in an input the user can't see (the matches filter on a contributor's
 *  detail page sits well below the fold), which is fine while they're reading
 *  the top of the page but confusing the moment they start typing into
 *  something invisible.
 *
 *  A single scroll isn't enough, because the sections above load
 *  asynchronously — a contributor page mounts this filter immediately but its
 *  three surname clouds, the Matricula books table and the Geneanet cemeteries
 *  table all arrive later and push everything below them down, leaving a
 *  once-computed scroll target short by however much landed in the meantime.
 *  So re-align on every resize of the page until it settles. The user always
 *  wins: their first wheel or touch gesture ends the pinning, as does a few
 *  seconds' silence. */
export function revealOnFirstInput(input, anchorEl) {
  if (!input || input.dataset.revealOnType) return;
  input.dataset.revealOnType = '1';

  const navHeight = () => parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 0;

  const isVisible = () => {
    const rect = input.getBoundingClientRect();
    return rect.top >= navHeight() && rect.bottom <= window.innerHeight;
  };

  // Anchor on the section bar the input lives in, not the input itself, so the
  // heading and CSV button land under the navbar together with it. Resolved per
  // call: match-detail.js rebuilds its section markup on every filter change.
  const align = () => {
    const anchor = anchorEl || input.closest('.section-bar, .section-heading') || input;
    if (!anchor.isConnected) return;
    // Instant, not smooth: with content still landing above, a smooth scroll
    // animates towards a target that's already stale by the time it arrives.
    window.scrollTo({ top: anchor.getBoundingClientRect().top + window.scrollY - navHeight() });
  };

  const onFirstInput = () => {
    input.removeEventListener('input', onFirstInput);
    delete input.dataset.revealOnType;
    if (!isVisible()) align();
    if (!window.ResizeObserver) return;

    let observer;
    const stop = () => {
      observer?.disconnect();
      clearTimeout(timer);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchmove', stop);
    };
    observer = new ResizeObserver(() => {
      // match-detail.js replaces its whole section on each filter change, which
      // detaches this input — nothing left to keep in view.
      if (!input.isConnected) return stop();
      if (!isVisible()) align();
    });
    observer.observe(document.body);
    const timer = setTimeout(stop, PIN_AFTER_TYPING_MS);
    window.addEventListener('wheel', stop, { passive: true, once: true });
    window.addEventListener('touchmove', stop, { passive: true, once: true });
  };

  input.addEventListener('input', onFirstInput);
}

/**
 * Mounts (or, on a re-render, reuses) a debounced text-filter input inside
 * `headerEl`, synced to the URL under a short param resolved from `slug`
 * (see `SHORT_PARAM_MAP`). Returns the current (trimmed, lowercased) query
 * string.
 *
 * Idempotent: a second call with the same `headerEl`/`slug` finds the
 * existing input instead of rebuilding it, so a table re-render never steals
 * focus or resets the value mid-typing. Every call re-syncs the URL to the
 * input's current value, so the URL stays correct even after some other code
 * path (e.g. a fresh search) has rewritten it without this param.
 */
export function mountTableFilter({ headerEl, paramKey: slug, placeholder, title, onChange }) {
  if (!headerEl) return '';

  const paramKey = SHORT_PARAM_MAP[slug] || `q_${slug}`;
  let input = headerEl.querySelector(`input[data-filter-param="${paramKey}"]`);
  if (input) {
    const q = normalizeQuery(input.value);
    syncParamToUrl(paramKey, q);
    return q;
  }

  const initial = normalizeQuery(currentParams().get(paramKey) || '');
  const wrapperHtml = inputWithClear({ id: `tf-${paramKey}`, placeholder, value: initial, title });
  const template = document.createElement('div');
  template.innerHTML = wrapperHtml;
  const wrapperEl = template.firstElementChild;
  wrapperEl.classList.add('table-filter-wrapper');
  input = wrapperEl.querySelector('input');
  input.dataset.filterParam = paramKey;
  const clearBtn = wrapperEl.querySelector('.clear-btn');

  headerEl.appendChild(wrapperEl);

  let timer = null;
  const apply = (rawValue) => {
    const q = normalizeQuery(rawValue);
    syncParamToUrl(paramKey, q);
    onChange(q);
  };

  input.addEventListener('input', () => {
    clearBtn.style.display = input.value ? 'block' : 'none';
    clearTimeout(timer);
    timer = setTimeout(() => apply(input.value), FILTER_DEBOUNCE_MS);
  });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    clearBtn.style.display = 'none';
    input.focus();
    clearTimeout(timer);
    apply('');
  });

  // Auto-focus the *first* filter on a freshly rendered page (initial load
  // or right after a search), so the user can start narrowing results
  // without an extra click — this is also exactly the moment a search
  // input still holds focus from the just-submitted query, so deliberately
  // steal it rather than checking document.activeElement first. Scoped to
  // the active tab (not the whole document) since cached, hidden tabs from
  // earlier navigation keep their old filter inputs in the DOM.
  //
  // Deferred rather than decided here: on pages with two tables (general
  // search's persons + families), each renders independently and their
  // mount order isn't guaranteed to match their on-screen order (families
  // can finish mounting before persons). Waiting a tick and then picking
  // whichever filter is *first in DOM order* — not first to be created —
  // reliably lands on the visually-first table either way; re-running it
  // from every newly-created filter is harmless since they all converge on
  // the same element.
  //
  // Skip hidden candidates: navigating from the contributors list straight
  // to a contributor's detail view repurposes `#table-contributors` in place
  // but leaves the list's own header (and its now-invisible filter input) in
  // the DOM, still inside the same `.tab-content` — without this check that
  // stale, off-screen input would win the race over the detail page's own
  // (visible) filter.
  const scope = headerEl.closest('.tab-content') || document;
  setTimeout(() => {
    for (const candidate of scope.querySelectorAll('input[data-filter-param]')) {
      // preventScroll: on pages where the first visible filter sits well below
      // the fold (a contributor's detail view, where the matches table's filter
      // is the only one), a plain focus() would scroll it into view and undo
      // the scroll-to-top the freshly rendered page just did. The viewport
      // follows the caret only once the user actually types there.
      if (candidate.offsetParent !== null) {
        candidate.focus({ preventScroll: true });
        revealOnFirstInput(candidate);
        break;
      }
    }
  }, 0);

  syncParamToUrl(paramKey, initial);
  return initial;
}

/** Keeps `container`'s `--thead-offset` CSS var in sync with `headerEl`'s
 *  rendered height, so a table's sticky `<th>` row (style.css) sits flush
 *  under the sticky header bar above it instead of at a hardcoded offset —
 *  the bar can wrap to two lines depending on viewport width and content.
 *  Desktop-only (≥769px); narrower viewports fall back to the plain
 *  `var(--nav-height)` default in style.css (no sticky header bar there).
 *
 *  Pages that rebuild their tables via innerHTML (the match detail page, on
 *  every filter / sort / checkbox change) call this again for each new
 *  header, so nothing here may keep a replaced header alive: the one shared
 *  window resize listener reaches the headers only through WeakRefs, and a
 *  header found detached has its ResizeObserver disconnected. A header that
 *  is only parked (view-cache.js keeps a view's DOM while the user is
 *  elsewhere) is observed again on its next window resize or re-render. */
const stickyHeaders = new Set(); // WeakRef<headerEl>

function forEachStickyHeader(fn) {
  for (const ref of stickyHeaders) {
    const el = ref.deref();
    if (el?._stickyHeader) fn(el._stickyHeader);
    else stickyHeaders.delete(ref);
  }
}

function onStickyHeadersResize() {
  forEachStickyHeader(state => state.update());
}

export function observeStickyHeader(headerEl, container) {
  if (!headerEl || !container || !window.ResizeObserver) return;

  // Let go of headers an earlier render replaced.
  forEachStickyHeader(state => { if (!state.headerEl.isConnected) state.release(); });

  let state = headerEl._stickyHeader;
  if (!state) {
    state = { headerEl, container, observing: false };
    const observer = new ResizeObserver(() => state.update());
    state.release = () => {
      if (state.observing) observer.disconnect();
      state.observing = false;
    };
    state.update = () => {
      if (!headerEl.isConnected) { state.release(); return; }
      if (!state.observing) { observer.observe(headerEl); state.observing = true; }
      const target = state.container;
      if (window.innerWidth <= 768) {
        target.style.removeProperty('--thead-offset');
        return;
      }
      const navHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 0;
      target.style.setProperty('--thead-offset', `${navHeight + headerEl.offsetHeight}px`);
    };
    headerEl._stickyHeader = state;
    stickyHeaders.add(new WeakRef(headerEl));
    window.addEventListener('resize', onStickyHeadersResize); // same function: added once
  }
  // The same header may front a new container after a re-render.
  state.container = container;
  state.update();
}
