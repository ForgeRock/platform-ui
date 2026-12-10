<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div class="p-4 pb-0">
    <BCard
      body-class="p-0"
      class="shadow-none">
      <template #header>
        <div class="d-flex align-items-center">
          <div>
            <h3 class="h5">
              {{ $t('governance.unmanagedApplications.accountTypes.title') }}
            </h3>
            <p class="mb-0">
              {{ $t('governance.unmanagedApplications.accountTypes.description') }}
            </p>
          </div>
          <BButton
            class="ml-auto p-0"
            variant="link"
            :disabled="isSaving"
            @click="openAccountTypeModal(null)">
            {{ $t('governance.unmanagedApplications.accountTypes.modal.addTitle') }}
          </BButton>
        </div>
      </template>
      <BTable
        class="auto-layout border-top-0 overflow-auto mb-0"
        hover
        responsive
        show-empty
        tbody-tr-class="cursor-pointer"
        :empty-text="$t('governance.unmanagedApplications.accountTypes.empty')"
        :fields="tableFields"
        :items="items"
        @row-clicked="openAccountTypeModal($event)">
        <template #cell(name)="{ item }">
          {{ item.displayName }}
        </template>
        <template #cell(edit)="{ item }">
          <div
            data-testid="account-type-actions"
            @click.stop>
            <FrActionsCell
              @delete-clicked="openDeleteModal(item)"
              @edit-clicked="openAccountTypeModal(item)" />
          </div>
        </template>
      </BTable>
    </BCard>
    <FrAccountTypeModal
      :account-type="selectedAccountType"
      :existing-ids="existingAccountTypeIds"
      :is-saving="isSaving"
      @hidden="selectedAccountType = null"
      @save="saveAccountType" />
    <FrDeleteModal
      id="deleteUnmanagedAccountTypeModal"
      :is-deleting="isSaving"
      :translated-item-type="$t('common.accountType')"
      @delete-item="deleteAccountType" />
  </div>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue';
import {
  BButton,
  BCard,
  BTable,
} from 'bootstrap-vue';
import FrActionsCell from '@forgerock/platform-shared/src/components/cells/ActionsCell';
import FrDeleteModal from '@forgerock/platform-shared/src/components/DeleteModal';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import { updateObjectType } from '@forgerock/platform-shared/src/api/governance/ApplicationsApi';
import { displayNotification, showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import i18n from '@/i18n';
import FrAccountTypeModal from './AccountTypeModal';

const { bvModal } = useBvModal();

const emit = defineEmits(['update:objectType']);

const props = defineProps({
  applicationId: {
    type: String,
    required: true,
  },
  objectType: {
    type: Object,
    required: true,
  },
  availableObjectTypes: {
    type: Array,
    default: () => [],
  },
});

const isSaving = ref(false);
const selectedAccountType = ref(null);
const accountTypeToDelete = ref(null);

const tableFields = [
  {
    key: 'name',
    label: i18n.global.t('common.accountType'),
    sortable: false,
  },
  {
    class: 'w-33 text-right',
    key: 'edit',
    label: i18n.global.t('common.actions'),
  },
];

const accountTypes = computed(() => (Array.isArray(props.objectType.accountTypes) ? props.objectType.accountTypes : []));
const items = computed(() => accountTypes.value.map((accountType) => ({ ...accountType })));
const existingAccountTypeIds = computed(() => {
  const otherIds = props.availableObjectTypes
    .filter(({ id }) => id !== props.objectType.id)
    .flatMap(({ accountTypes: types }) => (Array.isArray(types) ? types.map(({ id }) => id) : []));
  const currentIds = accountTypes.value
    .filter(({ id }) => id !== selectedAccountType.value?.id)
    .map(({ id }) => id);
  return [...currentIds, ...otherIds];
});

function openAccountTypeModal(item) {
  if (isSaving.value) return;
  selectedAccountType.value = item ? accountTypes.value.find(({ id }) => id === item.id) : null;
  nextTick(() => bvModal.value.show('unmanagedAccountTypeModal'));
}

function openDeleteModal(item) {
  if (isSaving.value) return;
  accountTypeToDelete.value = item;
  bvModal.value.show('deleteUnmanagedAccountTypeModal');
}

function buildPayload(accountTypeList) {
  const payload = { ...props.objectType };
  if (accountTypeList.length) {
    payload.accountTypes = accountTypeList;
  } else {
    delete payload.accountTypes;
  }
  return payload;
}

async function persistAccountTypes(accountTypeList) {
  const payload = buildPayload(accountTypeList);
  const objectTypeId = props.objectType.id;
  isSaving.value = true;
  try {
    await updateObjectType(props.applicationId, objectTypeId, payload);
    // A completed PUT must not replace a different object type selected while it was pending.
    if (props.objectType.id === objectTypeId) {
      emit('update:objectType', payload);
    }
    bvModal.value.hide('unmanagedAccountTypeModal');
    bvModal.value.hide('deleteUnmanagedAccountTypeModal');
    displayNotification('success', i18n.global.t('governance.unmanagedApplications.accountTypes.saveSuccess'));
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.unmanagedApplications.accountTypes.saveError'));
  } finally {
    isSaving.value = false;
  }
}

async function saveAccountType(formData) {
  const updatedAccountTypes = accountTypes.value.map((accountType) => ({ ...accountType }));
  const existingIndex = selectedAccountType.value
    ? updatedAccountTypes.findIndex(({ id }) => id === selectedAccountType.value.id)
    : -1;

  if (existingIndex >= 0) {
    updatedAccountTypes[existingIndex] = {
      ...updatedAccountTypes[existingIndex],
      ...formData,
    };
  } else {
    updatedAccountTypes.push(formData);
  }
  await persistAccountTypes(updatedAccountTypes);
}

async function deleteAccountType() {
  const updatedAccountTypes = accountTypes.value.filter(({ id }) => id !== accountTypeToDelete.value?.id);
  await persistAccountTypes(updatedAccountTypes);
}
</script>
