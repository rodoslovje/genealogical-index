import siteConfig from '@site-config';
import { parseLinksList, diffKey } from './links.js';
import { childYearOf } from './dates.js';

/**
 * Returns the HTML for an `<input type=text>` paired with a clear (×) button,
 * inside an `.input-wrapper`. Used by every search form input in search.js.
 * Pair with `wireClearableContainer()` (below) to hook up the listeners.
 */
export function inputWithClear({ id, placeholder = '', value = '', title = '', type = 'text' } = {}) {
  const safeId = escapeHtml(id);
  const safePlaceholder = escapeHtml(placeholder);
  const safeValue = escapeHtml(value);
  const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
  const clearDisplay = value ? 'block' : 'none';
  return `<div class="input-wrapper">
    <input type="${type}" id="${safeId}" placeholder="${safePlaceholder}" value="${safeValue}"${titleAttr} />
    <button type="button" class="clear-btn" style="display:${clearDisplay}">&times;</button>
  </div>`;
}

/**
 * Adds clear-button + Enter-key + input-event wiring on a container that holds
 * one or more `inputWithClear()` outputs. Idempotent — call after each render.
 * @param {HTMLElement} container
 * @param {() => void} onEnter   Called on Enter inside any text input.
 */
export function wireClearableContainer(container, onEnter) {
  if (!container || container.dataset.clearableWired) return;
  container.dataset.clearableWired = '1';
  container.addEventListener('click', (event) => {
    if (event.target.matches('.clear-btn')) {
      const input = event.target.previousElementSibling;
      if (input) { input.value = ''; event.target.style.display = 'none'; input.focus(); }
    }
  });
  container.addEventListener('input', (event) => {
    if (event.target.matches('input[type="text"]')) {
      const clearBtn = event.target.nextElementSibling;
      if (clearBtn?.matches('.clear-btn')) clearBtn.style.display = event.target.value ? 'block' : 'none';
    }
  });
  if (onEnter) {
    container.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target.matches('input[type="text"]')) onEnter();
    });
  }
}

/**
 * Sets an input's value and syncs the adjacent `.clear-btn` visibility to match
 * (shown when non-empty, hidden when empty). Mirrors what the live `input`
 * listener does, for the cases where we set `.value` programmatically.
 */
export function setInputValue(input, value) {
  if (!input) return;
  input.value = value;
  const clearBtn = input.nextElementSibling;
  if (clearBtn?.matches('.clear-btn')) clearBtn.style.display = value ? 'block' : 'none';
}

// --- CDN script loaders ------------------------------------------------------
// Chart.js (~90 kB gzipped) and D3 (~200 kB gzipped) are only needed on the
// contributors and ancestors/descendants views respectively. Loading them
// lazily keeps the initial bundle small for the common Search-only user.

const _scriptPromises = new Map();

/** Idempotent dynamic-script loader. Returns a promise that resolves once
 *  `src` has finished executing; concurrent callers share the same fetch. */
export function loadScript(src) {
  if (_scriptPromises.has(src)) return _scriptPromises.get(src);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      _scriptPromises.delete(src); // allow a retry on next call
      reject(new Error(`Failed to load script: ${src}`));
    };
    document.head.appendChild(s);
  });
  _scriptPromises.set(src, p);
  return p;
}

// Pinned to the major version the charts are written for; an unpinned URL
// would pick up the next major release and its breaking changes.
export const ensureChartJs = () => loadScript('https://cdn.jsdelivr.net/npm/chart.js@4');
export const ensureD3      = () => loadScript('https://cdn.jsdelivr.net/npm/d3@7');

/** Inject a stylesheet <link> once (idempotent). Used for libraries whose CSS
 *  must be present before their JS renders, e.g. Leaflet. */
