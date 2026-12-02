/**
 * Copyright (c) 2025-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import * as CommonsApi from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import * as EntitlementApi from '@forgerock/platform-shared/src/api/governance/EntitlementApi';
import { createAppContainer } from '@forgerock/platform-shared/src/utils/testHelpers';
import FrSearchInput from '@forgerock/platform-shared/src/components/SearchInput';
import { createRouter, createWebHistory } from 'vue-router';
import EntitlementRiskScoreModal from '@forgerock/platform-shared/src/components/governance/RiskScore/EntitlementRiskScoreModal';
import EntitlementList from './EntitlementList';
import i18n from '@/i18n';
import store from '@/store';
import { setupTestPinia } from '../../../../utils/testPiniaHelpers';

jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi');
jest.mock('@forgerock/platform-shared/src/api/governance/EntitlementApi');
jest.mock('@forgerock/platform-shared/src/utils/appSharedUtils', () => ({
  getApplicationLogo: jest.fn().mockReturnValue('app_logo.png'),
  getApplicationDisplayName: jest.fn().mockReturnValue('app display name'),
}));

describe('EntitlementList', () => {
  let wrapper;
  let routerPushSpy;

  const router = createRouter({
    history: createWebHistory(),
    routes: [
      {
        path: '/entitlements',
        name: 'Entitlements',
        component: EntitlementList,
      },
      {
        path: '/entitlements/:entitlementId',
        name: 'EntitlementDetails',
        component: { template: '<div />' },
      },
    ],
  });

  function mountComponent(propsData = {}) {
    setupTestPinia({ user: {} });
    store.replaceState({
      SharedStore: {
        webStorageAvailable: true,
      },
    });
    jest.clearAllMocks();
    EntitlementApi.getEntitlementList.mockImplementation(() => Promise.resolve({
      data: {
        result: [
          {
            id: 'ent-1',
            application: {
              name: 'TargetApp',
              templateName: 'servicenow',
              templateVersion: '3.3',
            },
            descriptor: {
              idx: {
                '/entitlement': {
                  displayName: 'template_read_global',
                },
              },
            },
            entitlementOwner: [
              {
                id: 'bfd816e1-b9fe-4ea9-90f5-45e2e906cdfc',
                userName: 'christian.marnell',
                givenName: 'Christian',
                sn: 'Marnell',
                mail: 'christian.marnell@example.com',
              },
            ],
            item: {
              accountAttribute: '__user_group_ids__',
              objectType: 'Group',
            },
          },
        ],
      },
    }));
    router.push('/entitlements');
    routerPushSpy = jest.spyOn(router, 'push');
    return mount(EntitlementList, {
      attachTo: createAppContainer(),
      global: {
        plugins: [i18n, router],
        directives: {
          'resizable-table': jest.fn(),
        },
      },
      props: propsData,
    });
  }

  EntitlementApi.getEntitlementList.mockImplementation(() => Promise.resolve({
    data: {
      result: [
        {
          application: {
            name: 'TargetApp',
            templateName: 'servicenow',
            templateVersion: '3.3',
          },
          descriptor: {
            idx: {
              '/entitlement': {
                displayName: 'template_read_global',
              },
            },
          },
          entitlementOwner: [
            {
              id: 'bfd816e1-b9fe-4ea9-90f5-45e2e906cdfc',
              userName: 'christian.marnell',
              givenName: 'Christian',
              sn: 'Marnell',
              mail: 'christian.marnell@example.com',
            },
          ],
          item: {
            accountAttribute: '__user_group_ids__',
            objectType: 'Group',
          },
        },
      ],
    },
  }));

  CommonsApi.getResource.mockImplementation(() => Promise.resolve({
    data: {
      result: [
        {
          id: 'appId',
          name: 'appName',
        },
      ],
    },
  }));

  EntitlementApi.getApplicationList.mockImplementation(() => Promise.resolve({
    data: { totalCount: 1 },
  }));

  CommonsApi.getFilterSchema.mockResolvedValue({ data: {} });

  it('has columns for entitlement, display name, owner, object type, and account attribute', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const entitlementRow = wrapper.find('thead tr');
    expect(entitlementRow.text()).toMatch('Entitlement');
    expect(entitlementRow.text()).toMatch('Display Name');
    expect(entitlementRow.text()).toMatch('Owner');
    expect(entitlementRow.text()).toMatch('Object Type');
    expect(entitlementRow.text()).toMatch('Account Attribute');
  });

  it('shows the entitlement app name and type', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const entitlementRow = wrapper.find('tbody tr');
    expect(entitlementRow.text()).toMatch('TargetApp');
    expect(entitlementRow.text()).toMatch('app display name');
  });

  it('shows entitlement owner', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const entitlementRow = wrapper.find('tbody tr');
    expect(entitlementRow.text()).toMatch('Christian Marnell');
    expect(entitlementRow.text()).toMatch('christian.marnell');
  });

  it('hides the risk score column by default — hosts opt in via showRiskScore', async () => {
    wrapper = mountComponent();
    await flushPromises();

    expect(wrapper.find('thead tr').text()).not.toMatch('Risk score');
  });

  it('shows the risk score badge with band styling when the record carries a riskScore', async () => {
    EntitlementApi.getEntitlementList.mockImplementationOnce(() => Promise.resolve({
      data: {
        result: [
          {
            id: 'ent-risk',
            application: {
              name: 'TargetApp',
              templateName: 'servicenow',
              templateVersion: '3.3',
            },
            descriptor: {
              idx: {
                '/entitlement': {
                  displayName: 'template_read_global',
                },
              },
            },
            entitlementOwner: [],
            item: {
              accountAttribute: '__user_group_ids__',
              objectType: 'Group',
            },
            riskScore: {
              score: 34,
              coverage: 54,
              factorsUsed: 'roleGovernance|holderCount',
              factorsUnset: 'entitlementCriticality',
              factorsInvalid: '',
              factorsDisabled: 'policyConflictCount',
              factorDetail: JSON.stringify({
                roleGovernance: {
                  score: 100, weight: 18, rawValue: 1, label: 'Role Governance',
                },
                holderCount: {
                  score: 2, weight: 12, rawValue: 13, label: 'Number of Holders',
                },
              }),
              scoredAt: '2026-10-01T18:12:00Z',
              configVersion: 'default-v1.5.0',
            },
          },
        ],
      },
    }));

    wrapper = mountComponent({ showRiskScore: true });
    await flushPromises();

    const badge = wrapper.find('[data-testid="risk-score-badge"]');
    expect(badge.exists()).toBe(true);
    expect(badge.text()).toContain('34');
    expect(badge.classes()).toContain('risk-score-badge--warning');
  });

  it('renders a blank indicator in the risk score column when the record has no riskScore', async () => {
    wrapper = mountComponent({ showRiskScore: true });
    await flushPromises();

    const badge = wrapper.find('[data-testid="risk-score-badge"]');
    expect(badge.exists()).toBe(false);
    // riskScore column sits before the sticky actions column
    const riskCell = wrapper.find('tbody tr td:nth-last-child(2)');
    expect(riskCell.text()).toBe('--');
  });

  it('opens the risk score modal from the badge and closes it', async () => {
    EntitlementApi.getEntitlementList.mockImplementationOnce(() => Promise.resolve({
      data: {
        result: [
          {
            id: 'ent-risk-modal',
            application: {
              name: 'TargetApp',
              templateName: 'servicenow',
              templateVersion: '3.3',
            },
            descriptor: {
              idx: {
                '/entitlement': {
                  displayName: 'template_read_global',
                },
              },
            },
            entitlementOwner: [],
            item: {
              accountAttribute: '__user_group_ids__',
              objectType: 'Group',
            },
            riskScore: {
              score: 34,
              coverage: 54,
              factorsUsed: 'roleGovernance',
              factorsUnset: '',
              factorsInvalid: '',
              factorsDisabled: '',
              factorDetail: JSON.stringify({
                roleGovernance: {
                  score: 100, weight: 18, rawValue: 1, label: 'Role Governance',
                },
              }),
              scoredAt: '2026-10-01T18:12:00Z',
              configVersion: 'default-v1.5.0',
            },
          },
        ],
      },
    }));

    wrapper = mountComponent({ showRiskScore: true });
    await flushPromises();

    await wrapper.find('[data-testid="risk-score-badge"]').trigger('click');
    await flushPromises();

    expect(wrapper.vm.riskModalItem).not.toBeNull();
    expect(wrapper.vm.riskModalParsed.score).toBe(34);
    expect(wrapper.text()).toContain('template_read_global');

    // Closing resets the selected row
    wrapper.vm.riskModalItem = null;
    await flushPromises();
    expect(wrapper.findComponent(EntitlementRiskScoreModal).exists()).toBe(false);
  });

  it('shows an avatar for each entitlement owner and an overflow badge when there are more owners than the avatar limit', async () => {
    EntitlementApi.getEntitlementList.mockImplementationOnce(() => Promise.resolve({
      data: {
        result: [
          {
            application: {
              name: 'TargetApp',
              templateName: 'servicenow',
              templateVersion: '3.3',
            },
            descriptor: {
              idx: {
                '/entitlement': {
                  displayName: 'template_read_global',
                },
              },
            },
            entitlementOwner: [
              {
                id: 'owner-1', userName: 'owner.one', givenName: 'Owner', sn: 'One',
              },
              {
                id: 'owner-2', userName: 'owner.two', givenName: 'Owner', sn: 'Two',
              },
              {
                id: 'owner-3', userName: 'owner.three', givenName: 'Owner', sn: 'Three',
              },
              {
                id: 'owner-4', userName: 'owner.four', givenName: 'Owner', sn: 'Four',
              },
            ],
            item: {
              accountAttribute: '__user_group_ids__',
              objectType: 'Group',
            },
          },
        ],
      },
    }));

    wrapper = mountComponent();
    await flushPromises();

    const entitlementRow = wrapper.find('tbody tr');
    expect(entitlementRow.findAll('[data-testid="avatar-item"]')).toHaveLength(3);

    const overflowBadge = entitlementRow.find('[data-testid="overflow-badge"]');
    expect(overflowBadge.exists()).toBe(true);
    expect(overflowBadge.text()).toContain('+1');
  });

  it('clicking column picker button should show the column picker modal', async () => {
    wrapper = mountComponent();
    await flushPromises();

    wrapper.vm.openColumnsModal();
    expect(wrapper.vm.pickerProps.show).toBe(true);
  });

  it('should maintain all available columns in the picker when some are deselected and preserve actions column', async () => {
    wrapper = mountComponent({ showRiskScore: true });
    await flushPromises();

    // Total fields defined in tableFields is 7 (including actions and riskScore)
    expect(wrapper.vm.tableFields.length).toBe(7);
    expect(wrapper.vm.activeColumns.length).toBe(7);

    // Simulate unticking a column by emitting update:activeColumns with only 4 columns (excluding actions and one other)
    // The columns being sent from the modal WON'T have actions
    const updatedColumns = wrapper.vm.tableFields.slice(0, 4);
    expect(updatedColumns.find((c) => c.key === 'actions')).toBeUndefined();

    const columnPicker = wrapper.findComponent({ name: 'ColumnPicker' });
    await columnPicker.vm.$emit('update:activeColumns', updatedColumns);

    // activeColumns should now have 5 (the 4 sent + the preserved actions)
    expect(wrapper.vm.activeColumns.length).toBe(5);
    expect(wrapper.vm.activeColumns.find((c) => c.key === 'actions')).toBeDefined();

    // Table fields should remain 7
    expect(wrapper.vm.tableFields.length).toBe(7);
    // Available columns passed to picker should still be 7
    expect(columnPicker.props('availableColumns').length).toBe(7);
  });

  it('shows account attribute', async () => {
    wrapper = mountComponent();
    await flushPromises();
    const entitlementRow = wrapper.find('tbody tr');
    expect(entitlementRow.text()).toMatch('__user_group_ids__');
  });

  it('shows object type', async () => {
    wrapper = mountComponent();
    await flushPromises();
    const entitlementRow = wrapper.find('tbody tr');
    expect(entitlementRow.text()).toMatch('Group');
  });

  it('filter toggle button has an accessible name and expanded state', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const filterToggle = wrapper.find('[data-testid="filter-toggle"]');
    expect(filterToggle.attributes('aria-expanded')).toBe('false');
    expect(filterToggle.attributes('aria-controls')).toBe('entitlement-filters-panel');
    expect(filterToggle.attributes('aria-labelledby')).toBe('entitlement-filter-toggle-label');

    await filterToggle.trigger('click');
    expect(filterToggle.attributes('aria-expanded')).toBe('true');

    const label = wrapper.find('#entitlement-filter-toggle-label');
    expect(label.text()).toBe('Hide Filters');

    await filterToggle.trigger('click');
    expect(filterToggle.attributes('aria-expanded')).toBe('false');
    expect(wrapper.find('#entitlement-filter-toggle-label').text()).toBe('Show Filters');
  });

  it('column picker button has an accessible name and opens the column picker modal', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const columnsToggle = wrapper.find('[data-testid="column-picker-toggle"]');
    expect(columnsToggle.attributes('aria-label')).toBe('Customize Columns');

    await columnsToggle.trigger('click');
    expect(wrapper.vm.pickerProps.show).toBe(true);
  });

  it('can filter by application', async () => {
    wrapper = mountComponent();
    await flushPromises();

    wrapper.findComponent('[label="Select application"]').vm.$emit('input', 'managed/resource/appId');
    await flushPromises();

    expect(EntitlementApi.getEntitlementList).toHaveBeenLastCalledWith(
      'entitlement',
      {
        fields: 'application,descriptor,entitlementOwner,item,glossary,riskScore',
        pageSize: 10,
        pagedResultsOffset: 0,
        queryFilter: 'application.id eq "appId"',
        sortKeys: 'application.name',
      },
    );
  });

  it('can filter by entitlement owner', async () => {
    wrapper = mountComponent();
    await flushPromises();

    wrapper.findComponent('[label="Entitlement Owner"]').vm.$emit('input', 'userQuery');
    await flushPromises();

    expect(EntitlementApi.getEntitlementList).toHaveBeenLastCalledWith(
      'entitlement',
      {
        fields: 'application,descriptor,entitlementOwner,item,glossary,riskScore',
        pageSize: 10,
        pagedResultsOffset: 0,
        queryFilter: '(entitlementOwner.userName co "userQuery" or entitlementOwner.givenName co "userQuery" or entitlementOwner.sn co "userQuery")',
        sortKeys: 'application.name',
      },
    );
  });

  it('can filter by entitlement owner, app, and entitlement name at the same time', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const search = wrapper.findComponent(FrSearchInput);
    search.vm.$emit('input', 'test');
    await flushPromises();
    search.vm.$emit('search');
    wrapper.findComponent('[label="Select application"]').vm.$emit('input', 'managed/resource/appId');
    wrapper.findComponent('[label="Entitlement Owner"]').vm.$emit('input', 'userQuery');
    await flushPromises();

    expect(EntitlementApi.getEntitlementList).toHaveBeenLastCalledWith(
      'entitlement',
      {
        fields: 'application,descriptor,entitlementOwner,item,glossary,riskScore',
        pageSize: 10,
        pagedResultsOffset: 0,
        queryFilter: '(descriptor.idx./entitlement.displayName co "test") and (application.id eq "appId" and (entitlementOwner.userName co "userQuery" or entitlementOwner.givenName co "userQuery" or entitlementOwner.sn co "userQuery"))',
        sortKeys: 'application.name',
      },
    );
  });

  describe('embedded application scoping', () => {
    it('force-scopes queries to the embedding application', async () => {
      wrapper = mountComponent({ applicationIds: ['app-1'] });
      await flushPromises();

      expect(EntitlementApi.getEntitlementList).toHaveBeenLastCalledWith(
        'entitlement',
        expect.objectContaining({
          queryFilter: '(application.id eq \'app-1\')',
        }),
      );
    });

    it('combines the forced application filter with the owner filter', async () => {
      wrapper = mountComponent({ applicationIds: ['app-1'] });
      await flushPromises();

      wrapper.findComponent('[label="Entitlement Owner"]').vm.$emit('input', 'userQuery');
      await flushPromises();

      expect(EntitlementApi.getEntitlementList).toHaveBeenLastCalledWith(
        'entitlement',
        expect.objectContaining({
          queryFilter: '((entitlementOwner.userName co "userQuery" or entitlementOwner.givenName co "userQuery" or entitlementOwner.sn co "userQuery")) and (application.id eq \'app-1\')',
        }),
      );
    });

    it('combines the forced application filter with search and the owner filter', async () => {
      wrapper = mountComponent({ applicationIds: ['app-1'] });
      await flushPromises();

      const search = wrapper.findComponent(FrSearchInput);
      search.vm.$emit('input', 'test');
      await flushPromises();
      search.vm.$emit('search');
      wrapper.findComponent('[label="Entitlement Owner"]').vm.$emit('input', 'userQuery');
      await flushPromises();

      expect(EntitlementApi.getEntitlementList).toHaveBeenLastCalledWith(
        'entitlement',
        expect.objectContaining({
          queryFilter: '((descriptor.idx./entitlement.displayName co "test") and ((entitlementOwner.userName co "userQuery" or entitlementOwner.givenName co "userQuery" or entitlementOwner.sn co "userQuery"))) and (application.id eq \'app-1\')',
        }),
      );
    });

    it('hides the page header and application select but keeps the owner filter', async () => {
      wrapper = mountComponent({ applicationIds: ['app-1'] });
      await flushPromises();

      expect(wrapper.findComponent({ name: 'FrHeader' }).exists()).toBe(false);
      expect(wrapper.findComponent('[label="Select application"]').exists()).toBe(false);
      expect(wrapper.findComponent('[label="Entitlement Owner"]').exists()).toBe(true);
    });

    it('skips the add-entitlement application probe when embedded', async () => {
      wrapper = mountComponent({ applicationIds: ['app-1'] });
      await flushPromises();

      expect(EntitlementApi.getApplicationList).not.toHaveBeenCalled();
      expect(wrapper.vm.showAddButton).toBe(false);
    });

    it('includes the origin query params when navigating to entitlement details', async () => {
      wrapper = mountComponent({ applicationIds: ['app-1'], applicationName: 'My App' });
      await flushPromises();

      await wrapper.find('tbody tr').trigger('click');
      await flushPromises();

      const pushArg = routerPushSpy.mock.calls.find(
        (call) => call[0] && call[0].name === 'EntitlementDetails',
      );
      expect(pushArg[0]).toEqual({
        name: 'EntitlementDetails',
        params: { entitlementId: expect.any(String) },
        query: { originAppId: 'app-1', originAppName: 'My App' },
      });
    });

    it('includes the originating side tab in the origin query params when hosted under one', async () => {
      wrapper = mountComponent({ applicationIds: ['app-1'], applicationName: 'My App', objectTab: 'entitlements' });
      await flushPromises();

      await wrapper.find('tbody tr').trigger('click');
      await flushPromises();

      const pushArg = routerPushSpy.mock.calls.find(
        (call) => call[0] && call[0].name === 'EntitlementDetails',
      );
      expect(pushArg[0]).toEqual({
        name: 'EntitlementDetails',
        params: { entitlementId: expect.any(String) },
        query: { originAppId: 'app-1', originAppName: 'My App', originObjectTab: 'entitlements' },
      });
    });

    it('does not include origin query params when standalone', async () => {
      wrapper = mountComponent();
      await flushPromises();

      await wrapper.find('tbody tr').trigger('click');
      await flushPromises();

      const pushArg = routerPushSpy.mock.calls.find(
        (call) => call[0].name === 'EntitlementDetails',
      );
      expect(pushArg[0].query).toBeUndefined();
    });
  });
});
