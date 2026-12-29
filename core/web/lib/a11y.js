// Keyboard and screen-reader support for elements that are clickable but are
// not buttons: sortable <th> headers and collapsible section headings. They
// keep their own click handlers; these helpers make them reachable with Tab,
// activate them with Enter / Space, and expose their state as ARIA.

function onActivateKey(e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  // Only the element itself: keys typed into a filter input or pressed on a
  // button inside a header bar keep their normal behaviour.
  if (e.target !== e.currentTarget) return;
  e.preventDefault();
  e.currentTarget.click();
}

/** Makes `el` focusable and turns Enter / Space on it into a click.
 *  Safe to call more than once on the same element. */
export function makeKeyboardActivatable(el) {
  if (!el || el._kbActivatable) return;
  el._kbActivatable = true;
  if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
  el.addEventListener('keydown', onActivateKey);
}

/** Wires a collapsible heading for the keyboard and keeps its aria-expanded
 *  in step with its `.collapsed` class, whichever code toggles it. */
export function makeCollapsibleAccessible(el) {
  if (!el) return;
  makeKeyboardActivatable(el);
  if (el._ariaExpandedObserver) return;
  const sync = () => {
    const expanded = String(!el.classList.contains('collapsed'));
    if (el.getAttribute('aria-expanded') !== expanded) el.setAttribute('aria-expanded', expanded);
  };
  sync();
  el._ariaExpandedObserver = new MutationObserver(sync);
  el._ariaExpandedObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
}

/** aria-sort value for a header: `ascending` is true / false for the column
 *  the table is sorted by, null / undefined for any other column. */
export function ariaSortValue(ascending) {
  if (ascending == null) return 'none';
  return ascending ? 'ascending' : 'descending';
}

/** Sets aria-sort on a sortable <th> (see ariaSortValue). */
export function setAriaSort(th, ascending) {
  th.setAttribute('aria-sort', ariaSortValue(ascending));
}
