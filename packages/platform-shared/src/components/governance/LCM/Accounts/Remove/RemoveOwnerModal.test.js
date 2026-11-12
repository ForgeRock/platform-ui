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
import RemoveOwnerModal from './RemoveOwnerModal';

jest.mock('@forgerock/platform-shared/src/api/governance/AccessRequestApi');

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
  user: {
    id: 'user-1',
    userName: 'jDoe',
    givenName: 'John',
    sn: 'Doe',
    fullName: 'John Doe',
  },
};

describe('RemoveOwnerModal', () => {
  let showErrorMessage;
  let routerPush;

  function mountComponent(props = {}) {
    setupTestPinia();
    useUserStore().idmRoles = ['openidm-admin'];
    useUserStore().idmUIAdminRoles = ['openidm-admin'];
    ({ routerPush } = mockRouter({}));
    return mount(RemoveOwnerModal, {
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
  });

  it('names the current owner in the confirmation message', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    expect(wrapper.text()).toContain('Are you sure you want to remove John Doe as the owner of this account?');
  });

  it('falls back to the username when the owner has no full name', async () => {
    const wrapper = mountComponent({
      currentItem: { ...testAccount, user: { ...testAccount.user, fullName: undefined } },
    });
    await flushPromises();

    expect(wrapper.text()).toContain('Are you sure you want to remove jDoe as the owner of this account?');
  });

  it('shows a blank value indicator when the owner has no name at all', async () => {
    const wrapper = mountComponent({
      currentItem: { ...testAccount, user: { ...testAccount.user, fullName: undefined, userName: undefined } },
    });
    await flushPromises();

    expect(wrapper.text()).toContain('Are you sure you want to remove -- as the owner of this account?');
  });

  it('resets the removing state and re-emits hidden when the modal is hidden', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    await wrapper.findComponent({ name: 'BModal' }).vm.$emit('hidden');
    await flushPromises();

    expect(wrapper.vm.isRemoving).toBe(false);
    expect(wrapper.emitted('hidden')).toBeTruthy();
  });

  it('submits a modifyAccount request clearing the owner', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    await wrapper.vm.removeOwner();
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
        userId: null,
      },
    });
    expect(wrapper.vm.requestId).toBe('request-1');
    expect(wrapper.emitted('owner-removed')).toBeTruthy();
    expect(wrapper.vm.isRemoving).toBe(false);
  });

  it('shows the success modal with a View Request link to the created request', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    await wrapper.vm.removeOwner();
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

    await wrapper.vm.removeOwner();
    await flushPromises();
    expect(wrapper.vm.requestId).toBe('request-1');

    await wrapper.findComponent({ name: 'RequestSubmitSuccessModal' }).vm.$emit('hidden');
    await flushPromises();

    expect(wrapper.vm.requestId).toBe('');
  });

  it('shows an error and does not emit owner-removed when the submission fails', async () => {
    AccessRequestApi.submitCustomRequest.mockRejectedValue(new Error('fail'));
    const wrapper = mountComponent();
    await flushPromises();

    await wrapper.vm.removeOwner();
    await flushPromises();

    expect(showErrorMessage).toHaveBeenCalledWith(expect.anything(), 'Error submitting request');
    expect(wrapper.emitted('owner-removed')).toBeFalsy();
    expect(wrapper.vm.isRemoving).toBe(false);
  });
});
