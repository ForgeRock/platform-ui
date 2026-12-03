/**
 * Copyright (c) 2023-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, shallowMount } from '@vue/test-utils';
import * as CommonsApi from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import GovResourceMultiselect from './GovResourceMultiselect';

jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi');

describe('GovResourceMultiselect', () => {
  let wrapper;
  function mountComponent(props) {
    return shallowMount(GovResourceMultiselect, {
      global: {
        mocks: {
          $t: (text) => (text),
        },
      },
      props: {
        description: 'testDescription',
        label: 'testLabel',
        name: 'testName',
        ...props,
      },
    });
  }

  // Simulate the API response for initial values
  const initialData = [
    { name: 'App 1', id: 'app1' },
    { name: 'App 2', id: 'app2' },
  ];
  CommonsApi.getResource.mockImplementation((arg1, arg2) => {
    let returnValue = initialData;
    if (arg2.queryString === 'app3') returnValue = [{ name: 'App 3', id: 'app3' }];
    return Promise.resolve({ data: { result: returnValue } });
  });

  it('emits the input event when the value changes', async () => {
    wrapper = mountComponent();
    await flushPromises();
    const input = wrapper.findComponent('[name="testName"]');

    await input.vm.$emit('input', ['app1']);
    await flushPromises();

    expect(wrapper.emitted('input')).toBeTruthy();
    expect(wrapper.emitted('input')[0][0]).toEqual(['app1']);
  });

  it('fetches initial values when props.value is not empty', async () => {
    wrapper = mountComponent({ value: ['app3'] });
    await flushPromises();

    const options = wrapper.vm.selectOptions;
    expect(options).toEqual([
      { text: 'App 3', value: 'app3' },
      { text: 'App 1', value: 'app1' },
      { text: 'App 2', value: 'app2' },
    ]);
  });

  it('uses preloadedOptions to skip getInitialValues when all refs are pre-resolved', async () => {
    const preloaded = [
      { text: 'App 1', value: 'app1' },
      { text: 'App 2', value: 'app2' },
    ];
    const resourceSpy = jest.spyOn(CommonsApi, 'getResource');
    const callCountBefore = resourceSpy.mock.calls.length;

    wrapper = mountComponent({
      value: ['app1', 'app2'],
      preloadedOptions: preloaded,
    });
    await flushPromises();

    // Only the search-options call should have fired, not one per pre-existing ref
    const searchOnlyCalls = resourceSpy.mock.calls.slice(callCountBefore);
    expect(searchOnlyCalls.length).toBe(1);
    expect(wrapper.vm.selectOptions).toEqual(expect.arrayContaining(preloaded));
  });

  it('keeps newly selected values when a later search runs with preloadedOptions', async () => {
    jest.useFakeTimers();
    try {
      wrapper = mountComponent({
        value: ['app1'],
        preloadedOptions: [{ text: 'App 1', value: 'app1' }],
      });
      await flushPromises();
      const input = wrapper.findComponent('[name="testName"]');

      input.vm.$emit('input', ['app1', 'app2']);
      input.vm.$emit('search-change', '');
      jest.advanceTimersByTime(600);
      await flushPromises();

      expect(wrapper.vm.selectValue).toEqual(['app1', 'app2']);
      expect(wrapper.vm.selectOptions).toEqual(expect.arrayContaining([{ text: 'App 1', value: 'app1' }]));
    } finally {
      jest.useRealTimers();
    }
  });

  it('falls back to getInitialValues when preloadedOptions is empty', async () => {
    wrapper = mountComponent({ value: ['app3'], preloadedOptions: [] });
    await flushPromises();

    const options = wrapper.vm.selectOptions;
    expect(options).toEqual(expect.arrayContaining([{ text: 'App 3', value: 'app3' }]));
  });

  it('retrieves options when the customQuery changes', async () => {
    const resourceSpy = jest.spyOn(CommonsApi, 'getResource');
    wrapper = mountComponent({
      queryParamFunction: (query, resource, bool, customQuery) => `queryFilter=${customQuery}`,
    });
    await flushPromises();
    expect(resourceSpy).toHaveBeenCalledWith('application', 'queryFilter=');
    expect(resourceSpy).not.toHaveBeenCalledWith('application', 'queryFilter=a basic filter');

    wrapper.setProps({ customQuery: 'a basic filter' });
    await flushPromises();
    expect(resourceSpy).toHaveBeenCalledWith('application', 'queryFilter=a basic filter');
  });

  describe('singleSelect', () => {
    it('unwraps a selected option object and emits the bare id', async () => {
      wrapper = mountComponent({ singleSelect: true });
      await flushPromises();
      const input = wrapper.findComponent('[name="testName"]');

      // select-type fields emit the whole option object, not the id
      await input.vm.$emit('input', { text: 'App 1', value: 'app1' });
      await flushPromises();

      expect(wrapper.vm.selectValue).toEqual(['app1']);
      const emitted = wrapper.emitted('input');
      expect(emitted[emitted.length - 1][0]).toBe('app1');
    });

    it('emits an empty string when the selection is cleared', async () => {
      wrapper = mountComponent({ singleSelect: true, value: 'app1' });
      await flushPromises();
      const input = wrapper.findComponent('[name="testName"]');

      await input.vm.$emit('input', '');
      await flushPromises();

      expect(wrapper.vm.selectValue).toEqual([]);
      const emitted = wrapper.emitted('input');
      expect(emitted[emitted.length - 1][0]).toBe('');
    });

    it('keeps the selected option in the dropdown after selection', async () => {
      wrapper = mountComponent({ singleSelect: true, value: 'app1' });
      await flushPromises();

      // the selected app must remain selectable so the user can see and change the choice
      expect(wrapper.vm.selectOptions).toEqual(expect.arrayContaining([
        { text: 'App 1', value: 'app1' },
        { text: 'App 2', value: 'app2' },
      ]));
    });

    it('shows the full list again after selecting and re-selecting', async () => {
      // regression: choosing app1 then reopening collapsed the dropdown to app1 only
      jest.useFakeTimers();
      try {
        wrapper = mountComponent({ singleSelect: true });
        await flushPromises();
        const input = wrapper.findComponent('[name="testName"]');

        // choose app1, let the value watcher refetch
        await input.vm.$emit('input', { text: 'App 1', value: 'app1' });
        await flushPromises();

        // switch to app2 through the same path (parent value round-trips)
        wrapper.setProps({ value: 'app1' });
        await flushPromises();
        await input.vm.$emit('input', { text: 'App 2', value: 'app2' });
        jest.advanceTimersByTime(600);
        await flushPromises();

        expect(wrapper.vm.selectValue).toEqual(['app2']);
        // both apps remain in the dropdown after the second selection
        expect(wrapper.vm.selectOptions).toEqual(expect.arrayContaining([
          { text: 'App 1', value: 'app1' },
          { text: 'App 2', value: 'app2' },
        ]));
      } finally {
        jest.useRealTimers();
      }
    });

    it('syncs the displayed selection when the parent value changes', async () => {
      wrapper = mountComponent({ singleSelect: true });
      await flushPromises();

      wrapper.setProps({ value: 'app2' });
      await flushPromises();

      expect(wrapper.vm.selectValue).toEqual(['app2']);
    });
  });

  it('keeps a picked option’s display name after later searches filter it from the list', async () => {
    jest.useFakeTimers();
    try {
      // the search that found "App 2" runs before the pick; the round-trip and
      // any later search then exclude the selected value from fetched options —
      // the tag must still resolve to the display name, not the raw value
      CommonsApi.getResource.mockImplementation((resource, params) => {
        const found = params?.queryString === 'app2';
        return Promise.resolve({
          data: {
            result: found
              ? [{ name: 'App 2', id: 'app2' }]
              : [{ name: 'App 1', id: 'app1' }],
          },
        });
      });
      wrapper = mountComponent();
      await flushPromises();
      const input = wrapper.findComponent('[name="testName"]');

      // search finds the option, the user picks it, the value round-trips
      input.vm.$emit('search-change', 'app2');
      jest.advanceTimersByTime(600);
      await flushPromises();
      input.vm.$emit('input', ['app2']);
      await flushPromises();
      wrapper.setProps({ value: ['app2'] });
      input.vm.$emit('search-change', '');
      jest.advanceTimersByTime(600);
      await flushPromises();

      // the selected value's option is filtered out of fetched results; the
      // display-name cache must re-supply it for the field's label resolution
      const selected = wrapper.vm.selectOptions.find((option) => option.value === 'app2');
      expect(selected).toEqual({ text: 'App 2', value: 'app2' });
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps preloaded display names resolvable for their selected values', async () => {
    wrapper = mountComponent({
      value: ['app1'],
      preloadedOptions: [{ text: 'App 1', value: 'app1' }],
    });
    await flushPromises();

    // a later search without the selected value must not erase its name
    CommonsApi.getResource.mockResolvedValue({
      data: { result: [{ name: 'App 9', id: 'app9' }] },
    });
    const input = wrapper.findComponent('[name="testName"]');
    input.vm.$emit('search-change', 'app9');
    jest.advanceTimersByTime(600);
    await flushPromises();

    const selected = wrapper.vm.selectOptions.find((option) => option.value === 'app1');
    expect(selected).toEqual({ text: 'App 1', value: 'app1' });
  });

  it('names a legacy path-shaped stored value through its final segment', async () => {
    // accounts storing entitlement/ or managed/ prefixed (or composite) values
    // predate the bare-id option convention — the segment fallback keeps their
    // tag rendering under the display name of the matching bare option
    wrapper = mountComponent({
      value: ['entitlement/app2'],
      preloadedOptions: [{ text: 'App 2', value: 'app2' }],
    });
    await flushPromises();

    const selected = wrapper.vm.selectOptions.find((option) => option.value === 'entitlement/app2');
    expect(selected).toEqual({ text: 'App 2', value: 'entitlement/app2' });
  });
});
