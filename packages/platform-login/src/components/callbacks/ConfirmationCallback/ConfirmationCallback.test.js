/**
 * Copyright (c) 2020-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount } from '@vue/test-utils';
import { findByTestId, findByText } from '@forgerock/platform-shared/src/utils/testHelpers';
import ConfirmationCallback from '@/components/callbacks/ConfirmationCallback';
import i18n from '@/i18n';

describe('ConfirmationCallback', () => {
  const stubOptions = [
    'stub-option-1',
    'stub-option-2',
    'stub-option-3',
  ];

  const defaultProps = {
    callback: {
      getOptions: () => stubOptions,
      setInputValue: jest.fn(),
    },
    stage: {
      showOnlyPositiveAnswer: true,
    },
  };

  function setup(props) {
    return mount(ConfirmationCallback, {
      global: {
        plugins: [i18n],
      },
      props: {
        ...defaultProps,
        ...props,
      },
    });
  }

  describe('@renders', () => {
    describe('button group accessibility semantics', () => {
      it('renders role group and omits aria-labelledby when no label id is provided', async () => {
        const wrapper = setup({ stage: { showOnlyPositiveAnswer: false } });
        await wrapper.vm.$nextTick();

        const group = wrapper.find('[role="group"]');
        expect(group.exists()).toBe(true);
        expect(group.attributes('aria-labelledby')).toBeUndefined();
      });

      it('renders role group with aria-labelledby when label id is provided', async () => {
        const labelledById = 'message-1';
        const wrapper = setup({
          stage: { showOnlyPositiveAnswer: false },
          ariaLabelledbyId: labelledById,
        });
        await wrapper.vm.$nextTick();

        const group = wrapper.find('[role="group"]');
        expect(group.exists()).toBe(true);
        expect(group.attributes('aria-labelledby')).toBe(labelledById);
      });
    });

    describe('displaying buttons based on variant property', () => {
      it('displays button as a link', async () => {
        const propsData = {
          callback: {
            getOptions: () => stubOptions,
            payload: {
              type: 'ConfirmationCallback',
            },
          },
          variant: 'link',
        };
        const wrapper = setup(propsData);
        await wrapper.vm.$nextTick();

        const cancelButton = findByTestId(wrapper, 'btn-stub-option-1');
        expect(cancelButton.classes()).toContain('btn-link');
      });

      it('displays button as a button', async () => {
        const propsData = {
          callback: {
            getOptions: () => stubOptions,
            payload: {
              type: 'ConfirmationCallback',
            },
          },
          variant: 'primary',
        };
        const wrapper = setup(propsData);
        await wrapper.vm.$nextTick();

        const cancelButton = findByTestId(wrapper, 'btn-stub-option-1');
        expect(cancelButton.classes()).toContain('btn-primary');
      });

      it('displays button as button by default', async () => {
        const propsData = {
          callback: {
            getOptions: () => stubOptions,
            payload: {
              type: 'ConfirmationCallback',
            },
          },
        };
        const wrapper = setup(propsData);
        await wrapper.vm.$nextTick();

        const cancelButton = findByTestId(wrapper, 'btn-stub-option-1');
        expect(cancelButton.classes()).toContain('btn-primary');
      });
    });

    describe('when only positive answer', () => {
      const testCases = [
        ['first option as buton', 'primary'],
        ['first option as link', 'link'],
      ];
      it.each(testCases)('%s', async (name, variant) => {
        const wrapper = setup({ variant });
        await wrapper.vm.$nextTick();

        const expectedClass = variant === 'link' ? 'btn-link' : 'btn-primary';

        const positiveAnswerOnlyButton = findByTestId(wrapper, 'btn-stub-option-1');
        expect(positiveAnswerOnlyButton.attributes('aria-label')).toBe('stub-option-1');
        expect(positiveAnswerOnlyButton.attributes('class')).toContain(expectedClass);
        expect(positiveAnswerOnlyButton.text()).toBe('stub-option-1');
      });
    });

    describe('when not positive answer', () => {
      const testCases = [
        ['options as buton', 'primary'],
        ['options option as link', 'link'],
      ];
      it.each(testCases)('%s', async (name, variant) => {
        const wrapper = setup({ variant, stage: { showOnlyPositiveAnswer: false } });
        await wrapper.vm.$nextTick();

        const expectedClass = variant === 'link' ? 'btn-link' : 'btn-primary';

        stubOptions.forEach((option) => {
          const optionButton = findByTestId(wrapper, `btn-${option}`);
          expect(optionButton.attributes('aria-label')).toBe(option);
          expect(optionButton.attributes('class')).toContain(expectedClass);
          expect(optionButton.text()).toBe(option);
        });
      });
    });

    describe('translation of option text value', () => {
      it('displays translated value when provided a valid i18n JSON path', async () => {
        const propsData = {
          callback: {
            getOptions: () => ['common.next', 'common.previous'],
          },
          stage: {
            showOnlyPositiveAnswer: false,
          },
        };
        const wrapper = setup(propsData);
        await wrapper.vm.$nextTick();

        const nextButton = findByText(wrapper, '.btn', 'Next');
        const prevButton = findByText(wrapper, '.btn', 'Previous');
        expect(nextButton.exists()).toBe(true);
        expect(prevButton.exists()).toBe(true);
      });
    });

    describe('button state based on input props', () => {
      it('button state should not contain disabled class when buttonDisabled is false', async () => {
        const propsData = {
          callback: {
            getOptions: () => ['common.next', 'common.previous'],
          },
          variant: 'primary',
          positionButton: 'justify-content-end',
          buttonDisabled: false,
          stage: { showOnlyPositiveAnswer: false },
        };
        const wrapper = setup(propsData);
        await wrapper.vm.$nextTick();

        const nextButton = findByText(wrapper, '.btn', 'Next');
        const prevButton = findByText(wrapper, '.btn', 'Previous');
        expect(nextButton.attributes().disabled).toBeUndefined();
        expect(prevButton.attributes().disabled).toBeUndefined();
      });

      it('button state should contain disabled class when buttonDisabled is true', async () => {
        const propsData = {
          callback: {
            getOptions: () => ['common.next', 'common.previous'],
          },
          variant: 'primary',
          positionButton: 'justify-content-end',
          buttonDisabled: true,
          stage: { showOnlyPositiveAnswer: false },
        };
        const wrapper = setup(propsData);
        await wrapper.vm.$nextTick();

        const nextButton = findByText(wrapper, '.btn', 'Next');
        const prevButton = findByText(wrapper, '.btn', 'Previous');
        expect(nextButton.attributes().disabled).toBe('');
        expect(prevButton.attributes().disabled).toBe('');
      });
    });
  });

  describe('@actions', () => {
    describe('when only positive answer', () => {
      it('can click next step', async () => {
        const wrapper = setup();
        await wrapper.vm.$nextTick();

        expect(wrapper.emitted('next-step')).toBeFalsy();
        const positiveAnswerOnlyButton = findByTestId(wrapper, 'btn-stub-option-1');

        await positiveAnswerOnlyButton.trigger('click');
        expect(wrapper.emitted('next-step')).toBeTruthy();
      });
    });

    describe('when not positive answer', () => {
      it('options', async () => {
        const wrapper = setup({ stage: { showOnlyPositiveAnswer: false } });
        await wrapper.vm.$nextTick();

        expect(wrapper.emitted('next-step')).toBeFalsy();
        const positiveAnswerOnlyButton = findByTestId(wrapper, 'btn-stub-option-1');

        await positiveAnswerOnlyButton.trigger('click');
        expect(wrapper.emitted('next-step')).toBeTruthy();
      });
    });

    // The Login view's nextStep double-submit guard reads event.isTrusted, so the click
    // event must reach the emit — not swallowed by setValue. See IAM-11767.
    it('forwards the click event to the next-step emit so the parent double-submit guard can inspect isTrusted', async () => {
      const wrapper = setup({ stage: { showOnlyPositiveAnswer: false } });
      await wrapper.vm.$nextTick();

      await findByTestId(wrapper, 'btn-stub-option-1').trigger('click');

      const [emittedEvent] = wrapper.emitted('next-step')[0];
      expect(emittedEvent).toBeInstanceOf(Event);
      expect(emittedEvent.type).toBe('click');
    });
  });

  it('displays journey button position', async () => {
    const options = ['this is a positive answer', 'No'];
    const propsData = {
      callback: {
        getOptions: () => options,
        payload: {
          type: 'ConfirmationCallback',
        },
      },
      stage: { showOnlyPositiveAnswer: false },
      variant: 'primary',
      positionButton: 'justify-content-end',
    };
    const wrapper = setup(propsData);
    await wrapper.vm.$nextTick();
    options.forEach((option) => {
      const optionButton = findByTestId(wrapper, `option-${option.toLowerCase().replace(/\s/g, '')}`);
      expect(optionButton.attributes('class')).toEqual(`d-flex ${wrapper.vm.positionButton}`);
    });
  });

  it('should only have the class d-flex', async () => {
    const options = ['this is a positive answer', 'No'];
    const propsData = {
      callback: {
        getOptions: () => options,
        payload: {
          type: 'ConfirmationCallback',
        },
      },
      stage: { showOnlyPositiveAnswer: false },
      variant: 'primary',
      positionButton: '',
    };
    const wrapper = setup(propsData);
    await wrapper.vm.$nextTick();
    options.forEach((option) => {
      const optionButton = findByTestId(wrapper, `option-${option.toLowerCase().replace(/\s/g, '')}`);
      expect(optionButton.attributes('class')).toEqual('d-flex');
    });
  });

  it('displays space between buttons when button position is not full-width', async () => {
    const options = ['Positive', 'Negative'];
    const positions = ['justify-content-center', 'justify-content-start', 'justify-content-end'];
    positions.forEach(async (position) => {
      const propsData = {
        callback: {
          getOptions: () => options,
          payload: {
            type: 'ConfirmationCallback',
          },
        },
        stage: { showOnlyPositiveAnswer: false },
        variant: 'primary',
        positionButton: position,
      };
      const wrapper = setup(propsData);
      await wrapper.vm.$nextTick();
      options.forEach((option) => {
        const button = findByTestId(wrapper, `btn-${option.toLowerCase().replace(/\s/g, '')}`);
        expect(button.attributes('class')).toMatch(/m[r|l]-2/g);
      });
    });
  });
  describe('default option compatibility', () => {
    it('leaves an ordinary MessageNode callback input unchanged on mount', () => {
      const setInputValue = jest.fn();
      setup({
        callback: {
          getOptions: () => ['Proceed', 'Cancel'],
          getDefaultOption: () => 1,
          setInputValue,
        },
        stage: { showOnlyPositiveAnswer: false },
      });

      expect(setInputValue).not.toHaveBeenCalled();
    });

    it('does not select a hidden negative option when Only Positive Answer is enabled', async () => {
      const setInputValue = jest.fn();
      const wrapper = setup({
        callback: {
          getOptions: () => ['Proceed', 'Cancel'],
          getDefaultOption: () => 1,
          setInputValue,
        },
        stage: { showOnlyPositiveAnswer: true },
      });
      await wrapper.vm.$nextTick();

      expect(setInputValue).not.toHaveBeenCalled();
      expect(findByTestId(wrapper, 'btn-proceed').exists()).toBe(true);
      expect(findByTestId(wrapper, 'btn-cancel').exists()).toBe(false);

      await findByTestId(wrapper, 'btn-proceed').trigger('click');
      expect(setInputValue).toHaveBeenCalledWith(0);
      expect(wrapper.emitted('next-step')).toHaveLength(1);
    });

    it('submits the clicked Back or Next option instead of changing it on mount', async () => {
      const setInputValue = jest.fn();
      const wrapper = setup({
        callback: {
          getOptions: () => ['Back', 'Next'],
          getDefaultOption: () => 1,
          setInputValue,
        },
        stage: { showOnlyPositiveAnswer: false },
      });
      await wrapper.vm.$nextTick();

      expect(setInputValue).not.toHaveBeenCalled();
      await findByTestId(wrapper, 'btn-back').trigger('click');
      expect(setInputValue).toHaveBeenLastCalledWith(0);

      await findByTestId(wrapper, 'btn-next').trigger('click');
      expect(setInputValue).toHaveBeenLastCalledWith(1);
    });
  });
});
