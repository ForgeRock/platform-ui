/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import { mockRouter } from '@forgerock/platform-shared/src/testing/utils/mockRouter';
import { mockNotification } from '@forgerock/platform-shared/src/testing/utils/mockNotification';
import { setupTestPinia } from '@forgerock/platform-shared/src/utils/testPiniaHelpers';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import * as AccessRequestApi from '@forgerock/platform-shared/src/api/governance/AccessRequestApi';
import { getManagedResourceList } from '@forgerock/platform-shared/src/api/ManagedResourceApi';
import AssignOwnerModal from './AssignOwnerModal';

jest.mock('@forgerock/platform-shared/src/api/governance/AccessRequestApi');
jest.mock('@forgerock/platform-shared/src/api/ManagedResourceApi');

const testAccount = {
  id: 'id-0',
  item: {
    objectType: 'User',
  },
  keys: {
    accountId: 'account-id-0',
  },
  application: {
    id: 'application-id-0',
    name: 'Test App',
  },
};

describe('AssignOwnerModal', () => {
  let showErrorMessage;
  let routerPush;

  function mountComponent(props = {}) {
    setupTestPinia();
    useUserStore().idmRoles = ['openidm-admin'];
    useUserStore().idmUIAdminRoles = ['openidm-admin'];
    ({ routerPush } = mockRouter({}));
    return mount(AssignOwnerModal, {
      global: {
        mocks: {
          $t: (key) => key,
        },
      },
      props: { isTesting: true, currentItem: testAccount, ...props },
    });
  }

  beforeEach(() => {
    ({ showErrorMessage } = mockNotification());
    AccessRequestApi.submitCustomRequest.mockClear();
    AccessRequestApi.submitCustomRequest.mockResolvedValue({ data: { id: 'request-1' } });
    getManagedResourceList.mockResolvedValue({ data: { result: [] } });
  });

  it('resets the selected owner when the modal shows', async () => {
    const wrapper = mountComponent();
    wrapper.vm.ownerValues = { userId: 'user-1' };
    await flushPromises();

    await wrapper.findComponent({ name: 'BModal' }).vm.$emit('show');
    await flushPromises();

    expect(wrapper.vm.ownerValues).toEqual({});
  });

  it('resets state and re-emits hidden when the modal is hidden', async () => {
    const wrapper = mountComponent();
    wrapper.vm.ownerValues = { userId: 'user-1' };
    await flushPromises();

    await wrapper.findComponent({ name: 'BModal' }).vm.$emit('hidden');
    await flushPromises();

    expect(wrapper.vm.ownerValues).toEqual({});
    expect(wrapper.emitted('hidden')).toBeTruthy();
  });

  it('submits a modifyAccount request assigning the selected user as owner', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    wrapper.vm.ownerValues = { userId: 'user-1' };
    await wrapper.vm.saveOwner();
    await flushPromises();

    expect(AccessRequestApi.submitCustomRequest).toHaveBeenCalledWith('modifyAccount', {
      common: {
        context: { type: 'admin' },
        justification: 'LCM: Modify account',
      },
      custom: {},
      account: {
        accountId: 'account-id-0',
        applicationId: 'application-id-0',
        objectType: 'User',
        userId: 'user-1',
      },
    });
    expect(wrapper.vm.requestId).toBe('request-1');
    expect(wrapper.emitted('owner-saved')).toBeTruthy();
    expect(wrapper.vm.isSaving).toBe(false);
  });

  it('shows the success modal with a View Request link to the created request', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    wrapper.vm.ownerValues = { userId: 'user-1' };
    await wrapper.vm.saveOwner();
    await flushPromises();

    const successModal = wrapper.findComponent({ name: 'RequestSubmitSuccessModal' });
    expect(successModal.exists()).toBe(true);
    expect(successModal.props('requestId')).toBe('request-1');
    // the $t mock renders the button label as its translation key
    const successContent = wrapper.findComponent({ name: 'RequestSubmitSuccess' });
    const viewRequestButton = successContent.findAll('button').find((b) => b.text() === 'common.viewRequest');
    expect(viewRequestButton).toBeTruthy();
    await viewRequestButton.trigger('click');
    await flushPromises();

    expect(routerPush).toHaveBeenCalledWith({ name: 'RequestDetails', params: { requestId: 'request-1' } });
  });

  it('clears the request id when the success modal closes', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    wrapper.vm.ownerValues = { userId: 'user-1' };
    await wrapper.vm.saveOwner();
    await flushPromises();
    expect(wrapper.vm.requestId).toBe('request-1');

    await wrapper.findComponent({ name: 'RequestSubmitSuccessModal' }).vm.$emit('hidden');
    await flushPromises();

    expect(wrapper.vm.requestId).toBe('');
  });

  it('shows an error and does not emit owner-saved when the submission fails', async () => {
    AccessRequestApi.submitCustomRequest.mockRejectedValue(new Error('fail'));
    const wrapper = mountComponent();
    await flushPromises();

    wrapper.vm.ownerValues = { userId: 'user-1' };
    await wrapper.vm.saveOwner();
    await flushPromises();

    expect(showErrorMessage).toHaveBeenCalledWith(expect.anything(), 'Error submitting request');
    expect(wrapper.emitted('owner-saved')).toBeFalsy();
    expect(wrapper.vm.isSaving).toBe(false);
  });

  it('disables the assign button until a user is selected', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(true);

    wrapper.vm.ownerValues = { userId: 'user-1' };
    await flushPromises();

    expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(false);
  });

  it('does not render the owner fields until an account is selected', async () => {
    const wrapper = mountComponent({ currentItem: null });
    await flushPromises();

    // AccountOwnerFields fetches the user list from its mounted hook; keeping it
    // unmounted spares that call for every always-mounted instance on the page
    expect(wrapper.findComponent({ name: 'AccountOwnerFields' }).exists()).toBe(false);
  });

  it('renders only the user typeahead, without the account type field', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    const ownerFields = wrapper.findComponent({ name: 'AccountOwnerFields' });
    expect(ownerFields.exists()).toBe(true);
    expect(ownerFields.props('showAccountType')).toBe(false);
    expect(wrapper.text()).not.toContain('governance.accounts.accountType');
  });

  it('titles the modal for the assign flow', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'BModal' }).props('title')).toBe('Assign Account Owner');
    // the owner search field is labelled
    expect(wrapper.find('label').text()).toBe('Account owner');
  });

  describe('update mode', () => {
    it('submits a modifyAccount request replacing the owner with the selected user', async () => {
      const wrapper = mountComponent({ isUpdate: true });
      await flushPromises();

      wrapper.vm.ownerValues = { userId: 'user-2' };
      await wrapper.vm.saveOwner();
      await flushPromises();

      expect(AccessRequestApi.submitCustomRequest).toHaveBeenCalledWith('modifyAccount', {
        common: {
          context: { type: 'admin' },
          justification: 'LCM: Modify account',
        },
        custom: {},
        account: {
          accountId: 'account-id-0',
          applicationId: 'application-id-0',
          objectType: 'User',
          userId: 'user-2',
        },
      });
      expect(wrapper.emitted('owner-saved')).toBeTruthy();
    });

    it('labels the modal and button for the update flow', async () => {
      const wrapper = mountComponent({ isUpdate: true });
      await flushPromises();

      expect(wrapper.findComponent({ name: 'BModal' }).props('id')).toBe('updateOwnerModal');
      expect(wrapper.vm.modalProperties.title).toBe('Update Account Owner');
      const submitButton = wrapper.findComponent({ name: 'ButtonWithSpinner' });
      expect(submitButton.props('buttonText')).toBe('Update');
    });

    it('shows the update success modal', async () => {
      const wrapper = mountComponent({ isUpdate: true });
      await flushPromises();

      wrapper.vm.ownerValues = { userId: 'user-2' };
      await wrapper.vm.saveOwner();
      await flushPromises();

      const successModal = wrapper.findComponent({ name: 'RequestSubmitSuccessModal' });
      expect(successModal.props('modalId')).toBe('update-owner-success');
    });

    it('shows an error and does not emit owner-saved when the replacement fails', async () => {
      AccessRequestApi.submitCustomRequest.mockRejectedValue(new Error('fail'));
      const wrapper = mountComponent({ isUpdate: true });
      await flushPromises();

      wrapper.vm.ownerValues = { userId: 'user-2' };
      await wrapper.vm.saveOwner();
      await flushPromises();

      expect(showErrorMessage).toHaveBeenCalledWith(expect.anything(), 'Error submitting request');
      expect(wrapper.emitted('owner-saved')).toBeFalsy();
      expect(wrapper.vm.isSaving).toBe(false);
    });
  });
});
