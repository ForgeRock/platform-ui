/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import { getUsers } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import FrGovResourceMultiselect from '@forgerock/platform-shared/src/components/governance/GovResourceMultiselect';
import i18n from '@/i18n';
import ResourceOwners from './ResourceOwners';

jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi', () => ({
  __esModule: true,
  getUsers: jest.fn(),
}));
jest.mock('@forgerock/platform-shared/src/components/governance/GovResourceMultiselect', () => ({
  __esModule: true,
  default: {
    name: 'GovResourceMultiselect',
    props: ['label', 'name', 'optionFunction', 'preloadedOptions', 'queryParamFunction', 'readOnly', 'resource', 'resourceFunction', 'value'],
    emits: ['input'],
    template: '<div />',
  },
}));

describe('ResourceOwners', () => {
  function setup(props = {}) {
    return mount(ResourceOwners, {
      global: { plugins: [i18n] },
      props: {
        actors: ['managed/user/alyson'],
        displayData: {
          'managed/user/alyson': { givenName: 'Alyson', sn: 'Skelly', userName: 'alyson@example.com' },
        },
        readOnly: false,
        ...props,
      },
    });
  }

  it('resolves IGA users as owners, with preloaded names instead of raw actor ids', () => {
    const wrapper = setup();
    const editor = wrapper.findComponent(FrGovResourceMultiselect);

    expect(editor.props('label')).toBe('Owners');
    const params = { pageSize: 1 };
    editor.props('resourceFunction')('user', params);
    expect(getUsers).toHaveBeenCalledWith(params);
    expect(editor.props('value')).toEqual(['alyson']);
    expect(editor.props('preloadedOptions')).toEqual([expect.objectContaining({
      text: 'Alyson Skelly (alyson@example.com)',
      value: 'alyson',
    })]);
  });

  it('emits full actor references when owners are edited', async () => {
    const wrapper = setup();

    wrapper.findComponent(FrGovResourceMultiselect).vm.$emit('input', ['alyson', 'new-user']);
    await flushPromises();

    expect(wrapper.emitted('input')[0][0]).toEqual(['managed/user/alyson', 'managed/user/new-user']);
  });

  it('normalizes a single actor string and disables editing for read-only tasks', () => {
    const wrapper = setup({ actors: 'managed/user/alyson', readOnly: true });
    const editor = wrapper.findComponent(FrGovResourceMultiselect);

    expect(editor.props('value')).toEqual(['alyson']);
    expect(editor.props('readOnly')).toBe(true);
  });

  it('queries initial users by id rather than the managed-resource path', () => {
    const wrapper = setup();
    const { queryParamFunction } = wrapper.findComponent(FrGovResourceMultiselect).props();

    expect(queryParamFunction('managed/user/alyson', 'user', true))
      .toEqual({ _queryFilter: "id eq 'alyson'", pageSize: 1 });
    expect(queryParamFunction('alyson', 'user', false)._queryFilter)
      .toContain('userName co "alyson"');
  });
});
