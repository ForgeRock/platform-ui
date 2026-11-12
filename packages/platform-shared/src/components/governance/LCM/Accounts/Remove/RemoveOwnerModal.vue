<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BModal
    id="removeOwnerModal"
    body-class="text-break"
    no-close-on-backdrop
    title-class="h5"
    title-tag="h2"
    :static="isTesting"
    :title="$t('governance.accounts.removeOwner.title')"
    @hidden="onModalHidden">
    {{ confirmMessage }}
    <template #modal-footer="{ cancel }">
      <BButton
        variant="link"
        :disabled="isRemoving"
        @click="cancel()">
        {{ $t('common.cancel') }}
      </BButton>
      <FrButtonWithSpinner
        :button-text="$t('common.remove')"
        :disabled="isRemoving"
        :show-spinner="isRemoving"
        :spinner-text="$t('common.saving')"
        variant="danger"
        @click="removeOwner" />
    </template>
  </BModal>
  <FrRequestSubmitSuccessModal
    modal-id="remove-owner-success"
    :request-id="requestId"
    :success-text="$t('governance.accounts.removeOwner.success')"
    :is-testing="isTesting"
    @hidden="resetRequestId" />
</template>

<script setup>
import { computed, ref } from 'vue';
import { BButton, BModal } from 'bootstrap-vue';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner';
import FrRequestSubmitSuccessModal from '@forgerock/platform-shared/src/components/governance/LCM/RequestSubmitSuccessModal';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import { submitCustomRequest } from '@forgerock/platform-shared/src/api/governance/AccessRequestApi';
import { buildAccountRequestPayload } from '@forgerock/platform-shared/src/utils/governance/accountLcm';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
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
});

const emit = defineEmits(['owner-removed', 'hidden']);

const { bvModal } = useBvModal();
const isRemoving = ref(false);
const requestId = ref('');

const confirmMessage = computed(() => i18n.global.t('governance.accounts.removeOwner.confirm', {
  name: props.currentItem?.user?.fullName || props.currentItem?.user?.userName || blankValueIndicator,
}));

/**
 * Clears the request id once the success modal has closed.
 */
function resetRequestId() {
  requestId.value = '';
}

/**
 * Clears the removing state.
 */
function resetModal() {
  isRemoving.value = false;
}

/**
 * Re-emits hidden after clearing local state so the parent can release its selection.
 */
function onModalHidden() {
  resetModal();
  emit('hidden');
}

/**
 * Submits a modifyAccount request that clears the account's owner. On success
 * the confirmation modal links to the created request, mirroring the
 * EditAccountModal flow.
 */
async function removeOwner() {
  isRemoving.value = true;
  try {
    const { data } = await submitCustomRequest('modifyAccount', buildAccountRequestPayload({
      currentItem: props.currentItem,
      // null signals that the owner is being removed rather than replaced
      account: { userId: null },
    }));
    requestId.value = data.id;
    emit('owner-removed');
    bvModal.value.hide('removeOwnerModal');
    bvModal.value.show('remove-owner-success');
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.request.requestError'));
  } finally {
    isRemoving.value = false;
  }
}
</script>
