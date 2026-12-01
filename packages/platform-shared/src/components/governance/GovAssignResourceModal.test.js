/**
 * Copyright (c) 2024-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import { mockValidation } from '@forgerock/platform-shared/src/testing/utils/mockValidation';
import { runA11yTest } from '@forgerock/platform-shared/src/utils/testHelpers';
import * as EntitlementApi from '@forgerock/platform-shared/src/api/governance/EntitlementApi';
import * as CommonsApi from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import i18n from '@/i18n';
import GovAssignResourceModal from './GovAssignResourceModal';

jest.mock('@forgerock/platform-shared/src/api/CdnApi', () => ({
  getApplicationTemplateList: jest.fn().mockResolvedValue({}),
}));

jest.mock('lodash', () => ({
  ...jest.requireActual('lodash'),
  debounce: (fn) => Object.assign(fn, { cancel: () => {} }),
}));

jest.mock('@forgerock/platform-shared/src/api/governance/EntitlementApi');
jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi');

EntitlementApi.getApplicationList.mockResolvedValue({
  data: { result: [] },
});

CommonsApi.getUserGrants.mockResolvedValue({
  data: { result: [] },
});

mockValidation(['required']);

const mountComponent = (propsData = {}) => mount(GovAssignResourceModal, {
  global: {
    plugins: [i18n],
  },
  props: {
    entitlementOptions: [{ text: 'EntitlementText', value: 'value' }],
    isTesting: true,
    resourceType: 'entitlements',
    ...propsData,
  },
});

/**
 * Advances the modal from step 0 (application picker) to step 1 (entitlement selection)
 * by emitting a selected:option event and clicking Next.
 */
async function advanceToStepOne(wrapper) {
  const selectApplicationField = wrapper.findComponent('[label="Select application"]');
  selectApplicationField.vm.$emit('selected:option', { name: 'testApp', icon: 'icon.svg' });
  await flushPromises();
  const nextButton = wrapper.findAllComponents('[type="button"]').filter((item) => item.text().includes('Next'))[0];
  await nextButton.trigger('click');
  await flushPromises();
}

/**
 * Mounts the modal ready to submit a grant: preselects a single application,
 * entitlement, and account by setting the entitlement-selection step (stepIndex 1)
 * state directly, avoiding multiselect DOM interaction complexity.
 */
async function mountReadyToGrant() {
  const wrapper = mountComponent({
    parentResourceName: 'role',
    userId: 'user-1',
    entitlementOptions: [{ text: 'EntitlementText', value: 'value', assignmentId: 'assign-1' }],
  });
  await flushPromises();

  wrapper.vm.stepIndex = 1;
  wrapper.vm.selectedApplication = 'managed/application/app-1';
  wrapper.vm.selectedEntitlements = ['value'];
  wrapper.vm.selectedAccountId = 'acc-only';
  await flushPromises();

  return wrapper;
}

const accountTypeOptionsStub = [
  { text: 'Default', value: 'default' },
  { text: 'Secondary', value: 'secondary' },
];

/**
 * Mounts the modal with account type enabled: provider resolving two types, the
 * application preselected, and step 1 (entitlement selection) set directly.
 */
async function mountReadyToGrantWithAccountType(overrideProps = {}) {
  const accountTypeOptionsProvider = jest.fn().mockResolvedValue(accountTypeOptionsStub);
  const wrapper = mountComponent({
    parentResourceName: 'role',
    showAccountType: true,
    accountTypeOptionsProvider,
    ...overrideProps,
  });
  await flushPromises();

  wrapper.vm.stepIndex = 1;
  wrapper.vm.selectedApplication = 'managed/application/app-1';
  await flushPromises();
  wrapper.vm.loadAccountTypeOptions();
  await flushPromises();

  return { wrapper, accountTypeOptionsProvider };
}

