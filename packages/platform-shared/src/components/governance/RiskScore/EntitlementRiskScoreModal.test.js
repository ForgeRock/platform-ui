/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import { runA11yTest } from '@forgerock/platform-shared/src/utils/testHelpers';
import { parseRiskScore } from '@forgerock/platform-shared/src/utils/governance/riskScore';
import i18n from '@/i18n';
import EntitlementRiskScoreModal from './EntitlementRiskScoreModal';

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

function setup(props = {}) {
  return mount(EntitlementRiskScoreModal, {
    global: {
      plugins: [i18n],
    },
    props: {
      parsedScore: parseRiskScore(RISK_SCORE),
      displayName: 'AWS Manager',
      entityDescriptor: 'Target · Group',
      isTest: true,
      ...props,
    },
  });
}

describe('EntitlementRiskScoreModal', () => {
  let wrapper;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = undefined;
    }
  });

  describe('@renders', () => {
    it('renders the entitlement name, entity descriptor and score', () => {
      wrapper = setup();
      expect(wrapper.text()).toContain('Entitlement Risk Score');
      expect(wrapper.text()).toContain('AWS Manager');
      expect(wrapper.text()).toContain('34');
    });

    it('renders the account header when entity is account', () => {
      wrapper = setup({ entity: 'account' });
      expect(wrapper.text()).toContain('Account Risk Score');
      expect(wrapper.text()).toContain('AWS Manager');
    });

    it('renders the role header when entity is role', () => {
      wrapper = setup({ entity: 'role' });
      expect(wrapper.text()).toContain('Role Risk Score');
    });

    it('renders the bare score without the /100 suffix', () => {
      wrapper = setup();
      const scoreEl = wrapper.find('.risk-score-modal__score');
      expect(scoreEl.text()).toContain('34');
      expect(scoreEl.text()).not.toContain('/100');
    });

    it('renders scored factors with their points but no weight sentence', () => {
      wrapper = setup();
      expect(wrapper.text()).toContain('Role Governance');
      expect(wrapper.text()).not.toContain('counts for');
      expect(wrapper.text()).toContain('+33');
      expect(wrapper.text()).toContain('Number of Holders');
      expect(wrapper.text()).toContain('<1');
    });

    it('collapses to three factors with a show-more toggle when more are scored', async () => {
      wrapper = setup();
      const factorCards = wrapper.findAll('.risk-score-modal__factor');
      expect(factorCards).toHaveLength(3);
      // The 4th ranked factor is hidden behind the toggle
      expect(wrapper.text()).not.toContain('Narrow Distribution');
      expect(wrapper.text()).toContain('Show 1 more factors');

      const toggle = wrapper.findAll('button')
        .find((b) => b.text().includes('Show 1 more factors'));
      await toggle.trigger('click');
      await wrapper.vm.$nextTick();

      expect(wrapper.findAll('.risk-score-modal__factor')).toHaveLength(4);
      expect(wrapper.text()).toContain('Narrow Distribution');
      expect(wrapper.text()).toContain('Show less');
    });

    it('shows no toggle when three or fewer factors are scored', () => {
      wrapper = setup({
        parsedScore: parseRiskScore({
          score: 34,
          factorDetail: JSON.stringify({
            roleGovernance: {
              score: 100, weight: 18, rawValue: 1, label: 'Role Governance',
            },
            holderCount: {
              score: 2, weight: 12, rawValue: 13, label: 'Number of Holders',
            },
          }),
        }),
      });
      expect(wrapper.findAll('.risk-score-modal__factor')).toHaveLength(2);
      expect(wrapper.text()).not.toContain('more factors');
    });

    it('renders factor descriptions from the raw value', () => {
      wrapper = setup();
      // roleGovernance rawValue 1 → the "outside a role" sentence
      expect(wrapper.text()).toContain("All holders received it outside of a role, so it isn't governed by role policy.");
      // overProvisioned false
      expect(wrapper.text()).toContain("No — it isn't granted to more people than need it.");
    });

    it('renders the moderate confidence block with the signals note', () => {
      wrapper = setup();
      expect(wrapper.text()).toContain('Moderate confidence');
      expect(wrapper.text()).toContain('54% of signals');
      expect(wrapper.text()).toContain('Based on 4 of 9 risk signals');
    });

    it('renders missing signals collapsed by default', () => {
      wrapper = setup();
      const collapse = wrapper.findComponent({ name: 'BCollapse' });
      expect(collapse.exists()).toBe(true);
      expect(collapse.props('visible')).toBe(false);
    });

    it('groups unset and disabled factors into separate pill sections when expanded', async () => {
      wrapper = setup();
      const toggle = wrapper.findAll('button')
        .find((b) => b.text().includes('Show missing signals'));
      await toggle.trigger('click');
      await wrapper.vm.$nextTick();

      const groups = wrapper.findAll('.risk-score-modal__missing-group');
      expect(groups).toHaveLength(2);
      expect(groups[0].text()).toContain("No data yet · can't be scored");
      expect(groups[0].text()).toContain('Entitlement Criticality');
      expect(groups[0].text()).not.toContain('Policy Conflicts');
      expect(groups[1].text()).toContain('Turned off by your administrator');
      expect(groups[1].text()).toContain('Policy Conflicts');
      expect(groups[1].text()).not.toContain('Entitlement Criticality');
    });

    it('mounts visible (parent v-if gates the lifecycle, BModal must not start hidden)', async () => {
      wrapper = setup({ isTest: false });
      const modal = wrapper.findComponent({ name: 'BModal' });
      expect(modal.props('visible')).toBe(true);
      // BModal calls show() on $nextTick and flips isVisible inside a
      // requestAnimationFrame callback — give both a chance to run
      /* eslint-disable no-await-in-loop */
      for (let i = 0; i < 5; i += 1) {
        await flushPromises();
        await new Promise((resolve) => { setTimeout(resolve, 20); });
      }
      /* eslint-enable no-await-in-loop */
      expect(modal.vm.isVisible).toBe(true);
    });

    it('renders the scored timestamp in the footer, not the detail body', () => {
      wrapper = setup();
      const footer = wrapper.find('.modal-footer');
      expect(footer.exists()).toBe(true);
      expect(footer.text()).toContain('Scored Oct 1, 2026');
      expect(footer.find('button').text()).toContain('Close');
      // Body must not carry the scored-at line
      const body = wrapper.find('.modal-body');
      expect(body.text()).not.toContain('Scored Oct 1, 2026');
    });

    it('hides the confidence section when coverage is absent', () => {
      wrapper = setup({ parsedScore: parseRiskScore({ score: 40, factorDetail: '{}' }) });
      expect(wrapper.text()).not.toContain('Moderate confidence');
    });
  });

  describe('@actions', () => {
    it('toggles the missing-signals list open', async () => {
      wrapper = setup();
      const collapse = wrapper.findComponent({ name: 'BCollapse' });
      expect(collapse.props('visible')).toBe(false);

      const toggle = wrapper.findAll('button')
        .find((b) => b.text().includes('Show missing signals'));
      await toggle.trigger('click');
      await wrapper.vm.$nextTick();

      expect(collapse.props('visible')).toBe(true);
      // Button label flips to the hide state
      expect(wrapper.text()).toContain('Hide');
    });

    it('emits close when BModal hides', async () => {
      wrapper = setup();
      wrapper.findComponent({ name: 'BModal' }).vm.$emit('hidden');
      await wrapper.vm.$nextTick();
      expect(wrapper.emitted('close')).toBeTruthy();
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
