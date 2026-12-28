<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BCard
    no-body
    class="overflow-hidden">
    <BCardHeader class="px-3 py-2 d-flex align-items-center justify-content-between">
      <h2 class="h5 card-title mb-0">
        {{ $t('governance.importHistory.title') }}
      </h2>
      <BButton
        variant="outline-primary"
        :disabled="isLoading"
        @click="emit('refresh')">
        <FrIcon
          icon-class="mr-2"
          name="refresh">
          {{ $t('governance.importHistory.refresh') }}
        </FrIcon>
      </BButton>
    </BCardHeader>
    <div class="table-responsive">
      <BTable
        :fields="historyFields"
        :items="items"
        :busy="isLoading"
        show-empty
        style="min-width: 900px">
        <template #table-busy>
          <FrSpinner class="py-4" />
        </template>
        <template #empty>
          <div class="text-center text-muted py-4">
            {{ $t('governance.importHistory.noHistory') }}
          </div>
        </template>
        <template #cell(timestamp)="{ item }">
          {{ item.uploadDate ? dayjs(item.uploadDate).format('MMM D, YYYY h:mm A') : blankValueIndicator }}
        </template>
        <template #cell(filename)="{ item }">
          {{ item.name || blankValueIndicator }}
        </template>
        <template #cell(status)="{ item }">
          <BBadge
            v-if="getExtractionMetadata(item).status"
            :variant="getStatusVariant(getExtractionMetadata(item).status)">
            {{ formatStatus(getExtractionMetadata(item).status) }}
          </BBadge>
          <span v-else>{{ blankValueIndicator }}</span>
        </template>
        <template #cell(updated)="{ item }">
          {{ getExtractionMetadata(item).processed ?? getExtractionMetadata(item).patched ?? blankValueIndicator }}
        </template>
        <template #cell(failed)="{ item }">
          {{ getExtractionMetadata(item).failed ?? blankValueIndicator }}
        </template>
        <template #cell(actions)="{ item }">
          <BButton
            v-if="hasExtraction(item)"
            variant="link"
            class="p-0"
            :aria-expanded="String(!!item._showDetails)"
            :aria-controls="`remediation-failures-${item.id}`"
            @click="viewFailures(item)">
            {{ item._showDetails ? $t('governance.importHistory.hideFailures') : $t('governance.importHistory.viewFailures') }}
          </BButton>
        </template>
        <template #row-details="{ item }">
          <div
            :id="`remediation-failures-${item.id}`"
            class="bg-light px-3 py-3">
            <h3 class="h6 mb-3">
              {{ $t('governance.importHistory.failuresTitle') }}
            </h3>
            <FrSpinner
              v-if="failureState[item.id]?.isLoading"
              class="py-3" />
            <template v-else>
              <BTable
                :fields="failureFields"
                :items="failureState[item.id]?.items || []"
                show-empty
                class="mb-0 bg-white rounded">
                <template #empty>
                  <div class="text-center text-muted py-3">
                    {{ $t('governance.importHistory.noFailures') }}
                  </div>
                </template>
                <template #cell(reason)="{ item: failure }">
                  <span class="text-danger small">{{ failure.message || blankValueIndicator }}</span>
                </template>
                <template #cell(data)="{ item: failure }">
                  <pre
                    v-if="failure.data"
                    class="small mb-0 remediation-import-history__failure-data">{{ JSON.stringify(failure.data, null, 2) }}</pre>
                  <span v-else>{{ blankValueIndicator }}</span>
                </template>
              </BTable>
              <FrPagination
                v-if="failureState[item.id]?.totalRows > failureState[item.id]?.perPage"
                :value="failureState[item.id].currentPage"
                :per-page="failureState[item.id].perPage"
                :total-rows="failureState[item.id].totalRows"
                class="border-top-0"
                @input="loadFailurePage(item, $event)"
                @on-page-size-change="onFailurePageSizeChange(item, $event)" />
            </template>
          </div>
        </template>
      </BTable>
    </div>
    <FrPagination
      v-if="totalRows > perPage"
      :value="currentPage"
      :per-page="perPage"
      :total-rows="totalRows"
      @input="emit('pageChange', $event)"
      @on-page-size-change="emit('pageSizeChange', $event)" />
  </BCard>
</template>

