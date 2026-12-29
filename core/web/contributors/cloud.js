import { t, tf } from '../i18n.js';
import { API_BASE_URL } from '../config.js';
import { exportToCSV } from '../table.js';
import { toUnicodeSearch } from '../lib/url.js';
import { escapeHtml, downloadBlob, formatExportFilename } from '../lib/utils.js';
import { IMAGE_ICON, createExportButton } from '../lib/icons.js';
import { getCachedData } from './data.js';
import { showTapTip } from '../lib/tap-tip.js';
import { makeCollapsibleAccessible } from '../lib/a11y.js';

// Touch screens never show a title tooltip, so the record count of a surname
// ("27,246 records") was out of reach there. A tap runs the search as before;
// pressing and holding a word shows its count in the tap popover instead.
const LONG_PRESS_MS = 500;
function wireLongPressCounts(cloud) {
  // Delegated on the cloud element, which survives a reload of its words:
  // wire it once, not once per load.
  if (cloud._longPressWired) return;
  cloud._longPressWired = true;
  let timer = null;
  const cancel = () => { clearTimeout(timer); timer = null; };
  cloud.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.cloud-word');
    if (!el || e.pointerType === 'mouse') return;
    el._longPressed = false;  // a press whose release sent no click
    cancel();
    timer = setTimeout(() => {
      timer = null;
      el._longPressed = true;
      showTapTip(el);
    }, LONG_PRESS_MS);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'scroll']) {
    cloud.addEventListener(type, cancel, { passive: true });
  }
  // A finger that moves is scrolling, not pressing.
  cloud.addEventListener('pointermove', (e) => {
    if (timer && (Math.abs(e.movementX) > 4 || Math.abs(e.movementY) > 4)) cancel();
  });
  // No system callout / text selection / context menu on the held word.
  cloud.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.cloud-word')) e.preventDefault();
  });
}

// One abort controller per target so re-renders cancel stale fetches.
const cloudAbortControllers = {};

