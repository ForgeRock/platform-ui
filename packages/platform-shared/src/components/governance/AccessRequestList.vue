<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div>
    <slot name="header" />
    <FrSpinner
      v-if="isLoading"
      class="py-5" />
    <BTable
      v-else-if="items.length"
      :aria-label="listName"
      class="border-top mb-0"
      v-resizable-table="{ persistKey: `governance-access-request-list-${listName}` }"
      responsive
      hover
      selectable
      select-mode="single"
      tbody-tr-class="cursor-pointer"
      :fields="fields"
      :items="items"
      @row-selected="(rows) => rows.length && emit('open-detail', rows[0])">
      <template #cell(details)="{ item }">
        <BMedia
          v-if="item.details"
          data-testId="request-detail-header"
          class="align-items-center">
          <BMediaBody class="align-self-center text-truncate">
            <h2 class="h5 mb-2">
              {{ item.itemName }}
            </h2>
            <div class="mb-1">
              <FrRiskScoreBadge
                v-if="showRiskScore && isAdmin && item.rawData.riskScore"
                class="mb-1"
                :risk-score="item.rawData.riskScore"
                :entity="item.rawData.requestType === 'roleGrant' || item.rawData.requestType === 'roleRemove' ? 'role' : 'entitlement'"
                @open-modal="riskModalItem = item.rawData" />
              <span class="text-dark mr-1">
                {{ item.details.requestedBy }}
              </span>
              <span class="text-muted mr-1">
                {{ $t('governance.accessRequest.submittedARequest') }}
              </span>
              <template v-if="item.details.requestedFor">
                <span class="text-muted mr-1">
                  {{ $t('common.for').toLowerCase() }}
                </span>
                <span class="text-dark">
                  {{ item.details.requestedFor }}
                </span>
              </template>
            </div>
            <div>
              <small
                class="text-muted">
                {{ $t('governance.accessRequest.idLabel', { id: item.details.id }) }}
              </small>
              <BImg
                :alt="getPriorityImageAltText(item.details.priority)"
                class="ml-2"
                height="24"
                :src="getPriorityImageSrc(item.details.priority)" />
            </div>
          </BMediaBody>
        </BMedia>
      </template>
      <template #cell(prediction)="{ item }">
        <FrRecommendationIcon
          v-if="Boolean(item.details.prediction)"
          :prediction="item.details.prediction"
          :auto-id-settings="autoIdSettings"
          type="approval"
          :id="item.details.id" />
      </template>
      <template #cell(resumeDate)="{ item }">
        <small class="text-muted">
          {{ getItemResumeDate(item) }}
        </small>
      </template>
      <template #cell(createdDate)="{ item }">
        <small class="text-muted">
          {{ getItemCreatedDate(item) }}
        </small>
      </template>
      <template #cell(status)="{ item }">
        <div
          v-if="item.rawData.decision?.status === 'complete' || (!item.rawData.decision?.status && isExclusivelyComplete())"
          class="d-flex align-items-center">
          <FrIcon
            v-if="item.rawData.decision?.decision === 'approved'"
            icon-class="text-success mr-1"
            name="check_circle" />
          <FrIcon
            v-else
            icon-class="text-danger mr-1"
            name="cancel" />
          <span>{{ item.rawData.decision?.decision === 'approved' ? $t('governance.decisions.approved') : $t('governance.decisions.rejected') }}</span>
          <span
            class="mx-1"
            aria-hidden="true">|</span>
          <FrIcon
            :icon-class="`${outcomeDisplay(item.rawData.decision?.outcome).iconClass} mr-1`"
            :name="outcomeDisplay(item.rawData.decision?.outcome).icon" />
          <span>{{ $t(outcomeDisplay(item.rawData.decision?.outcome).labelKey) }}</span>
        </div>
        <span v-else>{{ getStatusLabel(item.rawData.decision?.status) }}</span>
      </template>
      <template #cell(date)="{ item }">
        <small class="text-muted">
          {{ item.details.date }}
        </small>
      </template>
      <template #cell(actions)="{ item }">
        <slot
          name="actions"
          :item="item" />
      </template>
    </BTable>
    <template v-else>
      <slot name="no-data" />
    </template>
    <slot name="footer" />
    <EntitlementRiskScoreModal
      v-if="riskModalItem"
      :parsed-score="parseRiskScore(riskModalItem.riskScore)"
      :display-name="riskModalItem.descriptor?.idx?.['/entitlement']?.displayName || riskModalItem.role?.name || ''"
      :entity-descriptor="riskModalItem.application?.name || ''"
      @close="riskModalItem = null" />
  </div>
</template>

<script setup>
/**
 * Displays the list of Access Request.
 * @component AccessRequestList
 * @prop {Boolean} isLoading - Determines if the information is loading
 * @prop {Array} requests - All users requests
 */
