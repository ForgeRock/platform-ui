/**
 * Copyright (c) 2021-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import i18n from '@/i18n';
import Tag from './index';
import { findByTestId, runA11yTest } from '../../../utils/testHelpers';

const defaultProps = {
  options: [],
  name: 'stub-name',
  label: 'stub-label',
};

describe('Tag', () => {
  function setup(props) {
    return mount(Tag, {
      attachTo: document.body,
      global: {
        plugins: [i18n],
      },
      props: {
        ...defaultProps,
        ...props,
      },
    });
  }

  describe('@actions', () => {
    it('should remove tag with click', async () => {
      const wrapper = setup();
      wrapper.vm.setInputValue(['new value']); // TODO: replace with .setValue
      await flushPromises();

      const closeButtonBeforeRemove = findByTestId(wrapper, 'remove-new-value-tag');
      closeButtonBeforeRemove.trigger('click');
      await flushPromises();

      // Note: once we click remove, this should no longer exist
      const closeButtonAfterRemove = findByTestId(wrapper, 'remove-new-value-tag');
      expect(closeButtonAfterRemove.exists()).toBeFalsy();
    });

    it('should remove tag with keyboard', async () => {
      const wrapper = setup();
      wrapper.vm.setInputValue(['new value']); // TODO: replace with .setValue
      await flushPromises();

      const closeButtonBeforeRemove = findByTestId(wrapper, 'remove-new-value-tag');
      closeButtonBeforeRemove.trigger('keydown.enter');
      await flushPromises();

      // Note: once we click remove, this should no longer exist
      const closeButtonAfterRemove = findByTestId(wrapper, 'remove-new-value-tag');
      expect(closeButtonAfterRemove.exists()).toBeFalsy();
    });

    it('removes a tag with Space and prevents the default scroll', async () => {
      const wrapper = setup();
      wrapper.vm.setInputValue(['new value']);
      await flushPromises();
      const remove = findByTestId(wrapper, 'remove-new-value-tag');
      const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });

      remove.element.dispatchEvent(event);
      await flushPromises();

      expect(event.defaultPrevented).toBe(true);
      expect(findByTestId(wrapper, 'remove-new-value-tag').exists()).toBe(false);
      wrapper.unmount();
    });
  });

  describe('@unit', () => {
    it('Tag input sets input value', async () => {
      const wrapper = setup({ options: ['a', 'b', 'c'] });
      wrapper.vm.setInputValue('');
      expect(wrapper.vm.inputValue).toStrictEqual([]);
      wrapper.vm.setInputValue(['test']);
      await flushPromises();
      expect(wrapper.vm.inputValue).toStrictEqual(['test']);

      expect(wrapper.vm.floatLabels).toBe(true);
      wrapper.vm.inputValueHandler(['test'], false);
      expect(wrapper.vm.floatLabels).toBe(true);
      wrapper.vm.inputValueHandler('', true);
      expect(wrapper.vm.floatLabels).toBe(true);
      wrapper.vm.inputValueHandler('', false);
      expect(wrapper.vm.floatLabels).toBe(false);
    });

    it('inputValueHandler emits input when the value changes (drag reorder)', async () => {
      const wrapper = setup();
      wrapper.vm.setInputValue(['a', 'b', 'c']);
      await flushPromises();

      wrapper.vm.inputValueHandler(['c', 'a', 'b'], false);
      await flushPromises();

      const emitted = wrapper.emitted('input');
      expect(emitted).toBeTruthy();
      expect(emitted[emitted.length - 1][0]).toEqual(['c', 'a', 'b']);
    });

    it('syncOldValue emits input when BFormTags itself adds a tag (the v-model contract)', async () => {
      // BFormTags' own tag add/remove routes through syncOldValue, not
      // inputValueHandler — the wrapper must emit input itself or the parent's
      // v-model never updates.
      const wrapper = setup();
      wrapper.vm.setInputValue(['first']);
      await flushPromises();

      wrapper.vm.syncOldValue(['first', 'second']);
      await flushPromises();

      const emitted = wrapper.emitted('input');
      expect(emitted).toBeTruthy();
      expect(emitted[emitted.length - 1][0]).toEqual(['first', 'second']);
    });

    it('syncOldValue does not emit input for an unchanged value (dedupe)', async () => {
      const wrapper = setup();
      wrapper.vm.setInputValue(['same']);
      await flushPromises();

      const emittedBefore = (wrapper.emitted('input') || []).length;
      wrapper.vm.syncOldValue(['same']);
      await flushPromises();

      const emittedAfter = (wrapper.emitted('input') || []).length;
      expect(emittedAfter).toBe(emittedBefore);
    });

    it('inputValueHandler does not emit input when the value is unchanged', async () => {
      const wrapper = setup();
      wrapper.vm.setInputValue(['a', 'b', 'c']);
      await flushPromises();

      const emittedBefore = (wrapper.emitted('input') || []).length;
      wrapper.vm.inputValueHandler(['a', 'b', 'c'], false);
      await flushPromises();

      const emittedAfter = (wrapper.emitted('input') || []).length;
      expect(emittedAfter).toBe(emittedBefore);
    });

    it('delivers a real BFormTags add to the parent v-model exactly once', async () => {
      const wrapper = setup();
      await flushPromises();
      const initialEmissions = (wrapper.emitted('input') || []).length;
      // Reach the native BFormTags input handler directly: this is the path
      // the default-slot DOM handlers invoke, without driving locale text.
      const formTags = wrapper.findComponent({ name: 'BFormTags' });
      formTags.vm.newTag = 'scope:read';
      formTags.vm.addTag('scope:read');
      await flushPromises();

      const emitted = wrapper.emitted('input') || [];
      expect(emitted).toHaveLength(initialEmissions + 1);
      expect(emitted[emitted.length - 1][0]).toEqual(['scope:read']);
    });

    it('emits one parent input on real tag removal', async () => {
      const wrapper = setup();
      wrapper.vm.setInputValue(['scope:read', 'scope:write']);
      await flushPromises();
      const formTags = wrapper.findComponent({ name: 'BFormTags' });
      formTags.vm.removeTag('scope:read');
      await flushPromises();

      const emitted = wrapper.emitted('input') || [];
      expect(emitted).toHaveLength(1);
      expect(emitted[0][0]).toEqual(['scope:write']);
    });

    it('forwards non-input listeners to BFormTags', () => {
      const blur = jest.fn();
      const mounted = mount(Tag, {
        global: { plugins: [i18n] },
        props: defaultProps,
        attrs: { onBlur: blur },
      });
      expect(mounted.findComponent({ name: 'BFormTags' }).vm.$listeners.blur).toBe(blur);
    });
  });
  describe('@a11y', () => {
    it('composes the tag list, rendered help and caller-supplied description IDs', async () => {
      const externalHelp = document.createElement('small');
      externalHelp.id = 'external-scope-hint';
      document.body.appendChild(externalHelp);
      const wrapper = setup({
        description: 'Use an OAuth scope',
        describedbyId: externalHelp.id,
      });
      try {
        await flushPromises();
        const help = wrapper.get('small.form-text');
        const ids = wrapper.get('.fr-tag-input').attributes('aria-describedby').split(' ');
        expect(ids).toEqual([
          `fr-tags-list_${wrapper.vm.internalId}`,
          help.attributes('id'),
          externalHelp.id,
        ]);
        expect(help.text()).toBe('Use an OAuth scope');
      } finally {
        wrapper.unmount();
        externalHelp.remove();
      }
    });

    it('retains the original tag-list description without optional help', () => {
      const wrapper = setup();
      expect(wrapper.get('.fr-tag-input').attributes('aria-describedby')).toBe(`fr-tags-list_${wrapper.vm.internalId}`);
      wrapper.unmount();
    });
    it('should have no accessibility violations', async () => {
      const wrapper = setup();
      await flushPromises();
      await runA11yTest(wrapper);
    });

    it('should have no accessibility violations with tags', async () => {
      const wrapper = setup();
      wrapper.vm.setInputValue(['tag1', 'tag2']);
      await flushPromises();
      await runA11yTest(wrapper);
    });

    it('should have no accessibility violations when disabled', async () => {
      const wrapper = setup({ disabled: true });
      wrapper.vm.setInputValue(['tag1', 'tag2']);
      await flushPromises();
      await runA11yTest(wrapper);
    });
  });

  describe('@disabled', () => {
    it('hides the tag remove affordance when disabled', async () => {
      const wrapper = setup({ disabled: true });
      wrapper.vm.setInputValue(['new value']);
      await flushPromises();

      expect(findByTestId(wrapper, 'remove-new-value-tag').exists()).toBeFalsy();
    });

    it('keeps the tag remove affordance when not disabled', async () => {
      const wrapper = setup();
      wrapper.vm.setInputValue(['new value']);
      await flushPromises();

      expect(findByTestId(wrapper, 'remove-new-value-tag').exists()).toBeTruthy();
    });
  });
});
