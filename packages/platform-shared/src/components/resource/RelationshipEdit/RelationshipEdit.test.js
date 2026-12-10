/**
 * Copyright (c) 2020-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, shallowMount, flushPromises } from '@vue/test-utils';
import { map } from 'lodash';
import * as ManagedResourceApi from '@forgerock/platform-shared/src/api/ManagedResourceApi';
import { setupTestPinia } from '../../../utils/testPiniaHelpers';
import i18n from '@/i18n';
import * as schemaApi from '@/api/SchemaApi';
import RelationshipEdit from './index';

const resourceSchema = { data: 'test' };
const optionsQueryResult = {
  data: {
    result: [
      {
        _id: 'testy',
        userName: 'testy.testerton',
        givenName: 'testy',
        sn: 'testerton',
      },
    ],
  },
};

RelationshipEdit.mounted = jest.fn();

describe('RelationshipEdit', () => {
  let wrapper;

  beforeEach(() => {
    setupTestPinia();
    wrapper = shallowMount(RelationshipEdit, {
      global: {
        mocks: {
          $t: () => { },
          $store: {
            state: {
              SharedStore: {
                // User-search toggles/badges require the agent-UX capability
                agentUxSupported: true,
                uiConfig: {
                  configuration: {
                    platformSettings: {
                      managedObjectsSettings: {
                        user: {
                          minimumUIFilterLength: 2,
                        },
                      },
                    },
                  },
                },
                managedObjectMinimumUIFilterLength: {
                  user: 2,
                },
              },
            },
            commit: () => {},
          },
        },
      },
      props: {
        value: {
          _id: 'testy',
          userName: 'testy.testerton',
          givenName: 'testy',
          sn: 'testerton',
          _ref: 'managed/user/testy',
          _refResourceCollection: 'managed/user',
          _refResourceId: 'testy',
          _refProperties: {
            _id: 'RELATIONSHIP_RECORD_ID',
          },
        },
        relationshipProperty: {
          resourceCollection: [
            {
              label: 'User',
              path: 'managed/user',
              query: {
                fields: [
                  'userName',
                  'givenName',
                  'sn',
                ],
                queryFilter: 'true',
              },
            },
          ],
          searchable: false,
          title: 'Manager',
          type: 'relationship',
          propName: 'manager',
          readOnly: false,
          key: 'manager',
          value: {
            _id: 'testy',
            userName: 'testy.testerton',
          },
          disabled: false,
        },
        parentResource: '',
        index: 0,
        setValue: () => { },
      },
    });
  });
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should setupEditor properly', async () => {
    const queryFilterExtension = '!(/effectiveApplications[_id eq \'1234\'])';
    const params = {
      pageSize: 10,
      fields: '',
      queryFilter: '',
      sortKeys: '',
    };
    const getManagedResourceList = jest.spyOn(ManagedResourceApi, 'getManagedResourceList').mockReturnValue(Promise.resolve(optionsQueryResult));
    schemaApi.getSchema = jest.fn().mockReturnValue(Promise.resolve(resourceSchema));
    await wrapper.setProps({ queryFilterExtension });
    wrapper.vm.setupEditor();
    const { fields } = wrapper.vm.resourceCollection.query;
    const fieldsMap = map(fields, (field) => `/${field} sw "ab"`).join(' or ');
    const managedObjectName = wrapper.vm.resourceCollection.path.split('/')[1];
    params.fields = `${fields.join(',')},identityType`;
    params.queryFilter = `(${fieldsMap}) and ${wrapper.vm.queryFilterExtension}`;
    [params.sortKeys] = fields;

    expect(wrapper.vm.allResourceCollections.length).toEqual(1);
    expect(wrapper.vm.rescourceCollectionTypes.length).toEqual(1);
    expect(wrapper.vm.relationshipField.value).toEqual('managed/user/testy');
    expect(wrapper.vm.resourceCollection).toEqual(wrapper.vm.relationshipField.resourceCollection[0]);
    await wrapper.vm.setOptions('a');
    expect(getManagedResourceList).not.toHaveBeenCalled();
    await wrapper.vm.setOptions('ab');
    expect(getManagedResourceList).toHaveBeenCalledWith(managedObjectName, params);
  });

  it('should refresh getManagedResourceList when input length is 0 even if there is threshold', async () => {
    const queryFilterExtension = '!(/effectiveApplications[_id eq \'1234\'])';
    const getManagedResourceList = jest.spyOn(ManagedResourceApi, 'getManagedResourceList').mockReturnValue(Promise.resolve(optionsQueryResult));
    schemaApi.getSchema = jest.fn().mockReturnValue(Promise.resolve(resourceSchema));
    await wrapper.setProps({ queryFilterExtension });
    wrapper.vm.setupEditor();

    await wrapper.vm.setOptions('a');
    expect(getManagedResourceList).not.toHaveBeenCalled();
    await wrapper.vm.setOptions('');
    expect(getManagedResourceList).toHaveBeenCalled();
  });

  it('should emitSelected properly without temporalConstraint', () => {
    wrapper.vm.emitSelected();
    expect(wrapper.vm.relationshipField.value).toEqual(null);
    expect(wrapper.emitted().setValue[0]).toEqual(['']);
    wrapper.vm.emitSelected(['test', 'test']);
    expect(wrapper.emitted().setValue[1]).toEqual([[{ _ref: 'test', _refProperties: {} }]]);
    wrapper.vm.emitSelected('test');
    expect(wrapper.emitted().setValue[2]).toEqual([{ _ref: 'test', _refProperties: {} }]);
    wrapper.vm.emitSelected(['test', 'testtwo']);
    expect(wrapper.emitted().setValue[3]).toEqual([[{ _ref: 'test', _refProperties: {} }, { _ref: 'testtwo', _refProperties: {} }]]);
  });

  it('should emitSelected properly with temporalConstraint', () => {
    wrapper.vm.relationshipProperty.relationshipGrantTemporalConstraintsEnforced = true;
    wrapper.vm.temporalConstraint = '2021-05-21T20:50:00.000Z/2021-05-22T03:50:00.000Z';
    wrapper.vm.emitSelected(['test']);
    expect(wrapper.emitted().setValue[0]).toEqual([[{ _ref: 'test', _refProperties: { temporalConstraints: [{ duration: wrapper.vm.temporalConstraint }] } }]]);
    wrapper.vm.emitSelected('test');
    expect(wrapper.emitted().setValue[1]).toEqual([{ _ref: 'test', _refProperties: { temporalConstraints: [{ duration: wrapper.vm.temporalConstraint }] } }]);
  });

  it('should set value properly when temporalConstraint changed', async () => {
    wrapper.vm.relationshipField.value = ['test'];
    wrapper.vm.temporalConstraint = '2021-05-21T20:50:00.000Z/2022-05-22T03:50:00.000Z';
    await flushPromises();
    expect(wrapper.emitted().setValue[0]).toEqual([[{ _ref: 'test', _refProperties: { temporalConstraints: [{ duration: wrapper.vm.temporalConstraint }] } }]]);
  });

  it('should set value properly when temporalConstraint enabled and disabled', async () => {
    wrapper.vm.relationshipField.value = ['test'];
    wrapper.vm.temporalConstraint = '2021-05-21T20:50:00.000Z/2023-05-22T03:50:00.000Z';
    wrapper.vm.temporalConstraintEnabled = true;
    await flushPromises();
    expect(wrapper.emitted().setValue[1]).toEqual([[{ _ref: 'test', _refProperties: { temporalConstraints: [{ duration: wrapper.vm.temporalConstraint }] } }]]);
    wrapper.vm.temporalConstraintEnabled = false;
    await flushPromises();
    expect(wrapper.emitted().setValue[2]).toEqual([[{ _ref: 'test', _refProperties: null }]]);
  });

  it('preserves the original multi-field option layout when optionTag is not configured', () => {
    const optionSlotWrapper = shallowMount(RelationshipEdit, {
      global: {
        mocks: {
          $t: wrapper.vm.$t,
          $store: wrapper.vm.$store,
        },
        stubs: {
          FrField: {
            template: `<div>
              <slot
                name="option"
                :option="{
                  resource: { userName: 'testy.testerton', givenName: 'testy', sn: 'testerton' },
                  displayFields: ['userName', 'givenName', 'sn'],
                }" />
            </div>`,
          },
        },
      },
      props: wrapper.props(),
    });

    expect(optionSlotWrapper.find('.media-body > small.fr-tag-secondary-text').text()).toBe('testy.testerton');
    expect(optionSlotWrapper.find('.media-body > div > small.fr-tag-secondary-text').exists()).toBe(false);
    expect(optionSlotWrapper.findAll('.media-body > div > span')).toHaveLength(2);
  });

  it('should emit the complete resource selection array when selection is an Array and selection has changed', async () => {
    const resource = { givenName: 'Jon', sn: 'Doe', userName: 'jDoe' };
    wrapper.vm.relationshipField.options = [{
      value: 'managed/alpha_user/7809aeb2',
      resource,
    }];
    wrapper.vm.emitSelected(['managed/alpha_user/7809aeb2']);
    await flushPromises();
    expect(wrapper.emitted('resource-selections')[0]).toEqual([[resource]]);
  });

  describe('user search with the agent-UX capability', () => {
    const searchFilter = map(['userName', 'givenName', 'sn'], (field) => `/${field} sw "ab"`).join(' or ');

    async function setupUserPicker() {
      const getManagedResourceList = jest.spyOn(ManagedResourceApi, 'getManagedResourceList').mockReturnValue(Promise.resolve(optionsQueryResult));
      wrapper.vm.setupEditor();
      await flushPromises();
      return { getManagedResourceList };
    }

    it('searches users and agents together, requesting identityType but not filtering on it', async () => {
      const { getManagedResourceList } = await setupUserPicker();
      expect(wrapper.vm.isUserSearch).toBe(true);

      await wrapper.vm.setOptions('ab');
      const params = getManagedResourceList.mock.calls[0][1];
      expect(params.fields).toContain('identityType');
      expect(params.queryFilter).toBe(searchFilter);
    });

    it('tells user searchers about the minimum search length, like any other picker', async () => {
      await setupUserPicker();
      expect(wrapper.vm.isUserSearch).toBe(true);

      await wrapper.vm.setOptions('');
      expect(wrapper.vm.searchPlaceholder).toContain('at least 2 characters');
    });

    it.each([
      ['managed/user', true],
      ['managed/alpha_user', true],
      ['internal/user', false],
      ['managed/appuser', false],
      ['managed/alpha_role', false],
    ])('treats %s as a user search: %s', async (path, expected) => {
      wrapper.vm.relationshipProperty.resourceCollection[0].path = path;
      wrapper.vm.value._refResourceCollection = path;
      wrapper.vm.setupEditor();
      await flushPromises();

      expect(wrapper.vm.isUserSearch).toBe(expected);
    });

    describe('option pill', () => {
      // A real mount (BBadge is stubbed by shallowMount) with the field stubbed to render the option slot
      async function mountOption(resource, { supported = true } = {}) {
        wrapper.vm.$store.state.SharedStore.agentUxSupported = supported;
        const optionWrapper = mount(RelationshipEdit, {
          global: {
            plugins: [i18n],
            mocks: { $store: wrapper.vm.$store },
            stubs: {
              FrField: {
                template: `<div><slot name="option" :option='${JSON.stringify({
                  resource,
                  displayFields: ['userName', 'givenName', 'sn'],
                })}' /></div>`,
              },
            },
          },
          props: wrapper.props(),
        });
        optionWrapper.vm.setupEditor();
        await flushPromises();
        return optionWrapper;
      }

      it('labels an agent with an indigo Agent pill', async () => {
        const optionWrapper = await mountOption({ userName: 'bot', identityType: 'AGENT' });

        const pill = optionWrapper.find('.media > .badge');
        expect(pill.text()).toBe('Agent');
        expect(pill.classes()).toEqual(expect.arrayContaining(['badge-light', 'color-indigo', 'bg-lightindigo']));
      });

      it('labels a human with a plain User pill', async () => {
        const optionWrapper = await mountOption({ userName: 'jdoe', identityType: 'HUMAN' });

        const pill = optionWrapper.find('.media > .badge');
        expect(pill.text()).toBe('User');
        expect(pill.classes()).not.toContain('color-indigo');
      });

      it('reads as User when the row has no identityType', async () => {
        const optionWrapper = await mountOption({ userName: 'legacy' });

        const pill = optionWrapper.find('.media > .badge');
        expect(pill.text()).toBe('User');
        expect(pill.classes()).not.toContain('color-indigo');
      });

      it('shows no pill without the agent-UX capability', async () => {
        const optionWrapper = await mountOption({ userName: 'bot', identityType: 'AGENT' }, { supported: false });

        expect(optionWrapper.find('.media > .badge').exists()).toBe(false);
      });
    });
  });

  describe('without the agent-UX capability', () => {
    async function setupLegacyUserPicker() {
      const getManagedResourceList = jest.spyOn(ManagedResourceApi, 'getManagedResourceList').mockReturnValue(Promise.resolve(optionsQueryResult));
      wrapper.vm.$store.state.SharedStore.agentUxSupported = false;
      wrapper.vm.setupEditor();
      await flushPromises();
      return { getManagedResourceList };
    }

    it('treats user searches as plain searches - no identityType field or filter', async () => {
      const { getManagedResourceList } = await setupLegacyUserPicker();
      expect(wrapper.vm.isUserSearch).toBe(false);

      await wrapper.vm.setOptions('ab');
      const params = getManagedResourceList.mock.calls[0][1];
      expect(params.fields).not.toContain('identityType');
      expect(params.queryFilter).toBe(map(['userName', 'givenName', 'sn'], (field) => `/${field} sw "ab"`).join(' or '));
    });

    it('uses the plain type-to-search placeholder', async () => {
      await setupLegacyUserPicker();
      expect(wrapper.vm.searchPlaceholder).toContain('Type to search for');
    });
  });
});
