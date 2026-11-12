<!-- Copyright (c) 2024-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BModal
    ref="modal"
    :aria-label="`${$t('governance.requestModal.titles.taskDetails')}: ${taskDetails?.name}`"
    :ok-title="$t('common.done')"
    id="TaskDetailsModal"
    no-close-on-backdrop
    ok-only
    ok-variant="outline-primary"
    scrollable
    size="lg"
    :visible="visible"
    :static="visible"
    @shown="toggleBodyRegionByOverflow"
    @hidden="$emit('hidden')">
    <template #modal-header="{ close }">
      <div class="w-100 d-flex align-items-start">
        <div>
          <small class="mb-0">
            {{ $t('governance.requestModal.titles.taskDetails') }}
          </small>
          <h2
            id="TaskDetailsModalTitle"
            class="h5 modal-title text-capitalize">
            {{ taskDetails.name }}
          </h2>
        </div>
        <BButtonClose
          variant="link"
          class="ml-auto"
          @click="close">
          <FrIcon
            name="close"
            icon-class="text-muted md-24" />
        </BButtonClose>
      </div>
    </template>
    <BRow>
      <!-- Approvers -->
      <template v-if="taskDetails.type !== detailTypes.SCHEDULED">
        <BCol
          lg="4"
          class="font-weight-bold row-height">
          {{ $t('common.approvers') }}
        </BCol>
        <BCol
          lg="8">
          <FrUserGroupList :users-list="taskDetails.approvers" />
        </BCol>
      </template>
      <!-- Completed By -->
      <template v-if="taskDetails.completedBy">
        <BCol
          lg="4"
          class="font-weight-bold row-height">
          {{ $t('common.completedBy') }}
        </BCol>
        <BCol lg="8">
          <template
            v-for="(user, index) in taskDetails.completedBy"
            :key="user.id || index">
            <span v-if="user.id === 'SYSTEM'">{{ $t('common.system') }}</span>
            <FrUserGroupList
              v-else
              :users-list="[user]" />
          </template>
        </BCol>
      </template>
      <!-- Status -->
      <BCol
        lg="4"
        class="font-weight-bold row-height">
        {{ $t('common.status') }}
      </BCol>
      <BCol lg="8">
        <BBadge
          class="px-4"
          data-testid="status-badge"
          :variant="taskDetails.statusBadge">
          {{ taskDetails.status }}
        </BBadge>
      </BCol>
      <!-- Task Name -->
      <BCol
        lg="4"
        class="font-weight-bold row-height">
        {{ $t('governance.requestModal.titles.taskName') }}
      </BCol>
      <BCol
        lg="8"
        data-testid="task-name"
        class="text-capitalize">
        {{ taskDetails.name }}
      </BCol>
      <!-- Start Date -->
      <BCol
        lg="4"
        class="font-weight-bold row-height">
        {{ $t('common.startDate') }}
      </BCol>
      <BCol
        lg="8"
        data-testid="start-date">
        {{ taskDetails.startDate }}
      </BCol>
      <!-- Completion Date -->
      <template v-if="taskDetails.completionDate">
        <BCol
          lg="4"
          class="font-weight-bold row-height">
          {{ $t('common.completionDate') }}
        </BCol>
        <BCol
          lg="8">
          {{ taskDetails.completionDate }}
        </BCol>
      </template>
      <!-- Resume Date -->
      <template v-if="taskDetails.resumeDate">
        <BCol
          v-if="taskDetails.resumeDate"
          lg="4"
          class="font-weight-bold row-height">
          {{ $t('governance.accessRequest.resumeDate') }}
        </BCol>
        <BCol
          v-if="taskDetails.resumeDate"
          lg="8">
          {{ taskDetails.resumeDate }}
        </BCol>
      </template>
      <!-- Workflow ID -->
      <BCol
        lg="4"
        class="font-weight-bold row-height">
        {{ $t('governance.requestModal.titles.workFlowId') }}
      </BCol>
      <BCol
        lg="8"
        data-testid="workflow-id">
        {{ taskDetails.workflowId }}
      </BCol>
    </BRow>
  </BModal>
</template>

<script setup>
/**
 * Component for displaying detailed information about a task within a modal.
 * @component TaskDetailsModal
 * @prop {Object} taskDetails - Object containing details of the task to display.
 */
import {
  BBadge,
  BButtonClose,
  BCol,
  BModal,
  BRow,
} from 'bootstrap-vue';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrUserGroupList from '@forgerock/platform-shared/src/components/UserGroupList/UserGroupList';
import { useEventListener } from '@vueuse/core';
import { ref } from 'vue';
import { detailTypes } from '../../../utils/governance/AccessRequestUtils';

defineProps({
  taskDetails: {
    type: Object,
    required: true,
  },
  visible: {
    type: Boolean,
    default: false,
  },
});

const modal = ref(null);

/**
 * Chrome makes overflowing scroll containers keyboard-focusable without any
 * tabindex (IAM-11310); keep that stop (keyboard scrolling, and removing it
 * fails axe's scrollable-region-focusable) but give it a role and name.
 */
function toggleBodyRegionByOverflow() {
  const body = modal.value?.$refs?.body;
  if (!body) return;
  if (body.scrollHeight <= body.clientHeight) {
    body.removeAttribute('tabindex');
    body.removeAttribute('role');
    body.removeAttribute('aria-labelledby');
    return;
  }
  body.setAttribute('tabindex', '0');
  body.setAttribute('role', 'region');
  body.setAttribute('aria-labelledby', 'TaskDetailsModalTitle');
}

// Window resize/zoom re-triggers Chrome's scroller focusability.
useEventListener(window, 'resize', toggleBodyRegionByOverflow);
</script>

<style lang="scss" scoped>
.row-height {
  min-height: 52.5px;
}
</style>
