/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

/**
 * Fixes double announcement of tab labels by screen readers in `<BTabs>`
 * (WCAG 1.3.2). BV renders `<li role="presentation"><a role="tab" href="#">`
 * — NVDA browse mode announces the label once per element, so each tab reads
 * twice. Three patches, all idempotent and re-applied on updates/mutations:
 *
 * 1. Remove the `href` (BLink injects it; not suppressible via props) so the
 *    anchor stops rendering as a link.
 * 2. Promote the `<li>` to the accessible tab: role="tab", roving tabindex,
 *    aria-selected and set/pos — the label then has exactly one semantic host
 *    in the accessibility tree.
 * 3. Hide the anchor from the accessibility tree (aria-hidden) while keeping
 *    its BV-managed attributes intact — moving `id`/`aria-controls` off the
 *    anchor breaks the pane's aria-labelledby wiring, since Vue only re-writes
 *    attributes whose vdom value changed and won't restore removed ones. Named
 *    references to aria-hidden elements still resolve.
 *
 * BV binds its keydown handler on the anchor, so with focus now landing on the
 * `<li>` (its tabindex=0), keydown is forwarded to the anchor to keep
 * arrow-key navigation working.
 *
 * Usage: <BTabs v-bv-tabs-a11y ...> — register as 'bv-tabs-a11y' in Options API.
 * @param {HTMLElement} host - The BTabs root element.
 */
const TAB_ATTRS = ['aria-selected', 'aria-controls', 'aria-setsize', 'aria-posinset'];
// An aria-hidden anchor carrying tab semantics still creates ambiguity for
// screen readers — strip these once the li carries them.
const ANCHOR_ATTRS_TO_STRIP = ['role', 'aria-selected', 'aria-setsize', 'aria-posinset'];

function patchBvTabAnchors(host) {
  // Can't key on [role="tab"]: Vue only re-applies vdom attrs that changed, so
  // a removed role stays removed and later updates would match nothing.
  host.querySelectorAll('.nav[role="tablist"] a.nav-link').forEach((anchor) => {
    const item = anchor.closest('li');
    if (!item) {
      return;
    }
    anchor.removeAttribute('href');
    anchor.setAttribute('aria-hidden', 'true');
    // The li owns focus now; an untabbable anchor also keeps axe's
    // nested-interactive rule happy (li[role=tab] must not contain focusables).
    anchor.removeAttribute('tabindex');
    // Skip promotion until BV has rendered the anchor's semantic attrs —
    // a partial patch would write empty values; the observer re-runs us.
    // Already-promoted lis re-enter here with a stripped anchor (no
    // aria-selected) after BV re-renders it: keep syncing any attrs BV has
    // (re)written — e.g. aria-controls appears only once the pane renders —
    // and only the roving tabindex needs the li's own state.
    const promoted = item.dataset.bvTabsA11y === 'true';
    if (!promoted && !anchor.getAttribute('aria-selected')) {
      return;
    }
    const anchorSelected = anchor.getAttribute('aria-selected');
    const selected = anchorSelected !== null
      ? anchorSelected === 'true'
      : item.getAttribute('aria-selected') === 'true';
    item.setAttribute('role', 'tab');
    item.setAttribute('tabindex', selected ? '0' : '-1');
    TAB_ATTRS.forEach((attr) => {
      const value = anchor.getAttribute(attr);
      if (value) {
        item.setAttribute(attr, value);
      }
    });
    // The anchor text is aria-hidden, so it cannot name the li — point the li
    // at the anchor's BV-managed id instead (named references to aria-hidden
    // elements still resolve, same as the pane's aria-labelledby).
    if (anchor.id) {
      item.setAttribute('aria-labelledby', anchor.id);
    }
    ANCHOR_ATTRS_TO_STRIP.forEach((attr) => anchor.removeAttribute(attr));
    if (!item.dataset.bvTabsA11y) {
      // BV binds its keydown handler on the anchor; forward key events from
      // the <li> so arrow-key nav still works when focus is on the <li>.
      item.dataset.bvTabsA11y = 'true';
      item.addEventListener('keydown', (event) => {
        if (event.target !== item) {
          return;
        }
        const forward = new KeyboardEvent('keydown', {
          key: event.key,
          code: event.code,
          keyCode: event.keyCode,
          shiftKey: event.shiftKey,
          bubbles: true,
          cancelable: true,
        });
        anchor.dispatchEvent(forward);
        if (forward.defaultPrevented) {
          event.preventDefault();
        }
      });
      // Clicks on the <li> padding land outside the anchor; activate the tab.
      item.addEventListener('click', (event) => {
        if (event.target === item) {
          anchor.click();
        }
      });
    }
  });
}

export default {
  mounted(host) {
    patchBvTabAnchors(host);
    // Disconnect while patching: the patch mutates attributes, which would
    // otherwise re-trigger the observer on every run.
    host._bvTabsA11yObserver = new MutationObserver(() => {
      host._bvTabsA11yObserver.disconnect();
      patchBvTabAnchors(host);
      host._bvTabsA11yObserver.observe(host, { attributes: true, childList: true, subtree: true });
    });
    host._bvTabsA11yObserver.observe(host, { attributes: true, childList: true, subtree: true });
  },
  updated(host) {
    patchBvTabAnchors(host);
  },
  unmounted(host) {
    if (host._bvTabsA11yObserver) {
      host._bvTabsA11yObserver.disconnect();
      delete host._bvTabsA11yObserver;
    }
  },
};