<script setup>
import { onUnmounted, reactive } from 'vue';
import {
  BBadge,
  BButton,
  BCard,
  BCardHeader,
  BTable,
} from 'bootstrap-vue';
import dayjs from 'dayjs';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrPagination from '@forgerock/platform-shared/src/components/Pagination';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { getRemediationImportFailures } from '@forgerock/platform-shared/src/api/governance/CertificationApi';
import { showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import i18n from '@/i18n';

const props = defineProps({
  campaignId: {
    type: String,
    required: true,
  },
  items: {
    type: Array,
    default: () => [],
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
  currentPage: {
    type: Number,
    default: 1,
  },
  perPage: {
    type: Number,
    default: 10,
  },
  totalRows: {
    type: Number,
    default: 0,
  },
});

const emit = defineEmits(['pageChange', 'pageSizeChange', 'refresh']);

const failureState = reactive({});

const historyFields = [
  { key: 'timestamp', label: i18n.global.t('governance.importHistory.columns.timestamp') },
  { key: 'filename', label: i18n.global.t('governance.importHistory.columns.filename') },
  { key: 'status', label: i18n.global.t('governance.importHistory.columns.status'), class: 'w-200px' },
  { key: 'updated', label: i18n.global.t('governance.importHistory.columns.updated'), class: 'w-120px' },
  { key: 'failed', label: i18n.global.t('governance.importHistory.columns.failed'), class: 'w-120px' },
  { key: 'actions', label: i18n.global.t('common.actions'), class: 'w-200px' },
];

const failureFields = [
  { key: 'reason', label: i18n.global.t('governance.importHistory.columns.failureReason') },
  { key: 'data', label: i18n.global.t('governance.importHistory.columns.failureData') },
];

function getExtractionMetadata(item) {
  return item.context?.extractions?.[0]?.metadata || {};
}

function hasExtraction(item) {
  return !!item.context?.extractions?.length;
}

function formatStatus(status) {
  return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
}

function getStatusVariant(status) {
  const variants = {
    pending: 'secondary',
    processing: 'warning',
    failed: 'danger',
    completed: 'success',
  };
  return variants[status?.toLowerCase()] || 'secondary';
}

function initFailureState(item) {
  if (!failureState[item.id]) {
    failureState[item.id] = {
      isLoading: false,
      items: [],
      currentPage: 1,
      perPage: 10,
      totalRows: 0,
      requestSequence: 0,
    };
  }
}

async function loadFailurePage(item, page = 1) {
  initFailureState(item);
  const state = failureState[item.id];
  const requestId = state.requestSequence + 1;
  state.requestSequence = requestId;
  state.isLoading = true;
  try {
    const { data } = await getRemediationImportFailures(props.campaignId, item.id, {
      pageNumber: page - 1,
      pageSize: state.perPage,
    });
    if (requestId !== state.requestSequence) return;
    state.currentPage = page;
    state.items = data?.result || [];
    state.totalRows = data?.totalCount || 0;
  } catch (error) {
    if (requestId === state.requestSequence) {
      showErrorMessage(error, i18n.global.t('governance.importHistory.errorLoadingFailures'));
    }
  } finally {
    if (requestId === state.requestSequence) {
      state.isLoading = false;
    }
  }
}

function onFailurePageSizeChange(item, size) {
  initFailureState(item);
  failureState[item.id].perPage = size;
  loadFailurePage(item, 1);
}

async function viewFailures(item) {
  const isCurrentlyOpen = item._showDetails;
  // BTable uses this property, supplied through its items prop, to render row-details.
  // eslint-disable-next-line no-param-reassign
  item._showDetails = !isCurrentlyOpen;
  if (!isCurrentlyOpen) {
    await loadFailurePage(item, 1);
  } else if (failureState[item.id]) {
    failureState[item.id].requestSequence += 1;
    failureState[item.id].isLoading = false;
  }
}

onUnmounted(() => {
  Object.values(failureState).forEach((state) => {
    state.requestSequence += 1;
    state.isLoading = false;
  });
});

defineExpose({
  formatStatus,
  getExtractionMetadata,
  getStatusVariant,
  loadFailurePage,
  onFailurePageSizeChange,
  viewFailures,
});
</script>

<style lang="scss" scoped>
.remediation-import-history__failure-data {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
