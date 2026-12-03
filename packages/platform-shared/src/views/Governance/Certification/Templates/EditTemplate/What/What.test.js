/**
 * Copyright (c) 2023-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import { findByTestId } from '@forgerock/platform-shared/src/utils/testHelpers';
import * as AgentApi from '@forgerock/platform-shared/src/api/governance/AgentApi';
import * as ApplicationsApi from '@forgerock/platform-shared/src/api/governance/ApplicationsApi';
import { getResource, getFilterSchema } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import { mockValidation } from '@forgerock/platform-shared/src/testing/utils/mockValidation';
import * as TemplateApi from '@/api/governance/TemplateApi';
import What from './index';
import * as templateTypes from '../../templateTypes';

mockValidation();

jest.mock('@/api/governance/TemplateApi');
jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi');
jest.mock('@forgerock/platform-shared/src/api/governance/ApplicationsApi');
jest.mock('@forgerock/platform-shared/src/api/governance/AgentApi', () => ({
  getAgentConfig: jest.fn().mockResolvedValue({ data: { templates: [] } }),
}));

describe('What View', () => {
  let wrapper;

  getResource.mockReturnValue(Promise.resolve({ data: {} }));
  getFilterSchema.mockReturnValue(Promise.resolve({ data: {} }));
  TemplateApi.getDecisionCount = jest.fn().mockImplementation(() => Promise.resolve({ data: { count: 1 } }));
  ApplicationsApi.getApplications.mockResolvedValue({ data: { result: [] } });

  const mountComponent = (props) => {
    wrapper = mount(What, {
      global: {
        mocks: {
          $t: (text) => (text),
        },
      },
      props: {
        value: {
          accountFilter: {},
          accountSelection: 'governance.editTemplate.allAccounts',
          appFilter: {},
          appSelection: 'governance.editTemplate.allApplications',
          decisionFilter: {},
          formFields: {
            enableAccountGrant: true,
            enableEntitlementGrant: true,
            enableRoleGrant: true,
          },
          entitlementFilter: {},
          entitlementSelection: 'governance.editTemplate.allEntitlements',
          singleApp: [],
          singleUser: '',
          singleUserInfo: {},
          userFilter: {},
          userSelection: 'governance.editTemplate.allUsers',
        },
        ...props,
      },
    });
  };

  beforeEach(() => {
    mountComponent();
  });

  it('initializes user-selection with values from value prop', () => {
    expect(findByTestId(wrapper, 'user-selection').find('input.multiselect__single').element.value).toBe('All users');
  });
  it('initializes app-selection with values from value prop', () => {
    expect(findByTestId(wrapper, 'app-selection').find('input.multiselect__single').element.value).toBe('All applications');
  });
  it('initializes account-selection with values from value prop', () => {
    expect(findByTestId(wrapper, 'account-selection').find('input.multiselect__single').element.value).toBe('All accounts in selected applications');
  });
  it('initializes enable-account-cert with values from value prop', () => {
    expect(findByTestId(wrapper, 'enable-account-cert').attributes('value')).toBe('true');
  });
  it('initializes enable-account-cert with values from value prop', () => {
    expect(findByTestId(wrapper, 'enable-role-cert').attributes('value')).toBe('true');
  });
  it('initializes enable-cert-decision-filter with values from value prop', () => {
    expect(findByTestId(wrapper, 'enable-cert-decision-filter').attributes('value')).toBe('true');
  });
  it('initializes enable-entitlement-cert with values from value prop', () => {
    expect(findByTestId(wrapper, 'enable-entitlement-cert').attributes('value')).toBe('true');
  });
  it('initializes entitlement-selection with values from value prop', () => {
    expect(findByTestId(wrapper, 'entitlement-selection').find('input.multiselect__single').element.value).toBe('All entitlements');
  });
  describe('Identity', () => {
    it('unchecking account grant hides account count', async () => {
      findByTestId(wrapper, 'enable-account-cert').setChecked(false);
      await flushPromises();
      expect(findByTestId(wrapper, 'account-count').exists()).toBeFalsy();
    });

    it('hides entitlement count when entitlement grant is unchecked', async () => {
      findByTestId(wrapper, 'enable-entitlement-cert').setChecked(false);
      await flushPromises();
      const entitlementCount = findByTestId(wrapper, 'entitlement-count');
      expect(entitlementCount.exists()).toBeFalsy();
    });

    it('displays entitlement count when entitlement grant is checked', async () => {
      findByTestId(wrapper, 'enable-entitlement-cert').setChecked(true);
      await flushPromises();
      const entitlementCount = findByTestId(wrapper, 'entitlement-count');
      expect(entitlementCount.exists()).toBeTruthy();
    });

    it('unchecking entitlement hides entitlement selection component', async () => {
      findByTestId(wrapper, 'enable-entitlement-cert').setChecked(false);
      await flushPromises();
      expect(findByTestId(wrapper, 'FrEntitlementFilter').find('.collapse').attributes('style')).toBe('display: none;');
    });

    it('hides role count when role grant is unchecked', async () => {
      findByTestId(wrapper, 'enable-role-cert').setChecked(false);
      await flushPromises();
      const entitlementCount = findByTestId(wrapper, 'role-count');
      expect(entitlementCount.exists()).toBeFalsy();
    });

    it('displays role count when role grant is checked', async () => {
      findByTestId(wrapper, 'enable-role-cert').setChecked(true);
      await flushPromises();
      const entitlementCount = findByTestId(wrapper, 'role-count');
      expect(entitlementCount.exists()).toBeTruthy();
    });

    it('unchecking role hides role selection component', async () => {
      findByTestId(wrapper, 'enable-role-cert').setChecked(false);
      await flushPromises();
      expect(findByTestId(wrapper, 'FrRoleFilter').find('.collapse').attributes('style')).toBe('display: none;');
    });

    it('shows grant type checkboxes for event based certs', () => {
      mountComponent({ eventBased: true });
      expect(findByTestId(wrapper, 'enable-account-cert').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'enable-role-cert').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'enable-entitlement-cert').exists()).toBeTruthy();
    });
  });
  describe('Entitlement', () => {
    it('has entitlement, application, and user filters', () => {
      mountComponent({ type: templateTypes.types.ENTITLEMENT });
      expect(findByTestId(wrapper, 'FrEntitlementFilter').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'FrApplicationFilter').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'FrUserFilter').exists()).toBeTruthy();
    });
    it('hides role filter', async () => {
      mountComponent({ type: templateTypes.types.ENTITLEMENT });
      expect(findByTestId(wrapper, 'FrRoleFilter').exists()).toBeFalsy();
    });
    it('has entitlement, application, and user counts', async () => {
      mountComponent({ type: templateTypes.types.ENTITLEMENT });
      await flushPromises();
      expect(findByTestId(wrapper, 'entitlement-count').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'application-count').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'user-count').exists()).toBeTruthy();
    });
  });
  describe('Role Membership', () => {
    beforeEach(() => jest.resetModules());
    it('has role and user filter', () => {
      mountComponent({ type: templateTypes.types.ROLEMEMBERSHIP });
      expect(findByTestId(wrapper, 'FrRoleFilter').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'FrUserFilter').exists()).toBeTruthy();
    });
    it('hides account, application, and entitlement filters', () => {
      mountComponent({ type: templateTypes.types.ROLEMEMBERSHIP });
      expect(findByTestId(wrapper, 'FrAccountFilter').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'FrApplicationFilter').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'FrEntitlementFilter').exists()).toBeFalsy();
    });
    it('has role and user counts', async () => {
      mountComponent({ type: templateTypes.types.ROLEMEMBERSHIP });
      await flushPromises();
      expect(findByTestId(wrapper, 'role-count').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'user-count').exists()).toBeTruthy();
    });
    it('hides account, application, and entitlement counts', async () => {
      mountComponent({ type: templateTypes.types.ROLEMEMBERSHIP });
      await flushPromises();
      expect(findByTestId(wrapper, 'account-count').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'application-count').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'entitlement-count').exists()).toBeFalsy();
    });
  });
  describe('Role Composition', () => {
    beforeEach(() => jest.resetModules());
    it('has only the role filter', () => {
      mountComponent({ type: templateTypes.types.ROLECOMPOSITION });
      expect(findByTestId(wrapper, 'FrRoleFilter').exists()).toBeTruthy();
    });
    it('hides user, account, application and entitlement filters', () => {
      mountComponent({ type: templateTypes.types.ROLECOMPOSITION });
      expect(findByTestId(wrapper, 'FrUserFilter').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'FrAccountFilter').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'FrApplicationFilter').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'FrEntitlementFilter').exists()).toBeFalsy();
    });
    it('shows the role count', async () => {
      mountComponent({ type: templateTypes.types.ROLECOMPOSITION });
      await flushPromises();
      expect(findByTestId(wrapper, 'role-count').exists()).toBeTruthy();
    });
    it('hides user, account, application, and entitlement counts', async () => {
      mountComponent({ type: templateTypes.types.ROLECOMPOSITION });
      await flushPromises();
      expect(findByTestId(wrapper, 'user-count').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'account-count').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'application-count').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'entitlement-count').exists()).toBeFalsy();
    });
  });

  describe('Entitlement Composition', () => {
    beforeEach(() => jest.resetModules());
    it('has entitlement and application filters', () => {
      mountComponent({ type: templateTypes.types.ENTITLEMENTCOMPOSITION });
      expect(findByTestId(wrapper, 'FrEntitlementFilter').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'FrApplicationFilter').exists()).toBeTruthy();
    });
    it('hides user, account, and role filters', () => {
      mountComponent({ type: templateTypes.types.ENTITLEMENTCOMPOSITION });
      expect(findByTestId(wrapper, 'FrUserFilter').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'FrAccountFilter').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'FrRoleFilter').exists()).toBeFalsy();
    });
    it('has entitlement and application counts', async () => {
      mountComponent({ type: templateTypes.types.ENTITLEMENTCOMPOSITION });
      await flushPromises();
      expect(findByTestId(wrapper, 'entitlement-count').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'application-count').exists()).toBeTruthy();
    });
    it('hides user, account, and role counts', async () => {
      mountComponent({ type: templateTypes.types.ENTITLEMENTCOMPOSITION });
      await flushPromises();
      expect(findByTestId(wrapper, 'user-count').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'account-count').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'role-count').exists()).toBeFalsy();
    });
  });

  describe('Agent platform options', () => {
    it('populates platform options from the agent config templates', async () => {
      // getAgentConfig returns the raw axios response
      AgentApi.getAgentConfig.mockResolvedValue({
        data: { templates: [{ id: 'aws.bedrock' }, { id: 'default' }, { id: 'google.vertexai' }] },
      });
      mountComponent({ type: templateTypes.types.AGENTPROFILE });
      await flushPromises();

      const texts = wrapper.vm.agentPlatformOptions.map((o) => o.text);
      const values = wrapper.vm.agentPlatformOptions.map((o) => o.value);
      expect(values).toEqual(['all', 'aws.bedrock', 'google.vertexai']);
      // platformLabelKeys resolves known ids to their display names
      expect(texts).toEqual(['All Platforms', 'AWS Bedrock', 'Google Vertex AI']);
      // 'default' is the backend fallback, not a platform — filtered out
      expect(values).not.toContain('default');
    });

    it('leaves only the all option when the agent config fetch fails', async () => {
      AgentApi.getAgentConfig.mockRejectedValue(new Error('fail'));
      mountComponent({ type: templateTypes.types.AGENTPROFILE });
      await flushPromises();

      expect(wrapper.vm.agentPlatformOptions.map((o) => o.value)).toEqual(['all']);
    });
  });

  describe('Agent profile target-count payload', () => {
    it('stamps platform and agent type scope into the application/account subtrees', async () => {
      mountComponent({ type: templateTypes.types.AGENTPROFILE });
      await flushPromises();

      // select a specific platform and agent type, then drive the update the
      // select inputs would trigger (their @input calls updateFilter)
      wrapper.vm.formFields.platform = 'aws.bedrock';
      wrapper.vm.formFields.agentType = 'workload';
      wrapper.vm.updateFilter();
      // updateFilter debounces the count call by 200ms
      await new Promise((resolve) => { setTimeout(resolve, 250); });
      await flushPromises();

      const payload = TemplateApi.getDecisionCount.mock.calls.pop()[0];
      expect(payload.application).toEqual({
        operator: 'OR',
        operand: [
          { operator: 'EQUALS', operand: { targetName: 'templateName', targetValue: 'aws.bedrock' } },
          { operator: 'EQUALS', operand: { targetName: 'aiAgentSource', targetValue: 'aws.bedrock' } },
        ],
      });
      expect(payload.account).toEqual({
        operator: 'AND',
        operand: [
          { operator: 'EQUALS', operand: { targetName: 'glossary.accountSubtype', targetValue: 'workload' } },
        ],
      });
    });

    it('sends the all-baseline subtrees when both selects stay on "all"', async () => {
      mountComponent({ type: templateTypes.types.AGENTPROFILE });
      await flushPromises();

      const payload = TemplateApi.getDecisionCount.mock.calls.pop()[0];
      expect(payload.application).toEqual({ operator: 'EQUALS', operand: { targetName: 'authoritative', targetValue: false } });
      expect(payload.account).toEqual({ operator: 'ALL', operand: [] });
    });
  });

  describe('Agent access target-count payload', () => {
    it('composes platform and agent type scope into the access filter subtrees', async () => {
      mountComponent({ type: templateTypes.types.AGENTACCESS });
      await flushPromises();

      // the access filters arrive from their builders via update-filter; all four
      // must be present before the count call fires (allFiltersPresent gate)
      wrapper.vm.filters.application = {
        operator: 'EQUALS',
        operand: { targetName: 'name', targetValue: 'Billing' },
      };
      wrapper.vm.filters.account = {
        operator: 'EQUALS',
        operand: { targetName: 'name', targetValue: 'svc-*' },
      };
      wrapper.vm.filters.entitlement = { operator: 'ALL', operand: [] };
      wrapper.vm.filters.role = { operator: 'ALL', operand: [] };
      wrapper.vm.formFields.platform = 'aws.bedrock';
      wrapper.vm.formFields.agentType = 'workload';
      wrapper.vm.updateFilter();
      // updateFilter debounces the count call by 200ms
      await new Promise((resolve) => { setTimeout(resolve, 250); });
      await flushPromises();

      const payload = TemplateApi.getDecisionCount.mock.calls.pop()[0];
      // scope AND access, flattened into the composed tree
      expect(payload.application).toEqual({
        operator: 'AND',
        operand: [
          {
            operator: 'OR',
            operand: [
              { operator: 'EQUALS', operand: { targetName: 'templateName', targetValue: 'aws.bedrock' } },
              { operator: 'EQUALS', operand: { targetName: 'aiAgentSource', targetValue: 'aws.bedrock' } },
            ],
          },
          { operator: 'EQUALS', operand: { targetName: 'name', targetValue: 'Billing' } },
        ],
      });
      expect(payload.account).toEqual({
        operator: 'AND',
        operand: [
          { operator: 'EQUALS', operand: { targetName: 'glossary.accountSubtype', targetValue: 'workload' } },
          { operator: 'EQUALS', operand: { targetName: 'name', targetValue: 'svc-*' } },
        ],
      });
    });
  });

  describe('Resource', () => {
    beforeEach(() => jest.resetModules());
    it('has application and resource filters', () => {
      mountComponent({ type: templateTypes.types.RESOURCE });
      expect(findByTestId(wrapper, 'FrApplicationFilter').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'FrResourceFilter').exists()).toBeTruthy();
    });
    it('takes the resource count from the top-level count, not the per-type breakdown', async () => {
      TemplateApi.getDecisionCount.mockImplementation(() => Promise.resolve({
        data: { count: 10, objects: { application: 1, resource: 20 } },
      }));
      mountComponent({ type: templateTypes.types.RESOURCE });
      await flushPromises();

      await wrapper.vm.setDecisionCount({}, ['resource'], {});
      expect(wrapper.vm.counts.resource).toBe(10);
      const emitted = wrapper.emitted('set-counts');
      expect(emitted[emitted.length - 1][0].objects.resource).toBe(10);
    });
  });

  describe('NHI application gating', () => {
    beforeEach(() => jest.resetModules());
    const nhiProps = {
      type: templateTypes.types.NONHUMANIDENTITY,
      value: {
        accountFilter: {},
        accountSelection: 'governance.editTemplate.allAccounts',
        appFilter: {},
        decisionFilter: {},
        formFields: {
          enableNonHumanIdentityGrant: true,
        },
        resourceFilter: {},
        singleApp: [],
      },
    };

    it('offers only application and object type filtering', async () => {
      ApplicationsApi.getApplication.mockResolvedValue({
        data: { objectTypes: [{ name: 'Agent', isNHI: true }] },
      });
      mountComponent({
        ...nhiProps,
        value: { ...nhiProps.value, singleApp: ['app-1'] },
      });
      await flushPromises();

      expect(findByTestId(wrapper, 'FrApplicationFilter').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'FrResourceFilter').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'object-type-filter').exists()).toBeTruthy();
      expect(wrapper.findComponent({ name: 'NhiResourceFilter' }).exists()).toBeFalsy();
    });

    it('emits toggle-valid false when active and no application is chosen', async () => {
      mountComponent({ ...nhiProps, isActiveTab: true });
      await flushPromises();

      const emitted = wrapper.emitted('toggle-valid');
      expect(emitted[emitted.length - 1]).toEqual([false]);
    });

    it('emits toggle-valid true when no application is chosen but the tab is inactive', async () => {
      mountComponent({ ...nhiProps, isActiveTab: false });
      await flushPromises();

      const emitted = wrapper.emitted('toggle-valid');
      expect(emitted[emitted.length - 1]).toEqual([true]);
    });

    it('emits toggle-valid true once an application is chosen', async () => {
      mountComponent({ ...nhiProps, isActiveTab: true });
      await flushPromises();

      // drive the same path the ApplicationFilter child uses: update-filter payload
      wrapper.vm.updateFilter({
        type: 'application',
        filter: {
          operator: 'OR',
          operand: [{ operator: 'EQUALS', operand: { targetName: 'id', targetValue: 'app-1' } }],
        },
        filterFields: {},
      });
      await flushPromises();

      const emitted = wrapper.emitted('toggle-valid');
      expect(emitted[emitted.length - 1]).toEqual([true]);
    });

    it('emits toggle-valid true when the tab is left', async () => {
      mountComponent({ ...nhiProps, isActiveTab: true });
      await flushPromises();
      expect(wrapper.emitted('toggle-valid').pop()).toEqual([false]);

      wrapper.setProps({ isActiveTab: false });
      await flushPromises();

      expect(wrapper.emitted('toggle-valid').pop()).toEqual([true]);
    });

    it('emits toggle-valid true for non-NHI types regardless of application state', async () => {
      mountComponent({
        type: templateTypes.types.RESOURCE,
        isActiveTab: true,
        value: {
          ...nhiProps.value,
          formFields: { enableResourceGrant: true },
        },
      });
      await flushPromises();

      const emitted = wrapper.emitted('toggle-valid');
      expect(emitted[emitted.length - 1]).toEqual([true]);
    });
  });
});
