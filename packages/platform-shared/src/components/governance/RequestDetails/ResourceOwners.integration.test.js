/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import { getUsers } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import i18n from '@/i18n';
import ResourceOwners from './ResourceOwners';

jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi', () => ({
  __esModule: true,
  getUsers: jest.fn(),
}));

const users = {
  'managed/user/5de3be3f-4712-45ab-9e6d-2158456ab57a': {
    id: '5de3be3f-4712-45ab-9e6d-2158456ab57a', givenName: 'Alyson', sn: 'Skelly', userName: 'alyson@example.com',
  },
  'managed/user/65ab55ea-483e-4618-b0a7-79604f3eb015': {
    id: '65ab55ea-483e-4618-b0a7-79604f3eb015', givenName: 'iga-admin', sn: 'iga-admin', userName: 'iga-admin',
  },
};

describe('ResourceOwners selector integration', () => {
  it('shows all existing owner names when values arrive after the initial load', async () => {
    getUsers.mockImplementation((params) => {
      const userId = params?._queryFilter?.match(/'([^']+)'/)?.[1];
      return Promise.resolve({ data: { result: userId ? [users[`managed/user/${userId}`]] : [] } });
    });
    const wrapper = mount(ResourceOwners, {
      global: { plugins: [i18n] },
      props: { actors: [] },
    });
    await flushPromises();

    await wrapper.setProps({ actors: Object.keys(users) });
    await flushPromises();

    expect(wrapper.text()).toContain('Alyson Skelly');
    expect(wrapper.text()).toContain('iga-admin');
    wrapper.unmount();
  });
});
