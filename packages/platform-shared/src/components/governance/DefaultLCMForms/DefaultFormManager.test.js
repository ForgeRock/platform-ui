/**
 * Copyright (c) 2025-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import { mockValidation } from '@forgerock/platform-shared/src/testing/utils/mockValidation';
import { setupTestPinia } from '@forgerock/platform-shared/src/utils/testPiniaHelpers';
import * as EntitlementApi from '@forgerock/platform-shared/src/api/governance/EntitlementApi';
import * as GlossaryApi from '@forgerock/platform-shared/src/api/governance/GlossaryApi';
import * as SchemaApi from '@forgerock/platform-shared/src/api/SchemaApi';
import * as PrivilegeApi from '@forgerock/platform-shared/src/api/PrivilegeApi';
import DefaultFormManager from './DefaultFormManager';
import i18n from '@/i18n';

mockValidation(['required', 'email']);

jest.mock('@forgerock/platform-shared/src/components/governance/DefaultLCMForms/Resource/DefaultResourceForm', () => ({
  __esModule: true,
  default: {
    name: 'DefaultResourceForm',
    props: ['applicationId', 'displayData', 'glossary', 'objectType', 'readOnly', 'resource'],
    emits: ['update:glossaryValues', 'update:loading', 'update:resourceValues'],
    template: '<div />',
  },
}));

jest.mock('@forgerock/platform-shared/src/api/governance/EntitlementApi');
jest.mock('@forgerock/platform-shared/src/api/governance/GlossaryApi');
jest.mock('@forgerock/platform-shared/src/api/PrivilegeApi');
jest.mock('@forgerock/platform-shared/src/api/SchemaApi');

PrivilegeApi.getResourceTypePrivilege.mockImplementation(() => Promise.resolve({
  data: {
    VIEW: {
      allowed: true,
      properties: [
        'userName',
        'givenName',
        'sn',
        'mail',
      ],
    },
    UPDATE: {
      allowed: true,
      properties: [
        'userName',
        'givenName',
        'sn',
        'mail',
      ],
    },
  },
}));

SchemaApi.getSchema.mockImplementation(() => Promise.resolve({
  data: {
    order: [
      'userName',
      'givenName',
      'sn',
      'mail',
    ],
    properties: {
      userName: {
        title: 'Username',
        type: 'string',
        viewable: true,
      },
      givenName: {
        title: 'First Name',
        type: 'string',
        viewable: true,
      },
      sn: {
        title: 'Last Name',
        type: 'string',
        viewable: true,
      },
      mail: {
        title: 'Email Address',
        type: 'string',
        viewable: true,
      },
    },
  },
}));

GlossaryApi.getGlossaryAttributes.mockImplementation(() => Promise.resolve({
  data: {
    result: [
      {
        name: 'testGlossaryProperty',
        type: 'string',
        displayName: 'test glossary property',
      },
    ],
  },
}));
EntitlementApi.getEntitlementSchema.mockImplementation(() => Promise.resolve({
  data: {
    properties: {
      testObjectProperty: {
        type: 'string',
        order: 2,
        displayName: 'test object property',
      },
      testObjectProperty2: {
        type: 'string',
        order: 3,
        displayName: 'test object property2',
        flags: ['NOT_CREATABLE'],
      },
    },
  },
}));

describe('DefaultFormManager', () => {
  function setup(propsData = {}) {
    setupTestPinia(undefined, false);
    return mount(DefaultFormManager, {
      global: {
        plugins: [i18n],
      },
      props: {
        ...propsData,
      },
    });
  }

  it('shows add user form when requestType is createUser', async () => {
    const wrapper = setup({ requestType: 'createUser' });
    await flushPromises();

    expect(wrapper.find('[label="Username"]').exists()).toBe(true);
    expect(wrapper.find('[label="First Name"]').exists()).toBe(true);
    expect(wrapper.find('[label="Last Name"]').exists()).toBe(true);
    expect(wrapper.find('[label="Email Address"]').exists()).toBe(true);
  });

  it('shows modify user form when requestType is modifyUser', async () => {
    const wrapper = setup({
      requestType: 'modifyUser',
      options: {
        userId: '123',
        userValues: {},
      },
    });
    await flushPromises();

    expect(wrapper.find('[label="Username"]').exists()).toBe(true);
  });

  it('shows entitlement form when requestType is modifyEntitlement', async () => {
    const wrapper = setup({
      requestType: 'modifyEntitlement',
      options: {
        applicationId: 'testAppId',
        objectType: 'testObjectType',
        entitlement: {},
      },
    });
    await flushPromises();

    expect(wrapper.find('[label="test glossary property"]').exists()).toBe(true);
    expect(wrapper.find('[label="test object property"]').exists()).toBe(true);
  });

  it('merges resource and glossary updates for modify resource requests', async () => {
    const wrapper = setup({
      requestType: 'modifyResource',
      options: {
        applicationId: 'app-1',
        objectType: 'Agent',
        resource: { displayName: 'bot' },
        glossary: { confidenceScore: 0 },
      },
      readOnly: true,
    });
    const resourceForm = wrapper.findComponent({ name: 'DefaultResourceForm' });

    expect(resourceForm.props('readOnly')).toBe(true);
    resourceForm.vm.$emit('update:glossaryValues', { confidenceScore: 95.5 });
    resourceForm.vm.$emit('update:resourceValues', { displayName: 'updated-bot' });

    expect(wrapper.emitted('input').at(-1)[0]).toEqual({
      resource: { displayName: 'updated-bot' },
      glossary: { confidenceScore: 95.5 },
    });
  });

  it('keeps native resource input payloads unchanged without glossary context', async () => {
    const wrapper = setup({
      requestType: 'modifyResource',
      options: { applicationId: 'app-1', objectType: 'Agent', resource: { displayName: 'bot' } },
    });
    wrapper.findComponent({ name: 'DefaultResourceForm' }).vm.$emit('update:resourceValues', { displayName: 'updated-bot' });

    expect(wrapper.emitted('input')[0][0]).toEqual({ resource: { displayName: 'updated-bot' } });
  });

  it('shows entitlement form when requestType is createEntitlement', async () => {
    const wrapper = setup({
      requestType: 'modifyEntitlement',
      options: {
        applicationId: 'testAppId',
        objectType: 'testObjectType',
        entitlement: {},
      },
    });
    await flushPromises();

    expect(wrapper.find('[label="test glossary property"]').exists()).toBe(true);
    expect(wrapper.find('[label="test object property"]').exists()).toBe(true);
  });
});
