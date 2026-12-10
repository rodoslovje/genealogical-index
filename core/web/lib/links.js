import { t, getCurrentLang } from '../i18n.js';

export function parseLinksList(links) {
  if (!links) return [];
  if (Array.isArray(links)) return links;
  try {
    const parsed = JSON.parse(links);
    return Array.isArray(parsed) ? parsed : [links];
  } catch(e) { return [links]; }
}

// Matricula URLs only differ by their UI-language segment (the first path
// component: /de/, /en/, /sl/, …) when the underlying record is the same —
// strip it for cross-contributor diffing.
const MATRICULA_LANG_RE = /^(https?:\/\/[^/]+)\/[a-z]{2}\//;
// The Arolsen Archives online archive has the same shape. Its pages exist in
// German and English only; any other language segment lands on its search page.
const AROLSEN_HOST = 'collections.arolsen-archives.org';
const AROLSEN_LANG_RE = /^https?:\/\/(collections\.arolsen-archives\.org)\/[a-z]{2}\//;
const AROLSEN_LANGS = ['de', 'en'];
export function diffKey(url) {
  if (url.includes('matricula-online.eu')) return url.replace(MATRICULA_LANG_RE, '$1/');
  // also the same record over http or with a trailing slash
  if (url.includes(AROLSEN_HOST)) return url.replace(AROLSEN_LANG_RE, 'https://$1/').replace(/\/$/, '');
  return url;
}

// The link as the reader should get it: in their language where the source has it.
function localisedHref(url) {
  const lang = getCurrentLang();
  if (url.includes('matricula-online.eu')) return url.replace(MATRICULA_LANG_RE, `$1/${lang}/`);
  if (url.includes(AROLSEN_HOST) && AROLSEN_LANGS.includes(lang)) {
    return url.replace(AROLSEN_LANG_RE, `https://$1/${lang}/`);
  }
  return url;
}

export function formatLinks(links, diffAgainst, markAdd = true) {
  const linksList = parseLinksList(links);
  if (!linksList.length) return '';

  const otherSet = diffAgainst !== undefined
    ? new Set(parseLinksList(diffAgainst).map(diffKey))
    : null;

  return linksList.map(url => {
    // Unrecognised domains are historical/archival sources of no particular
    // kind — never label them as Matricula.
    let icon = '📄';
    let titleText = t('icon_source');

    if (url.includes('matricula-online.eu')) {
      icon = '📜';
      titleText = t('icon_matricula');
    } else if (url.includes('familysearch.org')) {
      icon = '🌳';
      titleText = t('icon_familysearch');
    } else if (url.includes('geneanet.org') || url.includes('findagrave.com') || url.includes('billiongraves.com')) {
      icon = '🪦';
      titleText = t('icon_grave');
    } else if (url.includes('sistory.si/ww')) {
      icon = '🎖︎';
      titleText = t('icon_military');
    } else if (url.includes('sistory.si') && url.includes('popisi')) {
      icon = '📋';
      titleText = t('icon_census');
    } else if (url.includes('dlib.si')) {
      icon = '📰';
      titleText = t('icon_dlib');
    } else if (url.includes('slovenska-biografija.si')) {
      icon = '📖';
      titleText = t('icon_slovenska_biografija');
    } else if (url.includes(AROLSEN_HOST)) {
      // A name search is not a document: its results also list namesakes.
      const isSearch = url.includes('/search?');
      icon = isSearch ? '🔎' : '🗂';
      titleText = t(isSearch ? 'icon_arolsen_search' : 'icon_arolsen');
    }

    try {
      const domain = new URL(url).hostname.replace(/^www\./, '');
      titleText = `${titleText} - ${domain}`;
    } catch (e) {}

    const href = localisedHref(url);
    const anchor = `<a href="${href}" target="_blank" rel="noopener" title="${titleText}">${icon}</a>`;
    if (otherSet && !otherSet.has(diffKey(url)) && markAdd) {
      return `<span class="match-add match-add-link">${anchor}</span>`;
    }
    return anchor;
  }).join(' ');
}