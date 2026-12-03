/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import { ref } from 'vue';
import { mockRouter } from '@forgerock/platform-shared/src/testing/utils/mockRouter';
import { mockNotification } from '@forgerock/platform-shared/src/testing/utils/mockNotification';
import { mockValidation } from '@forgerock/platform-shared/src/testing/utils/mockValidation';
import { setupTestPinia } from '@forgerock/platform-shared/src/utils/testPiniaHelpers';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import * as AccountApi from '@forgerock/platform-shared/src/api/governance/AccountApi';
import * as ApplicationsApi from '@forgerock/platform-shared/src/api/governance/ApplicationsApi';
import * as AccessRequestApi from '@forgerock/platform-shared/src/api/governance/AccessRequestApi';
import * as EntitlementApi from '@forgerock/platform-shared/src/api/governance/EntitlementApi';
import * as GlossaryApi from '@forgerock/platform-shared/src/api/governance/GlossaryApi';
import store from '@/store';
import EditAccountModal from './EditAccountModal';

mockValidation(['required']);

// the modal's mounts fetch the account, schema, glossary, grants, and app
// object types before rendering — comfortably past the 5s default on CI
jest.setTimeout(10000);

jest.mock('@forgerock/platform-shared/src/api/governance/EntitlementApi');

const mockForm = ref(null);
const mockFormValue = ref({});
const mockIsValidForm = ref(true);
const mockGetFormDefinitionByType = jest.fn().mockResolvedValue(undefined);
const mockSetDefaultFormValues = jest.fn();

jest.mock('@forgerock/platform-shared/src/composables/governance/forms', () => ({
  __esModule: true,
  default: () => ({
    form: mockForm,
    formTypes: { APPLICATION: 'application' },
    formValue: mockFormValue,
    isValidForm: mockIsValidForm,
    getFormDefinitionByType: mockGetFormDefinitionByType,
    setDefaultFormValues: mockSetDefaultFormValues,
  }),
}));

jest.mock('@forgerock/platform-shared/src/api/governance/AccountApi');
jest.mock('@forgerock/platform-shared/src/api/governance/ApplicationsApi');
jest.mock('@forgerock/platform-shared/src/api/governance/AccessRequestApi');
jest.mock('@forgerock/platform-shared/src/api/governance/GlossaryApi');

const testAccount = {
  id: 'system/Target/User/102',
  application: {
    id: 'app-1',
    name: 'Test App',
  },
  item: {
    objectType: 'User',
  },
  keys: {
    accountId: 'account-456',
  },
  user: {
    id: 'user-123',
    userName: 'jdoe',
  },
  account: {
    userName: 'jdoe',
    immutableId: 'do-not-change',
  },
  glossary: {
    idx: {
      '/account': {
        accountType: 'normal',
        environment: 'dev',
      },
    },
  },
};

const testSchema = {
  userName: {
    displayName: 'Username',
    type: 'string',
    order: 1,
    flags: [],
  },
  immutableId: {
    displayName: 'Immutable Id',
    type: 'string',
    order: 2,
    flags: ['NOT_UPDATEABLE'],
  },
  groups: {
    displayName: 'Groups',
    type: 'array',
    order: 3,
    flags: [],
    isEntitlement: true,
  },
};

const mockApplication = {
  data: {
    id: 'app-1',
    name: 'Test App',
    objectTypes: [
      { name: 'User' },
      { name: '__GROUP__', accountAttribute: 'groups' },
    ],
  },
};

const mockEntitlements = {
  data: {
    result: [
      {
        // each grant embeds its application projection; the API does not return
        // item.accountAttribute — the attribute derives from item.objectType via
        // the objectTypes' accountAttribute (fetched app or embedded application)
        item: { objectType: '__GROUP__' },
        keys: { entitlementId: 'app-1/__GROUP__/grp-001' },
        entitlement: { __NAME__: 'Engineering', objectGUID: 'grp-001' },
        descriptor: { idx: { '/entitlement': { displayName: 'Engineering' } } },
        application: {
          objectTypes: [{ name: '__GROUP__', accountAttribute: 'groups' }],
        },
      },
      {
        item: { objectType: '__GROUP__' },
        keys: { entitlementId: 'app-1/__GROUP__/grp-002' },
        entitlement: { __NAME__: 'Sales', objectGUID: 'grp-002' },
        descriptor: { idx: { '/entitlement': { displayName: 'Sales' } } },
        application: {
          objectTypes: [{ name: '__GROUP__', accountAttribute: 'groups' }],
        },
      },
    ],
    resultCount: 2,
    totalCount: 2,
  },
};

