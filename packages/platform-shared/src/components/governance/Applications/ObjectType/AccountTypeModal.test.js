/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import {
  DOMWrapper, flushPromises, mount, shallowMount,
} from '@vue/test-utils';
import { BModal } from 'bootstrap-vue';
import { runA11yTest } from '@forgerock/platform-shared/src/utils/testHelpers';
import { mockValidation } from '@forgerock/platform-shared/src/testing/utils/mockValidation';
import AccountTypeModal from './AccountTypeModal';

mockValidation(['required']);

let mountedWrappers = [];

function setup(props = {}) {
  return shallowMount(AccountTypeModal, {
    global: {
      mocks: { $t: (key) => key },
    },
    props,
  });
}

function setupFull(props = {}) {
  const wrapper = mount(AccountTypeModal, {
    attachTo: document.body,
    global: {
      mocks: { $t: (key) => key },
    },
    props,
  });
  mountedWrappers.push(wrapper);
  return wrapper;
}

async function showModal(wrapper) {
  wrapper.findComponent(BModal).vm.show();
  await flushPromises();
}

async function cancelModal(wrapper) {
  const modal = wrapper.findComponent(BModal);
  await new DOMWrapper(document.body).find('.modal-footer button').trigger('click');
  // jsdom does not dispatch the transition event that completes modal dismissal.
  modal.vm.onAfterLeave();
  await flushPromises();
}

describe('AccountTypeModal', () => {
  afterEach(() => {
    mountedWrappers.forEach((wrapper) => wrapper.unmount());
    mountedWrappers = [];
    document.body.innerHTML = '';
  });

  describe('@renders', () => {
    it('initializes empty fields when adding an account type', () => {
      const wrapper = setup();
      const resetForm = jest.fn();
      wrapper.vm.initForm(resetForm);
      expect(wrapper.vm.form).toEqual({ id: '', displayName: '' });
      expect(resetForm).toHaveBeenCalledWith({ values: { id: '', displayName: '' } });
    });

    it('initializes fields from the selected account type when editing', () => {
      const wrapper = setup({
        accountType: { id: 'service', displayName: 'Service Account' },
      });
      wrapper.vm.initForm(jest.fn());
      expect(wrapper.vm.form).toEqual({ id: 'service', displayName: 'Service Account' });
    });

    it('prevents Escape and header-close dismissal while saving', () => {
      const wrapper = setupFull({ isSaving: true });
      const modal = wrapper.findComponent(BModal);
      expect(modal.props('noCloseOnEsc')).toBe(true);
      expect(modal.props('hideHeaderClose')).toBe(true);
    });
  });

  describe('@validation', () => {
    it('disables saving for blank or whitespace-only values', () => {
      const wrapper = setup();
      wrapper.vm.form = { id: ' ', displayName: 'Service' };
      expect(wrapper.vm.isSaveDisabled).toBe(true);

      wrapper.vm.form = { id: 'service', displayName: ' ' };
      expect(wrapper.vm.isSaveDisabled).toBe(true);
    });

    it('detects duplicate IDs after trimming', () => {
      const wrapper = setup({ existingIds: ['service'] });
      wrapper.vm.form = { id: ' service ', displayName: 'Service' };
      expect(wrapper.vm.hasDuplicateId).toBe(true);
      expect(wrapper.vm.isSaveDisabled).toBe(true);
    });

    it('enables saving for unique, non-empty values', () => {
      const wrapper = setup({ existingIds: ['service'] });
      wrapper.vm.form = { id: 'human', displayName: 'Human' };
      expect(wrapper.vm.isSaveDisabled).toBe(false);
    });

    it('clears validation errors when reopened after cancellation', async () => {
      const wrapper = setupFull();
      await showModal(wrapper);

      const domWrapper = new DOMWrapper(document.body);
      const input = domWrapper.find('input[name="accountTypeId"]');
      await input.trigger('blur');
      await flushPromises();
      expect(domWrapper.find('[data-testid="accountTypeId-validation-error-0"]').exists()).toBe(true);
      expect(input.attributes('aria-invalid')).toBe('true');

      await cancelModal(wrapper);
      await showModal(wrapper);

      expect(domWrapper.find('[data-testid="accountTypeId-validation-error-0"]').exists()).toBe(false);
      expect(domWrapper.find('input[name="accountTypeId"]').attributes('aria-invalid')).not.toBe('true');
    });
  });

  describe('@a11y', () => {
    it('associates the duplicate-ID error with the input and has no accessibility violations', async () => {
      const wrapper = setupFull({ existingIds: ['service'] });
      await showModal(wrapper);

      const domWrapper = new DOMWrapper(document.body);
      const input = domWrapper.find('input[name="accountTypeId"]');
      await input.setValue('service');
      await flushPromises();

      const error = domWrapper.find('[data-testid="accountTypeId-validation-error-0"]');
      expect(error.text()).toBe('governance.unmanagedApplications.accountTypes.modal.duplicateId');
      const describedByIds = input.attributes('aria-describedby').split(' ');
      expect(describedByIds).toContain(error.attributes('id'));
      describedByIds.forEach((id) => expect(document.getElementById(id)).not.toBeNull());
      expect(input.attributes('aria-invalid')).toBe('true');
      await runA11yTest(document.body);
    });
  });

  describe('@actions', () => {
    it('emits trimmed values when saving', () => {
      const wrapper = setup();
      wrapper.vm.form = { id: ' service ', displayName: ' Service Account ' };
      wrapper.vm.save();
      expect(wrapper.emitted('save')).toEqual([[{ id: 'service', displayName: 'Service Account' }]]);
    });
  });
});