export function loadCss(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

/** Lazily load Leaflet (CSS + JS) for the Geneanet cemeteries map. Only the
 *  Geneanet index page pulls it in, so the common Search user never pays for it. */
export const ensureLeaflet = () => {
  loadCss('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css');
  return loadScript('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js');
};

/** Escapes a value for safe insertion into HTML text content / attribute. */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Validates an external URL so only http(s) links can enter an `href`.
 *  Returns the trimmed URL string, or '' when missing, malformed, or using a
 *  disallowed scheme (e.g. `javascript:`, `data:`). */
export function safeExternalUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') ? trimmed : '';
  } catch {
    return '';
  }
}

const SAFE_HTML_TAGS = new Set([
  'a', 'b', 'br', 'em', 'hr', 'i', 'li', 'ol', 'p', 'small', 'span', 'strong', 'sub', 'sup', 'u', 'ul',
]);
const DROP_HTML_TAGS = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'input', 'button', 'textarea', 'select', 'template', 'noscript',
]);

/** Sanitizes curated HTML (e.g. contributor introductions) against an allowlist
 *  of safe formatting tags and http(s)/internal links. Strips scripts, event
 *  handlers, and unsafe URL schemes. */
export function sanitizeHtml(html) {
  if (html === null || html === undefined) return '';
  const str = String(html);
  if (!str) return '';
  if (typeof DOMParser === 'undefined') return escapeHtml(str);

  const doc = new DOMParser().parseFromString(str, 'text/html');
  const cleanNode = (node) => {
    if (node.nodeType === 3) return document.createTextNode(node.nodeValue || '');
    if (node.nodeType !== 1) return null;
    const tag = node.tagName.toLowerCase();
    if (DROP_HTML_TAGS.has(tag)) return null;

    if (!SAFE_HTML_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      for (const child of Array.from(node.childNodes)) {
        const cleaned = cleanNode(child);
        if (cleaned) frag.appendChild(cleaned);
      }
      return frag;
    }

    const el = document.createElement(tag);
    if (tag === 'a') {
      const rawHref = (node.getAttribute('href') || '').trim();
      const href = safeExternalUrl(rawHref) || (/^(\/(?!\/)|\?)/.test(rawHref) ? rawHref : '');
      if (href) el.setAttribute('href', href);
      const title = node.getAttribute('title');
      if (title) el.setAttribute('title', title);
      if (node.hasAttribute('data-spa-nav')) el.setAttribute('data-spa-nav', '');
      if (node.getAttribute('target') === '_blank') {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    }
    for (const child of Array.from(node.childNodes)) {
      const cleaned = cleanNode(child);
      if (cleaned) el.appendChild(cleaned);
    }
    return el;
  };

  const wrapper = document.createElement('div');
  for (const child of Array.from(doc.body.childNodes)) {
    const cleaned = cleanNode(child);
    if (cleaned) wrapper.appendChild(cleaned);
  }
  return wrapper.innerHTML;
}

// Strips combining diacritical marks after Unicode decomposition, so e.g.
// "Štefe" and "Stefe" or "Frančiška" and "Franciska" compare equal — accent
// transcription differences between contributors shouldn't read as diffs.
function foldDiacritics(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Wraps each word in `val` that doesn't appear in `otherVal` in a diff-highlight
// span; equal strings return plain escaped text. Used by match-pair views to
// flag only the differing token(s) instead of the whole field. When the other
// side has nothing to compare against, `val` is new information rather than a
// conflicting one, so — if `markAdd` is true — it's marked with `match-add`
// instead of `match-diff`. `markAdd` should only be true for the "B" (second
// genealogist) side, so additions are shown only as data B could contribute.
// `emptyOtherIsDiff`: when `otherVal` is empty, normally that's treated as an
// addition (or plain, per `markAdd`). Pass true when the *containing* entity
// (e.g. a parent or partner) exists on both sides — so a missing field there
// is a difference, not new data, even though its own value is empty.
export function highlightDifferences(val, otherVal, markAdd = true, emptyOtherIsDiff = false) {
  if (!val) return '';
  const valStr = String(val);
  if (!otherVal) {
    if (emptyOtherIsDiff) return `<span class="match-diff">${escapeHtml(valStr)}</span>`;
    return markAdd ? `<span class="match-add">${escapeHtml(valStr)}</span>` : escapeHtml(valStr);
  }

  if (foldDiacritics(valStr.toLowerCase()) === foldDiacritics(String(otherVal).toLowerCase())) {
    return escapeHtml(valStr);
  }

  const otherWords = new Set((String(otherVal).toLowerCase().match(/[\p{L}\d]+/gu) || []).map(foldDiacritics));
  if (otherWords.size === 0) return markAdd ? `<span class="match-add">${escapeHtml(valStr)}</span>` : escapeHtml(valStr);

  const tokens = valStr.split(/([\p{L}\d]+)/u);
  return tokens.map(token => {
    if (/^[\p{L}\d]+$/u.test(token) && !otherWords.has(foldDiacritics(token.toLowerCase()))) {
      return `<span class="match-diff">${escapeHtml(token)}</span>`;
    }
    return escapeHtml(token);
  }).join('');
}

// Fields whose text is highlighted (diff'd) when comparing record_a vs record_b
// in the match-detail view. Shared with classifyMatchPair below so the per-pair
// "has additions / has differences" badges and filters agree with what's
// actually highlighted in the table.
export const HIGHLIGHTABLE = new Set([
  'name', 'surname', 'husband_name', 'husband_surname', 'wife_name', 'wife_surname',
  'date_of_birth', 'place_of_birth', 'date_of_death', 'place_of_death',
  'date_of_burial', 'place_of_burial',
  'date_of_marriage', 'place_of_marriage', 'husband_birth', 'wife_birth',
]);

// Text used for "does val appear in the other record" comparisons — mirrors the
// surname/alt_surname fallback highlightDifferences relies on, so a value
// that wouldn't actually be highlighted isn't reported as a difference here.
// alt_surname is only used when the primary surname is missing: a surname
// that matches the other side's alt_surname but not its primary surname is
// still a genuine difference and should be flagged as such.
function comparableText(rec, field) {
  const text = rec[field] || '';
  if (field.endsWith('surname') && !text) {
    const altField = field === 'surname' ? 'alt_surname' : field.replace('surname', 'alt_surname');
    return rec[altField] || '';
  }
  return text;
}

// True if highlightDifferences(val, otherText) would mark at least one token of
// `val` as a difference (i.e. both sides have content but it doesn't match).
function fieldDiffers(val, otherText) {
  if (!val || !otherText) return false;
  const valStr = String(val);
  if (foldDiacritics(valStr.toLowerCase()) === foldDiacritics(String(otherText).toLowerCase())) return false;
  const otherWords = new Set((String(otherText).toLowerCase().match(/[\p{L}\d]+/gu) || []).map(foldDiacritics));
  if (otherWords.size === 0) return false;
  const tokens = valStr.match(/[\p{L}\d]+/gu) || [];
  return tokens.some(tok => !otherWords.has(foldDiacritics(tok.toLowerCase())));
}

// True if a parents-list / partners-list entry has a usable name or surname.
function hasNameOrSurname(p) {
  return !!(p && (p.name || p.surname));
}

// Counts how many of the two slots (father/mother, or husband/wife) in a
// parents-pair list are present in `listB` but missing entirely from `listA`.
function countAddedParentPair(listA, listB) {
  const a = parseList(listA);
  const b = parseList(listB);
  let n = 0;
  if (hasNameOrSurname(b[0]) && !hasNameOrSurname(a[0])) n += 1;
  if (hasNameOrSurname(b[1]) && !hasNameOrSurname(a[1])) n += 1;
  return n;
}

// Canonicalizes a name/surname token for matching. All private-placeholder
// variants ('<private>', 'private', 'unknown') collapse to one key so they
// pair across sides regardless of which placeholder each side stores.
export function matchToken(s) {
  const v = String(s || '').trim().toLowerCase();
  if (!v) return '';
  if (isPrivate(v)) return '<private>';
  // Strip diacritics so accent-only spelling differences (e.g. "Frančiška"
  // vs "Franciska") still pair the same relative — remaining differences
  // (e.g. surname "Hafner" vs "Hafnar") are then shown as a diff within the
  // matched entry rather than as two separate added/missing entries.
  return foldDiacritics(v);
}

// Computes a one-to-one pairing between entries of `listA` and `listB` for
// diff highlighting / counting. Each entry is paired with at most one
// counterpart on the other side, picked globally by best match score — so
// e.g. two same-named siblings on one side don't both get matched to the
// single same-named sibling on the other side, leaving the genuinely new one
// mis-flagged as a "year diff" against an already-claimed counterpart.
// Match quality: name+surname > surname only > name only, with a small year
// bonus that only breaks ties between equally-strong matches.
// `requireName` disables surname-only matches — used for children, where
// every sibling shares the family surname, so a surname-only "match" would
// just pair an added child with an unrelated sibling.
// Returns a Map from entries of `listA` to their matched entry in `listB`.
export function pairRelatives(listA, listB, requireName = false) {
  const map = new Map();
  if (!listA?.length || !listB?.length) return map;

  const candidates = [];
  listA.forEach((a, i) => {
    const aName = matchToken(a?.name);
    const aSur  = matchToken(a?.surname);
    if (!aName && !aSur) return;
    if (requireName && !aName) return;
    const aYear = String(childYearOf(a) || '');

    listB.forEach((b, j) => {
      const bName = matchToken(b?.name);
      const bSur  = matchToken(b?.surname);
      const nameMatch = !!aName && aName === bName;
      const surMatch  = !!aSur  && aSur  === bSur;
      if (!nameMatch && !surMatch) return;
      if (requireName && !nameMatch) return;

      let score = nameMatch && surMatch ? 30 : surMatch ? 20 : 10;
      if (aYear && aYear === String(childYearOf(b) || '')) score += 5;
      candidates.push({ a, b, i, j, score });
    });
  });

  candidates.sort((x, y) => y.score - x.score || (x.i + x.j) - (y.i + y.j));
  const usedA = new Set(), usedB = new Set();
  for (const c of candidates) {
    if (usedA.has(c.i) || usedB.has(c.j)) continue;
    usedA.add(c.i); usedB.add(c.j);
    map.set(c.a, c.b);
  }
  return map;
}

// Counts entries in `listB` (partners or children) that have no counterpart
// anywhere in `listA` — i.e. only known to B. `requireName` restricts matching
// to the first name only — used for children, where every sibling shares the
// family surname, so a surname-only "match" would pair an added child with an
// unrelated sibling and miss it as new data.
function countAddedRelatives(listA, listB, requireName = false) {
  const a = parseList(listA);
  const b = parseList(listB);
  const pairs = pairRelatives(a, b, requireName);
  const matchedB = new Set(pairs.values());
  let n = 0;
  for (const p of b) {
    if (hasNameOrSurname(p) && !matchedB.has(p)) n += 1;
  }
  return n;
}

/**
 * Classifies a match-detail record pair for the "has additions" / "has
 * differences" badges and filters, counting how many fields fall into
 * each category:
 *  - addCount:  `recB` has a value for that field that `recA` is missing —
 *    new information the second genealogist (B) contributes. Also covers
 *    parents/spouse-parents/partners/children that exist only on B's side.
 *  - linkAddCount: same, but specifically for `links` — counted separately
 *    so they can get their own indicator.
 *  - diffCount: a field is present on both sides with conflicting values
 *    (as flagged by highlightDifferences).
 * `fields` is the list of column keys for the section (person/family).
 */
export function classifyMatchPair(recA, recB, fields) {
  let addCount = 0;
  let diffCount = 0;
  let linkAddCount = 0;

  for (const f of fields) {
    if (f === 'links') {
      const linksA = parseLinksList(recA.links);
      const linksB = parseLinksList(recB.links);
      if (linksB.length) {
        const setA = new Set(linksA.map(diffKey));
        linkAddCount += linksB.filter(l => !setA.has(diffKey(l))).length;
      }
      continue;
    }
    if (f === 'parents') {
      addCount += countAddedParentPair(recA.parents_list, recB.parents_list);
      addCount += countAddedParentPair(recA.husband_parents, recB.husband_parents);
      addCount += countAddedParentPair(recA.wife_parents, recB.wife_parents);
      continue;
    }
    if (f === 'partners') {
      addCount += countAddedRelatives(recA.partners_list, recB.partners_list);
      continue;
    }
    if (f === 'children') {
      addCount += countAddedRelatives(recA.children_list, recB.children_list, true);
      continue;
    }
    if (!HIGHLIGHTABLE.has(f)) continue;

    const valA = recA[f] || '';
    const valB = recB[f] || '';
    if (!valA && !valB) continue;
    if (!valA && valB) {
      // A surname B reports that already appears as A's alt_surname isn't
      // new information — comparableText() falls back to alt_surname when
      // the primary surname is empty.
      const altA = comparableText(recA, f);
      if (!(f.endsWith('surname') && altA && !fieldDiffers(valB, altA))) {
        addCount += 1;
      }
      continue;
    }
    if (!valB) continue;

    if (fieldDiffers(valA, comparableText(recB, f)) || fieldDiffers(valB, comparableText(recA, f))) {
      diffCount += 1;
    }
  }

  return { addCount, diffCount, linkAddCount };
}

/** Triggers a browser download for a Blob. Common shape used by CSV/SVG exports. */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Formats a consistent filename for CSV and SVG exports */
export function formatExportFilename(baseName, extension) {
  const prefix = siteConfig.filePrefix || 'sgi';
  const safeBase = String(baseName)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // strip diacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // replace non-alphanumeric with hyphen
    .replace(/(^-|-$)/g, ''); // remove leading/trailing hyphens
  return `${prefix}-${safeBase}.${extension}`;
}

/** Parses a JSON array string (or passes through an array) to an array; [] on failure. */
export function parseList(jsonOrArr) {
  if (!jsonOrArr) return [];
  if (Array.isArray(jsonOrArr)) return jsonOrArr;
  try {
    const v = typeof jsonOrArr === 'string' ? JSON.parse(jsonOrArr) : jsonOrArr;
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}

export function isPrivate(val) {
  if (!val) return false;
  const v = String(val).toLowerCase();
  return v === 'private' || v === '<private>' || v === 'unknown';
}

const collator = new Intl.Collator('sl', { sensitivity: 'base' });

export function cmp(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a ?? ''), String(b ?? ''));
}

export function getExpandCollapseIcon(isOpen) {
  return isOpen
    ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 6px;"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>`
    : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 6px;"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>`;
}

const MATRICULA_SUFFIX = '-matricula';
const GENEANET_SUFFIX = '-geneanet';
const MILITARY_SUFFIX = '-military';
const SPECIAL_SUFFIXES = [MATRICULA_SUFFIX, GENEANET_SUFFIX, MILITARY_SUFFIX];
const MATRICULA_INDICATOR = '⛪';
const GENEANET_INDICATOR = '🪦';
const MILITARY_INDICATOR = '🎖';
const DECEASED_INDICATOR = '🕯';

// Base contributor name -> { marker, fullName }, where marker is the `deceased`
// value ("1948-2024", "2024" or "true") and fullName the genealogist's real
// name, which the API sends only for the deceased. Populated by
// contributors/data.js once the contributors list has loaded, so this module
// stays free of feature-module imports. Empty until then, which only means the
// mark is missing on a first paint that beats the fetch.
let deceasedContributors = {};

/** Registers the deceased-genealogist entries keyed by contributor name. Keys
 *  are re-normalized through baseContributorName() so NFD names coming off the
 *  API still match the NFC lookups done below. */
export function setDeceasedContributors(map) {
  deceasedContributors = Object.fromEntries(
    Object.entries(map || {}).map(([name, entry]) => [baseContributorName(name), entry])
  );
}

/** Returns the `deceased` marker for a contributor, or '' if they are not
 *  marked. Accepts suffixed source names (`Novak-matricula`). */
export function deceasedMarker(name) {
  if (!name) return '';
  return deceasedContributors[baseContributorName(name)]?.marker || '';
}

/** Returns a deceased genealogist's real name, or '' when unknown. Living
 *  contributors always return '' — the API doesn't send their full names. */
export function deceasedFullName(name) {
  if (!name) return '';
  return deceasedContributors[baseContributorName(name)]?.fullName || '';
}

/** Returns the memorial-page URL for a deceased genealogist, or '' if there
 *  isn't one. */
export function deceasedMemorialUrl(name) {
  if (!name) return '';
  return deceasedContributors[baseContributorName(name)]?.memorialUrl || '';
}

/** Builds the memorial tooltip text, worded and ordered exactly like the panel
 *  heading on the contributor page — "In memoriam — Bojan Golli (1950–2023)" —
 *  dropping whichever of the name and the years we don't have. Returns '' for a
 *  contributor who isn't marked. Slovene and Croatian have no sex-neutral way
 *  to say "deceased genealogist", so nothing here refers to the person
 *  grammatically. */
export function deceasedTooltip(name, tooltip) {
  const marker = deceasedMarker(name);
  if (!marker) return '';
  const years = deceasedYears(marker);
  const fullName = deceasedFullName(name);
  let text = tooltip || '';
  if (fullName) text = text ? `${text} — ${fullName}` : fullName;
  if (years) text = text ? `${text} (${years})` : years;
  return text;
}

/** Returns ` title="…"` for a deceased genealogist's *name*, so hovering the
 *  name says the same thing as hovering the candle beside it. '' otherwise. */
export function deceasedTitleAttr(name, tooltip) {
  const text = deceasedTooltip(name, tooltip);
  return text ? ` title="${escapeHtml(text)}"` : '';
}

export function isDeceasedContributor(name) {
  return !!deceasedMarker(name);
}

/** Formats the years carried by a `deceased` marker for display: "1948-2024"
 *  becomes "1948–2024", a bare year stays as is, and "true" (no years
 *  known) yields ''. */
export function deceasedYears(marker) {
  if (!marker || marker === 'true') return '';
  return String(marker).trim().replace(/\s*-\s*/, '\u2013');
}

/** Returns the base contributor name (strips a trailing special-source suffix
 *  -matricula / -geneanet), Unicode-normalized. */
export function baseContributorName(name) {
  if (!name) return name;
  const normalized = name.normalize('NFC');
  for (const s of SPECIAL_SUFFIXES) {
    if (normalized.endsWith(s)) return normalized.slice(0, -s.length);
  }
  return normalized;
}

export function isMatriculaContributor(name) {
  if (!name) return false;
  return name.normalize('NFC').endsWith(MATRICULA_SUFFIX);
}

export function isGeneanetContributor(name) {
  if (!name) return false;
  return name.normalize('NFC').endsWith(GENEANET_SUFFIX);
}

export function isMilitaryContributor(name) {
  if (!name) return false;
  return name.normalize('NFC').endsWith(MILITARY_SUFFIX);
}

/** True for any non-tree special source (matricula, geneanet, military). These have no
 *  stable per-person IDs for ancestor/descendant tree navigation. */
export function isSpecialContributor(name) {
  return isMatriculaContributor(name) || isGeneanetContributor(name) || isMilitaryContributor(name);
}

/** Returns the i18n key for the contributor type label to use in headings/titles.
 *  Special sources get their own label instead of the generic "Genealogist". */
export function contributorTypeLabelKey(name) {
  if (isMatriculaContributor(name)) return 'icon_matricula_index';
  if (isGeneanetContributor(name))  return 'icon_geneanet_index';
  if (isMilitaryContributor(name))  return 'icon_military_index';
  return 'col_contributor';
}

/** Returns the HTML for the matricula indicator (with tooltip), or '' if not matricula. */
export function matriculaIndicatorHtml(name, tooltip) {
  if (!isMatriculaContributor(name)) return '';
  const safe = escapeHtml(tooltip || '');
  return ` <span class="matricula-indicator" title="${safe}" aria-label="${safe}">${MATRICULA_INDICATOR}</span>`;
}

/** Returns the HTML for the geneanet (grave) indicator, or '' if not geneanet. */
export function geneanetIndicatorHtml(name, tooltip) {
  if (!isGeneanetContributor(name)) return '';
  const safe = escapeHtml(tooltip || '');
  return ` <span class="geneanet-indicator" title="${safe}" aria-label="${safe}">${GENEANET_INDICATOR}</span>`;
}

/** Returns the HTML for the military indicator, or '' if not military. */
export function militaryIndicatorHtml(name, tooltip) {
  if (!isMilitaryContributor(name)) return '';
  const safe = escapeHtml(tooltip || '');
  return ` <span class="military-indicator" title="${safe}" aria-label="${safe}">${MILITARY_INDICATOR}</span>`;
}

/** Returns the HTML for the memorial candle shown next to a deceased
 *  genealogist's name, or '' if they are not marked. Unlike the source
 *  indicators above this one is about the person, not the kind of source, so
 *  callers put it last — after any ⛪/🪦/🎖 badge.
 *
 *  When a memorial page exists the candle is a link to it — the name beside it
 *  already goes to the contributor page, and this is the only place the
 *  memorial page is reachable from a table. Without one it stays an inert
 *  span carrying just the tooltip. Callers place it outside their own <a>, so
 *  this never nests anchors. */
export function deceasedIndicatorHtml(name, tooltip) {
  const text = deceasedTooltip(name, tooltip);
  if (!text) return '';
  const safe = escapeHtml(text);
  const url = safeExternalUrl(deceasedMemorialUrl(name));
  if (!url) {
    return ` <span class="deceased-indicator" title="${safe}" aria-label="${safe}">${DECEASED_INDICATOR}</span>`;
  }
  return ` <a href="${escapeHtml(url)}" target="_blank" rel="noopener" class="deceased-indicator" title="${safe}" aria-label="${safe}">${DECEASED_INDICATOR}</a>`;
}

// --- inline row icons for optional fields shown in result cells ---
const ALT_SURNAME_ICON = '🏷';
const BAPTISM_ICON     = '~';
const NOTES_ICON       = '🗒';

// Focusable with role=button so a tap or Enter opens the title in the
// lib/tap-tip.js popover. `badge` boxes a text glyph so it reads as an icon.
function _inlineIcon(glyph, label, value, badge = false) {
  const tooltip = label ? `${label}: ${value}` : String(value);
  const safe = escapeHtml(tooltip);
  const cls = badge ? 'row-icon row-icon-badge' : 'row-icon';
  return ` <span class="${cls}" tabindex="0" role="button" title="${safe}" aria-label="${safe}">${glyph}</span>`;
}

export function altSurnameIconHtml(altSurname, label) {
  if (!altSurname || !String(altSurname).trim()) return '';
  return _inlineIcon(ALT_SURNAME_ICON, label, altSurname);
}

export function baptismIconHtml(date, place, label) {
  const d = String(date || '').trim();
  const p = String(place || '').trim();
  if (!d && !p) return '';
  return _inlineIcon(BAPTISM_ICON, label, [d, p].filter(Boolean).join(', '), true);
}

export function notesIconHtml(notes, label) {
  if (!notes || !String(notes).trim()) return '';
  return _inlineIcon(NOTES_ICON, label, notes);
}

export function shortenUrlLabel(urlStr) {
  try {
    const u = new URL(urlStr);
    const domain = u.hostname.replace(/^www\./, '');
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length > 1) {
      return `${domain}/${parts[0]}/...`;
    }
    return `${domain}${u.pathname !== '/' ? u.pathname : ''}`;
  } catch (e) {
    return urlStr;
  }
}