<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div>
    <BCard class="mb-4">
      <h2 class="h5 card-title">
        {{ $t('governance.certificationDetails.uploadRevocationDecisions') }}
      </h2>
      <p class="text-muted">
        {{ $t('governance.certificationDetails.uploadRevocationDecisionsDescription') }}
      </p>
      <label
        class="form-label"
        for="remediation-file-upload">
        {{ $t('governance.certificationDetails.uploadRevocationDecisionsFileLabel') }}
      </label>
      <BFormFile
        id="remediation-file-upload"
        v-model="csvFile"
        class="mb-2"
        accept=".csv"
        :disabled="isUploading"
        :placeholder="$t('governance.certificationDetails.uploadRevocationDecisionsFilePlaceholder')"
        :browse-text="$t('common.browse')"
        :aria-describedby="validationError ? 'remediation-file-description remediation-file-error' : 'remediation-file-description'"
        @change="validateSelectedFile" />
      <p
        id="remediation-file-description"
        class="text-muted small mb-4">
        {{ $t('governance.certificationDetails.uploadRevocationDecisionsSupportedFormats', { size: formatFileSize(MAX_UPLOAD_BYTES) }) }}
      </p>
      <div
        v-if="validationError"
        id="remediation-file-error"
        class="alert alert-danger"
        role="alert">
        {{ validationError }}
      </div>
      <div class="d-flex justify-content-end">
        <FrButtonWithSpinner
          variant="primary"
          :button-text="$t('common.upload')"
          :disabled="!canUpload"
          :show-spinner="isUploading"
          :spinner-text="$t('governance.certificationDetails.uploadRevocationDecisionsUploading')"
          @click="upload" />
      </div>
    </BCard>

    <FrRemediationImportHistory
      :campaign-id="campaignId"
      :items="historyItems"
      :is-loading="isLoadingHistory"
      :current-page="currentPage"
      :per-page="perPage"
      :total-rows="totalRows"
      @page-change="loadHistory"
      @page-size-change="onPageSizeChange"
      @refresh="loadHistory(currentPage)" />
  </div>
</template>

<script setup>
import {
  computed, onMounted, onUnmounted, ref,
} from 'vue';
import { BCard, BFormFile } from 'bootstrap-vue';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner';
import {
  getRemediationImportFiles,
  uploadRemediationDecisions,
} from '@forgerock/platform-shared/src/api/governance/CertificationApi';
import { formatFileSize, hasAllowedExtension } from '@forgerock/platform-shared/src/utils/file';
import { displayNotification, getApiErrorMessage, showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import { stripCampaignMetadata, validateRemediationFile, MAX_UPLOAD_BYTES } from '@forgerock/platform-shared/src/views/Governance/utils/remediationUpload';
import i18n from '@/i18n';
import FrRemediationImportHistory from './RemediationImportHistory';

const props = defineProps({
  campaignId: {
    type: String,
    required: true,
  },
});

const emit = defineEmits(['refreshCampaign']);

const csvFile = ref(null);
const validatedFile = ref(null);
const validationError = ref('');
const isValidating = ref(false);
const isUploading = ref(false);
const historyItems = ref([]);
const isLoadingHistory = ref(false);
const currentPage = ref(1);
const perPage = ref(10);
const totalRows = ref(0);

let validationSequence = 0;
let historyRequestSequence = 0;

const canUpload = computed(() => !!csvFile.value
  && csvFile.value === validatedFile.value
  && !validationError.value
  && !isValidating.value
  && !isUploading.value);

async function loadHistory(page = 1) {
  const requestId = historyRequestSequence + 1;
  historyRequestSequence = requestId;
  isLoadingHistory.value = true;
  try {
    const { data } = await getRemediationImportFiles(props.campaignId, {
      pageNumber: page - 1,
      pageSize: perPage.value,
      sortBy: 'uploadDate',
      sortDir: 'desc',
    });
    if (requestId !== historyRequestSequence) return;
    currentPage.value = page;
    historyItems.value = data?.result || [];
    totalRows.value = data?.totalCount || 0;
  } catch (error) {
    if (requestId === historyRequestSequence) {
      showErrorMessage(error, i18n.global.t('governance.importHistory.errorLoading'));
    }
  } finally {
    if (requestId === historyRequestSequence) {
      isLoadingHistory.value = false;
    }
  }
}

function onPageSizeChange(size) {
  perPage.value = size;
  loadHistory(1);
}

async function validateSelectedFile(event) {
  const file = event.target.files?.[0];
  const validationId = validationSequence + 1;
  validationSequence = validationId;
  validatedFile.value = null;
  validationError.value = '';
  isValidating.value = !!file;
  if (!file) return;
  if (!hasAllowedExtension(file.name, ['.csv'])) {
    validationError.value = i18n.global.t('governance.certificationDetails.uploadRevocationDecisionsErrors.invalidFileType');
    isValidating.value = false;
    return;
  }
  try {
    const { valid, errorKey } = await validateRemediationFile(file);
    if (validationId !== validationSequence || file !== csvFile.value) return;
    if (valid) {
      validatedFile.value = file;
    } else {
      validationError.value = i18n.global.t(`governance.certificationDetails.uploadRevocationDecisionsErrors.${errorKey}`);
    }
  } catch {
    if (validationId === validationSequence && file === csvFile.value) {
      validationError.value = i18n.global.t('governance.certificationDetails.uploadRevocationDecisionsErrors.invalidJson');
    }
  } finally {
    if (validationId === validationSequence) {
      isValidating.value = false;
    }
  }
}

async function upload() {
  if (!canUpload.value) return;
  const file = csvFile.value;
  isUploading.value = true;
  try {
    const sourceText = await file.text();
    const uploadText = stripCampaignMetadata(sourceText);
    const uploadFile = uploadText === sourceText ? file : new File([uploadText], file.name, {
      type: file.type,
      lastModified: file.lastModified,
    });
    const { data } = await uploadRemediationDecisions(props.campaignId, uploadFile);
    const hasRowCounts = data?.total != null && data?.submitted != null;
    if (!hasRowCounts) {
      displayNotification('success', data?.message || i18n.global.t(
        'governance.certificationDetails.uploadRevocationDecisionsQueued',
      ));
    } else {
      const { total, submitted } = data;
      const failed = Array.isArray(data.failed) ? data.failed : [];
      if (failed.length > 0) {
        displayNotification('warning', i18n.global.t(
          'governance.certificationDetails.uploadRevocationDecisionsSubmittedWithFailures',
          { submitted, total, failed: failed.length },
        ));
      } else {
        displayNotification('success', i18n.global.t(
          'governance.certificationDetails.uploadRevocationDecisionsSubmitted',
          { submitted, total },
        ));
      }
    }
    validationSequence += 1;
    csvFile.value = null;
    validatedFile.value = null;
    validationError.value = '';
    isValidating.value = false;
    await loadHistory(1);
    emit('refreshCampaign');
  } catch (error) {
    validationError.value = getApiErrorMessage(
      error,
      i18n.global.t('governance.certificationDetails.uploadRevocationDecisionsError'),
    );
  } finally {
    isUploading.value = false;
  }
}

defineExpose({
  canUpload,
  loadHistory,
  onPageSizeChange,
  upload,
  validateSelectedFile,
});

onMounted(() => loadHistory());
onUnmounted(() => {
  validationSequence += 1;
  historyRequestSequence += 1;
});
</script>
