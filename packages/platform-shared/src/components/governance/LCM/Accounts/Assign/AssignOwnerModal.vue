<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <VeeForm
    v-slot="{ meta: { valid } }"
    as="span">
    <BModal
      :id="modalProperties.id"
      no-close-on-backdrop
      title-class="h5"
      title-tag="h2"
      :static="isTesting"
      :title="modalProperties.title"
      @show="resetModal"
      @hidden="onModalHidden">
      <!-- currentItem is null until the parent opens the modal (and re-nulled on
           close), so the owner fields — and their user-list fetch — mount per open
           rather than for every always-mounted instance on the page -->
      <FrAccountOwnerFields
        v-if="currentItem"
        :model-value="ownerValues"
        :show-account-type="false"
        @update:modelValue="ownerValues = $event" />
      <template #modal-footer="{ cancel }">
        <BButton
          variant="link"
          :disabled="isSaving"
          @click="cancel()">
          {{ $t('common.cancel') }}
        </BButton>
        <FrButtonWithSpinner
          :button-text="modalProperties.buttonText"
          :disabled="!valid || isSaving || !ownerValues.userId"
          :show-spinner="isSaving"
          :spinner-text="$t('common.saving')"
          @click="saveOwner" />
      </template>
    </BModal>
    <FrRequestSubmitSuccessModal
      :modal-id="successModalId"
      :request-id="requestId"
      :success-text="modalProperties.success"
      :is-testing="isTesting"
      @hidden="resetRequestId" />
  </VeeForm>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Form as VeeForm } from 'vee-validate';
import { BButton, BModal } from 'bootstrap-vue';
import FrAccountOwnerFields from '@forgerock/platform-shared/src/components/governance/LCM/Accounts/AccountOwnerFields';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner';
import FrRequestSubmitSuccessModal from '@forgerock/platform-shared/src/components/governance/LCM/RequestSubmitSuccessModal';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import { submitCustomRequest } from '@forgerock/platform-shared/src/api/governance/AccessRequestApi';
import { buildAccountRequestPayload } from '@forgerock/platform-shared/src/utils/governance/accountLcm';
import { showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import i18n from '@/i18n';

const props = defineProps({
  currentItem: {
    type: Object,
    default: null,
  },
  isTesting: {
    type: Boolean,
    default: false,
  },
  /**
   * When true the modal replaces the account's existing owner
   * instead of assigning a first owner.
   */
  isUpdate: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['owner-saved', 'hidden']);

const { bvModal } = useBvModal();
const ownerValues = ref({});
const isSaving = ref(false);
const requestId = ref('');

// A distinct id from the other LCM success modals mounted on the accounts pages.
const successModalId = computed(() => (props.isUpdate ? 'update-owner-success' : 'assign-owner-success'));

const modalProperties = computed(() => (props.isUpdate ? {
  id: 'updateOwnerModal',
  title: i18n.global.t('governance.accounts.updateOwner.title'),
  buttonText: i18n.global.t('common.update'),
  success: i18n.global.t('governance.accounts.updateOwner.success'),
} : {
  id: 'assignOwnerModal',
  title: i18n.global.t('governance.accounts.assignOwner.title'),
  buttonText: i18n.global.t('common.assign'),
  success: i18n.global.t('governance.accounts.assignOwner.success'),
}));

/**
 * Clears the request id once the success modal has closed.
 */
function resetRequestId() {
  requestId.value = '';
}

/**
 * Clears the selected owner and saving state.
 */
function resetModal() {
  ownerValues.value = {};
  isSaving.value = false;
}

/**
 * Re-emits hidden after clearing local state so the parent can release its selection.
 */
function onModalHidden() {
  resetModal();
  emit('hidden');
}

/**
 * Submits a modifyAccount request for the selected owner: replacing the
 * existing owner in update mode, assigning a first owner otherwise. On success
 * the confirmation modal links to the created request, mirroring the
 * EditAccountModal flow.
 */
async function saveOwner() {
  isSaving.value = true;
  const { id: modalId } = modalProperties.value;
  try {
    const { data } = await submitCustomRequest('modifyAccount', buildAccountRequestPayload({
      currentItem: props.currentItem,
      account: { userId: ownerValues.value.userId },
    }));
    requestId.value = data.id;
    emit('owner-saved');
    bvModal.value.hide(modalId);
    bvModal.value.show(successModalId.value);
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.request.requestError'));
  } finally {
    isSaving.value = false;
  }
}
</script>
