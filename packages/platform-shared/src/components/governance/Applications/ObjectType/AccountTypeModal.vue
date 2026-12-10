<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <VeeForm
    v-slot="{ meta: { valid }, resetForm }"
    as="span">
    <BModal
      id="unmanagedAccountTypeModal"
      no-close-on-backdrop
      size="lg"
      title-class="h5"
      title-tag="h2"
      :hide-header-close="isSaving"
      :no-close-on-esc="isSaving"
      :title="accountType ? $t('governance.unmanagedApplications.accountTypes.modal.editTitle') : $t('governance.unmanagedApplications.accountTypes.modal.addTitle')"
      @hidden="emit('hidden')"
      @show="initForm(resetForm)">
      <FrField
        v-model="form.id"
        class="mb-4"
        name="accountTypeId"
        validation="required"
        :disabled="!!accountType || isSaving"
        :errors="hasDuplicateId ? [$t('governance.unmanagedApplications.accountTypes.modal.duplicateId')] : []"
        :label="$t('common.id')"
        :description="$t('governance.unmanagedApplications.accountTypes.modal.idDescription')"
        :validation-immediate="hasDuplicateId" />
      <FrField
        v-model="form.displayName"
        class="mb-4"
        name="accountTypeDisplayName"
        validation="required"
        :disabled="isSaving"
        :label="$t('common.displayName')" />
      <template #modal-footer="{ cancel }">
        <BButton
          :disabled="isSaving"
          variant="link"
          @click="cancel">
          {{ $t('common.cancel') }}
        </BButton>
        <FrButtonWithSpinner
          variant="primary"
          :button-text="$t('common.save')"
          :disabled="!valid || isSaveDisabled"
          :show-spinner="isSaving"
          :spinner-text="$t('common.saving')"
          @click="save" />
      </template>
    </BModal>
  </VeeForm>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Form as VeeForm } from 'vee-validate';
import { BButton, BModal } from 'bootstrap-vue';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner';
import FrField from '@forgerock/platform-shared/src/components/Field';

const emit = defineEmits(['hidden', 'save']);

const props = defineProps({
  accountType: {
    type: Object,
    default: null,
  },
  existingIds: {
    type: Array,
    default: () => [],
  },
  isSaving: {
    type: Boolean,
    default: false,
  },
});

const form = ref({ id: '', displayName: '' });
const normalizedId = computed(() => form.value.id.trim());
const hasDuplicateId = computed(() => normalizedId.value.length > 0 && props.existingIds.includes(normalizedId.value));
const isSaveDisabled = computed(() => props.isSaving
  || !normalizedId.value
  || !form.value.displayName.trim()
  || hasDuplicateId.value);

function initForm(resetForm) {
  const values = {
    id: props.accountType?.id || '',
    displayName: props.accountType?.displayName || '',
  };
  form.value = values;
  resetForm({ values });
}

function save() {
  emit('save', {
    id: normalizedId.value,
    displayName: form.value.displayName.trim(),
  });
}
</script>
