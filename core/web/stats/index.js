// Statistics page (?t=stats): the index's totals, record charts and top
// surnames (moved here from the Sources page), how the index grew since the statistics
// history began, and the year in review (?t=stats&y=2026), which only
// exists once that year is over (the API lists it in `review_years`).
//
// Fed by /api/stats/overview and /api/stats/year/{year}, both built from
// the daily stats snapshots (crud.get_stats_overview / get_stats_year).

import { t, tf, getCurrentLang } from '../i18n.js';
import siteConfig from '@site-config';
import { API_BASE_URL } from '../config.js';
import { toUnicodeHref, currentParams } from '../lib/url.js';
import {
  ensureChartJs, escapeHtml,
  matriculaIndicatorHtml, geneanetIndicatorHtml, militaryIndicatorHtml, deceasedIndicatorHtml,
} from '../lib/utils.js';
import { ensureData, ensureTimelineData, expandContributorNames } from '../contributors/data.js';
import { loadSurnameCloud } from '../contributors/cloud.js';
import { renderChart, renderTimelineChart } from '../contributors/charts.js';
import { renderTotalsBar } from '../contributors.js';
import { fmtDate, fmtPct, drawChart } from '../contributors/history.js';

const TOP_N = 10;
// The relative-growth list leaves out trees smaller than this at the start,
// where a few added persons would read as hundreds of percent.
const RELATIVE_MIN_PERSONS = 1000;
const KIND_ORDER = ['tree', 'matricula', 'geneanet', 'military'];
const KIND_LABEL = {
  tree: 'source_tree',
  matricula: 'icon_matricula_index',
  geneanet: 'icon_geneanet_index',
  military: 'icon_military_index',
};

const fmtNum = (n) => Number(n ?? 0).toLocaleString(getCurrentLang());
/** A count for a plural block in tf(): chosen by its size, shown formatted. */
const count = (n) => ({ n: Math.abs(n ?? 0), html: fmtNum(n) });
const signed = (n) => new Intl.NumberFormat(getCurrentLang(), { signDisplay: 'exceptZero' }).format(n ?? 0);

let overviewPromise = null;
const yearPromises = new Map();

function fetchJson(path) {
  return fetch(`${API_BASE_URL}${path}`).then(r => (r.ok ? r.json() : null)).catch(() => null);
}
// A failed fetch (null) is dropped from the cache, so the next visit retries.
const fetchOverview = () => (overviewPromise ??= fetchJson('/api/stats/overview')
  .then(data => { if (data === null) overviewPromise = null; return data; }));
/** `preview` (?preview=1, not linked anywhere) shows a year that is not
 *  over yet, up to its latest snapshot. */
function fetchYear(year, preview) {
  const key = `${year}${preview ? 'p' : ''}`;
  if (!yearPromises.has(key)) {
    yearPromises.set(key, fetchJson(`/api/stats/year/${year}${preview ? '?preview=1' : ''}`)
      .then(data => { if (data === null) yearPromises.delete(key); return data; }));
  }
  return yearPromises.get(key);
}

/** Change of one count between the review's two ends (0 for a source that
 *  arrived: then `start` is null and everything it holds is growth). */
const growthOf = (c, field) => (c.end?.[field] ?? 0) - (c.start?.[field] ?? 0);

function sourceNameHtml(raw, base) {
  const href = toUnicodeHref({ t: 'contributors', c: base });
  return `<a href="${href}" data-spa-nav>${escapeHtml(base)}</a>`
    + matriculaIndicatorHtml(raw, t('icon_matricula_index'))
    + geneanetIndicatorHtml(raw, t('icon_geneanet_index'))
    + militaryIndicatorHtml(raw, t('icon_military_index'))
    + deceasedIndicatorHtml(base);
}

/** Headline numbers of a review: what was added, how many sources arrived,
 *  how many new versions of the data came in and from how many sources. */
function summarize(review) {
  const live = review.contributors.filter(c => c.end);
  const sum = (field) => live.reduce((s, c) => s + growthOf(c, field), 0);
  return {
    persons: sum('persons'),
    families: sum('families'),
    links: sum('links'),
    newSources: live.filter(c => c.arrived).length,
    newTrees: live.filter(c => c.arrived && c.kind === 'tree').length,
    updates: live.reduce((s, c) => s + c.updates, 0),
    updatedSources: live.filter(c => c.updates > 0).length,
  };
}

