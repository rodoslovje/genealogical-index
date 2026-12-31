// "Growth over time" section of a contributor's source panels: how often the
// data was updated and how much its persons / families / links grew each
// month. Fed by
// /api/contributors/{name}/history, i.e. the daily stats snapshots, which
// list only the days on which something changed.

import { t, tf, getCurrentLang } from '../i18n.js';
import { ensureChartJs } from '../lib/utils.js';
import { makeCollapsibleAccessible } from '../lib/a11y.js';

// Snapshot dates are calendar days; parsed as local midnight and formatted
// from the Date, never via toISOString (UTC), which would shift them a day.
const dayDate = (iso) => new Date(`${iso}T00:00:00`);
const fmtDay = (date) =>
  date.toLocaleDateString(getCurrentLang(), { day: 'numeric', month: 'numeric', year: 'numeric' });
export const fmtDate = (iso) => fmtDay(dayDate(iso));
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fmtNum = (n) => Number(n ?? 0).toLocaleString(getCurrentLang());
const strong = (html) => `<strong>${html}</strong>`;
/** A signed percentage of `ratio`; under 1 % with two decimals, so a
 *  change of +0.04 % does not read as 0 %. Growth of 1000 % or more (a
 *  source that started with a handful of records) reads as the factor it
 *  grew by, ×2645, since "+264.375 %" with a thousands separator reads like
 *  a decimal. */
export const fmtPct = (ratio) => {
  if (ratio >= 10) {
    return `×${Math.round(1 + ratio).toLocaleString(getCurrentLang(), { useGrouping: false })}`;
  }
  return new Intl.NumberFormat(getCurrentLang(), {
    style: 'percent', signDisplay: 'exceptZero',
    maximumFractionDigits: Math.abs(ratio) < 0.01 ? 2 : 1,
  }).format(ratio);
};

/** Placeholder a panel puts where the section goes. */
export const historySectionHtml = '<div class="contributor-history-section"></div>';

/** Fills the panel's history placeholder for one source (`rawName`, e.g.
 *  "Novak" or "Novak-matricula"). Leaves it empty when there is no history
 *  for that source, e.g. on a site that has not taken a snapshot yet. */
export async function mountHistory(panelEl, rawName, historyPromise) {
  const el = panelEl.querySelector('.contributor-history-section');
  if (!el) return;
  const history = await historyPromise;
  const series = history?.sources?.[rawName];
  if (!series?.length) return;

  const first = series[0];
  const last = series[series.length - 1];
  const updates = series.filter(p => p.updated);
  const sentences = [
    updates.length
      ? tf('history_updates', strong(fmtDate(first.date)), updates.length, strong(fmtDate(updates[updates.length - 1].date)))
      : tf('history_no_updates', strong(fmtDate(first.date))),
  ];
  if (last.persons !== first.persons) {
    const rel = first.persons ? ` (${fmtPct(last.persons / first.persons - 1)})` : '';
    sentences.push(tf('history_persons', strong(fmtNum(first.persons)), strong(fmtNum(last.persons) + rel)));
  }

  const canvasId = `history-chart-${rawName.replace(/[^\w-]/g, '_')}`;
  const showChart = series.length > 1 || (!!history.since && first.date > history.since);
  // Snapshots are only taken when something changes: hold the last values
  // up to today so the chart doesn't end at the last change.
  const today = todayIso();
  const points = last.date < today ? [...series, { ...last, date: today, updated: false }] : series;
  el.innerHTML = `<div class="section-bar section-bar--top">
      <h3 class="section-heading collapsible-header" style="margin: 0; padding: 0; border: none;">${t('section_history')}</h3>
    </div>
    <div class="contributor-history-content">
      <p>${sentences.join(' ')}</p>
      ${showChart ? `<div class="contributor-history-chart"><canvas id="${canvasId}"></canvas></div>` : ''}
    </div>`;

  const heading = el.querySelector('h3');
  const content = el.querySelector('.contributor-history-content');
  makeCollapsibleAccessible(heading);
  heading.addEventListener('click', () => {
    const collapsed = heading.classList.toggle('collapsed');
    content.style.display = collapsed ? 'none' : '';
  });

  // A source that arrived after the history began grew from nothing: its
  // first import is growth too. One there from the start has its first
  // snapshot as the baseline (what it already had is not this history's).
  const arrived = !!history.since && first.date > history.since;
  if (showChart) await drawChart(el.querySelector('canvas'), points, arrived);
}