describe('EditAccountModal', () => {
  let showErrorMessage;
  let routerPush;

  function mountComponent(props = {}, { admin = true, stubFormBuilder = true } = {}) {
    setupTestPinia();
    if (admin) {
      useUserStore().idmRoles = ['openidm-admin'];
      useUserStore().idmUIAdminRoles = ['openidm-admin'];
    } else {
      useUserStore().idmRoles = [];
      useUserStore().idmUIAdminRoles = [];
    }
    ({ routerPush } = mockRouter({}));
    return mount(EditAccountModal, {
      global: {
        stubs: stubFormBuilder ? { FormBuilder: true } : {},
        mocks: {
          $t: (key) => key,
        },
      },
      props: { isTesting: true, currentItem: testAccount, ...props },
    });
  }

  beforeEach(() => {
    ({ showErrorMessage } = mockNotification());
    mockForm.value = null;
    mockFormValue.value = {};
    mockGetFormDefinitionByType.mockClear();
    AccountApi.getAccountById.mockResolvedValue({ data: testAccount });
    AccountApi.getAccountEntitlements.mockClear();
    AccountApi.getAccountEntitlements.mockResolvedValue(mockEntitlements);
    ApplicationsApi.getApplication.mockResolvedValue(mockApplication);
    ApplicationsApi.getObjectTypeSchema.mockResolvedValue({ data: { properties: testSchema } });
    EntitlementApi.getEntitlementList.mockClear();
    EntitlementApi.getEntitlementList.mockResolvedValue({ data: { result: [], resultCount: 0, totalCount: 0 } });
    AccessRequestApi.submitCustomRequest.mockClear();
    AccessRequestApi.submitCustomRequest.mockResolvedValue({ data: { id: 'request-1' } });
    GlossaryApi.getGlossaryAttributes.mockResolvedValue({
      data: {
        result: [
          {
            name: 'accountType',
            displayName: 'Account Type',
            type: 'string',
            isMultiValue: false,
          },
          {
            name: 'environment',
            displayName: 'Environment',
            type: 'string',
            isMultiValue: false,
            enumeratedValues: [{ text: 'Dev', value: 'dev' }],
          },
        ],
        resultCount: 2,
        totalCount: 2,
      },
    });
  });

  it('loads the account, derives applicationId/objectType, and looks up the update form assignment', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(AccountApi.getAccountById).toHaveBeenCalledWith(testAccount.id);
    expect(ApplicationsApi.getObjectTypeSchema).toHaveBeenCalledWith('app-1', 'User');
    expect(mockGetFormDefinitionByType).toHaveBeenCalledWith('application', expect.objectContaining({
      applicationId: 'app-1',
      objectType: 'User',
      operation: 'update',
    }));
  });

  it('maps the account entitlement grants into attribute display names', async () => {
    AccountApi.getAccountById.mockResolvedValue({
      data: { ...testAccount, account: { ...testAccount.account, groups: ['grp-001', 'grp-002'] } },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(AccountApi.getAccountEntitlements).toHaveBeenCalledWith('system/Target/User/102', expect.objectContaining({
      pageSize: 2,
      _fields: 'id,application,item,entitlement,descriptor,keys',
    }));
    expect(wrapper.vm.entitlementDisplayNames).toEqual({
      groups: { 'grp-001': 'Engineering', 'grp-002': 'Sales' },
    });
  });

  it('matches grants to stored entitlements by keys.entitlementId', async () => {
    AccountApi.getAccountById.mockResolvedValue({
      data: { ...testAccount, account: { ...testAccount.account, groups: ['expected-value'] } },
    });
    AccountApi.getAccountEntitlements.mockResolvedValue({
      data: {
        result: [{
          item: { objectType: '__GROUP__' },
          keys: { entitlementId: '7e51e786-4273-4480-9b9f-6b79b72a7c9a/__RESOURCE__/expected-value' },
          entitlement: { objectGUID: 'wrong-value' },
          descriptor: { idx: { '/entitlement': { displayName: 'Engineering' } } },
        }],
        resultCount: 1,
        totalCount: 1,
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementDisplayNames).toEqual({
      groups: { 'expected-value': 'Engineering' },
    });
  });

  it('uses referencedObjectField from any schema property flagged as an entitlement', async () => {
    AccountApi.getAccountById.mockResolvedValue({
      data: { ...testAccount, account: { ...testAccount.account, permissions: ['ID001'] } },
    });
    ApplicationsApi.getApplication.mockResolvedValue({
      data: {
        id: 'app-1',
        objectTypes: [{ name: '__GROUP__', accountAttribute: 'permissions' }],
      },
    });
    ApplicationsApi.getObjectTypeSchema.mockResolvedValue({
      data: {
        properties: {
          permissions: {
            type: 'array',
            displayName: 'Permissions',
            order: 1,
            flags: [],
            isEntitlement: true,
            nonAccountObject: '__GROUP__',
            referencedObjectField: '_id',
          },
        },
      },
    });
    AccountApi.getAccountEntitlements.mockResolvedValue({
      data: {
        result: [{
          item: { objectType: '__GROUP__' },
          entitlement: { _id: 'ID001', objectGUID: 'wrong-value' },
          descriptor: { idx: { '/entitlement': { displayName: 'Expected entitlement' } } },
        }],
        resultCount: 1,
        totalCount: 1,
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementDisplayNames).toEqual({
      permissions: { ID001: 'Expected entitlement' },
    });
    const options = wrapper.find('[data-testid="fr-field-Permissions"]')
      .findComponent({ name: 'MultiSelect' }).props('options');
    expect(options).toEqual([{ value: 'ID001', text: 'Expected entitlement' }]);
  });

  it('passes the resolved display names to the account attributes form', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    const editForm = wrapper.findComponent({ name: 'EntitlementEditForm' });
    expect(editForm.props('displayNames')).toEqual({
      groups: { 'grp-001': 'Engineering', 'grp-002': 'Sales' },
    });
    // the identified attribute renders as a named multiselect
    expect(wrapper.findComponent({ name: 'MultiSelect' }).exists()).toBe(true);
  });

  it('derives the entitlement-backed attributes from the application object types', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(ApplicationsApi.getApplication).toHaveBeenCalledWith('app-1');
    expect(wrapper.vm.entitlementAccountAttributes).toEqual({ groups: '__GROUP__' });
    const editForm = wrapper.findComponent({ name: 'EntitlementEditForm' });
    expect(editForm.props('entitlementAttributes')).toEqual({ groups: '__GROUP__' });
    expect(editForm.props('applicationId')).toBe('app-1');
  });

  it('retries the application lookup with the disconnected flag when the plain lookup fails', async () => {
    ApplicationsApi.getApplication
      .mockRejectedValueOnce(new Error('not found'))
      .mockResolvedValueOnce(mockApplication);
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(ApplicationsApi.getApplication).toHaveBeenCalledWith('app-1', { disconnected: true });
    expect(wrapper.vm.entitlementAccountAttributes).toEqual({ groups: '__GROUP__' });
  });

  it('identifies entitlement-backed attributes from the account grants when the application lookup fails', async () => {
    ApplicationsApi.getApplication.mockRejectedValue(new Error('fail'));
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    // the grants' object type (item.objectType) identifies the attribute, so
    // catalog search still turns on for the Groups field
    expect(wrapper.vm.entitlementAccountAttributes).toEqual({ groups: '__GROUP__' });
    expect(wrapper.findComponent({ name: 'MultiSelect' }).props('internalSearch')).toBe(false);
  });

  it('searches the entitlement catalog when typing in the Groups field', async () => {
    jest.useFakeTimers();
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();
    EntitlementApi.getEntitlementList.mockClear();

    // the Groups field is the only multiselect on the form; its search input
    // renders as type="search" (the string attributes' inputs are type="text")
    const multiselectInput = wrapper
      .findComponent({ name: 'MultiSelect' })
      .find('input[type="search"]');
    await multiselectInput.setValue('eng');
    jest.runAllTimers();
    await flushPromises();

    expect(EntitlementApi.getEntitlementList).toHaveBeenCalledWith(null, expect.objectContaining({
      queryFilter: "application.id eq 'app-1' and item.objectType eq '__GROUP__' and descriptor.idx./entitlement.displayName co 'eng'",
    }));
    jest.useRealTimers();
  });

  it('shows a picked catalog option by name when clicked in the Groups field', async () => {
    jest.useFakeTimers();
    // the picked group is a NEW value (not among the account's stored groups)
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();
    EntitlementApi.getEntitlementList.mockClear();
    // discriminate by query: 'hum' finds Human Resources; any unfiltered reload
    // returns a different group — a page without the picked one
    EntitlementApi.getEntitlementList.mockImplementation((resource, params) => {
      const filtered = params.queryFilter.includes("co 'hum'");
      return Promise.resolve({
        data: {
          result: filtered
            ? [{ keys: { entitlementId: 'app-1/__GROUP__/grp-101' }, entitlement: { _id: 'grp-101' }, descriptor: { idx: { '/entitlement': { displayName: 'Human Resources' } } } }]
            : [{ keys: { entitlementId: 'app-1/__GROUP__/grp-999' }, entitlement: { _id: 'grp-999' }, descriptor: { idx: { '/entitlement': { displayName: 'Unrelated' } } } }],
          resultCount: 1,
          totalCount: 1,
        },
      });
    });

    // the real interaction: type into the Groups multiselect's search box,
    // wait out the debounce, open the dropdown, click the rendered option
    const multiSelect = wrapper.findComponent({ name: 'MultiSelect' });
    const multiselectInput = multiSelect.find('input[type="search"]');
    await multiselectInput.setValue('hum');
    jest.runAllTimers();
    await flushPromises();
    const base = wrapper.find('.multiselect');
    await base.trigger('click');
    await flushPromises();
    // grant-named options also render; pick the searched one by its text
    const option = wrapper.findAll('.multiselect__option')
      .find((opt) => opt.text() === 'Human Resources');
    expect(option).toBeTruthy();
    await option.trigger('click');
    await flushPromises();

    // the pick clears the search box (synthetic empty search-change); let any
    // scheduled work run, then assert the tag renders the display name
    jest.runAllTimers();
    await flushPromises();

    const tags = wrapper.findAll('.multiselect__tag');
    expect(tags).toHaveLength(1);
    expect(tags.at(0).text()).toBe('Human Resources');
    jest.useRealTimers();
  });

  it('renders the identified array attribute as a named multiselect even when the grants request fails', async () => {
    AccountApi.getAccountEntitlements.mockRejectedValue(new Error('fail'));
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    // identification comes from the application's object types, so the field
    // still renders as a named picker fed by catalog search
    expect(wrapper.vm.entitlementDisplayNames).toEqual({});
    expect(wrapper.findComponent({ name: 'MultiSelect' }).exists()).toBe(true);
    // the initial unfiltered catalog load backs the empty dropdown
    expect(EntitlementApi.getEntitlementList).toHaveBeenCalledWith(null, expect.objectContaining({
      queryFilter: "application.id eq 'app-1' and item.objectType eq '__GROUP__'",
    }));
  });

  it('retains tag editing for a schema-flagged field without an object-type scope', async () => {
    ApplicationsApi.getApplication.mockRejectedValue(new Error('fail'));
    AccountApi.getAccountEntitlements.mockRejectedValue(new Error('fail'));
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementAccountAttributes).toEqual({});
    expect(wrapper.vm.entitlementDisplayNames).toEqual({});
    expect(wrapper.findComponent({ name: 'MultiSelect' }).exists()).toBe(false);
    expect(wrapper.findComponent({ name: 'Tag' }).exists()).toBe(true);
  });

  it('keeps an unflagged array attribute a raw tag input when it has no display names', async () => {
    // without the isEntitlement flag and without grant names, the field keeps
    // the tag input — the flag (or names), not the array type, drives the picker
    ApplicationsApi.getObjectTypeSchema.mockResolvedValue({
      data: {
        properties: {
          ...testSchema,
          otherList: {
            displayName: 'Other List', type: 'array', order: 4, flags: [],
          },
        },
      },
    });
    AccountApi.getAccountById.mockResolvedValue({
      data: {
        ...testAccount,
        account: { ...testAccount.account, otherList: ['raw-1'] },
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    const tag = wrapper.findAllComponents({ name: 'Tag' })
      .find((field) => field.props('value')?.includes('raw-1'));
    expect(tag).toBeTruthy();
  });

  it('identifies the attribute and its object type from the grants alone', async () => {
    // grants carry item.objectType (the entitlement object type) even when the
    // application payload omits the accountAttribute mapping
    ApplicationsApi.getApplication.mockResolvedValue({ data: { id: 'app-1', name: 'Test App' } });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementAccountAttributes).toEqual({ groups: '__GROUP__' });
    // the field opts into server-side catalog search rather than client filtering
    expect(wrapper.findComponent({ name: 'MultiSelect' }).props('internalSearch')).toBe(false);
  });

  it('identifies a schema-flagged field through reference.objectType and searches the catalog', async () => {
    // the schema alone marks the field: an isEntitlement array whose reference
    // names the catalog object type (no accountAttribute mapping anywhere)
    jest.useFakeTimers();
    ApplicationsApi.getApplication.mockResolvedValue({ data: { id: 'app-1', name: 'Test App' } });
    ApplicationsApi.getObjectTypeSchema.mockResolvedValue({
      data: {
        properties: {
          ...testSchema,
          Entitlements: {
            type: 'array',
            displayName: 'Entitlements',
            order: 4,
            isEntitlement: true,
            reference: { objectType: 'Entitlement' },
          },
        },
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementAccountAttributes).toEqual({ groups: '__GROUP__', Entitlements: 'Entitlement' });
    const entitlementsField = wrapper.find('[data-testid="fr-field-Entitlements"]');
    expect(entitlementsField.exists()).toBe(true);
    const entitlementsMultiselect = entitlementsField.findComponent({ name: 'MultiSelect' });
    expect(entitlementsMultiselect.props('internalSearch')).toBe(false);

    EntitlementApi.getEntitlementList.mockClear();
    const input = entitlementsMultiselect.find('input[type="search"]');
    await input.setValue('test');
    jest.runAllTimers();
    await flushPromises();

    expect(EntitlementApi.getEntitlementList).toHaveBeenCalledWith(null, expect.objectContaining({
      queryFilter: "application.id eq 'app-1' and item.objectType eq 'Entitlement' and descriptor.idx./entitlement.displayName co 'test'",
    }));
    jest.useRealTimers();
  });

  it('keeps raw ids when grants do not provide entitlement display names', async () => {
    ApplicationsApi.getApplication.mockRejectedValue(new Error('fail'));
    AccountApi.getAccountEntitlements.mockResolvedValue({ data: { result: [], resultCount: 0, totalCount: 0 } });
    ApplicationsApi.getObjectTypeSchema.mockResolvedValue({
      data: {
        properties: {
          ...testSchema,
          entitlements: {
            type: 'array',
            displayName: 'Entitlements',
            order: 4,
            flags: [],
            isEntitlement: true,
            nonAccountObject: '__GROUP__',
            referencedObjectField: '_id',
          },
        },
      },
    });
    AccountApi.getAccountById.mockResolvedValue({
      data: {
        ...testAccount,
        application: { id: 'app-1', isDisconnected: true },
        keys: { accountId: 'Target/__GROUP__/acct-1' },
        account: { ...testAccount.account, entitlements: ['grp-777'] },
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementAccountAttributes).toEqual({ entitlements: '__GROUP__' });
    expect(wrapper.vm.entitlementDisplayNames).toEqual({});
    expect(EntitlementApi.getEntitlementList).not.toHaveBeenCalledWith(null, expect.objectContaining({
      _pagedResultsOffset: expect.any(Number),
    }));
    const options = wrapper.find('[data-testid="fr-field-Entitlements"]')
      .findComponent({ name: 'MultiSelect' }).props('options');
    expect(options).toEqual([{ value: 'grp-777', text: 'grp-777' }]);
  });

  it('does not let a schema reference override an object type identified from the app mapping', async () => {
    // the app mapping (and grants) are authoritative: the schema reference only
    // fills attributes nothing else identifies
    ApplicationsApi.getObjectTypeSchema.mockResolvedValue({
      data: {
        properties: {
          ...testSchema,
          groups: { ...testSchema.groups, reference: { objectType: '__OTHER__' } },
        },
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementAccountAttributes).toEqual({ groups: '__GROUP__' });
  });

  it('attributes a grant to a schema-flagged field by matching its stored objectGUID', async () => {
    // no accountAttribute mapping anywhere and the grant's object type is not
    // among the mapped ones — the schema's isEntitlement flag plus the stored
    // value (the grant's objectGUID) is what names the entry
    ApplicationsApi.getApplication.mockResolvedValue({ data: { id: 'app-1', name: 'Test App' } });
    AccountApi.getAccountById.mockResolvedValue({
      data: {
        ...testAccount,
        account: { ...testAccount.account, groups: ['guid-777'] },
      },
    });
    AccountApi.getAccountEntitlements.mockResolvedValue({
      data: {
        result: [{
          item: { objectType: '__OTHER__' },
          keys: { entitlementId: 'app-1/__OTHER__/guid-777' },
          entitlement: { __NAME__: 'CN=admins', objectGUID: 'guid-777' },
          descriptor: { idx: { '/entitlement': { displayName: 'Admins' } } },
        }],
        resultCount: 1,
        totalCount: 1,
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementDisplayNames).toEqual({
      groups: { 'guid-777': 'Admins' },
    });
    const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
    expect(options).toEqual([{ value: 'guid-777', text: 'Admins' }]);
  });

  it('attributes a grant to a flagged field holding a legacy path-shaped value', async () => {
    // the account stores entitlement/-prefixed strings from before the bare-id
    // convention: matching compares final segments, so the grant's bare
    // objectGUID still claims the flagged field and names the stored value
    ApplicationsApi.getApplication.mockResolvedValue({ data: { id: 'app-1', name: 'Test App' } });
    AccountApi.getAccountById.mockResolvedValue({
      data: {
        ...testAccount,
        account: { ...testAccount.account, groups: ['entitlement/guid-777'] },
      },
    });
    AccountApi.getAccountEntitlements.mockResolvedValue({
      data: {
        result: [{
          item: { objectType: '__OTHER__' },
          keys: { entitlementId: 'app-1/__OTHER__/guid-777' },
          entitlement: { __NAME__: 'CN=admins', objectGUID: 'guid-777' },
          descriptor: { idx: { '/entitlement': { displayName: 'Admins' } } },
        }],
        resultCount: 1,
        totalCount: 1,
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementDisplayNames).toEqual({
      groups: { 'guid-777': 'Admins' },
    });
    const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
    // the legacy stored value renders under the resolved display name
    expect(options).toEqual(expect.arrayContaining([{ value: 'entitlement/guid-777', text: 'Admins' }]));
  });

  it('maps grant raw values to display names when item.accountAttribute is absent', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    // the attribute comes from item.objectType via the application's objectTypes
    expect(wrapper.vm.entitlementDisplayNames).toEqual({
      groups: { 'grp-001': 'Engineering', 'grp-002': 'Sales' },
    });
    const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
    expect(options).toEqual([
      { value: 'grp-001', text: 'Engineering' },
      { value: 'grp-002', text: 'Sales' },
    ]);
  });

  it('maps grant display names via the embedded application when the app lookup omits objectTypes', async () => {
    // some application payloads carry no objectTypes array; the grants embed
    // their own application projection that can supply the mapping instead
    ApplicationsApi.getApplication.mockResolvedValue({ data: { id: 'app-1', name: 'Test App' } });
    AccountApi.getAccountEntitlements.mockResolvedValue({
      data: {
        result: [
          {
            item: { objectType: '__GROUP__' },
            keys: { entitlementId: 'app-1/__GROUP__/grp-001' },
            entitlement: { _id: 'grp-001' },
            descriptor: { idx: { '/entitlement': { displayName: 'Engineering' } } },
            application: {
              objectTypes: [{ name: '__GROUP__', accountAttribute: 'groups' }],
            },
          },
        ],
        resultCount: 1,
        totalCount: 1,
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementDisplayNames).toEqual({
      groups: { 'grp-001': 'Engineering' },
    });
  });

  it('falls back to the raw value when a grant has no display name', async () => {
    AccountApi.getAccountEntitlements.mockResolvedValue({
      data: {
        result: [
          {
            item: { objectType: '__GROUP__' },
            keys: { entitlementId: 'app-1/__GROUP__/grp-009' },
            entitlement: { _id: 'grp-009' },
            descriptor: {},
          },
        ],
        resultCount: 1,
        totalCount: 1,
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.entitlementDisplayNames).toEqual({
      groups: { 'grp-009': 'grp-009' },
    });
  });

  it('paginates entitlement grants beyond the first page', async () => {
    AccountApi.getAccountEntitlements
      .mockResolvedValueOnce({
        data: {
          result: [mockEntitlements.data.result[0]],
          resultCount: 1,
          totalCount: 2,
        },
      })
      .mockResolvedValueOnce({
        data: {
          result: [mockEntitlements.data.result[1]],
          resultCount: 1,
          totalCount: 2,
        },
      });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(AccountApi.getAccountEntitlements).toHaveBeenCalledTimes(2);
    expect(AccountApi.getAccountEntitlements).toHaveBeenNthCalledWith(2, 'system/Target/User/102', expect.objectContaining({ pagedResultsOffset: 1 }));
    expect(wrapper.vm.entitlementDisplayNames).toEqual({
      groups: { 'grp-001': 'Engineering', 'grp-002': 'Sales' },
    });
  });

  it('initializes on first open even when currentItem and show() happen in the same tick', async () => {
    // Simulates Accounts.vue: mount with no item, then set the prop and emit the
    // modal's show event in the same tick — the @show handler must read the
    // flushed prop, not the stale one captured when the event fired.
    const wrapper = mountComponent({ currentItem: null });
    wrapper.setProps({ currentItem: testAccount }); // not awaited — update flushes on nextTick
    await wrapper.findComponent({ name: 'BModal' }).vm.$emit('show');
    await flushPromises();

    expect(AccountApi.getAccountById).toHaveBeenCalledWith(testAccount.id);
    expect(mockGetFormDefinitionByType).toHaveBeenCalledWith('application', expect.objectContaining({
      objectType: 'User',
      operation: 'update',
    }));
  });

  it('keeps NOT_UPDATEABLE properties visible but marks them read-only', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(Object.keys(wrapper.vm.accountSchema)).toEqual(['userName', 'immutableId', 'groups']);
    expect(wrapper.vm.accountSchema.immutableId.readOnly).toBe(true);
    expect(wrapper.vm.accountSchema.userName.readOnly).toBe(false);
    expect(wrapper.vm.accountSchema.groups.readOnly).toBe(false);
  });

  it('shows the request confirmation modal with a View Request link to the created request', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    expect(wrapper.vm.requestId).toBe('request-1');
    const successModal = wrapper.findComponent({ name: 'RequestSubmitSuccessModal' });
    expect(successModal.exists()).toBe(true);
    expect(wrapper.emitted('account-saved')).toBeTruthy();

    // the $t mock renders the button label as its translation key
    const successContent = wrapper.findComponent({ name: 'RequestSubmitSuccess' });
    const viewRequestButton = successContent.findAll('button').find((b) => b.text() === 'common.viewRequest');
    expect(viewRequestButton).toBeTruthy();
    await viewRequestButton.trigger('click');
    await flushPromises();

    expect(routerPush).toHaveBeenCalledWith({ name: 'RequestDetails', params: { requestId: 'request-1' } });
  });

  it('keeps the View Request link when the edit modal hides after submission', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    await wrapper.vm.saveAccountEdits();
    // hiding the edit modal after a successful save fires `hidden` -> resetModal();
    // the success modal is shown at that point and must still have its request id
    await wrapper.findComponent({ name: 'BModal' }).vm.$emit('hidden');
    await flushPromises();

    expect(wrapper.vm.requestId).toBe('request-1');
    const successContent = wrapper.findComponent({ name: 'RequestSubmitSuccess' });
    const viewRequestButton = successContent.findAll('button').find((b) => b.text() === 'common.viewRequest');
    expect(viewRequestButton).toBeTruthy();
  });

  it('clears the previous request id when the edit modal is opened again', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();
    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.requestId).toBe('');
  });

  it('falls back to the property key as the label when the schema has no displayName', async () => {
    ApplicationsApi.getObjectTypeSchema.mockResolvedValue({
      data: {
        properties: {
          rawAttribute: {
            type: 'string',
            order: 1,
            flags: [],
          },
        },
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.accountSchema.rawAttribute.displayName).toBe('rawAttribute');
  });

  it('loads the account glossary schema and prefills existing glossary values', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.glossarySchema).toHaveLength(2);
    expect(wrapper.vm.glossaryValues).toEqual({ accountType: 'normal', environment: 'dev' });
    expect(wrapper.findComponent({ name: 'GlossaryEditForm' }).exists()).toBe(true);
  });

  it('hides the account owner and type fields while still seeding their values from the account', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.findComponent({ name: 'AccountOwnerFields' }).exists()).toBe(false);
    // the values round-trip into the payload even though the fields are hidden
    expect(wrapper.vm.accountOwnerValues).toEqual({ userId: 'user-123', accountType: 'normal' });
  });

  it('does not render the account owner fields when an assigned form is found', async () => {
    mockForm.value = { form: { fields: [] } };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.findComponent({ name: 'AccountOwnerFields' }).exists()).toBe(false);
  });

  it('scopes assigned-form entitlement fields to the account application, adding the object type when identified', async () => {
    // an entitlement multiselect bound to an identified attribute (groups →
    // __GROUP__), one bound to no identified attribute, and a string field
    mockForm.value = {
      form: {
        fields: [
          {
            fields: [{
              model: 'object.groups',
              type: 'multiselect',
              options: { object: 'entitlement' },
            }],
          },
          {
            fields: [{
              model: 'object.unmapped',
              type: 'multiselect',
              options: { object: 'entitlement' },
            }],
          },
          {
            fields: [{
              model: 'object.userName',
              type: 'string',
            }],
          },
        ],
      },
    };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    // identified attribute: application AND object type
    expect(wrapper.vm.scopedForm.form.fields[0].fields[0].options.queryFilter)
      .toBe("application.id eq 'app-1' and item.objectType eq '__GROUP__'");
    // unidentified entitlement field: still scoped to the account application
    expect(wrapper.vm.scopedForm.form.fields[1].fields[0].options.queryFilter)
      .toBe("application.id eq 'app-1'");
    // non-entitlement fields pass through untouched
    expect(wrapper.vm.scopedForm.form.fields[2].fields[0].options).toBeUndefined();
  });

  it('promotes a plain multiselect bound to a schema-identified attribute into a catalog picker', async () => {
    // the form author left the Entitlements multiselect with enumerated (empty)
    // options — no options.object — so it rendered a static dropdown that never
    // queried the catalog. The schema's isEntitlement/reference identifies the
    // attribute, so the field must be promoted to the entitlement picker
    jest.useFakeTimers();
    ApplicationsApi.getObjectTypeSchema.mockResolvedValue({
      data: {
        properties: {
          ...testSchema,
          Entitlements: {
            type: 'array',
            displayName: 'Entitlements',
            order: 4,
            isEntitlement: true,
            reference: { objectType: 'Entitlement' },
          },
        },
      },
    });
    mockForm.value = {
      form: {
        fields: [
          {
            fields: [{
              id: 'Entitlements',
              model: 'object.Entitlements',
              type: 'multiselect',
              layout: { columns: 12, offset: 0 },
              options: [],
            }],
          },
        ],
      },
    };
    const wrapper = mountComponent({}, { stubFormBuilder: false });
    // the objectMultiselect custom slot renders only when governance is enabled
    store.state.SharedStore.governanceEnabled = true;
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.scopedForm.form.fields[0].fields[0].options.queryFilter)
      .toBe("application.id eq 'app-1' and item.objectType eq 'Entitlement'");
    // the promoted field renders through the catalog picker chain and queries
    // on input (the GovResourceMultiselect FrField is named resourceSelect_*)
    expect(wrapper.findComponent({ name: 'GovResourceMultiselect' }).exists()).toBe(true);
    EntitlementApi.getEntitlementList.mockClear();
    const input = wrapper.findComponent({ name: 'GovResourceMultiselect' }).find('input');
    await input.setValue('test');
    jest.runAllTimers();
    await flushPromises();
    expect(EntitlementApi.getEntitlementList).toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('leaves a plain multiselect bound to an unidentified attribute as an enumerated list', async () => {
    // without identification there is no catalog scope to enforce — the field
    // keeps the form author's enumerated options
    mockForm.value = {
      form: {
        fields: [
          {
            fields: [{
              id: 'unmapped',
              model: 'object.unmapped',
              type: 'multiselect',
              options: [{ label: 'Static', value: 'static-1' }],
            }],
          },
        ],
      },
    };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    const field = wrapper.vm.scopedForm.form.fields[0].fields[0];
    expect(Array.isArray(field.options)).toBe(true);
    expect(field.options).toEqual([{ label: 'Static', value: 'static-1' }]);
  });

  it('ANDs the author queryFilter with the enforced scope', async () => {
    mockForm.value = {
      form: {
        fields: [
          {
            fields: [{
              model: 'object.groups',
              type: 'multiselect',
              options: { object: 'entitlement', queryFilter: '/mail co "test"' },
            }],
          },
        ],
      },
    };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.scopedForm.form.fields[0].fields[0].options.queryFilter)
      .toBe("(/mail co \"test\") and application.id eq 'app-1' and item.objectType eq '__GROUP__'");
  });

  it('leaves entitlement fields unscoped only while the application id is unknown', async () => {
    mockForm.value = {
      form: {
        fields: [{
          fields: [{ model: 'object.groups', type: 'multiselect', options: { object: 'entitlement' } }],
        }],
      },
    };
    // an account record with no application id — no scope can be enforced
    AccountApi.getAccountById.mockResolvedValue({
      data: { ...testAccount, application: {} },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal({ ...testAccount, application: {} });
    await flushPromises();

    expect(wrapper.vm.scopedForm.form.fields[0].fields[0].options.queryFilter).toBeUndefined();
  });

  it('disables the save button when the assigned form reports invalid', async () => {
    mockForm.value = { form: { fields: [] } };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    wrapper.findComponent({ name: 'FormBuilder' }).vm.$emit('is-valid', false);
    await flushPromises();

    expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(true);
  });

  it('enables the save button once the assigned form reports valid', async () => {
    mockForm.value = { form: { fields: [] } };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    wrapper.findComponent({ name: 'FormBuilder' }).vm.$emit('is-valid', true);
    await flushPromises();

    expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(false);
  });

  it('submits modifyAccount with the edited glossary values', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    wrapper.vm.glossaryValues = { accountType: 'service', environment: 'prod' };
    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    expect(AccessRequestApi.submitCustomRequest).toHaveBeenCalledWith('modifyAccount', expect.objectContaining({
      account: expect.objectContaining({
        accountId: 'account-456',
        applicationId: 'app-1',
        objectType: 'User',
        object: expect.objectContaining({ userName: 'jdoe' }),
        glossary: { accountType: 'service', environment: 'prod' },
      }),
    }));
  });

  it('submits modifyAccount without a glossary key when the account has none', async () => {
    AccountApi.getAccountById.mockResolvedValue({
      data: { ...testAccount, glossary: undefined },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.glossaryValues).toEqual({});
    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    const { account: submittedAccount } = AccessRequestApi.submitCustomRequest.mock.calls[0][1];
    expect(submittedAccount.glossary).toBeUndefined();
  });

  it('omits null glossary keys from the submission payload', async () => {
    // stored glossary entries can be null — null is an unset value, not data
    AccountApi.getAccountById.mockResolvedValue({
      data: {
        ...testAccount,
        glossary: { idx: { '/account': { accountType: null, environment: 'dev' } } },
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.glossaryValues).toEqual({ accountType: null, environment: 'dev' });
    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    const { account: submittedAccount } = AccessRequestApi.submitCustomRequest.mock.calls[0][1];
    expect(submittedAccount.glossary).toEqual({ environment: 'dev' });
  });

  it('omits the glossary key entirely when every glossary value is null', async () => {
    AccountApi.getAccountById.mockResolvedValue({
      data: {
        ...testAccount,
        glossary: { idx: { '/account': { accountType: null, environment: null } } },
      },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    const { account: submittedAccount } = AccessRequestApi.submitCustomRequest.mock.calls[0][1];
    expect(submittedAccount.glossary).toBeUndefined();
  });

  it('omits null glossary keys from the form model when an assigned form is used', async () => {
    mockForm.value = { form: { fields: [] } };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    mockFormValue.value = { object: {}, glossary: { accountType: null, environment: 'prod' } };
    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    const { account: submittedAccount } = AccessRequestApi.submitCustomRequest.mock.calls[0][1];
    expect(submittedAccount.glossary).toEqual({ environment: 'prod' });
  });

  it('shows only the base properties when the glossary schema request fails', async () => {
    GlossaryApi.getGlossaryAttributes.mockRejectedValue(new Error('fail'));
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.vm.glossarySchema).toEqual([]);
    expect(wrapper.findComponent({ name: 'GlossaryEditForm' }).exists()).toBe(false);
    expect(wrapper.text()).not.toContain('governance.accounts.editAccount.noPropertiesAvailable');
  });

  it('shows the no-properties message when both the schema and glossary sections are empty', async () => {
    // schema request fails and the glossary schema request fails
    ApplicationsApi.getObjectTypeSchema.mockRejectedValue(new Error('fail'));
    GlossaryApi.getGlossaryAttributes.mockRejectedValue(new Error('fail'));
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.findComponent({ name: 'EntitlementEditForm' }).exists()).toBe(false);
    expect(wrapper.findComponent({ name: 'GlossaryEditForm' }).exists()).toBe(false);
    expect(wrapper.text()).toContain('governance.accounts.editAccount.noPropertiesAvailable');
  });

  it('shows the no-properties message when the object type has no properties at all', async () => {
    ApplicationsApi.getObjectTypeSchema.mockResolvedValue({ data: { properties: {} } });
    GlossaryApi.getGlossaryAttributes.mockRejectedValue(new Error('fail'));
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.find('[data-testid="edit-account-no-properties"]').exists()).toBe(true);
    expect(wrapper.findComponent({ name: 'EntitlementEditForm' }).exists()).toBe(false);
  });

  it('shows only the assigned form when one is found, hiding the base and glossary cards', async () => {
    mockForm.value = { form: { fields: [] } };
    mockFormValue.value = { object: { customField: 'custom-value' }, glossary: {} };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.findComponent({ name: 'FormBuilder' }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: 'EntitlementEditForm' }).exists()).toBe(false);
    expect(wrapper.findComponent({ name: 'GlossaryEditForm' }).exists()).toBe(false);
    expect(wrapper.text()).not.toContain('governance.entitlements.glossaryAttributes');
  });

  it('seeds the assigned form with the account\'s existing values, which win over the form\'s blank defaults', async () => {
    // the composable's initial model carries an empty entry per form field —
    // the account's stored glossary values must not be clobbered by them
    mockForm.value = { form: { fields: [] } };
    mockFormValue.value = {
      object: {},
      glossary: { active: '', 'confidence score': '' },
    };
    const account = {
      ...testAccount,
      glossary: {
        idx: {
          '/account': {
            accountType: 'normal',
            environment: 'dev',
            active: true,
            'confidence score': 90,
          },
        },
      },
    };
    AccountApi.getAccountById.mockResolvedValue({ data: account });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(account);
    await flushPromises();

    expect(wrapper.vm.formValue.glossary).toEqual({
      active: true,
      'confidence score': 90,
      accountType: 'normal',
      environment: 'dev',
    });
    // owner keys seed the model's top level, mirroring the submitted account block shape
    expect(wrapper.vm.formValue.userId).toBe('user-123');
    expect(wrapper.vm.formValue.accountType).toBe('normal');
  });

  it('takes form-mode glossary values from the form model, not the standalone editor', async () => {
    mockForm.value = { form: { fields: [] } };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    // the user edits fields through the assigned form — the form model is the
    // sole source at submit time
    mockFormValue.value = { object: { customField: 'x' }, glossary: { environment: 'prod' } };
    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    const { account: submittedAccount } = AccessRequestApi.submitCustomRequest.mock.calls[0][1];
    expect(submittedAccount.glossary).toEqual({ environment: 'prod' });
    expect(submittedAccount.glossary.environment).not.toBe('dev');
  });

  it('shows base properties and glossary fields when no form is assigned', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    expect(wrapper.findComponent({ name: 'FormBuilder' }).exists()).toBe(false);
    expect(wrapper.findComponent({ name: 'EntitlementEditForm' }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: 'GlossaryEditForm' }).exists()).toBe(true);
  });

  it('submits modifyAccount with base account properties when no form is assigned', async () => {
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    expect(AccessRequestApi.submitCustomRequest).toHaveBeenCalledWith('modifyAccount', {
      common: {
        context: { type: 'admin' },
        justification: 'LCM: Modify account',
      },
      custom: {},
      account: {
        accountId: 'account-456',
        applicationId: 'app-1',
        objectType: 'User',
        userId: 'user-123',
        accountType: 'normal',
        object: { userName: 'jdoe', immutableId: 'do-not-change' },
        glossary: { accountType: 'normal', environment: 'dev' },
      },
    });
    expect(wrapper.emitted('account-saved')).toBeTruthy();
  });

  it('omits the admin context and adds justification for non-admin users, matching the delete flow', async () => {
    const wrapper = mountComponent({}, { admin: false });
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    expect(AccessRequestApi.submitCustomRequest).toHaveBeenCalledWith('modifyAccount', expect.objectContaining({
      common: { justification: 'LCM: Modify account' },
    }));
  });

  it('merges assigned form values into the modifyAccount payload and omits justification', async () => {
    mockForm.value = { form: { fields: [] } };
    mockFormValue.value = { customField: 'custom-value' };
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    expect(AccessRequestApi.submitCustomRequest).toHaveBeenCalledWith('modifyAccount', {
      common: {
        context: { type: 'admin' },
      },
      custom: {},
      account: {
        accountId: 'account-456',
        applicationId: 'app-1',
        objectType: 'User',
        customField: 'custom-value',
        // owner keys are seeded into the form model's top level, mirroring the
        // submitted account block shape
        userId: 'user-123',
        accountType: 'normal',
        object: { userName: 'jdoe', immutableId: 'do-not-change' },
        glossary: { accountType: 'normal', environment: 'dev' },
      },
    });
  });

  it('shows an error and does not emit account-saved when submission fails', async () => {
    AccessRequestApi.submitCustomRequest.mockRejectedValue(new Error('fail'));
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    expect(showErrorMessage).toHaveBeenCalledWith(expect.anything(), 'Error submitting request');
    expect(wrapper.emitted('account-saved')).toBeFalsy();
    expect(wrapper.vm.isSaving).toBe(false);
  });

  it('surfaces the backend 400 message when the modifyAccount submission is invalid', async () => {
    AccessRequestApi.submitCustomRequest.mockRejectedValue({
      response: { status: 400, data: { message: 'account attribute validation failed' } },
    });
    const wrapper = mountComponent();
    await wrapper.vm.initializeModal(testAccount);
    await flushPromises();

    await wrapper.vm.saveAccountEdits();
    await flushPromises();

    expect(showErrorMessage).toHaveBeenCalledWith(
      expect.objectContaining({ response: expect.objectContaining({ status: 400 }) }),
      'Error submitting request',
    );
    expect(wrapper.emitted('account-saved')).toBeFalsy();
    expect(wrapper.vm.isSaving).toBe(false);
  });
});