import {
  BImg,
  BTable,
  BMedia,
  BMediaBody,
} from 'bootstrap-vue';
import {
  ref,
  watch,
  computed,
} from 'vue';
import dayjs from 'dayjs';
import FrRiskScoreBadge from '@forgerock/platform-shared/src/components/governance/RiskScore/RiskScoreBadge';
import EntitlementRiskScoreModal from '@forgerock/platform-shared/src/components/governance/RiskScore/EntitlementRiskScoreModal';
import { parseRiskScore } from '@forgerock/platform-shared/src/utils/governance/riskScore';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import { buildRequestDisplay, getPriorityImageSrc, getPriorityImageAltText } from '@forgerock/platform-shared/src/utils/governance/AccessRequestUtils';
import FrRecommendationIcon from '@forgerock/platform-shared/src/components/governance/Recommendations/RecommendationIcon';
import i18n from '@/i18n';

const prop = defineProps({
  isLoading: {
    type: Boolean,
    default: false,
  },
  requestStatus: {
    type: [String, Array],
    default: '',
  },
  requests: {
    type: Array,
    default: () => [],
  },
  listName: {
    type: String,
    default: '',
  },
  autoIdSettings: {
    type: Object,
    default: () => ({}),
  },
  schema: {
    type: Object,
    default: () => ({
      user: [],
    }),
  },
  // Renders a risk score badge on rows whose request record carries a riskScore block
  showRiskScore: {
    type: Boolean,
    default: false,
  },
  // Risk score is admin-only for now — the badge renders nothing for end users
  isAdmin: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['open-detail']);

const riskModalItem = ref(null);

const outcomeMap = {
  provisioned: { icon: 'check_circle', iconClass: 'text-success', labelKey: 'governance.outcomes.provisioned' },
  fulfilled: { icon: 'check_circle', iconClass: 'text-success', labelKey: 'governance.outcomes.fulfilled' },
};
const defaultOutcome = { icon: 'cancel', iconClass: 'text-danger', labelKey: 'governance.outcomes.notProvisioned' };

function outcomeDisplay(outcome) {
  return outcomeMap[outcome] || defaultOutcome;
}

const items = ref([]);
const isAutoIdEnabled = computed(() => prop.autoIdSettings?.enableAutoId);

function hasStatus(status) {
  const rs = prop.requestStatus;
  return Array.isArray(rs) ? rs.includes(status) : rs === status;
}

function isExclusivelyComplete() {
  const rs = prop.requestStatus;
  if (Array.isArray(rs)) return rs.length === 1 && rs[0] === 'complete';
  return rs === 'complete';
}

function getStatusLabel(decisionStatus) {
  if (!decisionStatus) return '';
  return i18n.global.t(`governance.status.${decisionStatus}`);
}

const fields = computed(() => {
  const isComplete = hasStatus('complete');
  const fieldList = [
    {
      key: 'details',
      label: i18n.global.t('governance.accessRequest.newRequest.request'),
      class: isComplete ? 'w-40' : 'w-65',
    },
    {
      key: 'date',
      label: i18n.global.t('governance.accessRequest.requestDate'),
      class: isComplete ? 'w-160px text-nowrap' : 'text-nowrap',
    },
    {
      key: 'actions',
      label: i18n.global.t('common.actions'),
      class: 'w-120px fr-no-resize sticky-right',
    },
  ];

  if (isAutoIdEnabled.value) {
    fieldList.splice(1, 0, {
      key: 'prediction',
      label: i18n.global.t('governance.accessRequest.recommended'),
    });
  }

  if (hasStatus('suspended')) {
    fieldList.splice(1, 0, {
      key: 'resumeDate',
      label: i18n.global.t('governance.accessRequest.resumeDate'),
    });
  }

  if (hasStatus('draft')) {
    const dateIdx = fieldList.findIndex((f) => f.key === 'date');
    if (dateIdx !== -1) {
      fieldList.splice(dateIdx, 1, {
        key: 'createdDate',
        label: i18n.global.t('common.created'),
      });
    }
  }

  let statusCount;
  if (Array.isArray(prop.requestStatus)) {
    statusCount = prop.requestStatus.length;
  } else {
    statusCount = prop.requestStatus ? 1 : 0;
  }
  const showStatusColumn = isComplete || statusCount > 1;
  if (showStatusColumn) {
    fieldList.splice(1, 0, {
      key: 'status',
      label: i18n.global.t('common.status'),
      class: 'text-nowrap',
    });
  }

  return fieldList;
});

function getItemResumeDate(item) {
  return item.details.resumeDate ? dayjs(item.details.resumeDate).format('MMM D, YYYY h:mm A') : null;
}

function getItemCreatedDate(item) {
  return item.rawData.metadata?.createdDate ? dayjs(item.rawData.metadata.createdDate).format('MMM D, YYYY h:mm A') : null;
}

watch(() => prop.requests, (newRequests) => {
  items.value = buildRequestDisplay(newRequests, prop.autoIdSettings, prop.schema.user).map((item) => ({
    ...item,
    itemName: item.details?.name
      ? `${item.details.type}: ${item.details.name}`
      : item.details.type,
  }));
}, { immediate: true });

</script>
<style lang="scss" scoped>
.w-200px {
  width: 200px;
}

:deep(.w-65) {
  width: 65% !important;
}

:deep(.w-40) {
  width: 40% !important;
}
</style>