function tilesHtml(review) {
  const s = summarize(review);
  const tile = (value, labelKey) =>
    `<div class="stats-tile"><div class="stats-tile-value">${value}</div><div class="stats-tile-label">${t(labelKey)}</div></div>`;
  return `<div class="stats-tiles">
    ${tile(signed(s.persons), 'stats_added_persons')}
    ${tile(signed(s.families), 'stats_added_families')}
    ${tile(signed(s.links), 'stats_added_links')}
    ${tile(fmtNum(s.newSources), 'stats_new_sources')}
    ${tile(fmtNum(s.updates), 'stats_updates')}
    ${tile(fmtNum(s.updatedSources), 'stats_updated_sources')}
  </div>`;
}

/** `shown`: rows past it stay hidden (`.stats-extra-row`) until the
 *  "show all" button under the table is pressed (see mountReview). */
function tableHtml(headers, rows, shown = Infinity) {
  if (!rows.length) return `<p class="stats-empty">${t('stats_nothing')}</p>`;
  const th = headers.map(([label, cls, tip]) =>
    `<th class="${cls || ''}"${tip ? ` title="${escapeHtml(tip)}"` : ''}>${label}</th>`).join('');
  const body = rows.map((cells, i) =>
    `<tr${i >= shown ? ' class="stats-extra-row"' : ''}>${cells.map(([html, cls]) => `<td class="${cls || ''}">${html}</td>`).join('')}</tr>`).join('');
  return `<div class="table-responsive stats-table"><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/** Growth in persons as two cells: the number and the percentage of the
 *  size at the start. A source that arrived during the period counts from
 *  its first version, so its updates show and not its whole size. */
const ownGrowth = (c) => (c.end?.persons ?? 0) - ((c.start ?? c.first)?.persons ?? 0);
function growthCells(c) {
  const base = (c.start ?? c.first)?.persons;
  const g = ownGrowth(c);
  return [[signed(g), 'col-right'], [base ? fmtPct(g / base) : '–', 'col-right stats-muted']];
}
const GROWTH_HEADERS = () => [[t('stats_col_growth'), 'col-right'], ['%', 'col-right']];

/** Links to the original records (Matricula, FamilySearch, …), the part of
 *  a tree others can check. Trees only: an index carries one generated link
 *  per record. `added` ranks by links added in the period, a tree that
 *  arrived counting all of its links (marked new); otherwise by links at the
 *  end, with links per person so that careful smaller trees show. */
function topLinksHtml(review, added) {
  const trees = review.contributors.filter(c => c.kind === 'tree' && c.end?.links);
  const perPerson = (c) => (c.end.persons ? c.end.links / c.end.persons : 0);
  const fmtRatio = (r) => r.toLocaleString(getCurrentLang(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (added) {
    const list = trees.filter(c => growthOf(c, 'links') > 0)
      .sort((a, b) => growthOf(b, 'links') - growthOf(a, 'links'));
    return tableHtml(
      [['#', 'col-right'], [t('col_contributor')], [t('col_total_links'), 'col-right'], [t('stats_col_growth'), 'col-right'], ['%', 'col-right']],
      list.slice(0, TOP_N).map((c, i) => [
        [i + 1, 'col-right'],
        [sourceNameHtml(c.contributor, c.base)],
        [fmtNum(c.end.links), 'col-right'],
        [signed(growthOf(c, 'links')), 'col-right'],
        [c.start?.links ? fmtPct(growthOf(c, 'links') / c.start.links) : (c.start ? t('stats_first_links') : t('stats_new_label')), 'col-right stats-muted'],
      ]),
    );
  }
  const list = [...trees].sort((a, b) => b.end.links - a.end.links);
  return tableHtml(
    [['#', 'col-right'], [t('col_contributor')], [t('col_total_links'), 'col-right'],
     [t('stats_col_links_per_person'), 'col-right stats-has-tip', t('stats_col_links_per_person_tip')]],
    list.slice(0, TOP_N).map((c, i) => [
      [i + 1, 'col-right'],
      [sourceNameHtml(c.contributor, c.base)],
      [fmtNum(c.end.links), 'col-right'],
      [fmtRatio(perPerson(c)), 'col-right'],
    ]),
  );
}

/** Trees that grew most in persons; `relative` ranks by growth against their
 *  size at the start instead, among trees that were big enough then. */
function topGrowthHtml(review, relative) {
  // Trees that were already there at the start: a new tree's whole size is
  // not growth, it is listed under "New in the index".
  let trees = review.contributors.filter(c => c.kind === 'tree' && c.start && c.end && growthOf(c, 'persons') > 0);
  if (relative) {
    trees = trees.filter(c => (c.start?.persons ?? 0) >= RELATIVE_MIN_PERSONS);
    trees.sort((a, b) => growthOf(b, 'persons') / b.start.persons - growthOf(a, 'persons') / a.start.persons);
  } else {
    trees.sort((a, b) => growthOf(b, 'persons') - growthOf(a, 'persons'));
  }
  return tableHtml(
    [['#', 'col-right'], [t('col_contributor')], [t('col_total_persons'), 'col-right'], ...GROWTH_HEADERS()],
    trees.slice(0, TOP_N).map((c, i) => [
      [i + 1, 'col-right'],
      [sourceNameHtml(c.contributor, c.base)],
      [fmtNum(c.end.persons), 'col-right'],
      ...growthCells(c),
    ]),
  );
}

function topUpdatesHtml(review) {
  const list = review.contributors.filter(c => c.kind === 'tree' && c.end && c.updates > 0)
    .sort((a, b) => b.updates - a.updates || ownGrowth(b) - ownGrowth(a));
  return tableHtml(
    [['#', 'col-right'], [t('col_contributor')], [t('stats_col_updates'), 'col-right'], ...GROWTH_HEADERS()],
    list.slice(0, TOP_N).map((c, i) => [
      [i + 1, 'col-right'],
      [sourceNameHtml(c.contributor, c.base)],
      [fmtNum(c.updates), 'col-right'],
      ...growthCells(c),
    ]),
  );
}

/** New trees, newest first: the first few rows, the rest behind a "show
 *  all" (the new indexes are counted in newIndexesHtml). */
function newSourcesHtml(review) {
  const added = review.contributors.filter(c => c.arrived && c.end);
  const trees = added.filter(c => c.kind === 'tree')
    .sort((a, b) => b.arrived.localeCompare(a.arrived) || a.base.localeCompare(b.base));
  const headers = [[t('col_contributor')], [t('stats_col_arrived'), 'col-right'],
    [t('col_total_persons'), 'col-right'], [t('col_total_families'), 'col-right']];
  const row = c => [
    [sourceNameHtml(c.contributor, c.base)],
    [fmtDate(c.arrived), 'col-right'],
    [fmtNum(c.end.persons), 'col-right'],
    [fmtNum(c.end.families), 'col-right'],
  ];
  let html = tableHtml(headers, trees.map(row), TOP_N);
  if (trees.length > TOP_N) {
    html += `<button type="button" class="stats-more" data-more="${escapeHtml(tf('stats_show_all', trees.length))}"`
      + ` data-less="${escapeHtml(t('stats_show_less'))}">${tf('stats_show_all', trees.length)}</button>`;
  }
  return html;
}

/** The indexes (parishes, cemeteries, military lists) that arrived in the
 *  review, which come by the dozen, as counts per type. */
function newIndexesHtml(review) {
  const added = review.contributors.filter(c => c.arrived && c.end);
  const indexes = KIND_ORDER.filter(k => k !== 'tree')
    .map(k => [k, added.filter(c => c.kind === k).length])
    .filter(([, n]) => n)
    .map(([k, n]) => `${t(KIND_LABEL[k])}: <strong>${fmtNum(n)}</strong>`);
  return indexes.length ? `<p>${t('stats_new_indexes')} ${indexes.join(' · ')}</p>` : '';
}

/** The index by type of source at the review's end, with each type's growth
 *  in persons and the share of its persons also found in another source. */
function byKindHtml(review, growthLabel = t('stats_col_growth')) {
  const { start, end } = review.totals;
  const kinds = KIND_ORDER.filter(k => end[k]);
  return tableHtml(
    [[''], [t('stats_col_sources'), 'col-right'], [t('col_total_persons'), 'col-right'],
     [t('col_total_families'), 'col-right'], [t('col_total_links'), 'col-right'],
     [growthLabel, 'col-right'], [t('stats_col_matched'), 'col-right stats-has-tip', t('stats_col_matched_tip')]],
    kinds.map(k => {
      const e = end[k];
      const g = e.persons - (start[k]?.persons ?? 0);
      const matched = e.matched_persons != null && e.persons
        ? new Intl.NumberFormat(getCurrentLang(), { style: 'percent', maximumFractionDigits: 1 })
          .format(e.matched_persons / e.persons)
        : '–';
      return [
        [t(KIND_LABEL[k])], [fmtNum(e.sources), 'col-right'], [fmtNum(e.persons), 'col-right'],
        [fmtNum(e.families), 'col-right'], [fmtNum(e.links), 'col-right'],
        [signed(g), 'col-right'], [matched, 'col-right'],
      ];
    }),
  );
}

const section = (titleHtml, bodyHtml) =>
  `<section class="stats-section"><h3>${titleHtml}</h3>${bodyHtml}</section>`;

/** Everything a review shows below its heading. */
function reviewHtml(review) {
  return [
    tilesHtml(review),
    `<div class="stats-growth-chart"><canvas></canvas></div>`,
    `<h3 class="stats-period">${t('stats_links_title')}</h3>
    <p class="stats-muted">${t('stats_links_intro')}</p>
    <div class="stats-grid">
      ${section(t('stats_top_links'), topLinksHtml(review, false))}
      ${section(t('stats_top_links_added'), topLinksHtml(review, true))}
    </div>
    <h3 class="stats-period">${t('stats_trees_title')}</h3>`,
    `<div class="stats-grid">
      ${section(t('stats_top_growth'), topGrowthHtml(review, false))}
      ${section(tf('stats_top_relative', fmtNum(RELATIVE_MIN_PERSONS)), topGrowthHtml(review, true))}
      ${section(t('stats_top_updates'), topUpdatesHtml(review))}
      ${section(t('stats_new_in_index'), newSourcesHtml(review))}
    </div>`,
  ].join('');
}

function mountReview(root, review) {
  root.querySelectorAll('.stats-more').forEach(btn => btn.addEventListener('click', () => {
    const table = btn.previousElementSibling;
    const open = table.classList.toggle('stats-show-extra');
    btn.textContent = open ? btn.dataset.less : btn.dataset.more;
  }));
  const canvas = root.querySelector('.stats-growth-chart canvas');
  if (canvas && review.daily.length > 1) drawChart(canvas, review.daily, false);
  else root.querySelector('.stats-growth-chart')?.remove();
}

/** "Detailed statistics for the Matricula index and the cemeteries are also
 *  available": links to the two index pages, under "By type of source". */
function renderIndexLinks() {
  const el = document.getElementById('matricula-stats-link');
  if (!el) return;
  // Both special sources gated (e.g. the Croatian site): the sentence names
  // both, so hide the whole line rather than break its grammar.
  const gated = siteConfig.gatedFeatures?.includes('matricula')
    && siteConfig.gatedFeatures?.includes('geneanet');
  if (gated) {
    el.style.display = 'none';
    return;
  }
  const link = (tab, key) => `<a href="${toUnicodeHref({ t: tab })}" data-spa-nav>${t(key)}</a>`;
  el.innerHTML = t('contributors_index_links_intro')
    .replace('{0}', link('matricula', 'matricula_page_title'))
    .replace('{1}', link('geneanet', 'geneanet_page_title'));
  el.style.display = '';
}

async function renderOverview(container) {
  const charts = document.getElementById('charts-container');
  const totals = document.getElementById('totals-bar');
  if (charts) charts.style.display = 'grid';
  if (totals) totals.style.display = '';
  document.getElementById('stats-heading')?.style.removeProperty('display');
  document.getElementById('surname-cloud-section')?.style.removeProperty('display');
  renderIndexLinks();
  renderTotalsBar();
  // The records charts come first, from the Sources page's cached data.
  Promise.all([ensureData(), ensureTimelineData(), ensureChartJs().catch(() => {})])
    .then(([data, timeline]) => {
      renderChart(data);
      renderTimelineChart(timeline);
      loadSurnameCloud(expandContributorNames(data), 'surname-cloud');
    })
    .catch(() => {});

  container.innerHTML = `<p class="loading">${t('loading')}</p>`;
  const [overview] = await Promise.all([fetchOverview(), ensureData().catch(() => null)]);
  const byKind = document.getElementById('stats-by-kind');
  if (!overview?.since) {
    container.innerHTML = '';
    if (byKind) byKind.innerHTML = '';
    return;
  }
  const { history, current } = overview;
  // The index by type of source, right under the totals; its growth column
  // counts from the start of the history.
  if (byKind) {
    byKind.innerHTML = section(t('stats_by_kind'), byKindHtml(history, tf('stats_period_since', fmtDate(history.start))));
    byKind.style.removeProperty('display');
  }
  const yearLinks = (overview.review_years || []).map(y =>
    `<a class="stats-review-link" href="${toUnicodeHref({ t: 'stats', y })}" data-spa-nav>${tf('stats_review_title', String(y))} →</a>`).join('');
  // A history of one snapshot (a site that has just started collecting)
  // has no growth to show yet: leave the section out rather than show zeros.
  if (history.daily.length < 2) {
    container.innerHTML = yearLinks ? `<div class="stats-review-links">${yearLinks}</div>` : '';
    return;
  }
  const h = summarize(history);
  container.innerHTML = `
    ${yearLinks ? `<div class="stats-review-links">${yearLinks}</div>` : ''}
    <h2 class="section-heading">${t('stats_growth_title')}</h2>
    <p>${tf('stats_growth_since', fmtDate(overview.since), count(h.persons), count(h.families), count(h.links))}</p>
    ${newIndexesHtml(history)}
    <h3 class="stats-period">${tf('stats_period_year', String(current.year))}</h3>
    ${current.partial ? `<p class="stats-muted">${tf('stats_review_partial', fmtDate(current.start))}</p>` : ''}
    ${reviewHtml(current)}`;
  mountReview(container, current);
}

async function renderYear(container, year) {
  for (const id of ['charts-container', 'totals-bar', 'stats-heading', 'surname-cloud-section', 'matricula-stats-link', 'stats-by-kind']) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
  container.innerHTML = `<p class="loading">${t('loading')}</p>`;
  const [review] = await Promise.all([fetchYear(year, currentParams().has('preview')), ensureData().catch(() => null)]);
  const back = `<p><a href="${toUnicodeHref({ t: 'stats' })}" data-spa-nav>← ${t('section_statistics')}</a></p>`;
  if (!review) {
    container.innerHTML = `${back}<p>${t('stats_no_review')}</p>`;
    return;
  }
  document.title = `${tf('stats_review_title', String(year))} – ${t('site_title')}`;
  const end = review.totals.end;
  const all = Object.values(end).reduce((a, k) => ({
    persons: a.persons + k.persons, families: a.families + k.families, sources: a.sources + k.sources,
  }), { persons: 0, families: 0, sources: 0 });
  const memoriam = review.in_memoriam.length
    ? section(`🕯 ${t('memorial_title')}`, `<ul class="stats-memoriam">${review.in_memoriam.map(m =>
      `<li>${sourceNameHtml(m.contributor, m.contributor)}${m.full_name ? ` – ${escapeHtml(m.full_name)}` : ''}</li>`).join('')}</ul>`)
    : '';
  container.innerHTML = `
    ${back}
    <h2 class="section-heading">${tf('stats_review_title', String(year))}</h2>
    <p class="stats-lead">${tf('stats_year_end', String(year), count(all.persons), count(all.families), count(all.sources))}</p>
    ${newIndexesHtml(review)}
    ${review.partial ? `<p class="stats-muted">${tf('stats_review_partial', fmtDate(review.start))}</p>` : ''}
    ${section(t('stats_by_kind'), byKindHtml(review))}
    ${reviewHtml(review)}
    ${memoriam}`;
  mountReview(container, review);
}

/** Render the statistics page for the current URL (?t=stats[&y=YEAR]). */
export async function renderStatsPage() {
  const container = document.getElementById('stats-content');
  if (!container) return;
  const year = Number(currentParams().get('y')) || null;
  window.scrollTo(0, 0);
  if (year) await renderYear(container, year);
  else {
    document.title = `${t('section_statistics')} – ${t('site_title')}`;
    await renderOverview(container);
  }
}

/** Re-render after a language change if the page is showing. */
export function refreshStatsIfVisible() {
  if (document.getElementById('tab-stats')?.classList.contains('active')) renderStatsPage();
}