/** The month (YYYY-MM) a snapshot date falls in. */
const monthOf = (iso) => iso.slice(0, 7);

/** Per calendar month from the history's first month to the last point's:
 *  how much each count grew in that month (its value at the month's end
 *  minus its value at the previous month's end, or at the history's start
 *  for the first month, or 0 when the source `arrived` during it), its
 *  value before the month, and how many updates arrived. `series` is in
 *  date order. */
function monthlyGrowth(series, fields, arrived) {
  const months = [];
  let [y, m] = monthOf(series[0].date).split('-').map(Number);
  const lastMonth = monthOf(series[series.length - 1].date);
  for (;;) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    months.push(key);
    if (key >= lastMonth) break;
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  let prev = arrived ? Object.fromEntries(fields.map(f => [f, 0])) : series[0];
  let i = 0;
  return months.map(key => {
    const before = prev;
    let updates = 0;
    while (i < series.length && monthOf(series[i].date) <= key) {
      // A contributor's point says whether its data changed that day; a
      // whole-index point (stats page) how many sources' data did.
      updates += series[i].updates ?? (series[i].updated || (arrived && i === 0) ? 1 : 0);
      prev = series[i];
      i += 1;
    }
    const growth = {};
    const start = {};
    for (const f of fields) {
      growth[f] = (prev[f] ?? 0) - (before[f] ?? 0);
      start[f] = before[f] ?? 0;
    }
    return { month: key, growth, start, updates };
  });
}

export async function drawChart(canvas, series, arrived) {
  try { await ensureChartJs(); } catch { return; }
  if (!window.Chart || !canvas) return;

  // Growth per month rather than the counts themselves: a large tree's
  // growth is invisible next to its size, and percentages from a small base
  // (links that only just started) dwarf everything else. Persons as bars,
  // families and links as points on the same axis; the tooltip adds the
  // growth relative to the month's start and the number of updates. A month
  // without a bar is a month without changes. Nothing added is drawn as
  // nothing (null), and left out of the tooltip.
  const fields = ['persons', 'families', 'links'];
  const months = monthlyGrowth(series, fields, arrived);
  const lang = getCurrentLang();
  const labels = months.map(mo =>
    new Date(`${mo.month}-01T00:00:00`).toLocaleDateString(lang, { month: 'short', year: 'numeric' }));
  const signed = new Intl.NumberFormat(lang, { signDisplay: 'exceptZero' });

  const points = (label, field, color, pointStyle) => ({
    type: 'line',
    label,
    field,
    data: months.map(mo => mo.growth[field] || null),
    showLine: false,
    pointStyle,
    pointRadius: 5,
    pointHoverRadius: 6,
    borderColor: color,
    backgroundColor: color,
    order: 0,
  });
  const datasets = [
    {
      type: 'bar',
      label: t('col_total_persons'),
      field: 'persons',
      data: months.map(mo => mo.growth.persons || null),
      backgroundColor: '#3498db',
      borderRadius: 2,
      maxBarThickness: 40,
      order: 1,
    },
    points(t('col_total_families'), 'families', '#2ecc71', 'circle'),
  ];
  if (series.some(p => p.links)) datasets.push(points(t('col_total_links'), 'links', '#9b59b6', 'rectRot'));

  new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          position: 'bottom',
          // In dataset order (persons first), not in drawing `order`.
          labels: { boxWidth: 12, usePointStyle: true, sort: (a, b) => a.datasetIndex - b.datasetIndex },
        },
        tooltip: {
          filter: (item) => item.raw != null,
          itemSort: (a, b) => a.datasetIndex - b.datasetIndex,
          callbacks: {
            label: (ctx) => {
              const mo = months[ctx.dataIndex];
              const f = ctx.dataset.field;
              const g = mo.growth[f];
              const rel = mo.start[f] ? ` (${fmtPct(g / mo.start[f])})` : '';
              return ` ${ctx.dataset.label}: ${signed.format(g)}${rel}`;
            },
            footer: (items) => {
              const mo = items.length ? months[items[0].dataIndex] : null;
              return mo?.updates ? tf('history_month_updates', mo.updates) : '';
            },
          },
        },
      },
      scales: {
        x: { grid: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { precision: 0, callback: (v) => signed.format(v) },
          grid: { color: (c) => (c.tick?.value === 0 ? '#999' : 'rgba(0, 0, 0, 0.08)') },
        },
      },
    },
  });
}
