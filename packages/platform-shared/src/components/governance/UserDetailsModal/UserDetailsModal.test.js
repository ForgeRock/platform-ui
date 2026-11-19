/**
 * Copyright (c) 2023-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount, shallowMount } from '@vue/test-utils';
import GovernanceUserDetailsModal from './index';

const userDetails = {
  userAccounts: { result: [] },
  userEntitlements: { result: [] },
  userRoles: { result: [] },
};

describe('GovernanceUserDetailsModal', () => {
  describe('shallow', () => {
    let wrapper;
    beforeEach(() => {
      wrapper = shallowMount(GovernanceUserDetailsModal, {
        global: {
          mocks: {
            $t: (t) => t,
          },
        },
        props: {
          user: {
            givenName: 'firstname',
            sn: 'sntest',
            username: 'test',
          },
          userDetails,
          userEntitlements: {
            result: [{
              application: {
                id: 'test-id',
                name: 'test-name',
                icon: 'test-url',
              },
            }],
          },
        },
      });
    });

    it('component should load correclty', () => {
      expect(wrapper.vm.userFullName).toBe('common.userFullName');
    });
  });

  describe('@a11y', () => {
    function mountStatic() {
      return mount(GovernanceUserDetailsModal, {
        global: {
          mocks: {
            $t: (t) => t,
          },
        },
        props: {
          user: {
            givenName: 'Allyson',
            sn: 'Skelly',
            userName: 'allyson@example.com',
          },
          userDetails,
          isTest: true,
          visible: true,
        },
      });
    }

    it('renders tab anchors without href so labels announce once (not link + tab)', async () => {
      const wrapper = mountStatic();
      await flushPromises();

      const anchors = wrapper.findAll('li[role="tab"] a');
      expect(anchors.length).toBeGreaterThanOrEqual(4);
      for (let index = 0; index < anchors.length; index += 1) {
        expect(anchors.at(index).attributes('href')).toBeUndefined();
        expect(anchors.at(index).attributes('aria-hidden')).toBe('true');
      }
      wrapper.unmount();
    });

    it('keeps the active tab in the tab order (roving tabindex)', async () => {
      const wrapper = mountStatic();
      await flushPromises();

      const items = wrapper.findAll('li[role="tab"]');
      expect(items.at(0).attributes('tabindex')).toBe('0');
      for (let index = 1; index < items.length; index += 1) {
        expect(items.at(index).attributes('tabindex')).toBe('-1');
      }
      wrapper.unmount();
    });
  });

  describe('dialog accessible name', () => {
    let wrapper;
    beforeEach(() => {
      wrapper = shallowMount(GovernanceUserDetailsModal, {
        global: {
          mocks: {
            $t: (t) => t,
          },
        },
        props: {
          user: {
            givenName: 'firstname',
            sn: 'sntest',
            username: 'test',
          },
          userDetails,
        },
      });
    });

    it('labels the dialog with the visible heading so personal names are not collected by analytics', () => {
      wrapper.vm.fixDialogAccessibleName();
      const dialogEl = wrapper.vm.$refs.modalRef.$el;
      expect(dialogEl.getAttribute('aria-labelledby')).toBe('userDetailsModal-title');
      expect(wrapper.vm.userFullName).toBe('common.userFullName');
    });
  });
});
