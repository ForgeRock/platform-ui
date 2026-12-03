/**
 * Copyright (c) 2025-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import { mockValidation } from '@forgerock/platform-shared/src/testing/utils/mockValidation';
import * as EntitlementApi from '@forgerock/platform-shared/src/api/governance/EntitlementApi';
import EntitlementEditForm from './EntitlementEditForm';
import i18n from '@/i18n';

mockValidation(['integer']);

jest.mock('@forgerock/platform-shared/src/api/governance/EntitlementApi');

describe('EntitlementEditForm', () => {
  let wrapper;

  const entitlementSchema = {
    testString: {
      type: 'string',
      displayName: 'Test String Property',
    },
    testBoolean: {
      type: 'boolean',
      displayName: 'Test Boolean Property',
    },
    testNumber: {
      type: 'number',
      displayName: 'Test Number Property',
    },
    testStringReadOnly: {
      type: 'string',
      displayName: 'Test Read Only String Property',
      readOnly: true,
    },
  };

  const modelValue = {
    testString: 'some value',
    testNumber: 42,
  };

  const groupSchema = {
    groups: {
      type: 'array',
      displayName: 'Groups',
      order: 1,
    },
  };

  const groupDisplayNames = {
    groups: {
      'grp-001': 'Engineering',
      'grp-002': 'Sales',
    },
  };

  const catalogResults = {
    data: {
      result: [
        {
          keys: { entitlementId: 'app-1/__GROUP__/grp-003' },
          entitlement: { _id: 'grp-003' },
          descriptor: { idx: { '/entitlement': { displayName: 'Marketing' } } },
        },
        {
          keys: { entitlementId: 'app-1/__GROUP__/grp-004' },
          entitlement: { _id: 'grp-004' },
          descriptor: { idx: { '/entitlement': { displayName: 'Finance' } } },
        },
      ],
      resultCount: 2,
      totalCount: 2,
    },
  };

  function mountComponent(props = {}) {
    return mount(EntitlementEditForm, {
      global: {
        plugins: [i18n],
      },
      props: {
        entitlementSchema,
        'model-value': modelValue,
        ...props,
      },
    });
  }

  it('builds a form based on the entitlement schema', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const stringInput = wrapper.find('[label="Test String Property"]');
    expect(stringInput.exists()).toBe(true);

    const booleanInput = wrapper.find('[label="Test Boolean Property"]');
    expect(booleanInput.exists()).toBe(true);

    const testNumber = wrapper.find('[label="Test Number Property"]');
    expect(testNumber.exists()).toBe(true);
  });

  it('builds a form with some read only properties', async () => {
    wrapper = mountComponent();
    await flushPromises();

    const stringInput = wrapper.find('[label="Test String Property"]');
    expect(stringInput.exists()).toBe(true);

    const booleanInput = wrapper.find('[label="Test Boolean Property"]');
    expect(booleanInput.exists()).toBe(true);

    const testNumber = wrapper.find('[label="Test Number Property"]');
    expect(testNumber.exists()).toBe(true);

    const testReadOnly = wrapper.find('[id="Test Read Only String Property"]');
    expect(testReadOnly.exists()).toBe(true);
    expect(testReadOnly.attributes().disabled).toBe('true');
  });

  it('sets default value for booleans and emits event', async () => {
    wrapper = mountComponent();
    await flushPromises();

    expect(wrapper.emitted()['update:modelValue'][0]).toEqual([{
      testString: 'some value',
      testBoolean: false,
      testNumber: 42,
    }]);
  });

  describe('display names', () => {
    it('renders a governed array attribute as a multiselect with named options', async () => {
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: ['grp-001'] },
        displayNames: groupDisplayNames,
      });
      await flushPromises();

      const multiselect = wrapper.findComponent({ name: 'MultiSelect' });
      expect(multiselect.exists()).toBe(true);
      const options = multiselect.props('options');
      expect(options).toEqual([
        { value: 'grp-001', text: 'Engineering' },
        { value: 'grp-002', text: 'Sales' },
      ]);
      // free-form values are not entitlements — the picker must not be taggable
      expect(multiselect.props('taggable')).toBe(false);
    });

    it('keeps stored values without a grant name as raw-value options', async () => {
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: ['grp-001', 'ungranted-id'] },
        displayNames: groupDisplayNames,
      });
      await flushPromises();

      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual([
        { value: 'grp-001', text: 'Engineering' },
        { value: 'grp-002', text: 'Sales' },
        { value: 'ungranted-id', text: 'ungranted-id' },
      ]);
    });

    it('emits raw values when a named option is picked', async () => {
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        displayNames: groupDisplayNames,
      });
      await flushPromises();

      wrapper.findComponent({ name: 'ArrayDisplay' }).vm.$emit('update:model', { path: 'groups', value: ['grp-002'] });
      await flushPromises();

      const emitted = wrapper.emitted()['update:modelValue'].at(-1)[0];
      expect(emitted.groups).toEqual(['grp-002']);
    });

    it('updates the field value when an option is picked, so the tag stays', async () => {
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: ['grp-001'] },
        displayNames: groupDisplayNames,
      });
      await flushPromises();

      wrapper.findComponent({ name: 'ArrayDisplay' }).vm.$emit('update:model', { path: 'groups', value: ['grp-001', 'grp-002'] });
      await flushPromises();

      // the schema must be rebuilt from the new model, or the multiselect's
      // value watcher snaps the picker back to the original selection
      expect(wrapper.findComponent({ name: 'MultiSelect' }).props('value')).toEqual(['grp-001', 'grp-002']);
    });

    it('updates the field value when an entry is removed, so the tag goes away', async () => {
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: ['grp-001', 'grp-002'] },
        displayNames: groupDisplayNames,
      });
      await flushPromises();

      wrapper.findComponent({ name: 'ArrayDisplay' }).vm.$emit('update:model', { path: 'groups', value: ['grp-001'] });
      await flushPromises();

      expect(wrapper.findComponent({ name: 'MultiSelect' }).props('value')).toEqual(['grp-001']);
    });

    it('renders an ungoverned array attribute as the tag input', async () => {
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: ['grp-001'] },
      });
      await flushPromises();

      expect(wrapper.findComponent({ name: 'MultiSelect' }).exists()).toBe(false);
      expect(wrapper.findComponent({ name: 'Tag' }).exists()).toBe(true);
    });

    it('renders a schema-flagged array attribute as a named multiselect without catalog search', async () => {
      // isEntitlement marks the field from the schema alone: names come from the
      // grants' display names, and with no identified object type there is no
      // scope for a catalog query — so no catalog fetch and client-side filtering
      wrapper = mountComponent({
        entitlementSchema: { groups: { ...groupSchema.groups, isEntitlement: true } },
        'model-value': { groups: ['grp-001'] },
        displayNames: groupDisplayNames,
      });
      await flushPromises();

      expect(EntitlementApi.getEntitlementList).not.toHaveBeenCalled();
      const multiselect = wrapper.findComponent({ name: 'MultiSelect' });
      expect(multiselect.exists()).toBe(true);
      expect(multiselect.props('options')).toEqual([
        { value: 'grp-001', text: 'Engineering' },
        { value: 'grp-002', text: 'Sales' },
      ]);
      expect(multiselect.props('taggable')).toBe(false);
      // no identified object type — the search box filters the options locally
      expect(multiselect.props('internalSearch')).toBe(true);
    });

    it('retains tag editing for a flagged array without catalog context or names', async () => {
      wrapper = mountComponent({
        entitlementSchema: { groups: { ...groupSchema.groups, isEntitlement: true } },
        'model-value': { groups: ['ungranted-id'] },
      });
      await flushPromises();

      expect(wrapper.findComponent({ name: 'MultiSelect' }).exists()).toBe(false);
      expect(wrapper.findComponent({ name: 'Tag' }).exists()).toBe(true);
      wrapper.findComponent({ name: 'ArrayDisplay' }).vm.$emit('update:model', {
        path: 'groups',
        value: ['ungranted-id', 'new-id'],
      });
      await flushPromises();
      expect(wrapper.emitted('update:modelValue').at(-1)[0].groups).toEqual(['ungranted-id', 'new-id']);
    });

    it('names a legacy path-shaped stored value through its final segment', async () => {
      // accounts storing entitlement/-prefixed (or composite) values predate
      // the bare-id option convention: the stored value round-trips unchanged
      // but its tag renders under the name of the matching bare identity
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: ['entitlement/grp-001', 'app-1/__GROUP__/grp-002'] },
        displayNames: groupDisplayNames,
      });
      await flushPromises();

      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual(expect.arrayContaining([
        { value: 'entitlement/grp-001', text: 'Engineering' },
        { value: 'app-1/__GROUP__/grp-002', text: 'Sales' },
      ]));
      // the bare-named options still list for picking
      expect(options).toEqual(expect.arrayContaining([
        { value: 'grp-001', text: 'Engineering' },
        { value: 'grp-002', text: 'Sales' },
      ]));
    });
  });

  describe('entitlement-backed fields', () => {
    const backedProps = {
      applicationId: 'app-1',
      entitlementAttributes: { groups: '__GROUP__' },
    };

    beforeEach(() => {
      EntitlementApi.getEntitlementList.mockClear();
      EntitlementApi.getEntitlementList.mockResolvedValue(catalogResults);
    });

    it('renders an identified array attribute as a multiselect and loads its catalog options', async () => {
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();

      expect(EntitlementApi.getEntitlementList).toHaveBeenCalledWith(null, expect.objectContaining({
        queryFilter: "application.id eq 'app-1' and item.objectType eq '__GROUP__'",
        pageSize: 10,
      }));
      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual([
        { value: 'grp-003', text: 'Marketing' },
        { value: 'grp-004', text: 'Finance' },
      ]);
      // entitlement-backed fields only accept catalog values — not taggable
      expect(wrapper.findComponent({ name: 'MultiSelect' }).props('taggable')).toBe(false);
    });

    it('renders an identified string attribute as a select with an empty option', async () => {
      wrapper = mountComponent({
        entitlementSchema: {
          manager: { type: 'string', displayName: 'Manager', order: 1 },
        },
        'model-value': { manager: null },
        entitlementAttributes: { manager: '__USER__' },
        applicationId: 'app-1',
      });
      await flushPromises();

      const select = wrapper.findComponent({ name: 'SelectInput' });
      expect(select.exists()).toBe(true);
      expect(select.props('options')).toEqual([
        { value: 'grp-003', text: 'Marketing' },
        { value: 'grp-004', text: 'Finance' },
      ]);
      expect(select.props('allowEmpty')).toBe(true);
      // single-value selects filter on the server, not in the option list
      expect(select.props('internalSearch')).toBe(false);
    });

    it('keeps grant display names ahead of catalog search results', async () => {
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: ['grp-001'] },
        displayNames: groupDisplayNames,
        ...backedProps,
      });
      await flushPromises();
      // grant names pre-populate the dropdown, so no initial catalog fetch happens
      expect(EntitlementApi.getEntitlementList).not.toHaveBeenCalled();

      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: 'mark' });
      jest.runAllTimers();
      await flushPromises();

      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual([
        { value: 'grp-001', text: 'Engineering' },
        { value: 'grp-002', text: 'Sales' },
        { value: 'grp-003', text: 'Marketing' },
        { value: 'grp-004', text: 'Finance' },
      ]);
      jest.useRealTimers();
    });

    it('searches the catalog when the user types in an identified field', async () => {
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();

      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: 'mark' });
      jest.runAllTimers();
      await flushPromises();

      expect(EntitlementApi.getEntitlementList).toHaveBeenCalledWith(null, expect.objectContaining({
        queryFilter: "application.id eq 'app-1' and item.objectType eq '__GROUP__' and descriptor.idx./entitlement.displayName co 'mark'",
      }));
      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual([
        { value: 'grp-003', text: 'Marketing' },
        { value: 'grp-004', text: 'Finance' },
      ]);
      jest.useRealTimers();
    });

    it('lists a catalog row without a readable display name under its raw id', async () => {
      // catalog rows for some app types carry no descriptor.idx display name —
      // the row must still appear (by id) rather than silently vanish
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();
      EntitlementApi.getEntitlementList.mockResolvedValue({
        data: {
          result: [
            { keys: { entitlementId: 'app-1/__GROUP__/grp-310' }, entitlement: { _id: 'wrong-310' } },
            { keys: { entitlementId: 'app-1/__GROUP__/grp-311' }, entitlement: { objectGUID: 'guid-311', displayName: 'Named' } },
          ],
          resultCount: 2,
          totalCount: 2,
        },
      });

      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: 'any' });
      jest.runAllTimers();
      await flushPromises();

      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual([
        { value: 'grp-310', text: 'grp-310' },
        { value: 'grp-311', text: 'Named' },
      ]);
      jest.useRealTimers();
    });

    it('uses the schema-declared entitlement property for catalog option values', async () => {
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: { groups: { ...groupSchema.groups, referencedObjectField: '_id' } },
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockResolvedValue({
        data: {
          result: [{
            entitlement: { _id: 'expected-value', objectGUID: 'wrong-value' },
            descriptor: { idx: { '/entitlement': { displayName: 'Named' } } },
          }],
        },
      });

      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: 'Named' });
      jest.runAllTimers();
      await flushPromises();

      expect(wrapper.findComponent({ name: 'MultiSelect' }).props('options')).toEqual([
        { value: 'expected-value', text: 'Named' },
      ]);
      jest.useRealTimers();
    });

    it('omits catalog rows without a reliable keys.entitlementId', async () => {
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();
      EntitlementApi.getEntitlementList.mockResolvedValue({
        data: {
          result: [
            { id: 'app-1/Entitlement/cn=qa,ou=groups', descriptor: { idx: { '/entitlement': { displayName: 'QA' } } } },
            { id: 'app-1/Entitlement/cn=ops,ou=groups', descriptor: {} },
          ],
          resultCount: 2,
          totalCount: 2,
        },
      });

      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: 'any' });
      jest.runAllTimers();
      await flushPromises();

      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual([]);
      jest.useRealTimers();
    });

    it('does not render a tag/add-input row for typed free-form values', async () => {
      // vue-multiselect renders an "Add <query>" tag row when taggable; an
      // entitlement-backed field must only offer catalog options
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();

      const multiSelect = wrapper.findComponent({ name: 'MultiSelect' });
      const input = multiSelect.find('input');
      await input.setValue('not-a-real-group');
      await flushPromises();
      // no "Add ..." tag row: the free-form query must not be selectable
      expect(multiSelect.find('.multiselect__option--highlight').exists()
        && multiSelect.text().includes('not-a-real-group')).toBe(false);
      jest.useRealTimers();
    });

    it('ignores search events for fields that are not entitlement-backed', async () => {
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
        // identification without the applicationId is inert: no search happens
        applicationId: '',
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();

      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: 'mark' });
      jest.runAllTimers();
      await flushPromises();

      expect(EntitlementApi.getEntitlementList).not.toHaveBeenCalled();
      expect(wrapper.findComponent({ name: 'Tag' }).exists()).toBe(true);
      jest.useRealTimers();
    });

    it('keeps the current options when the search request fails', async () => {
      EntitlementApi.getEntitlementList.mockRejectedValue(new Error('fail'));
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();

      expect(wrapper.findComponent({ name: 'MultiSelect' }).props('options')).toEqual([]);
    });

    it('relays typing in the multiselect through the field chain to the catalog search', async () => {
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();
      // the server filters by the search term — return only the matching row
      EntitlementApi.getEntitlementList.mockResolvedValue({
        data: {
          result: [catalogResults.data.result[1]],
          resultCount: 1,
          totalCount: 1,
        },
      });

      // type into the real multiselect search input; the event must reach
      // FrField → ArrayDisplay → FormGenerator → this component's handler
      const input = wrapper.find('input');
      await input.setValue('fin');
      jest.runAllTimers();
      await flushPromises();

      expect(EntitlementApi.getEntitlementList).toHaveBeenCalledWith(null, expect.objectContaining({
        queryFilter: "application.id eq 'app-1' and item.objectType eq '__GROUP__' and descriptor.idx./entitlement.displayName co 'fin'",
      }));
      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual([
        { value: 'grp-004', text: 'Finance' },
      ]);
      jest.useRealTimers();
    });

    it('keeps the picked option’s display name after the selection-time empty search', async () => {
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();
      // the server filters by the search term — return only the matching row
      EntitlementApi.getEntitlementList.mockResolvedValue({
        data: {
          result: [catalogResults.data.result[0]],
          resultCount: 1,
          totalCount: 1,
        },
      });

      // type to search, then pick the matching option
      const input = wrapper.find('input');
      await input.setValue('mar');
      jest.runAllTimers();
      await flushPromises();
      wrapper.findComponent({ name: 'ArrayDisplay' }).vm.$emit('update:model', { path: 'groups', value: ['grp-003'] });
      await flushPromises();

      // vue-multiselect clears the search box on pick, emitting a synthetic
      // empty search-change; that reloads the unfiltered catalog page, which
      // does not contain the picked option — its name must still survive
      EntitlementApi.getEntitlementList.mockResolvedValue(catalogResults);
      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: '' });
      jest.runAllTimers();
      await flushPromises();

      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options.find((option) => option.value === 'grp-003')).toEqual({ value: 'grp-003', text: 'Marketing' });
      jest.useRealTimers();
    });

    it('does not arm the empty-search guard when picking without typing', async () => {
      // vue-multiselect emits search-change only when the search text changes:
      // a pick with an empty box emits none. An armed guard would then survive
      // and swallow the next genuine clear (user typed, then deleted), leaving
      // the stale term's results under an empty box
      jest.useFakeTimers();
      EntitlementApi.getEntitlementList.mockImplementation((resource, params) => {
        const filtered = params.queryFilter.includes("co 'fin'");
        return Promise.resolve({
          data: {
            result: filtered ? [catalogResults.data.result[1]] : [catalogResults.data.result[0]],
            resultCount: 1,
            totalCount: 2,
          },
        });
      });
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();

      // pick with an untouched (empty) search box — no search-change fires
      wrapper.findComponent({ name: 'ArrayDisplay' }).vm.$emit('update:model', { path: 'groups', value: ['grp-003'] });
      await flushPromises();

      // the user then types and deletes everything — a genuine empty search
      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: 'fin' });
      jest.runAllTimers();
      await flushPromises();
      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: '' });
      jest.runAllTimers();
      await flushPromises();

      // the genuine clear must reload the unfiltered page, not be consumed
      expect(EntitlementApi.getEntitlementList).toHaveBeenCalledWith(null, expect.objectContaining({
        queryFilter: "application.id eq 'app-1' and item.objectType eq '__GROUP__'",
      }));
      // the dropdown shows the fresh unfiltered page (Marketing); a swallowed
      // clear would have left the stale 'fin' results (Finance) instead
      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual([{ value: 'grp-003', text: 'Marketing' }]);
      jest.useRealTimers();
    });

    it('consumes the guard only for the synthetic clear, then reloads on a genuine clear', async () => {
      // typed pick: the synthetic empty search is consumed (no reload); a
      // second empty search — the user clearing the box by hand — must reload
      jest.useFakeTimers();
      EntitlementApi.getEntitlementList.mockImplementation((resource, params) => {
        const filtered = params.queryFilter.includes("co 'fin'");
        return Promise.resolve({
          data: {
            result: filtered ? [catalogResults.data.result[1]] : [catalogResults.data.result[0]],
            resultCount: 1,
            totalCount: 2,
          },
        });
      });
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();

      // type, then pick — the pick's synthetic empty search follows
      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: 'fin' });
      jest.runAllTimers();
      await flushPromises();
      wrapper.findComponent({ name: 'ArrayDisplay' }).vm.$emit('update:model', { path: 'groups', value: ['grp-004'] });
      await flushPromises();
      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: '' });
      await flushPromises();
      // consumed silently — no unfiltered reload for the synthetic clear
      expect(EntitlementApi.getEntitlementList).toHaveBeenCalledTimes(1);

      // the user deletes the rest of the text by hand — a genuine clear
      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: '' });
      jest.runAllTimers();
      await flushPromises();

      expect(EntitlementApi.getEntitlementList).toHaveBeenCalledTimes(2);
      expect(EntitlementApi.getEntitlementList).toHaveBeenLastCalledWith(null, expect.objectContaining({
        queryFilter: "application.id eq 'app-1' and item.objectType eq '__GROUP__'",
      }));
      jest.useRealTimers();
    });

    it('shows the picked catalog option by name when clicked through the real field chain', async () => {
      jest.useFakeTimers();
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();
      // discriminate by query: the filtered 'mar' search finds Marketing; any
      // unfiltered (re)load returns Finance only — a page WITHOUT the picked
      // group, as happens against a real catalog deeper than one page
      EntitlementApi.getEntitlementList.mockImplementation((resource, params) => {
        const filtered = params.queryFilter.includes("co 'mar'");
        return Promise.resolve({
          data: {
            result: filtered ? [catalogResults.data.result[0]] : [catalogResults.data.result[1]],
            resultCount: 1,
            totalCount: 2,
          },
        });
      });

      // the full real interaction: type into the search box, wait out the
      // debounce, then click the rendered option element
      const input = wrapper.find('input');
      await input.setValue('mar');
      jest.runAllTimers();
      await flushPromises();
      // the dropdown is closed in jsdom until the base is toggled open
      const base = wrapper.find('.multiselect');
      await base.trigger('click');
      await flushPromises();
      // the pre-selected raw value's option is hidden (hideSelected), so the
      // searched option is the only rendered one
      const option = wrapper.findAll('.multiselect__option')
        .find((opt) => opt.text() === 'Marketing');
      expect(option).toBeTruthy();
      await option.trigger('click');
      await flushPromises();

      // the pick clears the search box (synthetic empty search-change); let any
      // scheduled work run, then assert the tag renders the display name
      jest.runAllTimers();
      await flushPromises();

      const tags = wrapper.findAll('.multiselect__tag');
      expect(tags).toHaveLength(1);
      expect(tags.at(0).text()).toBe('Marketing');
      jest.useRealTimers();
    });

    it('does not cache names for values that are removed', async () => {
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: ['grp-001'] },
        displayNames: groupDisplayNames,
        ...backedProps,
      });
      await flushPromises();

      // removing a value is a selection change with no new names to cache
      wrapper.findComponent({ name: 'ArrayDisplay' }).vm.$emit('update:model', { path: 'groups', value: [] });
      await flushPromises();

      expect(wrapper.findComponent({ name: 'MultiSelect' }).props('value')).toEqual([]);
    });

    it('loads the fresh unfiltered page when the field identity changes after typing', async () => {
      // typing before the identity props settle leaves a stale per-attribute
      // query; the subsequent identity-driven reset must drop it, or the fresh
      // unfiltered initial load fails the freshness guard and its response is
      // discarded — leaving the dropdown empty until the next keystroke
      jest.useFakeTimers();
      EntitlementApi.getEntitlementList.mockImplementation((resource, params) => {
        const filtered = params.queryFilter.includes("co 'mar'");
        return Promise.resolve({
          data: {
            result: filtered ? [catalogResults.data.result[0]] : [catalogResults.data.result[1]],
            resultCount: 1,
            totalCount: 2,
          },
        });
      });
      wrapper = mountComponent({
        entitlementSchema: groupSchema,
        'model-value': { groups: [] },
        ...backedProps,
      });
      await flushPromises();
      EntitlementApi.getEntitlementList.mockClear();

      // the user types while the parent's loads are still settling…
      wrapper.findComponent({ name: 'FormGenerator' }).vm.$emit('search-change', { path: 'groups', value: 'mar' });
      jest.runAllTimers();
      await flushPromises();
      const options = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(options).toEqual([{ value: 'grp-003', text: 'Marketing' }]);

      // …then the field identity changes (parent async loads resolve and hand
      // down fresh objects), resetting the field's search state
      wrapper.setProps({ entitlementAttributes: { groups: '__GROUP__' } });
      await flushPromises();

      // the fresh unfiltered load must land: its response is not dropped
      const reset = wrapper.findComponent({ name: 'MultiSelect' }).props('options');
      expect(reset).toEqual([{ value: 'grp-004', text: 'Finance' }]);
      jest.useRealTimers();
    });
  });
});
