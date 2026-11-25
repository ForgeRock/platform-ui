/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount } from '@vue/test-utils';
import { BootstrapVue } from 'bootstrap-vue';
import bvTabsA11y from './bvTabsA11y';

/**
 * BTabs-like DOM with BVTabButton's exact markup: role="tab" anchors with href,
 * active tab's tabindex omitted.
 * @returns {HTMLElement} BTabs root element
 */
function createTestTabs() {
  const host = document.createElement('div');
  host.innerHTML = `
    <ul class="nav nav-tabs" role="tablist">
      <li class="nav-item" role="presentation">
        <a class="nav-link active" role="tab" aria-selected="true" aria-setsize="4" aria-posinset="1" aria-controls="pane-1" id="pane-1__BV_tab_button__">accounts</a>
      </li>
      <li class="nav-item" role="presentation">
        <a class="nav-link" role="tab" tabindex="-1" aria-selected="false" aria-setsize="4" aria-posinset="2" aria-controls="pane-2" id="pane-2__BV_tab_button__" href="#">entitlements</a>
      </li>
      <li class="nav-item" role="presentation">
        <a class="nav-link" role="tab" tabindex="-1" aria-selected="false" aria-setsize="4" aria-posinset="3" aria-controls="pane-3" id="pane-3__BV_tab_button__" href="#">roles</a>
      </li>
      <li class="nav-item" role="presentation">
        <a class="nav-link" role="tab" tabindex="-1" aria-selected="false" aria-setsize="4" aria-posinset="4" aria-controls="pane-4" id="pane-4__BV_tab_button__" href="#">entitlement composition</a>
      </li>
    </ul>
    <div class="tab-content">
      <div role="tabpanel" id="pane-1" aria-hidden="false" aria-labelledby="pane-1__BV_tab_button__">accounts content</div>
      <div role="tabpanel" id="pane-2" aria-hidden="true" aria-labelledby="pane-2__BV_tab_button__" style="display: none;"></div>
      <div role="tabpanel" id="pane-3" aria-hidden="true" aria-labelledby="pane-3__BV_tab_button__" style="display: none;"></div>
      <div role="tabpanel" id="pane-4" aria-hidden="true" aria-labelledby="pane-4__BV_tab_button__" style="display: none;"></div>
    </div>
  `;
  return host;
}

