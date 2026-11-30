/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import { runA11yTest } from '@forgerock/platform-shared/src/utils/testHelpers';
import i18n from '@/i18n';
import RiskScoreBadge from './RiskScoreBadge';

const RISK_SCORE = {
  score: 34,
  coverage: 54,
  factorsUsed: 'roleGovernance|holderCount|overProvisioned|outlier',
  factorsUnset: 'entitlementCriticality|isPrivileged|applicationCriticality',
  factorsInvalid: '',
  factorsDisabled: 'policyConflictCount|entitlementReviewAge',
  factorDetail: JSON.stringify({
    roleGovernance: {
      score: 100, weight: 18, rawValue: 1, label: 'Role Governance',
    },
    holderCount: {
      score: 2, weight: 12, rawValue: 13, label: 'Number of Holders',
    },
    overProvisioned: {
      score: 0, weight: 12, rawValue: false, label: 'Over-Provisioned',
    },
    outlier: {
      score: 0, weight: 12, rawValue: false, label: 'Narrow Distribution',
    },
  }),
  scoredAt: '2026-10-01T18:12:00Z',
  configVersion: 'default-v1.5.0',
};

/**
 * jsdom returns all-zero rects, which BootstrapVue treats as "not visible";
 * stub a real-looking rect so the popover actually renders.
 */
function stubVisibility(target) {
  target.getBoundingClientRect = () => ({
    width: 80, height: 24, top: 0, left: 0, right: 80, bottom: 24,
  });
}

/**
 * BPopover has a default show delay and creates its popper asynchronously;
 * poll a few ticks so the popover has actually rendered before asserting.
 */
async function waitForPopover() {
  /* eslint-disable no-await-in-loop */
  for (let i = 0; i < 10; i += 1) {
    await flushPromises();
    await new Promise((resolve) => { setTimeout(resolve, 50); });
  }
  /* eslint-enable no-await-in-loop */
}

function setup(props = {}) {
  return mount(RiskScoreBadge, {
    global: {
      plugins: [i18n],
    },
    props: {
      riskScore: RISK_SCORE,
      entity: 'entitlement',
      ...props,
    },
    attachTo: document.body,
  });
}

describe('RiskScoreBadge', () => {
  let wrapper;

  function findByTestId(testId) {
    return wrapper.find(`[data-testid="${testId}"]`);
  }

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = undefined;
    }
  });

  describe('@renders', () => {
    it('renders the score with the band variant class', () => {
      wrapper = setup();
      const badge = findByTestId('risk-score-badge');
      expect(badge.exists()).toBe(true);
      expect(badge.text()).toContain('34');
      expect(badge.classes()).toContain('risk-score-badge--warning');
    });

    it('renders the blank indicator when there is no score', () => {
      wrapper = setup({ riskScore: undefined });
      expect(wrapper.find('[data-testid="risk-score-badge"]').exists()).toBe(false);
      expect(wrapper.find('.text-muted').text()).toBe('--');
    });

    it('renders the blank indicator when score is null (all factors unset)', () => {
      wrapper = setup({ riskScore: { score: null, coverage: 0 } });
      expect(wrapper.find('[data-testid="risk-score-badge"]').exists()).toBe(false);
    });

    it('shows the popover with top factors and points on hover', async () => {
      wrapper = setup();
      await flushPromises();
      const badge = findByTestId('risk-score-badge');
      stubVisibility(badge.element);
      const popover = wrapper.findComponent({ name: 'BPopover' });
      popover.vm.doOpen();
      await waitForPopover();

      const popoverEl = document.body.querySelector('.risk-score-popover');
      expect(popoverEl).toBeTruthy();
      expect(popoverEl.textContent).toContain('Role Governance');
      expect(popoverEl.textContent).toContain('+33');
    });

    it('shows the large score with a soft band pill in the popover title', async () => {
      wrapper = setup();
      await flushPromises();
      const badge = findByTestId('risk-score-badge');
      stubVisibility(badge.element);
      const popover = wrapper.findComponent({ name: 'BPopover' });
      popover.vm.doOpen();
      await waitForPopover();

      const headerEl = document.body.querySelector('.risk-score-popover .popover-header');
      expect(headerEl).toBeTruthy();
      expect(headerEl.textContent).toContain('34');
      expect(headerEl.textContent).toContain('/100');
      expect(headerEl.textContent).toContain('Medium risk');
      expect(headerEl.querySelector('.risk-score-popover__band--warning')).toBeTruthy();
    });
  });

  describe('@actions', () => {
    it('emits open-modal on click without bubbling to the row', async () => {
      wrapper = setup();
      await findByTestId('risk-score-badge').trigger('click');
      expect(wrapper.emitted('open-modal')).toHaveLength(1);
    });

    it('emits open-modal on Enter key', async () => {
      wrapper = setup();
      await findByTestId('risk-score-badge').trigger('keydown.enter');
      expect(wrapper.emitted('open-modal')).toHaveLength(1);
    });
  });

  describe('@a11y', () => {
    it('has no accessibility violations', async () => {
      wrapper = setup();
      await flushPromises();
      await runA11yTest(wrapper);
    });
  });
});
