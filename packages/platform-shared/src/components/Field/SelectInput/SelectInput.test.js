/**
 * Copyright (c) 2023-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import { findByTestId, runA11yTest } from '@forgerock/platform-shared/src/utils/testHelpers';
import { mockValidation } from '@forgerock/platform-shared/src/testing/utils/mockValidation';
import * as translations from '@forgerock/platform-shared/src/utils/translations';
import i18n from '@/i18n';
import FrInputLayout from '../Wrapper/InputLayout';
import SelectInput from './index';

mockValidation(['required']);

describe('SelectInput', () => {
  const defaultProps = {
    name: 'stub-name',
    testid: 'stub-testid',
    options: [],
  };

  function setup(props, data) {
    return mount(SelectInput, {
      global: {
        plugins: [i18n],
      },
      props: {
        ...defaultProps,
        ...props,
      },
      data() {
        return data;
      },
    });
  }

  async function clickOnOptionNumber(number, wrapper) {
    const select = wrapper.find('.multiselect');
    const elements = () => select.findAll('.multiselect__option');

    select.trigger('click');
    elements()[number].trigger('click');
    await flushPromises();
  }

  it('SelectInput component process options prop from array', () => {
    const wrapper = setup({ options: ['a', 'b', 'c'] });

    const expected = [
      { text: 'a', value: 'a' },
      { text: 'b', value: 'b' },
      { text: 'c', value: 'c' },
    ];

    expect(wrapper.vm.selectOptions).toEqual(expected);
  });

  it('SelectInput component passes through options object prop', () => {
    const options = [
      { text: 'd', value: 'd' },
      { text: 'e', value: 'e' },
      { text: 'f', value: 'f' },
    ];

    const wrapper = setup({ options });

    expect(wrapper.vm.selectOptions).toEqual(options);
  });

  it('SelectInput component renders the options', () => {
    const wrapper = setup({ options: ['a', 'b', 'c'] });

    const select = wrapper.find('.multiselect');
    const elements = select.findAll('.multiselect__element');

    expect(select.exists()).toBe(true);
    expect(elements.length).toBe(3);
  });

  it('SelectInput component Closes Dropdown', () => {
    const wrapper = setup({ options: ['a', 'b', 'c'], label: 'testLabel' });
    const multiselectInput = findByTestId(wrapper, 'multi-select-input-stub-testid');

    multiselectInput.trigger('click');
    expect(wrapper.vm.floatLabels).toBe(true);
    multiselectInput.trigger('keydown.esc');
    expect(wrapper.vm.floatLabels).toBe(false);
  });

  it('SelectInput component Closes Dropdown without floating label', async () => {
    const wrapper = setup({ options: ['a', 'b', 'c'], label: 'testLabel', floatingLabel: false });

    expect(wrapper.vm.floatLabels).toBe(false);
    await wrapper.vm.$refs.vms.$emit('close');
    expect(wrapper.vm.floatLabels).toBe(false);
  });

  it('SelectInput component allows single selections', () => {
    const wrapper = setup({ options: ['a', 'b', 'c'] });

    const select = wrapper.find('.multiselect');
    const elements = () => select.findAll('.multiselect__option');

    select.trigger('click');
    elements()[1].trigger('click');
    expect(wrapper.vm.inputValue).toEqual({ text: 'b', value: 'b' });

    select.trigger('click');
    elements()[0].trigger('click');
    expect(wrapper.vm.inputValue).toEqual({ text: 'a', value: 'a' });
  });

  it('SelectInput passes through component slots', () => {
    const wrapper = mount(SelectInput, {
      global: {
        plugins: [i18n],
      },
      props: {
        ...defaultProps,
      },
      slots: {
        prepend: '<span class="test_prepend">prepend</span>',
        append: '<span class="test_append">append</span>', // Will match <slot name="FooBar" />,
      },
    });

    expect(wrapper.find('.test_prepend').exists()).toBe(true);
    expect(wrapper.find('.test_append').exists()).toBe(true);
  });

  it('will update the displayed selected value if the text for that option changes', async () => {
    const wrapper = setup({
      options: [
        { text: 'ayy', value: 'a' },
        { text: 'bee', value: 'b' },
        { text: 'cee', value: 'c' },
      ],
      closeOnSelect: true,
      value: 'b',
    });

    const select = wrapper.find('.multiselect');
    const elements = () => select.findAll('.multiselect__option');

    select.trigger('click');
    elements()[1].trigger('click');
    await flushPromises();

    // Check that the SelectInput shows the correct initial text
    expect(wrapper.find('.multiselect__single').element.value).toBe('bee');

    await wrapper.setProps({
      options: [
        { text: 'ayy', value: 'a' },
        { text: 'beegees?', value: 'b' },
        { text: 'cee', value: 'c' },
      ],
    });

    expect(wrapper.find('.multiselect__single').element.value).toBe('beegees?');
  });

  it('SelectInput removes float for blank values', async () => {
    const wrapper = setup({
      options: [
        { text: 'ayy', value: 'a' },
        { text: 'bee', value: 'b' },
      ],
      allowEmpty: true,
      label: 'test label',
    });

    await clickOnOptionNumber(0, wrapper);
    expect(wrapper.vm.floatLabels).toBe(true);

    await clickOnOptionNumber(0, wrapper);
    expect(wrapper.vm.floatLabels).toBe(false);
  });

  it('SelectInput removes float for blank values without floating label', () => {
    const wrapper = setup({
      options: [
        { text: 'ayy', value: 'a' },
        { text: 'bee', value: 'b' },
      ],
      floatingLabel: false,
    });

    wrapper.setProps({ value: 'sdf' });
    expect(wrapper.vm.floatLabels).toBe(false);
    wrapper.setProps({ value: '', options: [] });
    expect(wrapper.vm.floatLabels).toBe(false);
  });

  it('SelectInput is not autofocused on absence of prop "autofocus"', () => {
    const wrapper = mount(SelectInput, {
      global: {
        plugins: [i18n],
      },
      props: {
        ...defaultProps,
        autofocus: false,
      },
      attachTo: document.body,
    });

    const multiselect = findByTestId(wrapper, 'stub-testid');
    expect(multiselect.attributes('autofocus')).toBe(undefined);
  });

  it('SelectInput is autofocused on prop "autofocus"', async () => {
    const wrapper = mount(SelectInput, {
      global: {
        plugins: [i18n],
      },
      props: {
        ...defaultProps,
        autofocus: true,
      },
      attachTo: document.body,
    });
    await flushPromises();

    const multiselect = findByTestId(wrapper, 'stub-testid');
    expect(multiselect.attributes('autofocus')).toBe('true');
  });

  it('Maintains focus on the multiselect component after selecting an option', async () => {
    const wrapper = setup({ options: ['a', 'b', 'c'] });

    // The internals of vue-test-utils does not update the DOM with focused element states
    // when triggering event listeners, so it wasn't possible to test the actual DOM element
    // when it was focused, but we are able to deduce that the menu is still focused by being
    // able to immediately trigger it using a keyboard event after making a selection.
    const multiselect = findByTestId(wrapper, 'stub-testid');
    const multiselectInput = findByTestId(wrapper, 'multi-select-input-stub-testid');
    const options = wrapper.findAll('.multiselect__option');

    // Menu is opened initially
    multiselect.trigger('focus');

    // Option selected, menu closes, menu expected to remain focused
    options[0].trigger('click');
    expect(multiselectInput.attributes('aria-expanded')).toBe('false');

    // We can deduce that the menu is still focused because we can
    // immediately trigger it again using the down arrow.
    multiselect.trigger('keydown', { key: 'ArrowDown' });
    await wrapper.vm.$nextTick();
    expect(multiselectInput.attributes('aria-expanded')).toBe('true');
  });

  it('Displays the multiselect menu options if the "down arrow" is clicked', async () => {
    const wrapper = setup({ options: ['a', 'b', 'c'] });

    const multiselect = findByTestId(wrapper, 'stub-testid');
    const multiselectInput = findByTestId(wrapper, 'multi-select-input-stub-testid');

    await multiselect.trigger('keydown', { key: 'ArrowDown' });
    expect(multiselectInput.attributes('aria-expanded')).toBe('true');
  });

  it('Keeps the previously selected option highlighted after revealing the menu using the "up arrow" or "down arrow"', async () => {
    const wrapper = setup({ options: ['a', 'b', 'c'] });
    const multiselect = findByTestId(wrapper, 'stub-testid');
    const multiselectInput = findByTestId(wrapper, 'multi-select-input-stub-testid');
    const options = wrapper.findAll('.multiselect__option');

    // Focus-open: no option is highlighted yet
    await multiselect.trigger('focus');
    expect(options[0].classes('multiselect__option--highlight')).toBe(false);

    // The second option selected, menu closes, menu remains focused
    await options[1].trigger('click');
    expect(multiselectInput.attributes('aria-expanded')).toBe('false');

    // Reopen via Down arrow: highlight follows the selection
    await multiselect.trigger('keydown', { key: 'ArrowDown' });
    await wrapper.vm.$nextTick();
    expect(multiselectInput.attributes('aria-expanded')).toBe('true');
    expect(options[1].classes('multiselect__option--highlight')).toBe(true);
    expect(options[1].classes('multiselect__option--selected')).toBe(true);

    // The third option selected, menu closes, menu remains focused
    await options[2].trigger('click');
    expect(multiselectInput.attributes('aria-expanded')).toBe('false');

    // Reopen again: the new selection is highlighted
    await multiselect.trigger('keydown', { key: 'ArrowDown' });
    await wrapper.vm.$nextTick();
    expect(multiselectInput.attributes('aria-expanded')).toBe('true');
    expect(options[2].classes('multiselect__option--highlight')).toBe(true);
    expect(options[1].classes('multiselect__option--highlight')).toBe(false);
    expect(options[2].classes('multiselect__option--selected')).toBe(true);
  });

  describe('@selectOptions', () => {
    it('runs raw-string options through getEnumTranslation using the field name as prefix', () => {
      const spy = jest.spyOn(translations, 'getEnumTranslation').mockImplementation((val) => `translated:${val}`);

      const wrapper = setup({ name: 'myField', options: ['apple', 'banana'] });

      expect(spy).toHaveBeenCalledWith('apple', 'myField');
      expect(spy).toHaveBeenCalledWith('banana', 'myField');
      expect(wrapper.vm.selectOptions).toEqual([
        { text: 'translated:apple', value: 'apple' },
        { text: 'translated:banana', value: 'banana' },
      ]);

      spy.mockRestore();
    });

    it('passes through pre-formatted options objects without calling getEnumTranslation', () => {
      const spy = jest.spyOn(translations, 'getEnumTranslation');
      const options = [{ text: 'Apple', value: 'apple' }, { text: 'Banana', value: 'banana' }];

      const wrapper = setup({ options });

      expect(spy).not.toHaveBeenCalled();
      expect(wrapper.vm.selectOptions).toEqual(options);

      spy.mockRestore();
    });
  });

  describe('@showSelectedOptionOnOpen', () => {
    it('scrolls the selected option into view when showSelectedOptionOnOpen is true and a value is set', async () => {
      const scrollIntoView = jest.fn();
      const wrapper = setup({
        options: [{ text: 'Alpha', value: 'a' }, { text: 'Beta', value: 'b' }],
        value: 'b',
        showSelectedOptionOnOpen: true,
      });
      await flushPromises();

      const selectedOption = wrapper.find('.multiselect__option--selected');
      if (selectedOption.exists()) {
        selectedOption.element.scrollIntoView = scrollIntoView;
      }

      wrapper.find('.multiselect').trigger('click');
      await flushPromises();

      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
    });

    it('does not scroll when showSelectedOptionOnOpen is false', async () => {
      const scrollIntoView = jest.fn();
      const wrapper = setup({
        options: [{ text: 'Alpha', value: 'a' }, { text: 'Beta', value: 'b' }],
        value: 'b',
        showSelectedOptionOnOpen: false,
      });
      await flushPromises();

      const selectedOption = wrapper.find('.multiselect__option--selected');
      if (selectedOption.exists()) {
        selectedOption.element.scrollIntoView = scrollIntoView;
      }

      wrapper.find('.multiselect').trigger('click');
      await flushPromises();

      expect(scrollIntoView).not.toHaveBeenCalled();
    });
  });

  describe('@label watcher', () => {
    it('sets floatLabels to false when label is cleared while no value is selected', async () => {
      const wrapper = setup({ options: ['a', 'b'], label: 'My label' });
      expect(wrapper.vm.floatLabels).toBe(false);

      await wrapper.setProps({ label: '' });
      expect(wrapper.vm.floatLabels).toBe(false);
    });

    it('sets floatLabels to true when label is set while a value is selected', async () => {
      const wrapper = setup({ options: ['a', 'b'], value: 'a', label: '' });
      await flushPromises();

      await wrapper.setProps({ label: 'My label' });
      expect(wrapper.vm.floatLabels).toBe(true);
    });

    it('keeps floatLabels false when label changes but no value is selected', async () => {
      const wrapper = setup({ options: ['a', 'b'], label: 'Old label' });
      expect(wrapper.vm.floatLabels).toBe(false);

      await wrapper.setProps({ label: 'New label' });
      expect(wrapper.vm.floatLabels).toBe(false);
    });
  });

  describe('@allowEmpty null normalization', () => {
    it('emits empty string instead of null when the selection is cleared with allowEmpty', async () => {
      const wrapper = setup({
        options: [{ text: 'Alpha', value: 'a' }, { text: 'Beta', value: 'b' }],
        value: 'a',
        allowEmpty: true,
      });
      await flushPromises();

      // Deselect by clicking the already-selected option
      const select = wrapper.find('.multiselect');
      select.trigger('click');
      await wrapper.vm.$nextTick();
      wrapper.find('.multiselect__option--selected').trigger('click');
      await flushPromises();

      const emissions = wrapper.emitted('input');
      expect(emissions).toBeTruthy();
      expect(emissions.at(-1)[0]).toBe('');
    });
  });

  describe('@FrInputLayout prop wiring', () => {
    it('forwards description, isHtml, floatingLabel, showHoverTitle and disabled to FrInputLayout', () => {
      const wrapper = mount(SelectInput, {
        global: { plugins: [i18n] },
        props: {
          ...defaultProps,
          description: 'Help text',
          isHtml: true,
          floatingLabel: false,
          showHoverTitle: true,
          disabled: true,
        },
      });

      const layout = wrapper.findComponent(FrInputLayout);
      expect(layout.props('description')).toBe('Help text');
      expect(layout.props('isHtml')).toBe(true);
      expect(layout.props('floatingLabel')).toBe(false);
      expect(layout.props('showHoverTitle')).toBe(true);
      expect(layout.props('readonlyLabel')).toBe(true);
    });
  });

  describe('required validation error message', () => {
    it('shows field-named error on tab-out with no value selected when label is provided', async () => {
      const wrapper = setup({
        options: ['a', 'b', 'c'],
        label: 'Forward to',
        validation: 'required',
      });

      await wrapper.vm.$refs.vms.$emit('blur');
      await flushPromises();

      const error = findByTestId(wrapper, 'stub-name-validation-error-0');
      expect(error.text()).toBe('Forward to is required');
    });

    it('shows generic error on tab-out with no value selected when no label is provided', async () => {
      const wrapper = setup({
        options: ['a', 'b', 'c'],
        validation: 'required',
      });

      await wrapper.vm.$refs.vms.$emit('blur');
      await flushPromises();

      const error = findByTestId(wrapper, 'stub-name-validation-error-0');
      expect(error.text()).toBe('Please provide a value');
    });

    it('shows field-named error on dropdown close (option-click path) with no value selected', async () => {
      const wrapper = setup({
        options: ['a', 'b', 'c'],
        label: 'Forward to',
        validation: 'required',
      });

      await wrapper.vm.$refs.vms.$emit('close');
      await flushPromises();

      const error = findByTestId(wrapper, 'stub-name-validation-error-0');
      expect(error.text()).toBe('Forward to is required');
    });
  });

  describe('description and error association', () => {
    it('associates the description with the combobox input via aria-describedby', () => {
      const wrapper = setup({
        id: 'stub-name',
        options: ['a', 'b', 'c'],
        label: 'Users',
        description: 'Add a maximum of 10 users.',
      });

      const multiselectInput = wrapper.find('input[type="search"]');
      expect(multiselectInput.attributes('aria-describedby')).toBe('stub-name_helpText');
      expect(wrapper.find('#stub-name_helpText').text()).toBe('Add a maximum of 10 users.');
    });

    it('associates a validation error with the combobox input via aria-describedby', async () => {
      const wrapper = setup({
        id: 'stub-name',
        options: ['a', 'b', 'c'],
        label: 'Forward to',
        validation: 'required',
        validationImmediate: true,
      });
      await flushPromises();

      const multiselectInput = wrapper.find('input[type="search"]');
      expect(multiselectInput.attributes('aria-describedby')).toBe('stub-name0-error');
      expect(multiselectInput.attributes('aria-invalid')).toBe('true');
    });

    it('composes the error and description ids when both are present', async () => {
      const wrapper = setup({
        id: 'stub-name',
        options: ['a', 'b', 'c'],
        label: 'Users',
        description: 'Add a maximum of 10 users.',
        validation: 'required',
        validationImmediate: true,
      });
      await flushPromises();

      const multiselectInput = wrapper.find('input[type="search"]');
      expect(multiselectInput.attributes('aria-describedby')).toBe('stub-name0-error stub-name_helpText');
    });

    it('does not bind aria-describedby or aria-invalid when there is no description, error, or interaction', () => {
      const wrapper = setup({ options: ['a', 'b', 'c'] });

      const multiselectInput = wrapper.find('input[type="search"]');
      expect(multiselectInput.attributes('aria-describedby')).toBeUndefined();
      expect(multiselectInput.attributes('aria-invalid')).toBeUndefined();
    });

    it('uses the describedbyId prop as aria-describedby when there is no description or error', () => {
      const wrapper = setup({ options: ['a', 'b', 'c'], describedbyId: 'external-description' });

      const multiselectInput = wrapper.find('input[type="search"]');
      expect(multiselectInput.attributes('aria-describedby')).toBe('external-description');
    });
  });

  describe('case-insensitive fallback (IAM-12027)', () => {
    it('displays the matched option when the stored value casing differs from the enum', () => {
      const wrapper = setup({ options: ['active', 'inactive'], value: 'Inactive' });

      const { inputValue } = wrapper.vm;
      expect(inputValue).toEqual({ text: 'inactive', value: 'Inactive' });
      // closed state: with searchable (default) and no singleLabel slot, the display
      // is the search input's value — MultiselectBase binds getOptionLabel(singleValue)
      expect(wrapper.find('input.multiselect__single').element.value).toBe('inactive');
    });

    it('emits nothing on mount — the fallback never normalizes the stored value', async () => {
      const wrapper = setup({ options: ['active', 'inactive'], value: 'Inactive' });
      await flushPromises();

      // inputValue keeps the stored casing in .value; no input event fires on load,
      // so the parent's save-diff sees no change and the backend value is untouched
      expect(wrapper.vm.inputValue.value).toBe('Inactive');
      expect(wrapper.emitted('input')).toBeUndefined();
    });

    it('emits the canonical option value when the user explicitly re-selects', async () => {
      const wrapper = setup({ options: ['active', 'inactive'], value: 'Inactive' });
      await flushPromises();

      await clickOnOptionNumber(1, wrapper);
      const emissions = wrapper.emitted('input');
      expect(emissions.at(-1)[0]).toBe('inactive');
    });

    it('gives the exact match precedence when the options list contains both casings', () => {
      const wrapper = setup({ options: ['A', 'a'], value: 'A' });

      expect(wrapper.vm.inputValue).toEqual({ text: 'A', value: 'A' });
    });

    it('does not case-fold non-string values', () => {
      const wrapper = setup({ options: [1, 2, 3], value: 2 });

      expect(wrapper.vm.inputValue).toEqual({ text: '2', value: 2 });
    });

    it('leaves unmatched values undefined (no fallback invented)', () => {
      const wrapper = setup({ options: ['active', 'inactive'], value: 'archived' });

      expect(wrapper.vm.inputValue).toBeUndefined();
    });

    it('keyboard Enter → Enter on a drifted value selects without crashing', async () => {
      const wrapper = setup({ options: ['active', 'inactive'], value: 'Inactive' });
      await flushPromises();

      // VTU's trigger('keypress.enter') does not set event.key='Enter' — dispatch raw
      // KeyboardEvents the way a real browser does (matching Vue's .enter modifier).
      const dispatchEnter = () => wrapper.find('input').element
        .dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', bubbles: true, cancelable: true }));

      dispatchEnter(); // opens the dropdown; pointerReset runs against the drifted value
      await flushPromises();
      dispatchEnter(); // selects the pointed option — must not throw TypeError
      await flushPromises();

      // with IAM-12060's pointerToSelection, a drifted value points at nothing (-1);
      // Enter then accepts the first option
      expect(wrapper.emitted('input').at(-1)[0]).toBe('active');
      expect(wrapper.vm.inputValue).toEqual({ text: 'active', value: 'active' });
    });

    it('keyboard Enter → Enter with a dangling value (option absent from list) selects without crashing', async () => {
      // stored value references an option no longer offered; pointer lands on -1 the
      // same way, and Enter accepts the first option instead of crashing
      const wrapper = setup({ options: ['active', 'inactive'], value: 'suspended' });
      await flushPromises();

      const dispatchEnter = () => wrapper.find('input').element
        .dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', bubbles: true, cancelable: true }));

      dispatchEnter();
      await flushPromises();
      dispatchEnter();
      await flushPromises();

      expect(wrapper.emitted('input').at(-1)[0]).toBe('active');
    });
  });

  describe('@a11y', () => {
    it('SelectInput component is accessible', async () => {
      const wrapper = setup({ options: ['a', 'b', 'c'], label: 'testLabel' });
      await wrapper.vm.$nextTick();
      await runA11yTest(wrapper);
    });

    it('SelectInput is accessible when allowEmpty is true', async () => {
      const wrapper = setup({ options: ['a', 'b', 'c'], allowEmpty: true, label: 'testLabel' });
      await wrapper.vm.$nextTick();
      await runA11yTest(wrapper);
    });

    it('SelectInput is accessible when disabled is true', async () => {
      const wrapper = setup({ options: ['a', 'b', 'c'], disabled: true, label: 'testLabel' });
      await wrapper.vm.$nextTick();
      await runA11yTest(wrapper);
    });
  });
});