describe('bvTabsA11y directive', () => {
  it('removes href and role from all tab anchors', () => {
    const host = createTestTabs();
    bvTabsA11y.mounted(host);

    host.querySelectorAll('a.nav-link').forEach((anchor) => {
      expect(anchor.hasAttribute('href')).toBe(false);
      expect(anchor.getAttribute('aria-hidden')).toBe('true');
    });
  });

  it('names each li via aria-labelledby pointing at the anchor id', () => {
    // li[role=tab] without a name reads as bare "tab" — aria-labelledby fixes it
    const host = createTestTabs();
    bvTabsA11y.mounted(host);

    host.querySelectorAll('li[role="tab"]').forEach((item) => {
      const anchor = item.querySelector('a');
      expect(item.getAttribute('aria-labelledby')).toBe(anchor.id);
    });
  });

  it('strips duplicated tab semantics from the anchors', () => {
    // role/aria-selected/set/pos on the aria-hidden anchor duplicate the li
    // semantics and create ambiguity — remove them.
    const host = createTestTabs();
    bvTabsA11y.mounted(host);

    host.querySelectorAll('a.nav-link').forEach((anchor) => {
      expect(anchor.hasAttribute('role')).toBe(false);
      expect(anchor.hasAttribute('aria-selected')).toBe(false);
      expect(anchor.hasAttribute('aria-setsize')).toBe(false);
      expect(anchor.hasAttribute('aria-posinset')).toBe(false);
    });
  });

  it('moves tab semantics to the li so each label has one semantic host', () => {
    const host = createTestTabs();
    bvTabsA11y.mounted(host);

    const items = host.querySelectorAll('li[role="tab"]');
    expect(items).toHaveLength(4);

    const active = host.querySelector('li[aria-selected="true"]');
    expect(active.getAttribute('tabindex')).toBe('0');
    expect(active.getAttribute('aria-controls')).toBe('pane-1');
    expect(active.getAttribute('aria-setsize')).toBe('4');
    expect(active.getAttribute('aria-posinset')).toBe('1');
    expect(active.textContent.trim()).toBe('accounts');

    const anchor = active.querySelector('a');
    expect(anchor.getAttribute('aria-hidden')).toBe('true');
    expect(anchor.getAttribute('id')).toBe('pane-1__BV_tab_button__');
  });

  it('pins roving tabindex across the li elements', () => {
    const host = createTestTabs();
    bvTabsA11y.mounted(host);

    host.querySelectorAll('li[role="tab"]').forEach((item, index) => {
      expect(item.getAttribute('tabindex')).toBe(index === 0 ? '0' : '-1');
    });
  });

  it('keeps the tabpanel pointing at the moved tab id', () => {
    const host = createTestTabs();
    document.body.appendChild(host);
    bvTabsA11y.mounted(host);

    const panel = host.querySelector('#pane-1');
    expect(panel.getAttribute('aria-labelledby')).toBe('pane-1__BV_tab_button__');
    // the id stays on the (aria-hidden) anchor so the pane reference is intact
    expect(document.getElementById('pane-1__BV_tab_button__').getAttribute('aria-hidden')).toBe('true');
    host.remove();
  });

  it('keeps li semantics current when BV regenerates a promoted anchor without attrs', () => {
    // BV rewrites attributes whose vdom values changed and won't restore
    // removed ones: after a tab switch the regenerated anchor may come back
    // without role/aria-selected while the li is already promoted. The roving
    // tabindex must still track BV's selection via the observer/updated pass.
    const host = createTestTabs();
    bvTabsA11y.mounted(host);

    // Promote tab 2 manually (as a prior pass would have): mark + semantics,
    // and clear tab 1's selection as a real tab switch would have.
    const firstItem = host.querySelectorAll('li.nav-item')[0];
    firstItem.setAttribute('aria-selected', 'false');
    firstItem.setAttribute('tabindex', '-1');
    const secondItem = host.querySelectorAll('li.nav-item')[1];
    secondItem.dataset.bvTabsA11y = 'true';
    secondItem.setAttribute('role', 'tab');
    secondItem.setAttribute('aria-selected', 'true');
    secondItem.setAttribute('tabindex', '0');
    secondItem.setAttribute('aria-labelledby', 'pane-2__BV_tab_button__');

    // BV re-renders ALL anchors stripped of the attrs we removed (vdom never
    // re-adds them), and toggles selection to tab 2 via tabindex only.
    host.querySelectorAll('li').forEach((item, index) => {
      const anchor = item.querySelector('a');
      anchor.removeAttribute('role');
      anchor.removeAttribute('aria-selected');
      anchor.setAttribute('tabindex', index === 1 ? '0' : '-1');
      anchor.setAttribute('href', '#');
    });

    bvTabsA11y.updated(host);

    const items = host.querySelectorAll('li[role="tab"]');
    expect(items).toHaveLength(4);
    const active = host.querySelector('li[aria-selected="true"]');
    expect(active).toBe(secondItem);
    expect(secondItem.getAttribute('tabindex')).toBe('0');
    host.querySelectorAll('li[role="tab"]').forEach((item) => {
      if (item !== secondItem) {
        expect(item.getAttribute('tabindex')).toBe('-1');
      }
    });
  });

  it('re-applies the patch on updated after activation re-renders anchors', () => {
    const host = createTestTabs();
    bvTabsA11y.mounted(host);

    // Simulate re-render on activation: BV regenerates anchors with role/href
    // and moves selection to tab 2; the li patches from mount are gone.
    host.querySelectorAll('li').forEach((item, index) => {
      item.setAttribute('role', 'presentation');
      item.removeAttribute('tabindex');
      item.removeAttribute('aria-selected');
      item.removeAttribute('id');
      const anchor = item.querySelector('a');
      anchor.setAttribute('role', 'tab');
      anchor.setAttribute('href', '#');
      anchor.setAttribute('id', `pane-${index + 1}__BV_tab_button__`);
      anchor.setAttribute('tabindex', '-1');
      anchor.setAttribute('aria-selected', index === 1 ? 'true' : 'false');
    });

    bvTabsA11y.updated(host);

    host.querySelectorAll('a.nav-link').forEach((anchor) => {
      expect(anchor.hasAttribute('href')).toBe(false);
      expect(anchor.getAttribute('aria-hidden')).toBe('true');
    });
    expect(host.querySelectorAll('li[role="tab"]')).toHaveLength(4);
    expect(host.querySelector('li[aria-selected="true"]').getAttribute('tabindex')).toBe('0');
  });

  it('forwards keydown from the li to the anchor for arrow-key nav', () => {
    const host = createTestTabs();
    // attach so closest() and focus work
    document.body.appendChild(host);
    bvTabsA11y.mounted(host);

    const item = host.querySelector('li[role="tab"]');
    const anchor = item.querySelector('a');
    const received = [];
    anchor.addEventListener('keydown', (event) => received.push(event.key));

    item.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(received).toEqual(['ArrowRight']);
    host.remove();
  });

  it('activates the tab when the li itself is clicked', () => {
    const host = createTestTabs();
    document.body.appendChild(host);
    bvTabsA11y.mounted(host);

    const item = host.querySelectorAll('li[role="tab"]')[1];
    const anchor = item.querySelector('a');
    let clicked = 0;
    anchor.addEventListener('click', () => { clicked += 1; });

    item.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(clicked).toBe(1);
    host.remove();
  });

  it('does nothing when the host has no tab anchors', () => {
    const host = document.createElement('div');
    host.appendChild(document.createElement('p'));
    expect(() => bvTabsA11y.mounted(host)).not.toThrow();
  });

  it('does nothing on unmounted', () => {
    const host = createTestTabs();
    bvTabsA11y.mounted(host);

    expect(() => bvTabsA11y.unmounted(host)).not.toThrow();
  });

  it('works end to end through a mounted BTabs', async () => {
    const wrapper = mount({
      template: `
        <BTabs v-bv-tabs-a11y>
          <BTab title="accounts" active>accounts content</BTab>
          <BTab title="roles">roles content</BTab>
        </BTabs>`,
    }, {
      global: {
        plugins: [BootstrapVue],
        directives: { 'bv-tabs-a11y': bvTabsA11y },
      },
      attachTo: document.body,
    });

    await wrapper.vm.$nextTick();
    // anchors stripped of role/href; li elements carry the tab semantics
    const items = wrapper.findAll('li[role="tab"]');
    expect(items).toHaveLength(2);
    items.forEach((item) => {
      expect(item.find('a').attributes('href')).toBeUndefined();
      expect(item.find('a').attributes('aria-hidden')).toBe('true');
    });
    expect(items.at(0).attributes('aria-selected')).toBe('true');
    expect(items.at(0).attributes('tabindex')).toBe('0');
    expect(items.at(1).attributes('tabindex')).toBe('-1');

    // clicking the second tab's anchor activates it; semantics follow
    await items.at(1).find('a').trigger('click');
    await wrapper.vm.$nextTick();
    // re-query: activation re-renders the tab list
    const reactivated = wrapper.findAll('li[role="tab"]');
    expect(reactivated.at(1).attributes('aria-selected')).toBe('true');
    expect(reactivated.at(1).attributes('tabindex')).toBe('0');
    expect(reactivated.at(0).attributes('tabindex')).toBe('-1');

    // arrow key on the active li (tab 2) navigates via BV's keydown handler on
    // the anchor: ArrowLeft = previous tab → tab 1 becomes selected
    await reactivated.at(1).trigger('keydown', { key: 'ArrowLeft', keyCode: 37 });
    await wrapper.vm.$nextTick();
    expect(wrapper.findAll('li[role="tab"]').at(0).attributes('aria-selected')).toBe('true');
    expect(wrapper.findAll('li[role="tab"]').at(0).attributes('tabindex')).toBe('0');

    wrapper.unmount();
  });
});
