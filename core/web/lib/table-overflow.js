// Marks a table card `.overflowing` while its table is wider than the card.
//
// Above the mobile breakpoint the cards (.table-responsive, .matches-table-box)
// use `overflow: clip` rather than being scroll containers, so each table's
// sticky <th> row sticks to the page viewport. That assumes the table fits the
// card. It doesn't always: on a portrait tablet or a narrow desktop window a
// wide table (family results, match detail) would lose its right-hand columns
// with no way to reach them. The `.overflowing` class (style.css) turns such a
// card back into a horizontal scroll box; a table that fits keeps clip and its
// page-sticky header.

const CARD_SELECTOR = '.table-responsive, .matches-table-box';

const watched = new WeakSet();
let resizeObserver = null;

function update(card) {
  // Measured against the card's own width: scrollWidth includes the clipped
  // part, so it exceeds clientWidth exactly when columns are cut off.
  const over = card.scrollWidth > card.clientWidth + 1;
  card.classList.toggle('overflowing', over);
  // Where a table pins its name and surname columns on phones (style.css),
  // the surname column sticks just right of the name column, so it needs that
  // column's current width. Every change to it lands here: a re-render or
  // re-measure mutates the table, a resize resizes the card.
  card.querySelectorAll('table').forEach((table) => {
    if (table.closest(CARD_SELECTOR) !== card) return;
    const first = table.querySelector('thead th');
    if (first) table.style.setProperty('--pin1-w', `${first.getBoundingClientRect().width}px`);
  });
}

function watch(card) {
  if (watched.has(card)) return;
  watched.add(card);
  resizeObserver.observe(card);
  update(card);
}

function scan(root) {
  if (root.nodeType !== 1) return;
  if (root.matches(CARD_SELECTOR)) watch(root);
  root.querySelectorAll(CARD_SELECTOR).forEach(watch);
}

/** Starts watching every table card in the document, present and future. */
export function initTableOverflow() {
  if (!window.ResizeObserver || !window.MutationObserver) return;
  resizeObserver = new ResizeObserver((entries) => entries.forEach((e) => update(e.target)));
  scan(document.body);
  // A card's table is replaced on every render (sort, filter, new search), and
  // cards themselves come and go with views: re-check the card a change landed
  // in, and pick up new cards. One rAF batch per burst of mutations.
  const pending = new Set();
  let scheduled = false;
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      const card = m.target.closest?.(CARD_SELECTOR);
      if (card) pending.add(card);
      m.addedNodes.forEach((n) => n.nodeType === 1 && pending.add(n));
    }
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      pending.forEach((n) => {
        if (!n.isConnected) return;
        scan(n);
        if (n.matches(CARD_SELECTOR)) update(n);
      });
      pending.clear();
    });
  }).observe(document.body, { childList: true, subtree: true });
}
