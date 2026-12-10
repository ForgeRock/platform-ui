/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import { runA11yTest } from '@forgerock/platform-shared/src/utils/testHelpers';
import * as ApplicationsApi from '@forgerock/platform-shared/src/api/governance/ApplicationsApi';
import { displayNotification, showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import AccountTypeModal from './AccountTypeModal';
import AccountTypes from './AccountTypes';

jest.mock('@forgerock/platform-shared/src/api/governance/ApplicationsApi');
jest.mock('@forgerock/platform-shared/src/utils/notification', () => ({
  showErrorMessage: jest.fn(),
  displayNotification: jest.fn(),
}));
const mockBvModal = { hide: jest.fn(), show: jest.fn() };

jest.mock('@forgerock/platform-shared/src/composables/bvModal', () => ({
  __esModule: true,
  default: () => ({ bvModal: { value: mockBvModal } }),
}));

const objectType = {
  id: 'User',
  name: 'User',
  type: 'account',
  properties: { userName: { type: 'string' } },
  accountTypes: [{
    id: 'service',
    displayName: 'Service Account',
    correlationRules: [{ id: 'existing-rule' }],
  }],
};

function setup(props = {}) {
  return mount(AccountTypes, {
    global: {
      mocks: { $t: (key) => key },
    },
    props: {
      applicationId: 'app-1',
      objectType,
      availableObjectTypes: [objectType],
      ...props,
    },
  });
}

describe('AccountTypes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ApplicationsApi.updateObjectType.mockResolvedValue({ data: objectType });
  });

  afterAll(() => jest.restoreAllMocks());

  describe('@a11y', () => {
    it('has no accessibility violations', async () => {
      const wrapper = setup();
      await flushPromises();
      await runA11yTest(wrapper);
    });
  });

  describe('@renders', () => {
    it('renders a row for each account type display name', () => {
      const wrapper = setup();
      expect(wrapper.findAll('tbody tr')).toHaveLength(1);
      expect(wrapper.text()).toContain('Service Account');
    });

    it('renders an empty table when accountTypes is absent', () => {
      const wrapper = setup({ objectType: { ...objectType, accountTypes: undefined } });
      expect(wrapper.text()).toContain('governance.unmanagedApplications.accountTypes.empty');
    });
  });

  describe('@validation', () => {
    it('includes account type IDs from other objectTypes but excludes the entry being edited', async () => {
      const resourceType = {
        id: 'Device',
        type: 'resource',
        accountTypes: [{ id: 'shared', displayName: 'Shared' }],
      };
      const wrapper = setup({ availableObjectTypes: [objectType, resourceType] });
      expect(wrapper.vm.existingAccountTypeIds).toEqual(['service', 'shared']);

      await wrapper.vm.openAccountTypeModal(objectType.accountTypes[0]);
      expect(wrapper.vm.existingAccountTypeIds).toEqual(['shared']);
    });
  });

  describe('@actions', () => {
    it('stops action-cell clicks from opening the row editor', async () => {
      const wrapper = setup();
      await wrapper.find('[data-testid="account-type-actions"]').trigger('click');
      await flushPromises();

      expect(wrapper.findComponent(AccountTypeModal).props('accountType')).toBeNull();
    });

    it('prevents opening account-type and delete modals while saving', async () => {
      const wrapper = setup();
      wrapper.vm.isSaving = true;

      await wrapper.vm.openAccountTypeModal(objectType.accountTypes[0]);
      wrapper.vm.openDeleteModal(objectType.accountTypes[0]);
      await flushPromises();

      expect(mockBvModal.show).not.toHaveBeenCalled();
      expect(wrapper.vm.selectedAccountType).toBeNull();
      expect(wrapper.vm.accountTypeToDelete).toBeNull();
    });

    it('adds an account type and retains the rest of the objectType', async () => {
      const wrapper = setup({ objectType: { ...objectType, accountTypes: [] } });
      await wrapper.vm.saveAccountType({ id: 'human', displayName: 'Human' });
      await flushPromises();

      expect(ApplicationsApi.updateObjectType).toHaveBeenCalledWith('app-1', 'User', {
        ...objectType,
        accountTypes: [{ id: 'human', displayName: 'Human' }],
      });
      expect(wrapper.emitted('update:objectType')[0][0].accountTypes).toEqual([{ id: 'human', displayName: 'Human' }]);
      expect(displayNotification).toHaveBeenCalled();
    });

    it('edits an account type without stripping additional fields', async () => {
      const wrapper = setup();
      await wrapper.vm.openAccountTypeModal(objectType.accountTypes[0]);
      await wrapper.vm.saveAccountType({ id: 'service', displayName: 'Service' });
      await flushPromises();

      const [, , payload] = ApplicationsApi.updateObjectType.mock.calls[0];
      expect(payload.accountTypes).toEqual([{
        id: 'service',
        displayName: 'Service',
        correlationRules: [{ id: 'existing-rule' }],
      }]);
      expect(objectType.accountTypes[0].displayName).toBe('Service Account');
    });

    it('deletes the selected account type', async () => {
      const wrapper = setup({
        objectType: {
          ...objectType,
          accountTypes: [
            objectType.accountTypes[0],
            { id: 'human', displayName: 'Human' },
          ],
        },
      });
      wrapper.vm.openDeleteModal({ id: 'human' });
      await wrapper.vm.deleteAccountType();
      await flushPromises();

      const [, , payload] = ApplicationsApi.updateObjectType.mock.calls[0];
      expect(payload.accountTypes).toEqual([objectType.accountTypes[0]]);
    });

    it('omits accountTypes when deleting the final entry', async () => {
      const wrapper = setup();
      wrapper.vm.openDeleteModal({ id: 'service' });
      await wrapper.vm.deleteAccountType();
      await flushPromises();

      const [, , payload] = ApplicationsApi.updateObjectType.mock.calls[0];
      expect(payload).not.toHaveProperty('accountTypes');
      expect(payload.properties).toEqual(objectType.properties);
    });

    it('does not emit a completed save after the object type changes', async () => {
      let resolveUpdate;
      ApplicationsApi.updateObjectType.mockReturnValueOnce(new Promise((resolve) => {
        resolveUpdate = resolve;
      }));
      const wrapper = setup({ objectType: { ...objectType, accountTypes: [] } });

      const savePromise = wrapper.vm.saveAccountType({ id: 'human', displayName: 'Human' });
      await wrapper.setProps({
        objectType: {
          id: 'Device', name: 'Device', type: 'resource', properties: {},
        },
      });
      resolveUpdate({ data: {} });
      await savePromise;

      expect(wrapper.emitted('update:objectType')).toBeUndefined();
      expect(wrapper.vm.isSaving).toBe(false);
    });

    it('keeps local state unchanged and shows an error on save failure', async () => {
      ApplicationsApi.updateObjectType.mockRejectedValue(new Error('failed'));
      const wrapper = setup({ objectType: { ...objectType, accountTypes: [] } });
      await wrapper.vm.saveAccountType({ id: 'human', displayName: 'Human' });
      await flushPromises();

      expect(wrapper.emitted('update:objectType')).toBeUndefined();
      expect(showErrorMessage).toHaveBeenCalled();
      expect(displayNotification).not.toHaveBeenCalled();
      expect(wrapper.vm.isSaving).toBe(false);
    });
  });
});
