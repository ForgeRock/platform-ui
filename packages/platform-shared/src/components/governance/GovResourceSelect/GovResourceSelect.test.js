/**
 * Copyright (c) 2023-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import * as CommonsApi from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import i18n from '@/i18n';
import GovResourceSelect from './index';

jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi');

const mountComponent = (propsData = {}) => mount(GovResourceSelect, {
  global: {
    plugins: [i18n],
    mocks: {
      $store: {
        state: {
          SharedStore: {
            uiConfig: {},
          },
        },
      },
    },
  },
  props: {
    resourcePath: '/openidm/managed/alpha_user',
    text: 'testInput',
    initialData: {
      givenName: 'test1',
      sn: 'user',
      id: 'userId1',
    },
    name: 'govResourceSelect',
    ...propsData,
  },
});

const userContext = {
  data: {
    result: [
      {
        givenName: 'test1',
        sn: 'user',
        id: 'userId1',
        userName: 'test.user1',
      },
      {
        givenName: 'test2',
        sn: 'user',
        id: 'userId2',
        userName: 'test.user2',
      },
    ],
  },
};
const roleContext = {
  data: {
    result: [
      {
        name: 'role 1',
        id: 'roleId1',
      },
      {
        name: 'role 2',
        id: 'roleId2',
      },
    ],
  },
};

describe('GovResourceSelect Component', () => {
  CommonsApi.getResource.mockResolvedValue(userContext);

  it('does not duplicate the selected option', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    expect(wrapper.vm.selectOptions).toEqual([
      {
        text: 'test1 user (test.user1)',
        userInfo: {
          givenName: 'test1',
          sn: 'user',
          id: 'userId1',
        },
        value: 'userId1',
      },
      {
        text: 'test2 user (test.user2)',
        userInfo: {
          givenName: 'test2',
          sn: 'user',
          id: 'userId2',
          userName: 'test.user2',
        },
        value: 'userId2',
      },
    ]);
  });

  it('includes an all option if selectAllText is provided', async () => {
    const wrapper = mountComponent();
    await flushPromises();

    await wrapper.setProps({
      firstOption: {
        text: 'test option',
        value: 'all',
      },
    });

    expect(wrapper.vm.selectOptions).toEqual([
      {
        text: 'test option',
        value: 'all',
      },
      {
        text: 'test1 user (test.user1)',
        userInfo: {
          givenName: 'test1',
          sn: 'user',
          id: 'userId1',
        },
        value: 'userId1',
      },
      {
        text: 'test2 user (test.user2)',
        userInfo: {
          givenName: 'test2',
          sn: 'user',
          id: 'userId2',
          userName: 'test.user2',
        },
        value: 'userId2',
      },
    ]);
  });

  it('handles input', async () => {
    CommonsApi.getResource.mockResolvedValue(roleContext);

    const wrapper = mountComponent({
      initialData: {
        name: 'role 2',
        id: 'roleId2',
      },
      resourcePath: '/openidm/managed/alpha_role',
    });
    await flushPromises();
    expect(wrapper.emitted('get-role-info')[0][0]).toEqual({ id: 'roleId2', name: 'role 2' });
    expect(wrapper.emitted('input')[0][0]).toEqual('managed/alpha_role/roleId2');
  });

  it('restores the selected option from initialData without a name re-search', async () => {
    // Back-navigation remount path: initialData carries the prior selection, so the
    // component must not re-query the id as a resource name (a search that finds
    // nothing and blanks the displayed label), and the label must survive the
    // selection being outside the fetched options page.
    CommonsApi.getResource.mockClear();
    CommonsApi.getResource.mockResolvedValue({ data: { result: [{ name: 'role 2', id: 'roleId2' }] } });

    const wrapper = mountComponent({
      initialData: { name: 'role 1', id: 'roleId1' },
      resourcePath: '/openidm/managed/alpha_role',
    });
    await flushPromises();

    const searchCalls = CommonsApi.getResource.mock.calls.filter(
      ([, params]) => params?.queryString === 'roleId1',
    );
    expect(searchCalls).toHaveLength(0);

    const singleLabel = wrapper.find('.multiselect__single');
    expect(singleLabel.text()).toBe('role 1');
    expect(wrapper.emitted('input')[0][0]).toEqual('managed/alpha_role/roleId1');
  });

  it('retrieves options when the customQuery changes', async () => {
    const resourceSpy = jest.spyOn(CommonsApi, 'getResource');
    const wrapper = mountComponent({
      queryParamFunction: (query, resource, bool, customQuery) => `queryFilter=${customQuery}`,
    });
    await flushPromises();
    expect(resourceSpy).toHaveBeenCalledWith('alpha_user', 'queryFilter=');
    expect(resourceSpy).not.toHaveBeenCalledWith('alpha_user', 'queryFilter=a basic filter');

    wrapper.setProps({ customQuery: 'a basic filter' });
    await flushPromises();
    expect(resourceSpy).toHaveBeenCalledWith('alpha_user', 'queryFilter=a basic filter');
  });

  it('renders the Forward to combobox with full ARIA contract', async () => {
    const wrapper = mountComponent({
      name: 'forwardToResource',
      label: 'Forward to',
    });
    await flushPromises();

    // Exactly one combobox, and it is the rendered input, not a wrapper div.
    const comboboxes = wrapper.findAll('[role="combobox"]');
    expect(comboboxes).toHaveLength(1);
    const combobox = comboboxes[0];
    expect(combobox.element.tagName).toBe('INPUT');

    expect(combobox.attributes('aria-expanded')).toBe('false');
    expect(combobox.attributes('aria-autocomplete')).toBe('list');
    expect(combobox.attributes('aria-labelledby')).toBeDefined();
    const labelId = combobox.attributes('aria-labelledby');
    expect(wrapper.find(`#${labelId}`).exists()).toBe(true);
    expect(wrapper.find(`#${labelId}`).text()).toBe('Forward to');

    // Popup is reachable through aria-controls and carries listbox semantics.
    const listboxId = combobox.attributes('aria-controls');
    expect(listboxId).toBe(`listbox-${combobox.attributes('id')}`);
    expect(wrapper.find(`#${listboxId}`).attributes('role')).toBe('listbox');
  });
});