function downloadCloudAsSVG(cloudEl, filename, list = []) {
  // When the section is collapsed, cloudEl (or an ancestor) has inline
  // display:none and getBoundingClientRect returns zeros. Walk up to the
  // section and clear any inline display:none for the measurement, then
  // restore. Synchronous, so the browser never paints the intermediate
  // state — no visible flash.
  const section = cloudEl.closest('.surname-cloud-section, #surname-cloud-section');
  const stop = section ? section.parentElement : null;
  const hidden = [];
  for (let el = cloudEl; el && el !== stop; el = el.parentElement) {
    if (el.style.display === 'none') {
      hidden.push([el, el.style.display]);
      el.style.display = '';
    }
  }

  try {
    const rect = cloudEl.getBoundingClientRect();
    const paddingBottom = 20;
    const svgHeight = rect.height + paddingBottom;
    const words = cloudEl.querySelectorAll('.cloud-word');
    let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${rect.width}" height="${svgHeight}" viewBox="0 0 ${rect.width} ${svgHeight}">`;

    let bgColor = window.getComputedStyle(document.body).backgroundColor;
    if (!bgColor || bgColor === 'rgba(0, 0, 0, 0)' || bgColor === 'transparent') {
      bgColor = 'white';
    }
    svgContent += `<rect width="100%" height="100%" fill="${bgColor}"/>`;

    words.forEach(w => {
      const wRect = w.getBoundingClientRect();
      const computed = window.getComputedStyle(w);
      const x = wRect.left - rect.left;
      const y = (wRect.top - rect.top) + (parseFloat(computed.fontSize) * 0.15); // Slight bump to align baseline
      const text = escapeHtml(w.textContent);
      const fontFamily = computed.fontFamily.replace(/"/g, "'");
      svgContent += `<text x="${x}" y="${y}" font-family="${fontFamily}" font-size="${computed.fontSize}" font-weight="${computed.fontWeight}" fill="${computed.color}" opacity="${computed.opacity}" dominant-baseline="hanging">${text}</text>`;
    });

    // Decide what "filtered" means: list has values AND is a proper subset
    // of the cached contributor data. Empty list or full list = main view.
    const cached = getCachedData();
    const totalCount = cached ? cached.length : 0;
    const isFiltered = list.length > 0 && (totalCount === 0 || list.length < totalCount);

    const pageOrigin = window.location.origin + window.location.pathname;
    const sourceUrl = window.location.origin + window.location.pathname
      + (window.location.search ? '?' + toUnicodeSearch(new URLSearchParams(window.location.search)) : '');
    const siteTitle = t('site_title');
    const linkAttrs = 'fill="#4a6fa5" text-decoration="underline"';
    const footerFont = 'font-family="system-ui, -apple-system, sans-serif" font-size="10px" fill="#777"';

    // Left title: heading text (so Matricula context keeps its variant)
    // plus appended genealogist list when the cloud is a proper subset.
    // Whole title is a single link back to the source page that produced
    // the export.
    const heading = section ? section.querySelector('h3, .section-heading') : null;
    const titleBase = (heading && heading.textContent.trim()) || t('section_surnames');
    const labelKey = list.length === 1 ? 'genealogist' : 'back_to_genealogists';
    const titleText = isFiltered ? `${titleBase} - ${t(labelKey)} ${list.join(', ')}` : titleBase;
    svgContent += `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener"><text x="5" y="${svgHeight - 5}" ${footerFont} font-weight="bold" text-anchor="start"><tspan ${linkAttrs}>${escapeHtml(titleText)}</tspan></text></a>`;

    // Right footer: "Source: <site_title>" linked to the page homepage.
    // The genealogist names live in the left title now, so no duplication.
    const footer = `${escapeHtml(t('tree_source'))}: <a href="${escapeHtml(pageOrigin)}" target="_blank" rel="noopener"><tspan ${linkAttrs}>${escapeHtml(siteTitle)}</tspan></a>`;
    svgContent += `<text x="${rect.width - 5}" y="${svgHeight - 5}" ${footerFont} text-anchor="end">${footer}</text>`;
    svgContent += `</svg>`;

    downloadBlob(new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8;' }), filename);
  } finally {
    hidden.forEach(([el, val]) => { el.style.display = val; });
  }
}

function buildSelectOptions(contributorData) {
  const sorted = [...contributorData].sort((a, b) => a.contributor_ID.localeCompare(b.contributor_ID));
  return `<option value="">${t('chart_surnames_all')}</option>` +
    `<option disabled>──────────────</option>` +
    sorted.map(d => {
      const safeId = escapeHtml(d.contributor_ID);
      return `<option value="${safeId}">${safeId}</option>`;
    }).join('');
}

/** Populates the surname-cloud genealogist <select>. Idempotent. */
export function populateSurnameSelect(contributorData) {
  const select = document.getElementById('surname-cloud-select');
  if (!select) return;
  if (select.dataset.bound) {
    select.innerHTML = buildSelectOptions(contributorData);
    return;
  }
  select.innerHTML = buildSelectOptions(contributorData);
  select.addEventListener('change', () => loadSurnameCloud(select.value, 'surname-cloud'));
  select.dataset.bound = '1';
}

/**
 * Loads top surnames from the API and renders them as a clickable word cloud.
 * @param {string|string[]} contributors Empty/array → all data; single value → filter.
 * @param {string} targetId             DOM id of the cloud container.
 * @param {{ hideSectionIfEmpty?: boolean }} [options]
 * @returns {Promise<number>} number of surnames rendered (0 if empty/aborted)
 */
export async function loadSurnameCloud(contributors, targetId = 'surname-cloud', options = {}) {
  const cloud = document.getElementById(targetId);
  if (!cloud) return 0;

  cloud.innerHTML = `<span class="cloud-placeholder">${t('chart_surnames_loading')}</span>`;

  if (cloudAbortControllers[targetId]) cloudAbortControllers[targetId].abort();
  cloudAbortControllers[targetId] = new AbortController();

  try {
    const list = Array.isArray(contributors) ? contributors : (contributors ? [contributors] : []);
    const qs = list.length ? `contributors=${list.map(encodeURIComponent).join(',')}&` : '';
    const url = `${API_BASE_URL}/api/stats/top_surnames?${qs}limit=80`;
    const res = await fetch(url, { signal: cloudAbortControllers[targetId].signal });
    const data = await res.json();

    if (!data.length) {
      if (options.hideSectionIfEmpty) {
        const section = cloud.closest('.surname-cloud-section, #surname-cloud-section');
        if (section) section.style.display = 'none';
      } else {
        cloud.innerHTML = `<span class="cloud-placeholder">${t('no_results')}</span>`;
      }
      return 0;
    }

    const maxCount = Math.max(...data.map(d => d.count));
    const minCount = Math.min(...data.map(d => d.count));
    data.sort((a, b) => a.surname.localeCompare(b.surname, 'sl'));
    const range = maxCount - minCount || 1;

    // When the cloud is built from a proper subset of contributors (filtered
    // list or single-contributor view), forward that subset to the search.
    const cached = getCachedData();
    const totalCount = cached ? cached.length : 0;
    const isFiltered = list.length > 0 && (totalCount === 0 || list.length < totalCount);
    const contribParam = isFiltered ? list.join(',') : '';

    cloud.innerHTML = data.map(({ surname, count }) => {
      const ratio = (count - minCount) / range;
      const size = (0.75 + ratio * 1.75).toFixed(2);
      const opacity = (0.55 + ratio * 0.45).toFixed(2);
      const safeSurname = escapeHtml(surname);
      const safeContrib = escapeHtml(contribParam);
      const safeTitle = escapeHtml(tf('cloud_records', count));
      return `<span class="cloud-word" style="font-size:${size}rem;opacity:${opacity}" title="${safeTitle}" data-surname="${safeSurname}" data-contributor="${safeContrib}">${safeSurname}</span>`;
    }).join('');

    cloud.querySelectorAll('.cloud-word').forEach(el => {
      el.addEventListener('click', (e) => {
        // A long press just showed the count: this is its release, not a tap.
        if (el._longPressed) { el._longPressed = false; e.preventDefault(); return; }
        const sn = el.dataset.surname;
        const contrib = el.dataset.contributor;
        const urlParams = { t: 'general', sn, ex: '1' };
        if (contrib) urlParams.c = contrib;
        window.open('?' + toUnicodeSearch(urlParams), '_blank');
      });
    });

    wireLongPressCounts(cloud);
    decorateCloudHeader(cloud, data, list);
    return data.length;
  } catch (err) {
    if (err.name !== 'AbortError') {
      cloud.innerHTML = `<span class="cloud-placeholder">${t('search_failed')}</span>`;
    }
    return 0;
  }
}

// Builds (or refreshes) the header bar with collapse toggle, select, and
// CSV/SVG export buttons. Called after each successful cloud render.
function decorateCloudHeader(cloud, data, list) {
  const section = cloud.closest('#surname-cloud-section, .surname-cloud-section');
  if (!section) return;

  let headerDiv = section.querySelector('.surname-cloud-header');
  if (!headerDiv) {
    let heading = section.querySelector('h3, .section-heading');
    if (!heading) {
      heading = document.createElement('h3');
      heading.className = 'section-heading';
      heading.textContent = t('section_surnames');
      section.insertBefore(heading, section.firstChild);
    }
    heading.dataset.i18n = 'section_surnames';
    heading.style.margin = '0';
    heading.style.padding = '0';
    heading.style.border = 'none';

    if (heading.parentElement && heading.parentElement.tagName === 'DIV' && heading.parentElement !== section) {
      headerDiv = heading.parentElement;
      headerDiv.classList.add('surname-cloud-header');
    } else {
      headerDiv = document.createElement('div');
      headerDiv.className = 'surname-cloud-header';
      heading.parentNode.insertBefore(headerDiv, heading);
      headerDiv.appendChild(heading);
    }
  }

  const heading = headerDiv.querySelector('h3, .section-heading');

  headerDiv.style.display = 'flex';
  headerDiv.style.justifyContent = 'space-between';
  headerDiv.style.alignItems = 'flex-end';
  headerDiv.style.borderBottom = '1px solid var(--border)';
  headerDiv.style.paddingBottom = '5px';
  headerDiv.style.marginBottom = '10px';

  if (heading && !heading.classList.contains('collapsible-header')) {
    heading.classList.add('collapsible-header');
    makeCollapsibleAccessible(heading);
    heading.addEventListener('click', () => {
      const isCollapsed = heading.classList.contains('collapsed');
      Array.from(section.children).forEach(child => {
        if (child !== headerDiv) child.style.display = isCollapsed ? '' : 'none';
      });
      heading.classList.toggle('collapsed', !isCollapsed);
    });
  }

  // Preserve visibility state on re-render
  const isCollapsed = heading && heading.classList.contains('collapsed');
  Array.from(section.children).forEach(child => {
    if (child !== headerDiv) child.style.display = isCollapsed ? 'none' : '';
  });

  headerDiv.querySelectorAll('.export-btn').forEach(b => b.remove());

  let controls = headerDiv.querySelector('.surname-cloud-controls');
  if (!controls) {
    controls = document.createElement('div');
    controls.className = 'surname-cloud-controls';
    controls.style.display = 'flex';
    controls.style.gap = '10px';
    controls.style.alignItems = 'center';
    headerDiv.appendChild(controls);
  }

  const select = section.querySelector('select');
  if (select && select.parentElement !== controls) controls.appendChild(select);

  const btnCsv = createExportButton({
    label: 'CSV',
    title: t('download_csv'),
    className: 'export-surnames-csv-btn',
    onClick: () => {
      const exportData = data.map(d => ({ surname: d.surname, total: d.count })).sort((a, b) => b.total - a.total);
      const filename = formatExportFilename(list.length === 1 ? `surnames-${list[0]}` : 'surnames', 'csv');
      exportToCSV(exportData, ['surname', 'total'], filename);
    },
  });

  const btnSvg = createExportButton({
    label: 'SVG',
    icon: IMAGE_ICON,
    className: 'export-surnames-svg-btn',
    onClick: () => {
      const filename = formatExportFilename(list.length === 1 ? `surnames-${list[0]}` : 'surnames', 'svg');
      downloadCloudAsSVG(cloud, filename, list);
    },
  });

  controls.appendChild(btnCsv);
  controls.appendChild(btnSvg);
}
