/**
 * Copyright (c) 2025-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import store from '@/store';
import Customization from './Customization';
import i18n from '@/i18n';

describe('Customization', () => {
  let wrapper;
  const grantFilterProperties = {
    user: [
      { key: 'name', displayName: 'User Name' },
      { key: 'email', displayName: 'Email' },
    ],
    account: [
      { key: 'id', displayName: 'Account ID' },
    ],
  };

  const value = {
    columnConfig: {
      accounts: ['user.name', 'account.id'],
      entitlements: ['user.name'],
      roles: ['user.name'],
      entitlementComposition: ['application.application', 'entitlement.entitlement', 'review.flags', 'review.comments'],
      roleComposition: ['role.role', 'review.flags', 'review.comments'],
    },
  };

  const summary = {
    enableAccountGrant: true,
    enableEntitlementGrant: true,
    enableRoleGrant: true,
    enableEntitlementCompositionGrant: true,
    enableRoleCompositionGrant: true,
  };

  function mountComponent(customValue = value, customSummary = summary) {
    return mount(Customization, {
      props: {
        value: customValue,
        grantFilterProperties,
        summary: customSummary,
      },
      global: {
        plugins: [i18n],
      },
    });
  }

  beforeEach(() => {
    // riskScore stays selectable by default in these tests; the disabled state
    // is covered explicitly below
    store.replaceState({ SharedStore: { riskScoresEnabled: true } });
  });

  it('has tabs for each grant type', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const tabTitles = wrapper.findAll('btab').map((tab) => tab.attributes('title'));
    expect(tabTitles[0]).toContain('Accounts');
    expect(tabTitles[1]).toContain('Entitlements');
    expect(tabTitles[2]).toContain('Roles');
    expect(tabTitles[3]).toContain('Entitlement Composition');
    expect(tabTitles[4]).toContain('Role Composition');
  });

  it('does not have tabs for grant types that are not a part of the certification', async () => {
    const customSummary = {
      enableAccountGrant: true,
      enableEntitlementGrant: false,
      enableRoleGrant: true,
      enableEntitlementCompositionGrant: false,
      enableRoleCompositionGrant: false,
    };
    wrapper = mountComponent(value, customSummary);
    await flushPromises();

    const tabTitles = wrapper.findAll('btab').map((tab) => tab.attributes('title'));
    expect(tabTitles[0]).toContain('Accounts');
    expect(tabTitles[1]).toContain('Roles');
    expect(tabTitles.length).toBe(2);
  });

  it('passes correct props to CertColumnConfiguration for each tab', async () => {
    wrapper = mountComponent();
    await flushPromises();

    // Find all CertColumnConfiguration stubs
    const certColConfigs = wrapper.findAllComponents({ name: 'CertColumnConfiguration' });
    expect(certColConfigs.length).toBe(5);

    // Check that each CertColumnConfiguration receives the correct model-value and grant-type
    const grantTypes = ['accounts', 'entitlements', 'roles', 'entitlementComposition', 'roleComposition'];
    certColConfigs.forEach((colConfig, idx) => {
      expect(colConfig.props('modelValue')).toEqual(value.columnConfig[grantTypes[idx]]);
      expect(colConfig.props('grantFilterProperties')).toEqual(grantFilterProperties);
      expect(colConfig.props('grantType')).toBe(grantTypes[idx]);
    });
  });

  it('updates updatedColumnConfig when CertColumnConfiguration emits update:model-value', async () => {
    wrapper = mountComponent();
    await flushPromises();

    // Simulate update:model-value from the first CertColumnConfiguration (accounts)
    const certColConfigs = wrapper.findAllComponents({ name: 'CertColumnConfiguration' });
    await certColConfigs[0].vm.$emit('update:model-value', ['user.name']);
    await flushPromises();

    // The updatedColumnConfig for accounts should be updated
    expect(wrapper.vm.updatedColumnConfig.accounts).toEqual(['user.name']);
  });

  it('emits input event with updated columnConfig when updatedColumnConfig changes', async () => {
    wrapper = mountComponent();
    await flushPromises();

    // Simulate update:model-value from the first CertColumnConfiguration (accounts)
    const certColConfigs = wrapper.findAllComponents({ name: 'CertColumnConfiguration' });
    await certColConfigs[0].vm.$emit('update:model-value', ['user.name']);
    await flushPromises();

    // Should emit input with the new columnConfig
    expect(wrapper.emitted('input')).toBeTruthy();
    const lastEmitted = wrapper.emitted('input').pop()[0];
    expect(lastEmitted).toEqual({
      columnConfig: {
        accounts: ['user.name'],
        entitlements: ['user.name'],
        roles: ['user.name'],
        entitlementComposition: ['application.application', 'entitlement.entitlement', 'review.flags', 'review.comments'],
        identityProfile: ['user.user', 'review.riskScore', 'review.flags', 'review.comments'],
        roleComposition: ['role.role', 'review.flags', 'review.comments'],
        agentProfile: ['agent.agent', 'agent.platform', 'review.flags', 'review.comments'],
        agentAccess: ['agent.agent', 'review.flags', 'review.comments'],
        resource: ['application.application', 'resource.resource', 'review.flags', 'review.comments'],
        nonHumanIdentity: ['application.application', 'resource.resource', 'review.flags', 'review.comments'],
      },
      sortableColumnConfig: {
        accounts: [],
        entitlements: [],
        entitlementComposition: [],
        roleComposition: [],
        roles: [],
        identityProfile: [],
        agentProfile: [],
        agentAccess: [],
        resource: [],
        nonHumanIdentity: [],
      },
    });
  });

  it('shows a single Agent Profile tab for AGENTPROFILE type', async () => {
    wrapper = mount(Customization, {
      props: {
        value,
        grantFilterProperties,
        summary,
        type: 'AGENTPROFILE',
      },
      global: {
        plugins: [i18n],
      },
    });
    await flushPromises();

    const tabTitles = wrapper.findAll('btab').map((tab) => tab.attributes('title'));
    expect(tabTitles).toEqual(['Agent Profile']);

    const certColConfigs = wrapper.findAllComponents({ name: 'CertColumnConfiguration' });
    expect(certColConfigs.length).toBe(1);
    expect(certColConfigs[0].props('grantType')).toBe('agentProfile');
  });

  it('shows a single Agent Access tab for AGENTACCESS', async () => {
    wrapper = mount(Customization, {
      props: {
        value,
        grantFilterProperties,
        summary,
        type: 'AGENTACCESS',
      },
      global: {
        plugins: [i18n],
      },
    });
    await flushPromises();

    const tabTitles = wrapper.findAll('btab').map((tab) => tab.attributes('title'));
    expect(tabTitles).toEqual(['Agent Access']);

    const certColConfigs = wrapper.findAllComponents({ name: 'CertColumnConfiguration' });
    expect(certColConfigs.length).toBe(1);
    expect(certColConfigs[0].props('grantType')).toBe('agentAccess');
  });

  it('strips review.riskScore from defaults and saved configs when risk scoring is disabled', async () => {
    store.replaceState({ SharedStore: { riskScoresEnabled: false } });
    // saved config carries review.riskScore (saved while the feature was on)
    const savedWithRiskScore = {
      columnConfig: {
        ...value.columnConfig,
        identityProfile: ['user.user', 'review.riskScore', 'review.flags', 'review.comments'],
      },
    };
    wrapper = mountComponent(savedWithRiskScore);
    await flushPromises();

    const { columnConfig } = wrapper.emitted('input').pop()[0];
    Object.values(columnConfig).forEach((columns) => {
      expect(columns).not.toContain('review.riskScore');
    });
    // non-risk columns survive the strip
    expect(columnConfig.identityProfile).toEqual(['user.user', 'review.flags', 'review.comments']);
    // defaults are stripped too
    expect(wrapper.vm.updatedColumnConfig.entitlementComposition).toEqual(['application.application', 'entitlement.entitlement', 'review.flags', 'review.comments']);
  });

  it('keeps review.riskScore in defaults and saved configs when risk scoring is enabled', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const { columnConfig } = wrapper.emitted('input').pop()[0];
    expect(columnConfig.identityProfile).toContain('review.riskScore');
  });
});
