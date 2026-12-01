/**
 * Copyright (c) 2024-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { createAppContainer, findByTestId, findComponentByTestId } from '@forgerock/platform-shared/src/utils/testHelpers';
import { setupTestPinia } from '@forgerock/platform-shared/src/utils/testPiniaHelpers';
import { DOMWrapper, mount, flushPromises } from '@vue/test-utils';
import Notifications from '@kyvg/vue3-notification';
import * as CommonsApi from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import { getFormattedDateTime } from '@forgerock/platform-shared/src/utils/governance/temporalConstraints';
import i18n from '@/i18n';
import GovResourceTable from './index';

jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi');
// The account modal fetches the object-type schema when opened — without this
// mock the un-mocked axios call is captured as a console-error snapshot failure in CI
jest.mock('@forgerock/platform-shared/src/api/governance/ApplicationsApi');
jest.mock('@forgerock/platform-shared/src/api/CdnApi', () => ({
  getApplicationTemplateList: jest.fn().mockResolvedValue({
    consumer: {
      web: {
        '1_0-web': { id: 'web', displayName: 'Web Application', image: 'web.png' },
      },
    },
  }),
}));
const mockItems = [
  {
    item: {
      type: 'entitlementGrant',
    },
    user: {
      accountStatus: 'active',
    },
    account: {
      userPrincipalName: 'test1@forgerock.com',
    },
    application: {
      name: 'test',
      templateName: 'test',
    },
    catalog: {
      id: 'catalog-1',
    },
    assignment: {
      id: 'assignment-1',
    },
    relationship: {
      id: '1234',
      properties: {
        grantTypes: [{
          grantType: 'recon',
          id: '1234',
        }],
      },
    },
  },
];

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('GovResourceTable', () => {
  CommonsApi.getGlossarySchema = jest.fn().mockReturnValue(Promise.resolve({ data: {} }));
  CommonsApi.getIgaAccessRequest = jest.fn().mockResolvedValue({ data: { requireRequestJustification: false } });
  CommonsApi.getUserGrants = jest.fn().mockReturnValue(Promise.resolve({
    data: {
      result: mockItems,
      totalCount: 1,
    },
  }));
  async function mountComponent(overrideProps) {
    jest.clearAllMocks();
    setupTestPinia({ user: { userId: 'testId' } });
    const domWrapper = new DOMWrapper(document.body);
    const wrapper = mount(GovResourceTable, {
      attachTo: createAppContainer(),
      global: {
        plugins: [i18n, Notifications],
        mocks: {
          $bvModal: {
            show: jest.fn(),
            hide: jest.fn(),
          },
        },
      },
      props: {
        allowSelect: true,
        defaultSort: 'application.name',
        grantType: 'account',
        resourceName: 'directReportDetail',
        fields: [
          {
            key: 'appName',
            label: '',
          },
          {
            key: 'entitlementName',
            label: '',
          },
          {
            key: 'accountName',
            label: '',
          },
          {
            key: 'grantStartDate',
            label: '',
          },
          {
            key: 'grantEndDate',
            label: '',
          },
          {
            key: 'assignment',
            label: '',
          },
          {
            key: 'actions',
            label: '',
          },
        ],
        ...overrideProps,
      },
    });
    await flushPromises();
    return { wrapper, domWrapper };
  }

  it('should have a loading spinner then have a table', async () => {
    const { wrapper } = await mountComponent();
    const myAccessSpinner = wrapper.find('.spinner-border');
    expect(myAccessSpinner.exists()).toBeTruthy();
    wrapper.setProps({ items: mockItems });
    await flushPromises();
    const myAccessTable = findByTestId(wrapper, 'gov-resource-table');
    expect(myAccessTable.exists()).toBeTruthy();
  });

  it('should have an input to search my access review table if items are return', async () => {
    const { wrapper } = await mountComponent();
    const searchMyAccessReviewTable = findByTestId(wrapper, 'search-gov-resource-table');
    expect(searchMyAccessReviewTable.exists()).toBeTruthy();
  });

  it('shows the actions menu if passed in and account assignment is direct', async () => {
    const { wrapper } = await mountComponent();
    let actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    expect(actionOptionsMenu.exists()).toBeFalsy();
    let badge = findByTestId(wrapper, 'status-badge');
    expect(badge.exists()).toBeFalsy();

    // We set the resourceName to 'directReportDetails' to test that the actions
    // menu should be showing and the badge should be set to 'Direct'.
    await wrapper.setProps({ items: mockItems });
    actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    expect(actionOptionsMenu.exists()).toBeTruthy();
    badge = findByTestId(wrapper, 'status-badge');
    expect(badge.exists()).toBe(true);
    expect(badge.text()).toBe(wrapper.vm.directAssignment);
  });

  it('shows the actions menu if showViewDetails is true', async () => {
    const { wrapper } = await mountComponent({ showViewDetails: true, parentResourceName: 'role' });
    wrapper.setProps({
      grantType: 'entitlement',
      items: [
        {
          item: {
            type: '',
          },
          user: {
            accountStatus: 'active',
          },
          account: {
            userPrincipalName: 'test1@forgerock.com',
          },
          application: {
            name: 'test',
            templateName: 'test',
          },
        },
      ],
    });
    await flushPromises();
    const actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    expect(actionOptionsMenu.exists()).toBeTruthy();
  });

  it('shows the actions menu if showRequest is true', async () => {
    const { wrapper } = await mountComponent({ showViewDetails: true, showRequest: true, parentResourceName: 'role' });
    wrapper.setProps({
      grantType: 'entitlement',
      items: [
        {
          item: {
            type: '',
          },
          user: {
            accountStatus: 'active',
          },
          account: {
            userPrincipalName: 'test1@forgerock.com',
          },
          application: {
            name: 'test',
            templateName: 'test',
          },
        },
      ],
    });
    await flushPromises();
    const actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    expect(actionOptionsMenu.exists()).toBeTruthy();
  });

  it('does not have the actions menu if account assignment is not direct', async () => {
    const { wrapper } = await mountComponent();
    let actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    expect(actionOptionsMenu.exists()).toBeFalsy();
    let badge = findByTestId(wrapper, 'status-badge');
    expect(badge.exists()).toBeFalsy();

    // We set the relationship's grantType: 'role' to test that the actions
    // menu should now be hidden since it should only show if set to 'recon'
    // and the badge assignment set to 'Role-based'.
    await wrapper.setProps({
      items: [
        {
          item: {
            type: 'accountGrant',
          },
          user: {
            accountStatus: 'active',
          },
          account: {
            userPrincipalName: 'test1@forgerock.com',
          },
          application: {
            name: 'test',
            templateName: 'test',
          },
          relationship: {
            id: '4321',
            properties: {
              grantTypes: [{
                grantType: 'role',
                id: '4321',
              }],
            },
          },
        },
      ],
    });
    actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    expect(actionOptionsMenu.exists()).toBeFalsy();
    badge = findByTestId(wrapper, 'status-badge');
    expect(badge.text()).toBe(wrapper.vm.roleBasedAssignment);
  });

  it('should open revoke modal when revoke is clicked', async () => {
    const { wrapper, domWrapper } = await mountComponent({ showViewDetails: true, grantType: 'entitlement' });
    const revoke = jest.spyOn(wrapper.vm, 'showRevokeModal');
    await wrapper.setProps({ items: mockItems });
    const actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    await actionOptionsMenu.find('button').trigger('click');
    await domWrapper.find('#app > .menu li:nth-of-type(2) > a').trigger('click'); // Revoke menu item

    expect(revoke).toHaveBeenCalled();
  });

  it('should open request modal when request is clicked', async () => {
    const { wrapper, domWrapper } = await mountComponent({ showViewDetails: true, showRequest: true, grantType: 'entitlement' });
    const request = jest.spyOn(wrapper.vm, 'showRequestModal');
    await wrapper.setProps({ items: mockItems });
    const actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    await actionOptionsMenu.find('button').trigger('click');
    await domWrapper.find('#app > .menu li:nth-of-type(2) > a').trigger('click'); // Request menu item

    expect(request).toHaveBeenCalled();
  });

  it('sets itemToRequest with the item when showRequestModal is called', async () => {
    const { wrapper } = await mountComponent({ showViewDetails: true, showRequest: true, grantType: 'entitlement' });
    await wrapper.setProps({ items: mockItems });

    wrapper.vm.showRequestModal(mockItems[0]);
    await flushPromises();

    expect(wrapper.vm.itemToRequest).toEqual([mockItems[0]]);
  });

  it('emits assign-resources with { entitlementId, assignmentId } objects when submitRequest is called', async () => {
    const { wrapper } = await mountComponent({ showViewDetails: true, showRequest: true, grantType: 'entitlement' });
    await wrapper.setProps({ items: mockItems });

    wrapper.vm.showRequestModal(mockItems[0]);
    await flushPromises();
    wrapper.vm.submitRequest('business reason');
    await flushPromises();

    expect(wrapper.emitted('assign-resources')).toEqual([[
      {
        entitlements: [{
          entitlementId: mockItems[0]?.catalog?.id,
          assignmentId: mockItems[0]?.assignment?.id,
        }],
        justification: 'business reason',
      },
    ]]);
  });

  describe('account type forwarding to assign modal', () => {
    async function mountWithStore(overrideProps, sharedStoreState) {
      jest.clearAllMocks();
      setupTestPinia({ user: { userId: 'testId' } });
      const domWrapper = new DOMWrapper(document.body);
      const wrapper = mount(GovResourceTable, {
        attachTo: createAppContainer(),
        global: {
          plugins: [i18n, Notifications],
          mocks: {
            $bvModal: {
              show: jest.fn(),
              hide: jest.fn(),
            },
            $store: { state: { SharedStore: sharedStoreState } },
          },
        },
        props: {
          allowSelect: true,
          defaultSort: 'application.name',
          fields: [
            {
              key: 'appName',
              label: '',
            },
            {
              key: 'actions',
              label: '',
            },
          ],
          ...overrideProps,
        },
      });
      await flushPromises();
      return { wrapper, domWrapper };
    }

    it('passes show-account-type and provider to the assign modal for role entitlements when accountsEnabled', async () => {
      const accountTypeOptionsProvider = jest.fn();
      const { wrapper } = await mountWithStore({
        showViewDetails: true,
        grantType: 'entitlement',
        parentResourceName: 'alpha_role',
        accountTypeOptionsProvider,
      }, { accountsEnabled: true });

      expect(wrapper.vm.showAccountTypeField).toBe(true);
      const assignModal = wrapper.findComponent({ name: 'GovAssignResourceModal' });
      expect(assignModal.props('showAccountType')).toBe(true);
      expect(assignModal.props('accountTypeOptionsProvider')).toBe(accountTypeOptionsProvider);
    });

    it('keeps show-account-type false when accountsEnabled is false', async () => {
      const { wrapper } = await mountWithStore({
        showViewDetails: true,
        grantType: 'entitlement',
        parentResourceName: 'alpha_role',
      }, { accountsEnabled: false });

      const assignModal = wrapper.findComponent({ name: 'GovAssignResourceModal' });
      expect(assignModal.props('showAccountType')).toBe(false);
    });

    it('keeps show-account-type false for non-role parent resources', async () => {
      const { wrapper } = await mountWithStore({
        showViewDetails: true,
        grantType: 'entitlement',
        parentResourceName: 'account',
      }, { accountsEnabled: true });

      const assignModal = wrapper.findComponent({ name: 'GovAssignResourceModal' });
      expect(assignModal.props('showAccountType')).toBe(false);
    });

    it('keeps show-account-type false for non-entitlement grant types', async () => {
      const { wrapper } = await mountWithStore({
        showViewDetails: true,
        grantType: 'account',
        parentResourceName: 'alpha_role',
      }, { accountsEnabled: true });

      const assignModal = wrapper.findComponent({ name: 'GovAssignResourceModal' });
      expect(assignModal.props('showAccountType')).toBe(false);
    });
  });

  it('should show floating bar when row is selected, and show revoke modal when revoke button is clicked', async () => {
    const { wrapper } = await mountComponent({ showViewDetails: true, grantType: 'entitlement' });
    const revoke = jest.spyOn(wrapper.vm, 'showRevokeModal');
    await wrapper.setProps({ items: mockItems });
    wrapper.findAll('[role="row"]')[1].trigger('click');
    wrapper.findAll('[role="cell"]')[0].find('[type="checkbox"]').trigger('click');
    await flushPromises();
    wrapper.find('.floating-action-bar').findAll('[type="button"]')[1].trigger('click');

    expect(revoke).toHaveBeenCalled();
  });

  it('clearing the search input resets the query params', async () => {
    const { wrapper } = await mountComponent();
    const loadSpy = jest.spyOn(wrapper.vm, 'loadData');
    const searchMyAccessReviewTable = findComponentByTestId(wrapper, 'search-gov-resource-table');
    await searchMyAccessReviewTable.vm.$emit('input', 'test');
    await searchMyAccessReviewTable.vm.$emit('clear');

    expect(wrapper.vm.searchQuery).toBe('');
    expect(wrapper.vm.paginationPage).toBe(1);
    expect(loadSpy).toHaveBeenCalled();
  });

  it('can sort table by descending', async () => {
    const { wrapper } = await mountComponent();
    const loadSpy = jest.spyOn(wrapper.vm, 'loadData');
    wrapper.vm.sortChanged({ sortBy: 'appName', sortDesc: true });
    expect(wrapper.vm.sortDesc).toBe(true);
    expect(loadSpy).toBeCalled();
    expect(wrapper.emitted()['load-data'][1][0]).toStrictEqual({
      pageNumber: 0, pageSize: 10, sortBy: 'application.name', sortDir: 'desc', grantType: 'account',
    });
  });

  it('can sort table by ascending', async () => {
    const { wrapper } = await mountComponent();
    wrapper.vm.sortChanged({ sortBy: 'appName', sortDesc: false });
    expect(wrapper.emitted()['load-data'][1][0]).toStrictEqual({
      pageNumber: 0, pageSize: 10, sortBy: 'application.name', sortDir: 'asc', grantType: 'account',
    });
    wrapper.vm.sortChanged({ sortBy: 'accountName', sortDesc: false });
    expect(wrapper.emitted()['load-data'][2][0]).toStrictEqual({
      pageNumber: 0, pageSize: 10, sortBy: 'descriptor.idx./account.displayName', sortDir: 'asc', grantType: 'account',
    });
    wrapper.vm.sortChanged({ sortBy: 'entitlementName', sortDesc: false });
    expect(wrapper.emitted()['load-data'][3][0]).toStrictEqual({
      pageNumber: 0, pageSize: 10, sortBy: 'descriptor.idx./entitlement.displayName', sortDir: 'asc', grantType: 'account',
    });
    wrapper.vm.sortChanged({ sortBy: 'roleName', sortDesc: false });
    expect(wrapper.emitted()['load-data'][4][0]).toStrictEqual({
      pageNumber: 0, pageSize: 10, sortBy: 'role.name', sortDir: 'asc', grantType: 'account',
    });
    wrapper.vm.sortChanged({ sortBy: 'status', sortDesc: false });
    expect(wrapper.emitted()['load-data'][5][0]).toStrictEqual({
      pageNumber: 0, pageSize: 10, sortBy: '', sortDir: 'asc', grantType: 'account',
    });
    wrapper.vm.sortChanged({ sortBy: 'other', sortDesc: false });
    expect(wrapper.emitted()['load-data'][6][0]).toStrictEqual({
      pageNumber: 0, pageSize: 10, sortBy: null, sortDir: 'asc', grantType: 'account',
    });
  });

  it('emits sortBy of \'name\' when parent resource is role', async () => {
    const { wrapper } = await mountComponent();
    wrapper.setProps({ parentResourceName: 'alpha_role' });
    await flushPromises();
    wrapper.vm.loadData();
    expect(wrapper.emitted()['load-data'][1][0]).toStrictEqual({
      pageNumber: 0, pageSize: 10, sortBy: 'name', sortDir: 'asc', grantType: 'account',
    });
  });

  it('displays row cell name when parent resource is role', async () => {
    const { wrapper } = await mountComponent();
    await wrapper.setProps({ items: mockItems });
    await flushPromises();
    const roleAccountNameCell = wrapper.findAll('h2').filter((item) => item.text().includes('test'));
    expect(roleAccountNameCell[0].exists()).toBe(true);
  });

  it('can set page size', async () => {
    const { wrapper } = await mountComponent();
    wrapper.vm.loadData({ paginationPageSize: 20 });

    expect(wrapper.vm.paginationPageSize).toBe(20);
    expect(wrapper.emitted()['load-data']).toBeTruthy();
  });

  it('can set page', async () => {
    const { wrapper } = await mountComponent();
    wrapper.vm.loadData({ paginationPage: 2 });

    expect(wrapper.vm.paginationPage).toBe(2);
    expect(wrapper.emitted()['load-data']).toBeTruthy();
  });

  // The pagination wrapper must not receive an invalid 'role="pagination"' or a page-number 'aria-current' attribute (WCAG 4.1.2)
  it('pagination wrapper has no invalid role or aria-current attributes', async () => {
    const { wrapper } = await mountComponent({ totalCount: 1 });
    const pagination = wrapper.findComponent({ name: 'Pagination' });
    expect(pagination.exists()).toBeTruthy();
    expect(pagination.attributes('role')).toBeUndefined();
    expect(pagination.attributes('aria-current')).toBeUndefined();
  });

  describe('risk score column', () => {
    const riskItem = {
      ...mockItems[0],
      riskScore: {
        score: 82,
        coverage: 90,
        factorsUsed: 'isPrivileged',
        factorsUnset: '',
        factorsInvalid: '',
        factorsDisabled: '',
        factorDetail: JSON.stringify({
          isPrivileged: {
            score: 82,
            weight: 100,
            rawValue: true,
            label: 'Privileged Entitlement',
          },
        }),
        scoredAt: '2026-11-01T12:00:00Z',
      },
    };
    const riskFields = [
      { key: 'riskScore', label: '' },
      { key: 'actions', label: '' },
    ];

    it('renders a badge when showRiskScore is set and the item carries a score', async () => {
      const { wrapper } = await mountComponent({
        grantType: 'entitlement',
        showRiskScore: true,
        fields: riskFields,
      });
      wrapper.setProps({ items: [riskItem] });
      await flushPromises();
      expect(wrapper.find('[data-testid="risk-score-badge"]').exists()).toBe(true);
    });

    it('renders no badge without showRiskScore', async () => {
      const { wrapper } = await mountComponent({
        grantType: 'entitlement',
        fields: riskFields,
      });
      wrapper.setProps({ items: [riskItem] });
      await flushPromises();
      expect(wrapper.find('[data-testid="risk-score-badge"]').exists()).toBe(false);
    });

    it('opens the breakdown modal when a badge is clicked', async () => {
      const { wrapper } = await mountComponent({
        grantType: 'entitlement',
        showRiskScore: true,
        fields: riskFields,
      });
      wrapper.setProps({ items: [riskItem] });
      await flushPromises();
      await wrapper.find('[data-testid="risk-score-badge"]').trigger('click');
      await flushPromises();
      expect(wrapper.vm.riskModalItem.compositeId).toEqual(riskItem.compositeId);
      expect(wrapper.vm.riskModalItem.riskScore).toEqual(riskItem.riskScore);
      expect(wrapper.findComponent({ name: 'EntitlementRiskScoreModal' }).exists()).toBe(true);
    });

    it('maps the entity from the grant type for the modal', async () => {
      const { wrapper } = await mountComponent({
        grantType: 'role',
        showRiskScore: true,
        fields: riskFields,
      });
      wrapper.setProps({ items: [{ ...riskItem, role: { name: 'Payroll Admin' } }] });
      await flushPromises();
      expect(wrapper.vm.riskScoreEntity).toBe('role');
      await wrapper.find('[data-testid="risk-score-badge"]').trigger('click');
      await flushPromises();
      const modal = wrapper.findComponent({ name: 'EntitlementRiskScoreModal' });
      expect(modal.props('entity')).toBe('role');
      expect(modal.props('displayName')).toBe('Payroll Admin');
    });
  });

  describe('loadData()', () => {
    it('sets table items when data is successfully loaded', async () => {
      const { wrapper } = await mountComponent();
      wrapper.setProps({
        items: [
          {
            item: {
              type: 'roleMembership',
            },
            user: {
              accountStatus: 'active',
            },
            account: {
              userPrincipalName: 'test1@forgerock.com',
            },
            application: {
              name: 'test1',
              templateName: 'test1',
            },
          },
          {
            item: {
              type: 'roleMembership',
            },
            user: {
              accountStatus: 'active',
            },
            account: {
              userPrincipalName: 'test2@forgerock.com',
            },
            application: {
              name: 'test2',
              templateName: 'test2',
            },
          },
        ],
      });
      await wrapper.vm.$nextTick();
      expect(wrapper.vm.items[0].account.userPrincipalName).toBe('test1@forgerock.com');
      expect(wrapper.vm.items[1].account.userPrincipalName).toBe('test2@forgerock.com');
    });

    it('displays noData component when no my access are found', async () => {
      const { wrapper } = await mountComponent();
      wrapper.setProps({ items: [] });
      await flushPromises();
      expect(wrapper.vm.isNoResultsFirstLoad).toBe(true);
      const noData = findByTestId(wrapper, 'gov-resource-table-no-results-first-load');
      expect(noData.exists()).toBeTruthy();
    });
  });

  describe('loading prop behaviour', () => {
    it('loading prop set to true shows the spinner', async () => {
      const { wrapper } = await mountComponent();
      await wrapper.setProps({ loading: true });
      await flushPromises();
      const spinner = wrapper.find('.spinner-border');
      expect(spinner.exists()).toBeTruthy();
    });

    it('loading prop set to false hides the spinner and shows the table', async () => {
      const { wrapper } = await mountComponent();
      await wrapper.setProps({ items: mockItems, loading: false });
      await flushPromises();
      const table = findByTestId(wrapper, 'gov-resource-table');
      expect(table.exists()).toBeTruthy();
      const spinner = wrapper.find('.spinner-border');
      expect(spinner.exists()).toBeFalsy();
    });

    it('loading prop null (default) does not override internal isLoading state', async () => {
      // Mount without a loading prop — internal isLoading starts true (spinner visible)
      const { wrapper } = await mountComponent();
      expect(wrapper.find('.spinner-border').exists()).toBeTruthy();

      // Providing items drives isLoading to false via the items watcher
      await wrapper.setProps({ items: mockItems });
      await flushPromises();
      expect(wrapper.find('.spinner-border').exists()).toBeFalsy();
      const table = findByTestId(wrapper, 'gov-resource-table');
      expect(table.exists()).toBeTruthy();
    });
  });

  it('hides the search input when allowSearch is false', async () => {
    const { wrapper } = await mountComponent({ allowSearch: false });
    const searchInput = findByTestId(wrapper, 'search-gov-resource-table');
    expect(searchInput.exists()).toBeFalsy();
  });

  describe('handleRowClick()', () => {
    it('toggles _showDetails on the item when showViewDetails is true, grantType is not entitlement, and a row-details slot is provided', async () => {
      jest.clearAllMocks();
      setupTestPinia({ user: { userId: 'testId' } });
      const wrapper = mount(GovResourceTable, {
        attachTo: createAppContainer(),
        global: {
          plugins: [i18n, Notifications],
          mocks: {
            $bvModal: {
              show: jest.fn(),
              hide: jest.fn(),
            },
          },
        },
        props: {
          showViewDetails: true,
          grantType: 'account',
          fields: [{ key: 'appName', label: '' }],
          items: [{ id: 'item-1', name: 'Test Item' }],
        },
        slots: {
          'row-details': '<div>Row details slot content</div>',
        },
      });
      await flushPromises();

      const item = { id: 'item-1', name: 'Test Item' };

      // First click: _showDetails should be set to true
      wrapper.vm.handleRowClick(item);
      expect(item._showDetails).toBe(true);

      // Second click: _showDetails should toggle back to false
      wrapper.vm.handleRowClick(item);
      expect(item._showDetails).toBe(false);
    });

    it('opens the account modal with a cleaned grant when showViewDetails is true and grantType is account', async () => {
      const { wrapper } = await mountComponent({ showViewDetails: true });
      const accountGrant = {
        id: 'grant-1',
        account: {
          __NAME__: '2014',
          metadata: { created: '2024-01-01' },
          proxyAddresses: ['smtp:test@forgerock.com'],
        },
        application: { id: 'app-1', name: 'Test App' },
        descriptor: { idx: { '/account': { displayName: 'Test Account' } } },
        glossary: { idx: { '/account': { accountType: 'default' } } },
        keys: { accountId: 'system/App/__ACCOUNT__/123' },
      };

      wrapper.vm.handleRowClick(accountGrant);
      await flushPromises();

      expect(wrapper.vm.accountModalGrant.account).toEqual({ __NAME__: '2014' });
      expect(wrapper.vm.$bvModal.show).toHaveBeenCalledWith('gov-resource-account');
      // The original row's account object must not be mutated by the cleanup
      expect(accountGrant.account).toEqual({
        __NAME__: '2014',
        metadata: { created: '2024-01-01' },
        proxyAddresses: ['smtp:test@forgerock.com'],
      });
    });

    it('does not open the account modal when showViewDetails is false', async () => {
      const { wrapper } = await mountComponent();
      wrapper.vm.handleRowClick({ id: 'grant-1', account: { __NAME__: '2014' } });
      await flushPromises();

      expect(wrapper.vm.accountModalGrant).toBeNull();
      expect(wrapper.vm.$bvModal.show).not.toHaveBeenCalled();
    });
  });

  describe('onRowClicked()', () => {
    const mockAccountRow = {
      id: 'grant-1',
      item: { type: 'accountGrant' },
      account: { __NAME__: '2014' },
      application: { id: 'app-1', name: 'Test App' },
    };

    it('opens the account modal when an account row is clicked with showViewDetails', async () => {
      const { wrapper } = await mountComponent({ showViewDetails: true });
      await wrapper.setProps({ items: [mockAccountRow] });
      await flushPromises();

      const table = findByTestId(wrapper, 'gov-resource-table');
      await table.find('tbody tr').trigger('click');

      expect(wrapper.vm.accountModalGrant).toEqual(expect.objectContaining({ id: 'grant-1' }));
      expect(wrapper.vm.$bvModal.show).toHaveBeenCalledWith('gov-resource-account');
    });

    it('does not open the account modal when the click originates in the checkbox column', async () => {
      const { wrapper } = await mountComponent({ showViewDetails: true, items: [mockAccountRow] });
      await flushPromises();

      wrapper.vm.onRowClicked(
        wrapper.vm.itemsWithAssignment[0],
        0,
        { target: { closest: (selector) => (selector === '.checkbox-column' ? {} : null) } },
      );

      expect(wrapper.vm.accountModalGrant).toBeNull();
      expect(wrapper.vm.$bvModal.show).not.toHaveBeenCalled();
    });

    it('emits row-clicked instead of opening the account modal when externalViewDetails is set', async () => {
      const { wrapper } = await mountComponent({ showViewDetails: true, externalViewDetails: true, items: [mockAccountRow] });
      await flushPromises();

      wrapper.vm.onRowClicked(wrapper.vm.itemsWithAssignment[0], 0, {});

      expect(wrapper.vm.accountModalGrant).toBeNull();
      expect(wrapper.vm.$bvModal.show).not.toHaveBeenCalled();
      expect(wrapper.emitted('row-clicked')).toEqual([[wrapper.vm.itemsWithAssignment[0]]]);
    });

    it('opens the entitlement details modal when an entitlement row is clicked', async () => {
      const { wrapper } = await mountComponent({ showViewDetails: true, grantType: 'entitlement' });
      await wrapper.setProps({ items: mockItems });
      await flushPromises();

      const table = findByTestId(wrapper, 'gov-resource-table');
      await table.find('tbody tr').trigger('click');

      expect(wrapper.vm.accountModalGrant).toBeNull();
      expect(wrapper.vm.$bvModal.show).toHaveBeenCalledWith('gov-resource');
      expect(wrapper.emitted('row-clicked')).toBeFalsy();
    });
  });

  describe('method getResourceDisplayName should return correct displayName', () => {
    it('item with descriptor should return property displayName value', async () => {
      const { wrapper } = await mountComponent();
      const item = {
        descriptor: {
          idx: {
            '/account': {
              displayName: 'Account name',
            },
          },
        },
      };
      const resourceDisplayName = wrapper.vm.getResourceDisplayName(item, '/account');

      expect(resourceDisplayName).toBe('Account name');
    });

    it('item without displayName property should return undefined', async () => {
      const { wrapper } = await mountComponent();
      const item = {
        descriptor: {
          idx: {
            '/account': {},
          },
        },
      };
      const resourceDisplayName = wrapper.vm.getResourceDisplayName(item, '/account');

      expect(resourceDisplayName).toBeUndefined();
    });

    it('item without resource property should return undefined', async () => {
      const { wrapper } = await mountComponent();
      const item = {
        descriptor: {
          idx: {
            '/account': {
              displayName: 'Account name',
            },
          },
        },
      };
      const resourceDisplayName = wrapper.vm.getResourceDisplayName(item, '/entitlement');

      expect(resourceDisplayName).toBeUndefined();
    });

    it('item without idx property should return undefined', async () => {
      const { wrapper } = await mountComponent();
      const item = { descriptor: {} };
      const resourceDisplayName = wrapper.vm.getResourceDisplayName(item, '/account');

      expect(resourceDisplayName).toBeUndefined();
    });

    it('item without descriptor property should return undefined', async () => {
      const { wrapper } = await mountComponent();
      const item = {};
      const resourceDisplayName = wrapper.vm.getResourceDisplayName(item, '/account');

      expect(resourceDisplayName).toBeUndefined();
    });
  });

  it('should show extend action only if grantEndDate is present in the table row', async () => {
    const { wrapper, domWrapper } = await mountComponent({ showViewDetails: true });
    wrapper.setProps({
      items: [
        {
          assignment: 'DIRECT',
          item: {
            type: 'roleMembership',
            decision: {
              accessRequest: {
                grantEndDate: new Date('2025-07-02').toISOString(),
              },
            },
          },
          user: {
            accountStatus: 'active',
          },
          account: {
            userPrincipalName: 'test1@forgerock.com',
          },
          application: {
            name: 'test1',
            templateName: 'test1',
          },
        },
      ],
    });
    await flushPromises();
    const actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    await actionOptionsMenu.find('button').trigger('click');
    await flushPromises();

    const extendAction = domWrapper.find('[test-id="extend-grant-action"]');
    expect(extendAction.exists()).toBe(true);
  });

  it('should not crash and not show extend action when item.item is undefined (e.g. notification rows)', async () => {
    const { wrapper, domWrapper } = await mountComponent({ showViewDetails: true });
    wrapper.setProps({
      items: [
        {
          assignment: 'DIRECT',
          user: {
            accountStatus: 'active',
          },
        },
      ],
    });
    await flushPromises();
    const actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    await actionOptionsMenu.find('button').trigger('click');
    await flushPromises();

    const extendAction = domWrapper.find('[test-id="extend-grant-action"]');
    expect(extendAction.exists()).toBe(false);
  });

  it('should not show extend action only if grantEndDate is absent in the table row', async () => {
    const { wrapper, domWrapper } = await mountComponent({ showViewDetails: true });
    wrapper.setProps({
      items: [
        {
          assignment: 'DIRECT',
          item: {
            type: 'roleMembership',
          },
          user: {
            accountStatus: 'active',
          },
          account: {
            userPrincipalName: 'test1@forgerock.com',
          },
          application: {
            name: 'test1',
            templateName: 'test1',
          },
        },
      ],
    });
    await flushPromises();
    const actionOptionsMenu = findByTestId(wrapper, 'actions-relationship-menu');
    await actionOptionsMenu.find('button').trigger('click');
    await flushPromises();

    const extendAction = domWrapper.find('[test-id="extend-grant-action"]');
    expect(extendAction.exists()).toBe(false);
  });

  it('should display formatted grant end date in the table row', async () => {
    const { wrapper } = await mountComponent({ showViewDetails: true });
    wrapper.setProps({
      items: [
        {
          assignment: 'DIRECT',
          item: {
            type: 'roleMembership',
            decision: {
              accessRequest: {
                grantEndDate: new Date('2025-07-02').toISOString(),
              },
            },
          },
          user: {
            accountStatus: 'active',
          },
          account: {
            userPrincipalName: 'test1@forgerock.com',
          },
          application: {
            name: 'test1',
            templateName: 'test1',
          },
        },
      ],
    });
    await flushPromises();
    const grantEndDate = getFormattedDateTime(new Date('2025-07-02').toISOString());
    expect(wrapper.text()).toContain(grantEndDate);
  });
});