describe('GovAssignResourceModal Component', () => {
  it('queries applications via getApplicationList with disconnected filter when resourceType is roles', async () => {
    mountComponent({ parentResourceName: 'role', resourceType: 'roles' });
    await flushPromises();

    expect(EntitlementApi.getApplicationList).toHaveBeenCalledWith(
      'application',
      expect.objectContaining({
        queryFilter: expect.stringContaining('!(application.isDisconnected eq "true")'),
      }),
      false,
      'createEntitlement',
    );
  });

  it('queries applications with disconnected filter when granting entitlements from a role details page', async () => {
    mountComponent({ parentResourceName: 'alpha_role', resourceType: 'entitlements' });
    await flushPromises();

    expect(EntitlementApi.getApplicationList).toHaveBeenCalledWith(
      'application',
      expect.objectContaining({
        queryFilter: expect.stringContaining('!(application.isDisconnected eq "true")'),
      }),
      false,
      'createEntitlement',
    );
  });

  it('queries applications via getApplicationList without disconnected filter when the parent is not a role', async () => {
    mountComponent({ parentResourceName: 'user', resourceType: 'entitlements' });
    await flushPromises();

    expect(EntitlementApi.getApplicationList).toHaveBeenCalledWith(
      'application',
      expect.objectContaining({
        queryFilter: expect.not.stringContaining('!(application.isDisconnected eq "true")'),
      }),
      false,
      'createEntitlement',
    );
  });

  it('queries applications with name filter when searching', async () => {
    const wrapper = mountComponent({ parentResourceName: 'role' });
    await flushPromises();

    const resourceSelect = wrapper.findComponent('[label="Select application"]');
    resourceSelect.vm.debouncedSearch('myapp');
    await flushPromises();

    expect(EntitlementApi.getApplicationList).toHaveBeenCalledWith(
      'application',
      expect.objectContaining({
        queryFilter: expect.stringContaining('application.name co "myapp"'),
      }),
      false,
      'createEntitlement',
    );
  });

  it('passes the scopePermission prop through to getApplicationList', async () => {
    mountComponent({ parentResourceName: 'role', scopePermission: 'view' });
    await flushPromises();

    expect(EntitlementApi.getApplicationList).toHaveBeenCalledWith(
      'application',
      expect.anything(),
      false,
      'view',
    );
  });

  it('sets an accessible aria-label on the modal', async () => {
    const wrapper = mountComponent();
    await flushPromises();
    const modal = wrapper.findComponent({ name: 'BModal' });
    expect(modal.props('ariaLabel')).toContain('Entitlements');
  });

  it('changes step when next is clicked', async () => {
    const wrapper = mountComponent({ parentResourceName: 'role' });
    await flushPromises();
    expect(wrapper.find('header').text()).toContain('Grant Entitlements');

    const selectApplicationField = wrapper.findComponent('[label="Select application"]');
    selectApplicationField.vm.$emit('selected:option', { name: 'testApp', icon: 'icon.svg' });
    await flushPromises();
    const nextButton = wrapper.findAllComponents('[type="button"]').filter((item) => item.text().includes('Next'))[0];
    nextButton.trigger('click');
    await flushPromises();
    expect(nextButton.attributes('disabled')).toBeUndefined();
    expect(wrapper.find('header').text()).toContain('Choose Entitlements');
  });

  it('enables grant button when application is selected', async () => {
    const wrapper = mountComponent({ parentResourceName: 'role' });
    await flushPromises();

    const selectApplicationField = wrapper.findComponent('[label="Select application"]');
    selectApplicationField.vm.$emit('selected:option', { name: 'testApp', icon: 'icon.svg' });
    await flushPromises();
    const nextButton = wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Next'))[0];
    expect(nextButton.attributes('disabled')).toBeUndefined();
    nextButton.trigger('click');
    await flushPromises();

    wrapper.find('[type="multiselect"]').trigger('click');
    wrapper.find('[role="option"]').trigger('click');
    await flushPromises();

    const grantButton = wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0];
    expect(grantButton.attributes('disabled')).toBeFalsy();
  });

  it('calls getUserGrants when userId is set and an application is selected on next', async () => {
    const wrapper = mountComponent({ parentResourceName: 'role', userId: 'user-1' });
    await flushPromises();

    const selectApplicationField = wrapper.findComponent('[label="Select application"]');
    selectApplicationField.vm.$emit('selected:option', { name: 'testApp', icon: 'icon.svg' });
    wrapper.vm.selectedApplication = 'managed/application/app-1';
    await flushPromises();

    wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Next'))[0].trigger('click');
    await flushPromises();

    expect(CommonsApi.getUserGrants).toHaveBeenCalledWith('user-1', expect.objectContaining({
      grantType: 'account',
      _queryFilter: "application.id eq 'app-1'",
    }));
  });

  it('does not call getUserGrants when userId is not set', async () => {
    CommonsApi.getUserGrants.mockClear();
    const wrapper = mountComponent({ parentResourceName: 'role' });
    await flushPromises();

    wrapper.vm.selectedApplication = 'managed/application/app-1';
    wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Next'))[0].trigger('click');
    await flushPromises();

    expect(CommonsApi.getUserGrants).not.toHaveBeenCalled();
  });

  it('shows account dropdown when multiple account grants are returned', async () => {
    CommonsApi.getUserGrants.mockResolvedValue({
      data: {
        result: [
          { descriptor: { idx: { '/account': { displayName: 'Account A' } } }, keys: { accountId: 'acc-1' } },
          { descriptor: { idx: { '/account': { displayName: 'Account B' } } }, keys: { accountId: 'acc-2' } },
        ],
      },
    });

    const wrapper = mountComponent({ parentResourceName: 'role', userId: 'user-1' });
    await flushPromises();

    wrapper.vm.selectedApplication = 'managed/application/app-1';
    wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Next'))[0].trigger('click');
    await flushPromises();

    expect(wrapper.vm.accountGrants).toHaveLength(2);
    expect(wrapper.vm.accountGrantsLoading).toBe(false);
  });

  it('disables grant button when multiple accounts exist but none is selected', async () => {
    CommonsApi.getUserGrants.mockResolvedValue({
      data: {
        result: [
          { descriptor: { idx: { '/account': { displayName: 'Account A' } } }, keys: { accountId: 'acc-1' } },
          { descriptor: { idx: { '/account': { displayName: 'Account B' } } }, keys: { accountId: 'acc-2' } },
        ],
      },
    });

    const wrapper = mountComponent({ parentResourceName: 'role', userId: 'user-1' });
    await flushPromises();

    wrapper.vm.selectedApplication = 'managed/application/app-1';
    wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Next'))[0].trigger('click');
    await flushPromises();

    wrapper.find('[type="multiselect"]').trigger('click');
    wrapper.find('[role="option"]').trigger('click');
    await flushPromises();

    const grantButton = wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0];
    // disabled="" is a boolean HTML attribute — present means disabled, toBeDefined() is the correct check
    expect(grantButton.attributes('disabled')).toBeDefined();
  });

  it('auto-selects accountId when exactly one account grant is returned', async () => {
    CommonsApi.getUserGrants.mockResolvedValue({
      data: {
        result: [
          { descriptor: { idx: { '/account': { displayName: 'Only Account' } } }, keys: { accountId: 'acc-only' } },
        ],
      },
    });

    const wrapper = mountComponent({ parentResourceName: 'role', userId: 'user-1' });
    await flushPromises();

    wrapper.vm.selectedApplication = 'managed/application/app-1';
    wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Next'))[0].trigger('click');
    await flushPromises();

    expect(wrapper.vm.selectedAccountId).toBe('acc-only');
  });

  it('emits assign-resources with { entitlements, accountId } shape', async () => {
    const wrapper = await mountReadyToGrant();

    wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0].trigger('click');
    await flushPromises();

    expect(wrapper.emitted('assign-resources')).toBeTruthy();
    const [payload] = wrapper.emitted('assign-resources')[0];
    expect(payload).toMatchObject({
      entitlements: [{ entitlementId: 'value', assignmentId: 'assign-1' }],
      accountId: 'acc-only',
    });
  });

  it('resolves assignmentId from an entitlement that is no longer in entitlementOptions at submit time', async () => {
    const wrapper = await mountReadyToGrant();

    // Simulate a search replacing the options with a result page that no longer
    // contains the selected entitlement (as happens when clearing the search input)
    await wrapper.setProps({ entitlementOptions: [{ text: 'Other Entitlement', value: 'other', assignmentId: 'assign-2' }] });
    await flushPromises();

    wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0].trigger('click');
    await flushPromises();

    expect(wrapper.emitted('assign-resources')).toBeTruthy();
    const [payload] = wrapper.emitted('assign-resources')[0];
    expect(payload).toMatchObject({
      entitlements: [{ entitlementId: 'value', assignmentId: 'assign-1' }],
    });
  });

  it('resets the entitlement options cache when the modal is reopened', async () => {
    const wrapper = await mountReadyToGrant();

    // Search replaces the options during the first session; the cache accumulates the selection
    await wrapper.setProps({ entitlementOptions: [{ text: 'Other Entitlement', value: 'other', assignmentId: 'assign-2' }] });
    await flushPromises();
    expect(wrapper.vm.entitlementOptionsCache).toHaveProperty('value');

    // Reopening the modal starts a new session — the previous session's cache must not
    // leak into it, and the cache is re-seeded from the current entitlementOptions prop
    const modal = wrapper.findComponent({ name: 'BModal' });
    modal.vm.$emit('hidden');
    modal.vm.$emit('show');
    await flushPromises();

    expect(wrapper.vm.entitlementOptionsCache).toEqual({
      other: { text: 'Other Entitlement', value: 'other', assignmentId: 'assign-2' },
    });
  });

  describe('account type', () => {
    it('renders the account type select on the entitlement step and calls the provider with the selected application id', async () => {
      const { wrapper, accountTypeOptionsProvider } = await mountReadyToGrantWithAccountType();

      const accountTypeField = wrapper.findAllComponents({ name: 'FrField' }).find((f) => f.props('name') === 'accountType');
      expect(accountTypeField).toBeDefined();
      expect(accountTypeOptionsProvider).toHaveBeenCalledWith('app-1');
      expect(wrapper.vm.accountType).toBe('default');
    });

    it('does not render the field when showAccountType is false', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType({ showAccountType: false });

      const accountTypeField = wrapper.findAllComponents({ name: 'FrField' }).find((f) => f.props('name') === 'accountType');
      expect(accountTypeField).toBeUndefined();
    });

    it('does not render the field when no provider is passed', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType({ accountTypeOptionsProvider: null });

      const accountTypeField = wrapper.findAllComponents({ name: 'FrField' }).find((f) => f.props('name') === 'accountType');
      expect(accountTypeField).toBeUndefined();
    });

    it('does not render the field when resourceType is not entitlements', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType({ resourceType: 'roles' });

      const accountTypeField = wrapper.findAllComponents({ name: 'FrField' }).find((f) => f.props('name') === 'accountType');
      expect(accountTypeField).toBeUndefined();
    });

    it('hides the field and clears loading when the provider resolves an empty array', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType({
        accountTypeOptionsProvider: jest.fn().mockResolvedValue([]),
      });

      expect(wrapper.vm.accountTypeOptionsLoading).toBe(false);
      const accountTypeField = wrapper.findAllComponents({ name: 'FrField' }).find((f) => f.props('name') === 'accountType');
      expect(accountTypeField).toBeUndefined();
    });

    it('resets the selection to default when the provider resolves empty options', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType({
        accountTypeOptionsProvider: jest.fn().mockResolvedValue([]),
      });

      expect(wrapper.vm.accountType).toBe('default');
    });

    it('disables the grant button while options are loading', async () => {
      let resolveProvider;
      const wrapper = mountComponent({
        parentResourceName: 'role',
        showAccountType: true,
        // Provider stays pending until the test resolves it — a never-settling
        // promise would wedge the jest worker in a microtask loop
        accountTypeOptionsProvider: jest.fn().mockReturnValue(new Promise((resolve) => { resolveProvider = resolve; })),
      });
      await flushPromises();

      wrapper.vm.stepIndex = 1;
      wrapper.vm.selectedApplication = 'managed/application/app-1';
      wrapper.vm.selectedEntitlements = ['value'];
      await flushPromises();
      wrapper.vm.loadAccountTypeOptions();
      await flushPromises();

      expect(wrapper.vm.accountTypeOptionsLoading).toBe(true);
      const grantButton = wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0];
      expect(grantButton.attributes('disabled')).toBeDefined();

      resolveProvider(accountTypeOptionsStub);
      await flushPromises();
      expect(wrapper.vm.accountTypeOptionsLoading).toBe(false);
    });

    it('ignores a slow uncached provider response that resolves after a later fast one', async () => {
      // EditResourceView caches per app: app-fast is cached (instant), app-slow is not
      // (several round trips). Selecting slow, then fast, then resolving slow late must
      // leave fast's options displayed — not slow's.
      let slowResolve;
      const provider = jest.fn()
        .mockImplementationOnce(() => new Promise((resolve) => { slowResolve = resolve; }))
        .mockResolvedValueOnce(accountTypeOptionsStub);
      const wrapper = mountComponent({
        parentResourceName: 'role',
        showAccountType: true,
        accountTypeOptionsProvider: provider,
      });
      await flushPromises();

      wrapper.vm.stepIndex = 1;
      wrapper.vm.selectedApplication = 'managed/application/app-slow';
      await flushPromises();
      wrapper.vm.loadAccountTypeOptions();
      await flushPromises();
      expect(wrapper.vm.accountTypeOptionsLoading).toBe(true);

      // Switch to the cached app while the slow request is in flight
      wrapper.vm.selectedApplication = 'managed/application/app-fast';
      await flushPromises();
      wrapper.vm.loadAccountTypeOptions();
      await flushPromises();
      expect(wrapper.vm.accountTypeOptions).toEqual(accountTypeOptionsStub);
      expect(wrapper.vm.accountTypeOptionsLoading).toBe(false);

      // The slow response finally lands — it must be discarded
      slowResolve([{ text: 'Stale', value: 'stale' }]);
      await flushPromises();
      expect(wrapper.vm.accountTypeOptions).toEqual(accountTypeOptionsStub);
      expect(wrapper.vm.accountType).toBe('default');
      wrapper.unmount();
    });

    it('ignores an in-flight account grants response after the modal reopens for another app', async () => {
      // Reopen (initializeData) issues fresh requests; a previous session's slow
      // response must not populate the reopened modal's account dropdown or
      // auto-select its account id.
      let resolveGrants;
      CommonsApi.getUserGrants.mockImplementationOnce(() => new Promise((resolve) => { resolveGrants = resolve; }));
      const wrapper = mountComponent({ parentResourceName: 'role', userId: 'user-1' });
      await flushPromises();

      wrapper.vm.selectedApplication = 'managed/application/app-1';
      wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Next'))[0].trigger('click');
      await flushPromises();
      expect(wrapper.vm.accountGrantsLoading).toBe(true);

      // Reopen the modal (fresh session) while the first request is in flight
      const modal = wrapper.findComponent({ name: 'BModal' });
      modal.vm.$emit('hidden');
      modal.vm.$emit('show');
      await flushPromises();
      expect(wrapper.vm.accountGrantsLoading).toBe(false);
      expect(wrapper.vm.accountGrants).toEqual([]);

      // The first session's response lands late — it must be discarded
      resolveGrants({
        data: {
          result: [
            { descriptor: { idx: { '/account': { displayName: 'Stale Account' } } }, keys: { accountId: 'acc-stale' } },
          ],
        },
      });
      await flushPromises();
      expect(wrapper.vm.accountGrants).toEqual([]);
      expect(wrapper.vm.selectedAccountId).toBeNull();
      wrapper.unmount();
    });

    it('emits assign-resources including accountType when the field is shown', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType({
        entitlementOptions: [{ text: 'EntitlementText', value: 'value', assignmentId: 'assign-1' }],
      });

      wrapper.vm.selectedEntitlements = ['value'];
      await flushPromises();
      wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0].trigger('click');
      await flushPromises();

      expect(wrapper.emitted('assign-resources')).toBeTruthy();
      const [payload] = wrapper.emitted('assign-resources')[0];
      expect(payload).toMatchObject({ accountType: 'default' });
    });

    it('emits assign-resources without an accountType key when the field is hidden', async () => {
      const wrapper = await mountReadyToGrant();
      await flushPromises();

      wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0].trigger('click');
      await flushPromises();

      expect(wrapper.emitted('assign-resources')).toBeTruthy();
      const [payload] = wrapper.emitted('assign-resources')[0];
      expect(payload).not.toHaveProperty('accountType');
    });

    it('keeps grant enabled with the default account type selected', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType({
        entitlementOptions: [{ text: 'EntitlementText', value: 'value', assignmentId: 'assign-1' }],
      });

      wrapper.vm.selectedEntitlements = ['value'];
      await flushPromises();

      const grantButton = wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0];
      expect(grantButton.attributes('disabled')).toBeUndefined();
      wrapper.unmount();
    });

    it('selects a non-default account type through the real dropdown click path', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType({
        entitlementOptions: [{ text: 'EntitlementText', value: 'value', assignmentId: 'assign-1' }],
      });

      wrapper.vm.selectedEntitlements = ['value'];
      await flushPromises();

      // Open the account type dropdown and click the Secondary option — the same DOM
      // path a user takes (click to open → .multiselect__option click → select()).
      // Proves the FrField/v-model bridge handles a real selection without the
      // revalidation loop the vm-write pattern sidesteps. The select renders as a
      // combobox (searchable defaults true) — activate via its root element.
      const accountTypeField = wrapper.findAllComponents({ name: 'FrField' }).find((f) => f.props('name') === 'accountType');
      await accountTypeField.find('.multiselect').trigger('click');
      await flushPromises();
      const options = accountTypeField.findAll('.multiselect__option');
      await options.filter((option) => option.text() === 'Secondary')[0].trigger('click');
      await flushPromises();

      expect(wrapper.vm.accountType).toBe('secondary');
      wrapper.unmount();
    }, 10000);

    it('allows re-selecting the same account type through the real dropdown click path', async () => {
      // Regression: the duplicate (applicationId, accountType) validation that used to
      // error on re-selecting an already-granted type is gone — the user path (select
      // click → modelCompat:input → vee-validate revalidation) must settle with the
      // grant button still enabled
      const { wrapper } = await mountReadyToGrantWithAccountType({
        entitlementOptions: [{ text: 'EntitlementText', value: 'value', assignmentId: 'assign-1' }],
      });

      wrapper.vm.selectedEntitlements = ['value'];
      await flushPromises();

      const accountTypeField = wrapper.findAllComponents({ name: 'FrField' }).find((f) => f.props('name') === 'accountType');
      await accountTypeField.find('.multiselect').trigger('click');
      await flushPromises();
      const options = accountTypeField.findAll('.multiselect__option');
      await options.filter((option) => option.text() === 'Default')[0].trigger('click');
      await flushPromises();

      expect(wrapper.vm.accountType).toBe('default');
      const grantButton = wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0];
      expect(grantButton.attributes('disabled')).toBeUndefined();
      wrapper.unmount();
    }, 10000);

    it('resets accountType to default when navigating back to step one and forward again', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType();

      wrapper.vm.accountType = 'secondary';
      await flushPromises();
      expect(wrapper.vm.accountType).toBe('secondary');

      // changeStep(-1) resets accountType synchronously. The step-0 template flip that
      // follows unmounts the vee-validate field chain; awaiting after that flip wedges
      // the jest worker in an unbounded revalidation loop, so assert without awaiting
      // and unmount before the flip renders.
      wrapper.vm.changeStep(-1);
      expect(wrapper.vm.accountType).toBe('default');
      wrapper.unmount();
    });

    it('seeds the remounted application picker with the current selection on back-navigation', async () => {
      const wrapper = mountComponent({ parentResourceName: 'role' });
      await flushPromises();

      wrapper.vm.selectedApplication = 'managed/application/app-1';
      const selectApplicationField = wrapper.findComponent('[label="Select application"]');
      selectApplicationField.vm.$emit('selected:option', { name: 'testApp', icon: 'icon.svg' });
      await flushPromises();
      const nextButton = wrapper.findAllComponents('[type="button"]').filter((item) => item.text().includes('Next'))[0];
      await nextButton.trigger('click');
      await flushPromises();
      expect(wrapper.vm.stepIndex).toBe(1);

      // No awaits after changeStep(-1) — the step 1 → 0 flip wedges jest (see the
      // accountType back-nav test above). applicationInitialData is what the remounted
      // GovResourceSelect restores from instead of re-searching the id as an app name.
      wrapper.vm.changeStep(-1);
      expect(wrapper.vm.applicationInitialData).toEqual({ id: 'app-1', application: { name: 'testApp' } });

      // The remounted picker's restore emits an empty option when the selected app is
      // outside the fetched page — the modal keeps the stored name and logo.
      wrapper.vm.setValuesFromApplicationSelect({});
      expect(wrapper.vm.selectedApplicationName).toBe('testApp');
      wrapper.vm.setValuesFromApplicationSelect({ name: 'renamedApp' });
      expect(wrapper.vm.selectedApplicationName).toBe('renamedApp');
      wrapper.unmount();
    });

    // NOTE (baseline wedge, documented in memory + IGA-5148 review): awaiting after a
    // real Previous click from step 1 wedges the jest worker in an unbounded vee-validate
    // revalidation microtask loop — reproduced with real lodash debounce and with no
    // account-type field present (pre-existing modal flow), so a jest-only guard cannot
    // cover this path. Real dropdown-click selection paths settle (see the two
    // real-dropdown-click tests above); only the teardown-on-back-nav flip wedges.
    // Browser behavior is unverified — an E2E (real-browser) Previous-click check is the
    // follow-up that would settle it.

    it('resets accountType when the modal is reopened', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType();

      wrapper.vm.accountType = 'secondary';
      await flushPromises();
      expect(wrapper.vm.accountType).toBe('secondary');

      const modal = wrapper.findComponent({ name: 'BModal' });
      modal.vm.$emit('hidden');
      modal.vm.$emit('show');
      await flushPromises();

      expect(wrapper.vm.accountType).toBe('default');
    });
  });

  describe('@a11y', () => {
    it('has no accessibility violations on the application picker step', async () => {
      const wrapper = mountComponent({ parentResourceName: 'role' });
      await flushPromises();

      await runA11yTest(wrapper);
    });

    it('has no accessibility violations with the account type field visible', async () => {
      const { wrapper } = await mountReadyToGrantWithAccountType({
        entitlementOptions: [{ text: 'EntitlementText', value: 'value', assignmentId: 'assign-1' }],
      });

      wrapper.vm.selectedEntitlements = ['value'];
      await flushPromises();

      // Field visible with options loaded and a selection made
      const accountTypeField = wrapper.findAllComponents({ name: 'FrField' }).find((f) => f.props('name') === 'accountType');
      expect(accountTypeField).toBeDefined();

      await runA11yTest(wrapper);
      wrapper.unmount();
    });
  });

  describe('justification field', () => {
    it('renders the justification textarea on step 1 with required: true validation when requireRequestJustification is true', async () => {
      const wrapper = mountComponent({ requireRequestJustification: true });
      await flushPromises();

      await advanceToStepOne(wrapper);

      const allFields = wrapper.findAllComponents({ name: 'FrField' });
      const justificationField = allFields.find((f) => f.props('name') === 'justificationText');
      expect(justificationField).toBeDefined();
      expect(justificationField.vm.$attrs.validation).toEqual({ required: true });
    });

    it('renders the justification textarea on step 1 with required: false validation when requireRequestJustification is false (default)', async () => {
      const wrapper = mountComponent();
      await flushPromises();

      await advanceToStepOne(wrapper);

      const allFields = wrapper.findAllComponents({ name: 'FrField' });
      const justificationField = allFields.find((f) => f.props('name') === 'justificationText');
      expect(justificationField).toBeDefined();
      expect(justificationField.vm.$attrs.validation).toEqual({ required: false });
    });

    it('does not render the justification textarea when showJustification is false', async () => {
      const wrapper = mountComponent({ showJustification: false });
      await flushPromises();

      await advanceToStepOne(wrapper);

      const allFields = wrapper.findAllComponents({ name: 'FrField' });
      const justificationField = allFields.find((f) => f.props('name') === 'justificationText');
      expect(justificationField).toBeUndefined();
    });

    it('emits assign-resources with { entitlements, justification } payload when grant button is clicked', async () => {
      // Stub Form (vee-validate component name) to always report valid so the grant button is enabled
      const wrapper = mount(GovAssignResourceModal, {
        global: {
          plugins: [i18n],
          stubs: {
            Form: { template: '<span><slot :meta="{ valid: true }" /></span>' },
          },
        },
        props: {
          entitlementOptions: [{ text: 'EntitlementText', value: 'value' }],
          isTesting: true,
          resourceType: 'entitlements',
        },
      });
      await flushPromises();

      await advanceToStepOne(wrapper);

      // Set justification text via the field's v-model compat event
      const allFields = wrapper.findAllComponents({ name: 'FrField' });
      const justificationField = allFields.find((f) => f.props('name') === 'justificationText');
      await justificationField.vm.$emit('modelCompat:input', 'My justification');
      await flushPromises();

      const grantButton = wrapper.findAll('[type="button"]').filter((item) => item.text().includes('Grant Entitlements'))[0];
      await grantButton.trigger('click');
      await flushPromises();

      const emitted = wrapper.emitted('assign-resources');
      expect(emitted).toBeTruthy();
      expect(emitted[0][0]).toMatchObject({
        entitlements: expect.any(Array),
        justification: 'My justification',
      });
    });
  });
});
