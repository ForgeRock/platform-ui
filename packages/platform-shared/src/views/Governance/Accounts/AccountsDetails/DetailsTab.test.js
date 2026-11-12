/**
 * Copyright (c) 2025-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import { mockRouter } from '@forgerock/platform-shared/src/testing/utils/mockRouter';
import { setupTestPinia } from '@forgerock/platform-shared/src/utils/testPiniaHelpers';
import * as AccountApi from '@forgerock/platform-shared/src/api/governance/AccountApi';
import * as CommonsApi from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import accountConstants from '../utils/accountConstants';
import DetailsTab from './DetailsTab';

mockRouter({ params: { accountId: 'system/Target/User/102' } });

const testSchema = [
  {
    id: 'c9647722-5927-4826-9398-5349b56f793a',
    displayName: 'Custom Attribute 9',
    name: 'customAttribute9',
    description: 'custom attribute 9',
    objectType: '/iga/governance/account',
    type: 'string',
    isMultiValue: false,
    enumeratedValues: [],
    searchable: true,
    isInternal: true,
  },
  {
    id: '25124190-a499-47f6-9737-6c8529bd9acd',
    displayName: 'Account Type',
    name: 'accountType',
    description: 'The type of account',
    objectType: '/iga/governance/account',
    type: 'string',
    isMultiValue: false,
    enumeratedValues: [],
    searchable: true,
    isInternal: true,
  },
  {
    id: '25124190-a499-47f6-9737-6c8529bd9eee',
    displayName: 'Account Subtype',
    name: 'accountSubType',
    description: 'The subtype of account',
    objectType: '/iga/governance/account',
    type: 'string',
    isMultiValue: false,
    enumeratedValues: [],
    searchable: true,
    isInternal: true,
  },
  {
    id: '09c470af-abc5-4733-beaf-3d169b62a234',
    displayName: 'Actors',
    name: 'actors',
    description: 'Actors for the account',
    objectType: '/iga/governance/account',
    type: 'string',
    isMultiValue: true,
    enumeratedValues: [],
    searchable: true,
    isInternal: true,
  },
  {
    id: 'bab632ff-9e7a-4a9d-a91b-c081ce091df7',
    displayName: 'Last Successful Login',
    name: 'lastSuccessfulLogin',
    description: 'Show last successful Login',
    objectType: '/iga/governance/account',
    type: 'date',
    isMultiValue: false,
    enumeratedValues: [],
    searchable: true,
    isInternal: true,
  },
];

const testValues = {
  actors: ['managed/user/abc'],
  accountType: 'default',
  customAttribute9: 'test',
  lastSuccessfulLogin: '2025-09-22T01:44:30',
};

const machineValues = {
  actors: ['managed/user/abc'],
  accountType: 'machine',
  customAttribute9: 'test',
  lastSuccessfulLogin: '2025-09-22T01:44:30',
};

function getAccount(accountType) {
  const testAccount = {
    id: 'system/Target/User/102',
    application: {
      name: 'app name',
      templateName: 'templateName',
      icon: 'test',
    },
    user: {
      id: '123',
      userName: 'jDoe',
      givenName: 'John',
      sn: 'Doe',
    },
    glossary: {
      idx: {
        '/account': {
          accountType: 'default',
        },
      },
    },
    keys: {
      accountId: 'system/Target/User/102',
    },
    descriptor: {
      idx: {
        '/account': {
          displayName: 'account name',
        },
      },
    },
  };
  if (accountType === 'orphan' || accountType === accountConstants.ACCOUNT_TYPES.MACHINE) {
    delete testAccount.user;
    testAccount.glossary.idx['/account'].accountType = accountType;
    testAccount.glossary.idx['/account'].actors = ['managed/user/123', 'managed/user/456', 'managed/user/789'];
  }

  return testAccount;
}

describe('DetailsTab', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  async function mountComponent(accountType, readOnly, additionalProps, admin = true) {
    setupTestPinia({
      user: admin
        ? { idmRoles: ['adminUser'], idmUIAdminRoles: ['adminUser'] }
        : { idmRoles: [], idmUIAdminRoles: [] },
    });
    jest.spyOn(AccountApi, 'getAccountGlossaryAttributesData')
      .mockResolvedValue({ data: accountType === 'machine' ? machineValues : testValues });

    jest.spyOn(CommonsApi, 'getGlossarySchema')
      .mockResolvedValue({ data: { '/iga/governance/account': testSchema } });

    const wrapper = mount(DetailsTab, {
      props: {
        account: getAccount(accountType),
        readOnly,
        isTesting: true,
        ...additionalProps,
      },
      global: {
        stubs: {
          // the shared edit modal fetches its own data; irrelevant to these display tests
          EditAccountModal: true,
        },
        mocks: {
          $t: (text) => text,
          $store: {
            state: {
              isFraas: true,
            },
          },
        },
      },
    });
    wrapper.vm.bvModal = { show: jest.fn(), hide: jest.fn() };

    await flushPromises();
    return wrapper;
  }

  describe('account details display', () => {
    it('should display a normal user account correctly', async () => {
      const wrapper = await mountComponent('default', false);
      await flushPromises();

      const cards = wrapper.findAll('.card');
      expect(cards.length).toBe(3);

      const ownerTitle = cards[1].find('.h5');
      expect(ownerTitle.text()).toBe('Owner');

      const ownerText = cards[1].find('h3');
      expect(ownerText.text()).toBe('common.userFullName');

      const button = cards[0].find('.btn-link');
      expect(button.exists()).toBe(true);
      expect(button.text()).toBe('governance.accounts.modal.update');
    });

    it('shows update and remove owner links on the owner card', async () => {
      const wrapper = await mountComponent('default', false);
      await flushPromises();

      const ownerCard = wrapper.findAll('.card')[1];
      const links = ownerCard.findAll('.btn-link');
      expect(links.length).toBe(2);
      expect(links[0].text()).toBe('Update Owner');
      expect(links[1].text()).toBe('Remove Owner');
    });

    it('hides the owner links when the account is read-only', async () => {
      const wrapper = await mountComponent('default', true);
      await flushPromises();

      const ownerCard = wrapper.findAll('.card')[1];
      expect(ownerCard.findAll('.btn-link').length).toBe(0);
    });

    it('hides the owner links for machine accounts (custodians, not owners)', async () => {
      const wrapper = await mountComponent('machine', false);
      await flushPromises();

      const ownerCard = wrapper.findAll('.card')[1];
      expect(ownerCard.findAll('.btn-link').length).toBe(0);
    });

    it('opens the update owner modal from the owner card link', async () => {
      const wrapper = await mountComponent('default', false);
      const showSpy = jest.spyOn(wrapper.vm.bvModal, 'show');

      const ownerCard = wrapper.findAll('.card')[1];
      await ownerCard.findAll('.btn-link')[0].trigger('click');
      await flushPromises();

      expect(wrapper.vm.itemToUpdateOwner).toBe(wrapper.vm.account);
      expect(showSpy).toHaveBeenCalledWith('updateOwnerModal');
    });

    it('opens the remove owner modal from the owner card link', async () => {
      const wrapper = await mountComponent('default', false);
      const showSpy = jest.spyOn(wrapper.vm.bvModal, 'show');

      const ownerCard = wrapper.findAll('.card')[1];
      await ownerCard.findAll('.btn-link')[1].trigger('click');
      await flushPromises();

      expect(wrapper.vm.itemToRemoveOwner).toBe(wrapper.vm.account);
      expect(showSpy).toHaveBeenCalledWith('removeOwnerModal');
    });

    it('hidden owner modals clear their selection', async () => {
      const wrapper = await mountComponent('default', false);

      wrapper.vm.showAssignOwnerModal();
      wrapper.vm.showUpdateOwnerModal();
      wrapper.vm.showRemoveOwnerModal();
      await wrapper.vm.$nextTick();

      const ownerModals = wrapper.findAllComponents({ name: 'AssignOwnerModal' });
      await ownerModals[0].findComponent({ name: 'BModal' }).vm.$emit('hidden');
      await ownerModals[1].findComponent({ name: 'BModal' }).vm.$emit('hidden');
      await wrapper.findComponent({ name: 'RemoveOwnerModal' }).findComponent({ name: 'BModal' }).vm.$emit('hidden');
      await wrapper.vm.$nextTick();

      expect(wrapper.vm.itemToAssignOwner).toBeNull();
      expect(wrapper.vm.itemToUpdateOwner).toBeNull();
      expect(wrapper.vm.itemToRemoveOwner).toBeNull();
    });

    it('should display an orphan account correctly', async () => {
      const wrapper = await mountComponent('orphan', false);
      await wrapper.vm.$nextTick();

      const cards = wrapper.findAll('.card');
      expect(cards.length).toBe(2);

      const buttons = cards[0].findAll('.btn-link');
      expect(buttons.length).toBe(2);
      // the assign owner link sits to the left of the update account link
      expect(buttons[0].text()).toBe('Assign Owner');
      expect(buttons[1].text()).toBe('governance.accounts.modal.update');
    });

    it('shows the assign owner link only for accounts without an owner', async () => {
      const ownedWrapper = await mountComponent('default', false);
      await flushPromises();
      // owned account: only the Update Account link on the first card
      const ownedButtons = ownedWrapper.findAll('.card')[0].findAll('.btn-link');
      expect(ownedButtons.length).toBe(1);
      expect(ownedButtons[0].text()).toBe('governance.accounts.modal.update');
    });

    it('hides the owner actions for non-admin users, matching the list view', async () => {
      const nonAdminWrapper = await mountComponent('default', false, {}, false);
      await flushPromises();
      // non-admin: no Update/Remove Owner links on the owner card
      const ownerCard = nonAdminWrapper.findAll('.card')[1];
      expect(ownerCard.findAll('.btn-link').length).toBe(0);

      const orphanWrapper = await mountComponent('orphan', false, {}, false);
      await flushPromises();
      // non-admin: no Assign Owner link on an unowned account's first card
      const orphanButtons = orphanWrapper.findAll('.card')[0].findAll('.btn-link').map((b) => b.text());
      expect(orphanButtons).not.toContain('Assign Owner');
    });

    it('opens the assign owner modal from the assign owner link', async () => {
      const wrapper = await mountComponent('orphan', false);
      const showSpy = jest.spyOn(wrapper.vm.bvModal, 'show');

      const buttons = wrapper.findAll('.card')[0].findAll('.btn-link');
      await buttons[0].trigger('click');
      await flushPromises();

      expect(wrapper.vm.itemToAssignOwner).toBe(wrapper.vm.account);
      expect(showSpy).toHaveBeenCalledWith('assignOwnerModal');
    });

    it('should display a machine account correctly', async () => {
      const wrapper = await mountComponent('machine', false);
      await wrapper.vm.$nextTick();

      const cards = wrapper.findAll('.card');
      expect(cards.length).toBe(3);

      const ownerTitle = cards[1].find('.h5');
      expect(ownerTitle.text()).toBe('Custodians');

      const ownerText = cards[1].find('h3');
      expect(ownerText.text()).toBe('common.userFullName');

      const button = cards[0].find('.btn-link');
      expect(button.exists()).toBe(true);
      expect(button.text()).toBe('governance.accounts.modal.update');
    });

    it('should not display actions on read only mode', async () => {
      const wrapper = await mountComponent('machine', true);
      await wrapper.vm.$nextTick();

      const cards = wrapper.findAll('.card');
      expect(cards.length).toBe(3);

      const button = cards[0].find('.btn-link');
      expect(button.exists()).toBe(false);
    });

    it('edit button opens the shared editAccountModal', async () => {
      const wrapper = await mountComponent('orphan', false);
      const showSpy = jest.spyOn(wrapper.vm.bvModal, 'show');

      const cards = wrapper.findAll('.card');
      expect(cards.length).toBe(2);
      // the edit button is the second link (the first is Assign Owner)
      const button = cards[0].findAll('.btn-link')[1];
      button.trigger('click');
      await wrapper.vm.$nextTick();
      expect(showSpy).toHaveBeenCalledWith('editAccountModal');
    });

    it('does not read new glossary data if choosing to use existing', async () => {
      const wrapper = await mountComponent('orphan', false, { useExistingGlossary: true });
      expect(AccountApi.getAccountGlossaryAttributesData).not.toHaveBeenCalled();
      await wrapper.vm.$nextTick();
      await flushPromises();
    });

    it('collapse works when enabled', async () => {
      const wrapper = await mountComponent('default', false, { enableCollapse: true });
      const cards = wrapper.findAll('.card-body');
      const visibleCollapse = cards[2].find('.collapse.show');
      expect(visibleCollapse.exists()).toBe(true);

      await wrapper.setProps({ isCollapsed: true });
      await wrapper.vm.$nextTick();

      const visibleAfterCollapse = cards[2].find('.collapse.show');
      expect(visibleAfterCollapse.exists()).toBe(false);
    });
  });
});
