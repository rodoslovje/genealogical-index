// "Growth over time" section of a contributor's source panels: how often the
// data was updated and how its persons / families / links (and, once match
// runs record them, persons with matches) grew. Fed by
// /api/contributors/{name}/history, i.e. the daily stats snapshots, which
// list only the days on which something changed.

import { t, tf, getCurrentLang } from '../i18n.js';
import { ensureChartJs } from '../lib/utils.js';

const DAY_MS = 86400000;

// Snapshot dates are calendar days; parsed as local midnight and formatted
// from the Date, never via toISOString (UTC), which would shift them a day.
const dayDate = (iso) => new Date(`${iso}T00:00:00`);
const fmtDay = (date) =>
  date.toLocaleDateString(getCurrentLang(), { day: 'numeric', month: 'numeric', year: 'numeric' });
const fmtDate = (iso) => fmtDay(dayDate(iso));
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fmtNum = (n) => Number(n ?? 0).toLocaleString(getCurrentLang());
const strong = (html) => `<strong>${html}</strong>`;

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
    sentences.push(tf('history_persons', strong(fmtNum(first.persons)), strong(fmtNum(last.persons))));
  }

  const canvasId = `history-chart-${rawName.replace(/[^\w-]/g, '_')}`;
  const showChart = series.length > 1;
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
  heading.addEventListener('click', () => {
    const collapsed = heading.classList.toggle('collapsed');
    content.style.display = collapsed ? 'none' : '';
  });

  if (showChart) await drawChart(el.querySelector('canvas'), points);
}

async function drawChart(canvas, series) {
  try { await ensureChartJs(); } catch { return; }
  if (!window.Chart || !canvas) return;

  const x = (p) => dayDate(p.date).getTime();
  const radius = series.map(p => (p.updated ? 3 : 0));
  const dataset = (label, field, color) => ({
    label,
    data: series.map(p => ({ x: x(p), y: p[field] })),
    borderColor: color,
    backgroundColor: color,
    borderWidth: 2,
    // A value holds until the next snapshot that changed it.
    stepped: 'after',
    pointRadius: radius,
    pointHoverRadius: 4,
  });
  const datasets = [
    dataset(t('col_total_persons'), 'persons', '#3498db'),
    dataset(t('col_total_families'), 'families', '#2ecc71'),
  ];
  if (series.some(p => p.links)) datasets.push(dataset(t('col_total_links'), 'links', '#9b59b6'));
  // Match counts are recorded from the first match run after snapshots
  // began: a lone point would be a legend entry with no line.
  if (series.filter(p => p.matched_persons != null).length > 1) {
    datasets.push(dataset(t('history_matched_persons'), 'matched_persons', '#e67e22'));
  }

  const fmtTick = (ms) => fmtDay(new Date(ms));
  const span = x(series[series.length - 1]) - x(series[0]);

  new Chart(canvas.getContext('2d'), {
    type: 'line',
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      parsing: false,
      interaction: { mode: 'nearest', axis: 'x', intersect: false },
      plugins: {
        legend: { display: true, position: 'bottom', labels: { boxWidth: 12 } },
        tooltip: {
          callbacks: {
            title: (items) => (items.length ? fmtTick(items[0].parsed.x) : ''),
            label: (ctx) => ` ${ctx.dataset.label}: ${fmtNum(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        x: {
          type: 'linear',
          // Pad a short history so its points don't sit on the chart's edges.
          min: x(series[0]) - Math.max(span * 0.02, DAY_MS),
          max: x(series[series.length - 1]) + Math.max(span * 0.02, DAY_MS),
          ticks: { maxTicksLimit: 6, callback: fmtTick },
          grid: { display: false },
        },
        // Not from zero: a tree's growth is small next to its size and would
        // read as a flat line. Clicking a legend entry hides a series.
        y: { beginAtZero: false, ticks: { precision: 0, callback: fmtNum } },
      },
    },
  });
}
