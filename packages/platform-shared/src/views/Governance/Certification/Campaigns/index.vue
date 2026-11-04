<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div>
    <div class="d-flex">
      <FrFilterSidePanel
        v-if="usingNewListApi && showFilters"
        id="campaigns-filter-panel"
        :title="$t('common.filters')">
        <div class="d-flex flex-column h-100">
          <ul class="list-unstyled mb-0 flex-grow-1">
            <li class="px-4 py-2 fr-filters-nav mt-2">
              <h3 class="text-secondary mb-2">
                {{ $t('common.name') }}
              </h3>
              <BFormInput
                v-model="searchQuery"
                :aria-label="$t('common.name')"
                :placeholder="$t('common.search')"
                @input="debouncedSearch" />
            </li>
            <li class="px-4 py-2 fr-filters-nav">
              <h3 class="text-secondary mb-2 d-flex align-items-center">
                {{ $t('common.owner') }}
                <BButton
                  v-if="selectedOwner"
                  class="ml-auto p-0"
                  variant="link"
                  @click="selectedOwner = ''">
                  {{ $t('common.clear') }}
                </BButton>
              </h3>
              <FrGovResourceSelect
                v-model="selectedOwner"
                name="campaign-owner-filter"
                resource-path="managed/user"
                :label="$t('common.owner')"
                :set-initial-value="false" />
            </li>
            <li class="px-4 py-2 fr-filters-nav">
              <h3 class="text-secondary mb-2">
                {{ $t('governance.certification.campaignType') }}
              </h3>
              <BFormSelect
                v-model="selectedCampaignType"
                name="campaign-type-filter"
                :aria-label="$t('governance.certification.campaignType')"
                :options="campaignTypeOptions" />
            </li>
            <li class="px-4 py-2 fr-filters-nav">
              <h3 class="text-secondary mb-2">
                {{ $t('common.status') }}
              </h3>
              <BFormCheckboxGroup
                v-model="selectedStatuses"
                stacked
                :aria-label="$t('common.status')"
                :options="statusCheckboxOptions" />
            </li>
          </ul>
          <div class="p-1 d-flex justify-content-between">
            <BButton
              class="w-100"
              variant="outline-primary"
              data-testid="clear-campaign-filters"
              @click="resetFilters">
              {{ $t('governance.access.filter.clearFilters') }}
            </BButton>
          </div>
        </div>
      </FrFilterSidePanel>
      <div class="flex-grow-1 min-width-0">
        <BCard no-body>
          <BCardHeader class="p-0">
            <BButtonToolbar
              v-if="usingNewListApi"
              class="px-4 py-3 border-bottom-0 w-100">
              <div class="d-flex align-items-center justify-content-end w-100">
                <BButton
                  class="mr-2 text-body"
                  variant="link"
                  :aria-label="$t('governance.certificationTask.export')"
                  @click="openDownloadModal()">
                  <FrIcon
                    id="campaigns-export-icon"
                    icon-class="mr-1"
                    name="file_download" />
                </BButton>
                <BTooltip
                  target="campaigns-export-icon"
                  triggers="hover"
                  placement="top">
                  {{ $t('governance.certificationTask.export') }}
                </BTooltip>
                <BButton
                  :aria-expanded="showFilters.toString()"
                  aria-controls="campaigns-filter-panel"
                  :aria-label="showFilters ? $t('governance.toolbar.hideFilters') : $t('governance.toolbar.showFilters')"
                  class="text-body"
                  data-testid="filter-toggle"
                  variant="link"
                  @click="showFilters = !showFilters">
                  <FrIcon
                    id="campaigns-filter-icon"
                    name="filter_list" />
                </BButton>
                <BTooltip
                  target="campaigns-filter-icon"
                  triggers="hover"
                  placement="top">
                  {{ showFilters ? $t('governance.toolbar.hideFilters') : $t('governance.toolbar.showFilters') }}
                </BTooltip>
                <BButton
                  @click="openColumnsModal"
                  :aria-label="$t('common.customizeColumns')"
                  variant="link"
                  class="ml-2 text-body">
                  <FrIcon
                    icon-class="md-24"
                    name="view_column" />
                </BButton>
              </div>
            </BButtonToolbar>
            <!-- also serves flag-on envs whose new endpoint is missing: restores
                 the old status-dropdown UX there -->
            <BButtonToolbar
              v-else
              class="justify-content-between p-3 border-bottom-0">
              <BDropdown
                id="dropdown-status"
                variant="link"
                class="ml-2 text-decoration-none">
                <template #button-content>
                  <span class="font-weight-bold mr-1">
                    {{ `${$t('common.status')}:` }}
                  </span>
                  <span>{{ statusSort.text }}</span>
                </template>
                <template v-for="([key, statusObj]) in Array.from(statuses)">
                  <BDropdownItem
                    v-if="!statusObj.sortHide"
                    :key="key"
                    @click="handleStatusSort(statusObj)">
                    {{ statusObj.text }}
                  </BDropdownItem>
                </template>
              </BDropdown>
              <div class="d-flex align-items-center">
                <BButton
                  class="mr-2 text-body"
                  variant="link"
                  :aria-label="$t('governance.certificationTask.export')"
                  @click="openDownloadModal()">
                  <FrIcon
                    id="campaigns-export-icon"
                    icon-class="mr-1"
                    name="file_download" />
                </BButton>
                <BTooltip
                  target="campaigns-export-icon"
                  triggers="hover"
                  placement="top">
                  {{ $t('governance.certificationTask.export') }}
                </BTooltip>
                <BButton
                  @click="openColumnsModal"
                  :aria-label="$t('common.customizeColumns')"
                  variant="link"
                  class="ml-2 text-body">
                  <FrIcon
                    icon-class="md-24"
                    name="view_column" />
                </BButton>
              </div>
            </BButtonToolbar>
          </BCardHeader>
          <FrSpinner
            v-if="tableLoading"
            class="py-5" />
          <BTable
            v-else-if="displayList.length"
            class="mb-0"
            v-resizable-table="{ persistKey: 'certification-campaigns' }"
            hover
            responsive
            tbody-tr-class="cursor-pointer"
            :fields="fields"
            :items="displayList"
            :no-local-sorting="true"
            :sort-by="sortBy"
            :sort-desc="sortDesc"
            @row-clicked="navigateToEdit($event)"
            @sort-changed="sortingChanged">
            <template #cell(name)="{ item }">
              <BMedia
                class="align-items-center"
                no-body>
                <BMediaBody class="align-self-center">
                  <h3 class="h5 m-0">
                    {{ item.campaignName || item.name }}
                  </h3>
                  <small class="text-muted">
                    {{ $t('governance.certification.certificationType', { type: startCase(item.certificationType) }) }}
                  </small>
                </BMediaBody>
              </BMedia>
            </template>
            <template #cell(status)="{ item }">
              <template v-if="item?.status && statuses.get(item.status)">
                <BBadge
                  class="w-100"
                  :variant="statuses.get(item.status).variant">
                  {{ statuses.get(item.status).text }}
                </BBadge>
              </template>
            </template>
            <template #cell(progress)="{ item, index }">
              <FrCircleProgressBar
                :id="`campaign-chart-${index.toString()}`"
                :progress="progressPercentage(item.progress)"
                :thickness="6"
                :empty-thickness="6"
                empty-color="#e7ebf0"
                :size="50">
                <template #count="{ count }">
                  <small class="font-weight-bold mb-0">
                    {{ count.currentValue }}%
                  </small>
                </template>
              </FrCircleProgressBar>
            </template>
            <template #cell(actions)="{ item }">
              <FrActionsCell
                :edit-option="false"
                :delete-option="false"
                :divider="false">
                <template #custom-top-actions>
                  <template v-if="usingNewListApi ? (isActiveLikeItem(item) || isClosedLikeItem(item)) : (isActiveLikeStatus || isClosedLikeStatus)">
                    <BDropdownItem @click="navigateToEdit(item)">
                      <FrIcon
                        icon-class="mr-2"
                        name="article">
                        {{ $t('common.viewDetails') }}
                      </FrIcon>
                    </BDropdownItem>
                  </template>
                  <BDropdownItem
                    v-if="canExportRevokes(item)"
                    data-testid="export-revocation-decisions-button"
                    :disabled="isRevokesExporting"
                    @click="openExportRevokesModal(item)">
                    <FrIcon
                      icon-class="mr-2"
                      name="file_download">
                      {{ $t('governance.certificationDetails.exportRevocationDecisions') }}
                    </FrIcon>
                  </BDropdownItem>
                  <template v-if="usingNewListApi ? isActiveLikeItem(item) : isActiveLikeStatus">
                    <BDropdownItem @click="openDeadlineModal(item.id, item.deadline)">
                      <FrIcon
                        icon-class="mr-2"
                        name="calendar_today">
                        {{ $t('governance.certification.updateDeadline') }}
                      </FrIcon>
                    </BDropdownItem>
                    <BDropdownDivider />
                    <BDropdownItem @click="openModal('cancel', item.id)">
                      <FrIcon
                        icon-class="mr-2"
                        name="close">
                        {{ $t('common.cancel') }}
                      </FrIcon>
                    </BDropdownItem>
                  </template>
                  <template v-if="usingNewListApi ? isStagedItem(item) : isStagedStatus">
                    <BDropdownItem @click="openModal('activate', item.id)">
                      <FrIcon
                        icon-class="mr-2"
                        name="calendar_today">
                        {{ $t('common.activate') }}
                      </FrIcon>
                    </BDropdownItem>
                    <BDropdownDivider />
                    <BDropdownItem @click="openModal('delete', item.id)">
                      <FrIcon
                        icon-class="mr-2"
                        name="delete">
                        {{ $t('common.delete') }}
                      </FrIcon>
                    </BDropdownItem>
                  </template>
                </template>
              </FrActionsCell>
            </template>
          </BTable>
          <FrNoData
            v-else
            class="mb-4"
            data-testid="campaigns-no-data"
            icon="inbox"
            :card="false"
            :subtitle="$t('governance.certification.noCampaigns', { type: usingNewListApi ? $t('governance.status.active') : statusSort.text })" />
          <FrPagination
            v-if="totalRows"
            :value="currentPage"
            :total-rows="totalRows"
            :per-page="pageSize"
            @input="paginationChange"
            @on-page-size-change="pageSizeChange" />
        </BCard>
      </div>
    </div>
    <VeeField
      name="campaignField"
      v-slot="{ meta: { valid } }">
      <BModal
        id="campaign-modal"
        title-class="h5"
        title-tag="h2"
        :title="campaignModal.title"
        @hidden="closeModal('campaign-modal')">
        <div class="mb-4 d-block">
          {{ campaignModal.description }}
        </div>
        <template #modal-footer="{ cancel }">
          <BButton
            variant="link"
            :class="[{'text-danger': campaignModal.variant === 'danger'}, 'mr-2']"
            @click="cancel">
            {{ $t('common.cancel') }}
          </BButton>
          <FrButtonWithSpinner
            data-testid="save-button"
            :disabled="isRequestLoading || !valid"
            :show-spinner="isRequestLoading"
            :button-text="campaignModal.buttonText"
            :spinner-text="campaignModal.spinnerText"
            :variant="campaignModal.variant"
            @click="campaignModal.handler" />
        </template>
      </BModal>
    </VeeField>
    <FrColumnPicker
      v-bind="pickerProps"
      :available-columns="tableFields" />
    <FrUpdateDeadlineModal
      :loading="isRequestLoading"
      :current-deadline="currentDeadline"
      @update-deadline="updateCampaignDeadline"
      @close-modal="closeModal" />
    <FrCampaignDetailsModal
      :campaign="creatingCampaign"
      @close="creatingCampaign = {}" />
    <FrDownloadItemsModal
      modal-id="export-revocation-decisions-modal"
      grant-type="campaigns"
      skip-scope-step
      :is-loading="isRevokesExporting"
      :totals="{ currentPage: revokesTotals.currentPage, all: revokesTotals.all }"
      :item-type-options="revokesItemTypeOptions"
      :ok-function="exportRevokesToFile" />
    <FrDownloadItemsModal
      modal-id="campaigns-download-items-modal"
      grant-type="campaigns"
      :is-loading="isExporting"
      :totals="{ currentPage: displayList.length, all: totalRows }"
      :ok-function="exportItemsToFile" />
  </div>
</template>

<script>
import dayjs from 'dayjs';
import { debounce, startCase } from 'lodash';
import { computed } from 'vue';
import { Field as VeeField } from 'vee-validate';
import {
  BBadge,
  BButton,
  BButtonToolbar,
  BCard,
  BCardHeader,
  BDropdown,
  BDropdownDivider,
  BDropdownItem,
  BFormCheckboxGroup,
  BFormInput,
  BFormSelect,
  BMedia,
  BMediaBody,
  BModal,
  BTable,
  BTooltip,
} from 'bootstrap-vue';
import { useI18n } from 'vue-i18n';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import FrActionsCell from '@forgerock/platform-shared/src/components/cells/ActionsCell';
import FrColumnPicker from '@forgerock/platform-shared/src/components/ColumnPicker/ColumnPicker';
import useColumnPicker from '@forgerock/platform-shared/src/composables/useColumnPicker';
import FrCircleProgressBar from '@forgerock/platform-shared/src/components/CircleProgressBar';
import FrFilterSidePanel from '@forgerock/platform-shared/src/components/governance/FilterSidePanel';
import FrGovResourceSelect from '@forgerock/platform-shared/src/components/governance/GovResourceSelect';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import {
  getAdminCertificationItems,
  getCertificationList,
  getCertificationTasksListByCampaign,
  activateCertification,
  cancelCertification,
  deleteCertification,
  updateCertificationDeadline,
} from '@forgerock/platform-shared/src/api/governance/CertificationApi';
import CertificationMixin from '@forgerock/platform-shared/src/mixins/Governance/Certification';
import NotificationMixin from '@forgerock/platform-shared/src/mixins/NotificationMixin';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner/';
import FrNoData from '@forgerock/platform-shared/src/components/NoData';
import FrPagination from '@forgerock/platform-shared/src/components/Pagination';
import { CAMPAIGN_EXPIRING_DAYS, CampaignStates } from '@forgerock/platform-shared/src/utils/governance/types';
import { downloadAsType } from '@forgerock/platform-shared/src/utils/downloadFile';
import {
  buildRevokesExportTargetFilter,
  buildRevokesExportFields,
  buildRevokesExportMappers,
  getRevokesItemTypesForCampaign,
  resolveRevokesExportTypes,
  REVOKES_EXPORTABLE_CAMPAIGN_STATUSES,
} from '@forgerock/platform-shared/src/views/Governance/utils/revokeExportFilter';
import { getCampaignDetails } from '@forgerock/platform-shared/src/api/governance/CampaignApi';
import FrDownloadItemsModal from '@forgerock/platform-shared/src/views/Governance/CertificationTask/TaskList/modals/DownloadItemsModal/DownloadItemsModal';
import FrUpdateDeadlineModal from './CampaignDetails/CampaignOverview/UpdateDeadlineModal';
import FrCampaignDetailsModal from './CampaignDetailsModal';

function mutateCampaignStatus(campaign) {
  if (campaign.status === CampaignStates.IN_PROGRESS) {
    if (campaign.deadline && dayjs().isAfter(dayjs(campaign.deadline))) {
      campaign.status = CampaignStates.OVERDUE;
    } else if (campaign.deadline && dayjs().add(CAMPAIGN_EXPIRING_DAYS, 'day').isAfter(dayjs(campaign.deadline))) {
      campaign.status = CampaignStates.EXPIRING;
    }
  } else if (campaign.numInProgress > 0 && campaign.numInProgress >= campaign.doc_count) {
    // must match the statuses Map key ('completed'), not the backend value
    // (CampaignStates.COMPLETE), so the badge renders and the row is closed-like
    campaign.status = 'completed';
  }
}

const ACTIVE_LIKE_STATUSES = ['in-progress', 'active', 'creating', 'expiring', 'overdue'];
const CLOSED_LIKE_STATUSES = ['closed', 'expired', 'cancelled', 'completed', 'signed-off'];

// Raw backend statuses each status checkbox must expand to. The backend only
// knows raw campaign statuses while several badges are derived client-side
// (raw in-progress displays as In progress/Expiring/Overdue, raw
// complete/signed-off as Complete), so one checkbox has to query every raw
// status that can display under it — expiring/overdue/completed themselves are
// derive-only and must never be queried directly. Checkboxes missing here fall
// back to their statuses-map param, or the key itself.
const FILTER_STATUS_PARAMS = {
  active: ['active', 'in-progress', 'creating'],
  completed: ['complete', 'signed-off'],
};

// the list always filters by at least one status — Active only on load,
// restored by resetFilters, and never emptied by the user (see watcher)
const DEFAULT_SELECTED_STATUSES = ['active'];

export default {
  name: 'Campaigns',
  props: {
    /**
     * IGA-1116: governance admins reach this view through admin routes/roles
     * (the admin app passes `isAdmin: true`, the enduser app only through the
     * cert-admin route guard); admins may export any campaign's revokes
     * worklist, other callers only their own campaigns'.
     */
    isAdmin: {
      type: Boolean,
      default: false,
    },
  },
  components: {
    BBadge,
    BButton,
    BButtonToolbar,
    BCard,
    BCardHeader,
    BDropdown,
    BDropdownDivider,
    BDropdownItem,
    BFormCheckboxGroup,
    BFormInput,
    BFormSelect,
    BMedia,
    BMediaBody,
    BModal,
    BTable,
    BTooltip,
    FrActionsCell,
    FrButtonWithSpinner,
    FrCampaignDetailsModal,
    FrCircleProgressBar,
    FrColumnPicker,
    FrDownloadItemsModal,
    FrFilterSidePanel,
    FrGovResourceSelect,
    FrIcon,
    FrNoData,
    FrPagination,
    FrSpinner,
    FrUpdateDeadlineModal,
    VeeField,
  },
  setup() {
    const { t } = useI18n();
    // IGA-1116: the revokes worklist is an owner/admin remediation artifact.
    // computed so a late auth hydration still updates the owner gate
    const userStore = useUserStore();
    const currentUserId = computed(() => userStore.userId);
    const tableFields = [
      {
        key: 'name',
        label: t('common.name'),
        sortable: true,
      },
      {
        key: 'formattedStartDate',
        label: t('common.startDate'),
        sortable: true,
      },
      {
        key: 'formattedDeadline',
        class: 'w-140px',
        label: t('common.deadline'),
        sortable: true,
      },
      {
        key: 'status',
        class: 'w-140px',
        label: t('common.status'),
      },
      {
        key: 'progress',
        class: 'w-140px',
        label: t('common.progress'),
      },
      {
        key: 'actions',
        class: 'w-120px fr-no-resize sticky-right',
        label: t('common.actions'),
      },
    ];

    const {
      activeColumns,
      open: openColumnsModal,
      pickerProps,
    } = useColumnPicker(
      () => tableFields,
      {
        storageKey: () => 'governance-certification-campaigns-column-picker',
      },
    );

    return {
      activeColumns,
      openColumnsModal,
      pickerProps,
      tableFields,
      currentUserId,
    };
  },
  mixins: [
    CertificationMixin,
    NotificationMixin,
  ],
  data() {
    return {
      currentPage: 1,
      pageSize: 10,
      creatingCampaign: {},
      totalRows: 0,
      tableLoading: true,
      sortBy: 'name',
      sortDesc: false,
      selectedCertId: null,
      accessReviewList: [],
      isExporting: false,
      isRevokesExporting: false,
      revokesTotals: { currentPage: 0, all: 0 },
      selectedRevokesCampaign: {},
      revokesItemTypeOptions: null,
      isRequestLoading: false,
      modalType: null,
      currentDeadline: '',
      showFilters: false,
      selectedOwner: '',
      selectedCampaignType: '',
      selectedStatuses: [],
      isInitialising: false,
      getListRequestId: 0,
      newListUnavailable: false, // set once when /governance/certification 404s
    };
  },
  watch: {
    selectedOwner() {
      if (!this.usingNewListApi || this.isInitialising) return;
      this.currentPage = 1;
      this.getList();
    },
    selectedCampaignType() {
      if (!this.usingNewListApi || this.isInitialising) return;
      this.currentPage = 1;
      this.getList();
    },
    selectedStatuses(newValue, oldValue) {
      if (!this.usingNewListApi || this.isInitialising) return;
      // the list must always be filtered by at least one status, so refuse to
      // empty the selection: restore what was checked and skip the requery
      if (!newValue.length) {
        this.isInitialising = true; // suppress this watcher while we restore
        this.selectedStatuses = oldValue;
        this.$nextTick(() => {
          this.isInitialising = false;
        });
        return;
      }
      this.currentPage = 1;
      this.getList();
    },
  },
  computed: {
    /**
     * IGA-1116: the revokes worklist is an owner/admin remediation artifact,
     * not a reviewer report — the item shows only for those callers.
     * Governance admins pass through the admin app's routes; a caller is an
     * owner when their user id matches the row's owner id.
     */
    isGovAdmin() {
      return this.isAdmin;
    },
    // whether the new certification list endpoint is actually being used —
    // false once the legacy fallback has engaged
    usingNewListApi() {
      return !this.newListUnavailable;
    },
    fields() {
      return this.activeColumns;
    },
    displayList() {
      return this.accessReviewList;
    },
    statusCheckboxOptions() {
      // the list is always filtered by at least one status, so the only
      // remaining checked option can't be unchecked
      const lastRemaining = this.selectedStatuses.length === 1 ? this.selectedStatuses[0] : null;
      return Array.from(this.statuses)
        .filter(([, statusObj]) => !statusObj.sortHide)
        .map(([key, statusObj]) => ({
          text: statusObj.text,
          value: key,
          disabled: key === lastRemaining,
        }));
    },
    // every raw backend status the checked checkboxes can display, deduped
    filterStatusParams() {
      const params = new Set();
      this.selectedStatuses.forEach((key) => {
        (FILTER_STATUS_PARAMS[key] || [this.statuses.get(key)?.param || key]).forEach((param) => params.add(param));
      });
      return Array.from(params);
    },
    campaignTypeOptions() {
      return [
        { text: this.$t('governance.certification.activeCampaignsLabels.all'), value: '' },
        { text: this.$t('governance.certification.activeCampaignsLabels.identity'), value: 'identity' },
        { text: this.$t('governance.certification.activeCampaignsLabels.entitlement'), value: 'entitlement' },
        { text: this.$t('governance.certification.activeCampaignsLabels.entitlementComposition'), value: 'entitlementComposition' },
        { text: this.$t('governance.certification.activeCampaignsLabels.application'), value: 'application' },
        { text: this.$t('governance.certification.activeCampaignsLabels.roleMembership'), value: 'roleMembership' },
        { text: this.$t('governance.certification.activeCampaignsLabels.identityProfile'), value: 'identityProfile' },
        { text: this.$t('governance.certification.activeCampaignsLabels.roleComposition'), value: 'roleComposition' },
        { text: this.$t('governance.certification.activeCampaignsLabels.resource'), value: 'resource' },
        { text: this.$t('governance.certification.activeCampaignsLabels.nonHumanIdentity'), value: 'nonHumanIdentity' },
      ];
    },
    campaignModal() {
      if (this.modalType === 'activate') {
        return ({
          title: this.$t('governance.certification.modal.activateCampaign'),
          description: this.$t('governance.certification.modal.activateCampaignDescription'),
          buttonText: this.$t('governance.certification.modal.activateCampaignButton'),
          spinnerText: this.$t('common.canceling'),
          handler: this.activateCampaign,
          variant: 'primary',
        });
      }
      if (this.modalType === 'cancel') {
        return ({
          title: this.$t('governance.certification.modal.cancelCampaign'),
          description: this.$t('governance.certification.modal.cancelCampaignDescription'),
          buttonText: this.$t('governance.certification.modal.cancelCampaignButton'),
          spinnerText: this.$t('common.canceling'),
          handler: this.cancelCampaign,
          variant: 'danger',
        });
      }
      return ({
        title: this.$t('governance.certification.modal.deleteCampaign'),
        description: this.$t('governance.certification.modal.deleteCampaignDescription'),
        buttonText: this.$t('governance.certification.modal.deleteCampaignButton'),
        spinnerText: this.$t('common.canceling'),
        handler: this.deleteCampaign,
        variant: 'danger',
      });
    },
    isStagedStatus() {
      const statuses = Object.fromEntries(this.statuses);
      const matchStatuses = [statuses.staging.type];
      return matchStatuses.findIndex((type) => this.statusSort.type === type) > -1;
    },
  },
  created() {
    this.debouncedSearch = debounce(() => {
      if (!this.usingNewListApi) return;
      this.currentPage = 1;
      this.getList();
    }, 300);
  },
  mounted() {
    this.statuses = this.statuses.set(
      'signed-off',
      {
        sortHide: true,
        type: 'signed-off',
        variant: 'success',
        text: this.$t('governance.status.complete'),
      },
    );
    this.statuses = this.statuses.set(
      'staging',
      {
        param: 'staging',
        type: 'staging',
        variant: 'light',
        text: this.$t('governance.status.staging'),
      },
    );
    this.isInitialising = true;
    if (this.usingNewListApi) {
      this.selectedStatuses = [...DEFAULT_SELECTED_STATUSES];
    } else {
      this.sortBy = 'formattedDeadline';
    }
    this.getList();
    this.$nextTick(() => {
      this.isInitialising = false;
    });
  },
  methods: {
    startCase,
    // one-way switch to the legacy data source for this session
    engageLegacyFallback() {
      this.isInitialising = true; // suppress the filter watchers while we reset
      this.newListUnavailable = true;
      this.showFilters = false;
      this.selectedOwner = '';
      this.selectedCampaignType = '';
      this.selectedStatuses = [];
      this.sortBy = 'formattedDeadline'; // legacy endpoint's default sort (mounted()
      this.sortDesc = false; //  set 'name' on the flag-on branch)
      this.currentPage = 1;
      // eslint-disable-next-line no-console
      console.warn('[Campaigns] /governance/certification unavailable — using legacy /governance/admin/certification');
      this.$nextTick(() => {
        this.isInitialising = false;
      });
    },
    resetFilters() {
      if (!this.usingNewListApi || this.isInitialising) return;
      this.isInitialising = true;
      this.searchQuery = '';
      this.selectedOwner = '';
      this.selectedCampaignType = '';
      this.selectedStatuses = [...DEFAULT_SELECTED_STATUSES];
      this.currentPage = 1;
      this.getList();
      this.$nextTick(() => {
        this.isInitialising = false;
      });
    },
    buildQueryFilter() {
      const parts = [];
      if (this.searchQuery) {
        parts.push(`name co '${this.searchQuery.replace(/'/g, "\\'")}'`);
      }
      if (this.selectedOwner) {
        const ownerId = this.selectedOwner.split('/').pop();
        parts.push(`ownerId co '${ownerId.replace(/'/g, "\\'")}'`);
      }
      if (this.selectedCampaignType) {
        parts.push(`certificationType eq '${this.selectedCampaignType}'`);
      }
      // every checkbox checked means "everything" — no status clause, so
      // statuses with no checkbox of their own (closed, pending) stay visible
      const allSelected = this.selectedStatuses.length === this.statusCheckboxOptions.length;
      const statusParams = allSelected ? [] : this.filterStatusParams;
      if (statusParams.length) {
        const statusParts = statusParams.map((param) => `status eq '${param}'`);
        parts.push(statusParts.length === 1 ? statusParts[0] : `(${statusParts.join(' or ')})`);
      }
      return parts.length ? parts.join(' and ') : undefined;
    },
    getList() {
      const sortByColumn = this.getSortBy();
      const params = {
        pageNumber: this.currentPage - 1,
        pageSize: this.pageSize,
        sortBy: sortByColumn,
      };
      if (this.usingNewListApi) {
        // ES-backed endpoint takes a sortDir asc/desc string (a boolean
        // sortDesc is ignored) and sorts dates lexically unless told the
        // field is a date
        params.sortDir = this.sortDesc ? 'desc' : 'asc';
        if (sortByColumn === 'startDate' || sortByColumn === 'deadline') params.sortType = 'date';
        const queryFilter = this.buildQueryFilter();
        if (queryFilter) params._queryFilter = queryFilter;
      } else {
        params.sortDesc = this.sortDesc;
        params.status = this.statusSort.param;
        params.queryString = this.searchQuery;
      }
      // sequence requests: only the most recent call may render, so rapid
      // filter changes can't leave stale data in the table
      this.getListRequestId += 1;
      const requestId = this.getListRequestId;
      this.getItems(params).then(({ data }) => {
        if (requestId !== this.getListRequestId) return;
        if (this.$store?.state?.certificationCount) {
          // normalize like fixedData below: the new list endpoint returns totalHits
          this.$store.commit('setCertificationCount', data.totalHits || data.totalCount);
        }
        const fixedData = {
          totalCount: data.totalHits || data.totalCount,
          result: data?.results?.length > -1 ? data.results : (data?.result || []),
        };
        if (fixedData.result[0]?._source) {
          fixedData.result = fixedData.result.map((item) => ({ ...item._source }));
        }
        if (this.usingNewListApi) fixedData.result.forEach(mutateCampaignStatus);
        this.setAccessReviewList(fixedData);
      }).catch((error) => {
        if (requestId !== this.getListRequestId) return;
        // endpoint absent (404) or method not routed (405): fall back to the
        // legacy admin endpoint so flag-on envs don't render an empty table
        if (this.usingNewListApi && [404, 405].includes(error?.response?.status)) {
          this.engageLegacyFallback();
          this.getList();
          return;
        }
        this.tableLoading = false;
        this.showErrorMessage(error, this.$t('governance.certificationTask.errors.certificationListError'));
      });
    },
    pageSizeChange(pageSize) {
      this.pageSize = pageSize;
      this.currentPage = 1;
      this.getList();
    },
    paginationChange(pageNumber) {
      this.currentPage = pageNumber;
      this.getList();
    },
    openDeadlineModal(id, deadline) {
      this.$root.$emit('bv::show::modal', 'UpdateDeadlineModal');
      this.selectedCertId = id;
      this.currentDeadline = deadline;
    },
    openModal(modalType, id) {
      this.modalType = modalType;
      this.selectedCertId = id;
      this.$root.$emit('bv::show::modal', 'campaign-modal');
    },
    getItems(params) {
      this.tableLoading = true;
      return this.usingNewListApi
        ? getCertificationList(params)
        : getAdminCertificationItems(params);
    },
    closeModal(modalName) {
      this.selectedCertId = null;
      this.currentDeadline = null;
      this.isRequestLoading = false;
      this.$root.$emit('bv::hide::modal', modalName);
      this.getList();
    },
    activateCampaign() {
      this.isRequestLoading = true;
      activateCertification(this.selectedCertId)
        .then(this.closeModal('campaign-modal'));
    },
    cancelCampaign() {
      this.isRequestLoading = true;
      cancelCertification(this.selectedCertId)
        .then(this.closeModal('campaign-modal'));
    },
    deleteCampaign() {
      this.isRequestLoading = true;
      deleteCertification(this.selectedCertId)
        .then(this.closeModal('campaign-modal'));
    },
    /**
     * Loads the campaign's revocation worklist totals and opens the shared
     * Export Certification Items modal — same pattern as the task list
     * export; the ok handler runs the export for the selected campaign. Also
     * loads the campaign's uiConfig (its template column configuration), which
     * the list rows don't carry — the CSV columns follow it.
     *
     * Campaigns whose worklist can hold several item types (identity and
     * agentAccess mix account grants, entitlement grants and role
     * memberships) get one totals probe per candidate type; the per-type
     * counts feed the modal's item-type step (each type downloads as its own
     * file with its own columns). Single-type campaigns skip that step.
     * @param {Object} item - the campaign row.
     */
    async openExportRevokesModal(item) {
      try {
        // the row template renders campaignName || name; the filename must match
        this.selectedRevokesCampaign = { id: item.id, name: item.campaignName || item.name, certificationType: item.certificationType };
        const candidateTypes = getRevokesItemTypesForCampaign(item.certificationType);
        const [totals, campaignInfo] = await Promise.all([
          getCertificationTasksListByCampaign(
            { pageSize: 1, pageNumber: 0, fields: 'id' },
            item.id,
            { targetFilter: buildRevokesExportTargetFilter(null) },
          ),
          getCampaignDetails(item.id),
        ]);
        this.revokesTotals = {
          currentPage: totals?.data?.resultCount || 0,
          all: totals?.data?.totalCount || 0,
        };
        this.selectedRevokesCampaign.uiConfig = campaignInfo?.uiConfig || {};
        if (candidateTypes.length > 1) {
          const probes = await Promise.all(candidateTypes.map((itemType) => Promise.resolve(
            getCertificationTasksListByCampaign(
              { pageSize: 1, pageNumber: 0, fields: 'id' },
              item.id,
              { targetFilter: buildRevokesExportTargetFilter(itemType) },
            ),
          ).then(({ data }) => ({ itemType, count: data?.totalCount ?? 0 })).catch(() => ({ itemType, count: 0 }))));
          const options = probes.filter(({ count }) => count > 0).map(({ itemType, count }) => ({ value: itemType, count }));
          // More than one non-empty type → the modal offers the item-type
          // step; zero or one → no step, with the single type preset so the
          // columns/filter still follow it.
          this.revokesItemTypeOptions = options.length > 0 ? options : null;
        } else {
          this.revokesItemTypeOptions = null;
        }
        this.$bvModal.show('export-revocation-decisions-modal');
      } catch (error) {
        this.showErrorMessage(error, this.$t('governance.certificationDetails.exportRevocationDecisionsError'));
      }
    },
    /**
     * Same flow as the task list's exportItemsToFile — the modal's format
     * option drives the page size and output format. The rows option is
     * accepted for modal parity but ignored: the payload carries the static
     * revocation targetFilter (signed-off certifications, revoke decisions,
     * remediation not finished) and there is no pagination context behind
     * the totals probe, so "Current Page" has no meaning here.
     *
     * Each item type resolves to its own request and file: the item.type
     * clause rides the targetFilter and the CSV columns follow that type's
     * template column configuration loaded when the modal opened; see
     * buildRevokesExportMappers. The modal's "all types" choice (or no
     * choice on a mixed-type campaign) runs the export once per candidate
     * type, downloading one file per kind; empty kinds are skipped. Unknown
     * campaigns keep the whole-worklist union fallback (null), whose one
     * file covers the mixed worklist.
     * @param {Object} downloadOptions - { format, rows, itemType } from the modal.
     */
    async exportRevokesToFile(downloadOptions = {}) {
      const { format = 'csv', itemType = null } = downloadOptions;
      const campaign = this.selectedRevokesCampaign || {};
      const pageSize = format === 'pdf' ? 1000 : 10000;
      // 'all' resolves to the probed non-empty groups when the modal offered
      // them, so the fan-out matches the all-types card's promise even for
      // campaign types outside the known map
      const probedGroups = (this.revokesItemTypeOptions || []).map((option) => option.value);
      const exportTypes = resolveRevokesExportTypes(itemType, campaign.certificationType, probedGroups);
      this.isRevokesExporting = true;
      try {
        // one request + file per item type, chained so the downloads land in
        // the candidate order
        const downloadedCount = await exportTypes.reduce(
          (chain, resolvedType) => chain.then(async (count) => {
            const queryParams = {
              pageSize,
              pageNumber: 0,
              fields: buildRevokesExportFields(resolvedType).join(','),
            };
            const payload = { targetFilter: buildRevokesExportTargetFilter(resolvedType) };
            const { data } = await getCertificationTasksListByCampaign(queryParams, campaign.id, payload);
            const items = data?.result || [];
            // one empty slice in an all-types run is expected — skip it
            // rather than reporting the whole export empty
            if (items.length === 0) return count;
            if ((data?.totalCount ?? 0) > items.length) {
              this.displayNotification('info', this.$t('governance.certificationDetails.exportRevocationDecisionsTruncated', { limit: items.length, total: data.totalCount }));
            }
            const typeLabel = resolvedType ? this.$t(`governance.certificationDetails.exportRevocationDecisionsTypes.${resolvedType}`) : '';
            const baseTitle = campaign.name || this.$t('governance.certificationDetails.exportRevocationDecisions');
            const exportTitle = typeLabel ? `${baseTitle} - ${typeLabel}` : baseTitle;
            // CSV columns follow the campaign's template column configuration
            // loaded when the modal opened — see buildRevokesExportMappers
            const mappers = buildRevokesExportMappers(resolvedType, campaign.uiConfig?.columnConfig, campaign.certificationType);
            const exportData = items.map((item) => Object.assign(...mappers.map((map) => map(item))));
            downloadAsType(exportData, format, `${exportTitle}.${format}`, exportTitle);
            return count + 1;
          }),
          Promise.resolve(0),
        );
        // a wholly empty worklist (no slice produced a file) reports empty —
        // the single-file shape matches the previous behavior
        if (downloadedCount === 0) {
          this.displayNotification('info', this.$t('governance.certificationDetails.exportRevocationDecisionsEmpty'));
        } else if (downloadedCount > 1) {
          this.displayNotification('success', this.$t('governance.certificationDetails.exportRevocationDecisionsAllTypesDone', { count: downloadedCount }));
        }
      } catch (error) {
        this.showErrorMessage(error, this.$t('governance.certificationDetails.exportRevocationDecisionsError'));
      } finally {
        this.isRevokesExporting = false;
      }
    },
    /**
     * IGA-1116: whether this caller may export the row's revokes worklist —
     * governance admins, or the campaign's owner. Both sides are reduced to
     * the bare id (TaskList does the same before comparing actor ids) since
     * user references may be `managed/user/<uuid>` paths or bare uuids.
     * Gated to signed-off campaigns: the filter selects items whose
     * certification is signed-off, which only exists after the campaign
     * itself is signed-off — anything earlier is a guaranteed-empty request.
     * @param {Object} item - the campaign row.
     */
    canExportRevokes(item) {
      if (!REVOKES_EXPORTABLE_CAMPAIGN_STATUSES.includes(item?.status)) return false;
      const ownerId = item?.ownerInfo?.id?.replace?.(/^managed\/user\//, '') || item?.ownerInfo?.id;
      const userId = this.currentUserId?.replace?.(/^managed\/user\//, '') || this.currentUserId;
      return this.isGovAdmin || (userId && ownerId === userId);
    },
    isActiveLikeItem(item) {
      return ACTIVE_LIKE_STATUSES.includes(item.status);
    },
    isClosedLikeItem(item) {
      return CLOSED_LIKE_STATUSES.includes(item.status);
    },
    isStagedItem(item) {
      return item.status === CampaignStates.STAGING;
    },
    navigateToEdit(item) {
      if (item.status === CampaignStates.CREATING) {
        this.creatingCampaign = item;
        this.$root.$emit('bv::show::modal', 'campaign-details-modal');
        return;
      }
      this.$router.push({
        name: 'CampaignDetails',
        params: {
          campaignId: item.id,
          tab: 'details',
        },
      });
    },
    updateCampaignDeadline(newDeadline) {
      this.isRequestLoading = true;
      updateCertificationDeadline(this.selectedCertId, newDeadline).then(() => {
        this.displayNotification('success', this.$t('governance.certificationDetails.deadlineSuccessfullyUpdatedMessage'));
      }).catch((error) => {
        this.showErrorMessage(error, this.$t('governance.certificationDetails.errors.errorUpdatingDeadlineDefault'));
      }).finally(() => {
        this.isRequestLoading = false;
        this.closeModal('UpdateDeadlineModal');
      });
    },
    progressPercentage(progress = 0) {
      const actualProgress = progress * 100;
      return actualProgress >= 50
        ? Math.floor(actualProgress)
        : Math.ceil(actualProgress);
    },
    openDownloadModal() {
      this.$bvModal.show('campaigns-download-items-modal');
    },
    // shared by export "all rows": normalizes either API response shape without
    // touching tableLoading (which getItems mutates for the table itself)
    mapExportResults(data) {
      let rawResult = data?.results?.length > -1 ? data.results : (data?.result || []);
      if (rawResult[0]?._source) rawResult = rawResult.map((r) => ({ ...r._source }));
      rawResult.forEach((r) => {
        if (r.campaignId) r.id = r.campaignId;
        if (r.campaignName) r.name = r.campaignName;
      });
      return rawResult;
    },
    async exportItemsToFile(downloadOptions) {
      const { format, rows } = downloadOptions;
      let items = this.displayList;
      try {
        this.isExporting = true;
        if (rows === 'all') {
          const pageSize = format === 'pdf' ? 1000 : 10000;
          const sortByColumn = this.getSortBy();
          const params = {
            sortBy: sortByColumn,
            pageSize,
          };
          if (this.usingNewListApi) {
            params.sortDir = this.sortDesc ? 'desc' : 'asc';
            if (sortByColumn === 'startDate' || sortByColumn === 'deadline') params.sortType = 'date';
            const queryFilter = this.buildQueryFilter();
            if (queryFilter) params._queryFilter = queryFilter;
            const { data } = await getCertificationList(params);
            items = this.mapExportResults(data);
          } else {
            params.sortDesc = this.sortDesc;
            params.status = this.statusSort.param;
            params.queryString = this.searchQuery;
            const { data } = await getAdminCertificationItems(params);
            items = this.mapExportResults(data);
          }
        }
        const exportData = items.map((item) => ({
          [this.$t('common.name')]: item.name || '',
          [this.$t('common.type')]: startCase(item.certificationType) || '',
          [this.$t('common.startDate')]: item.startDate || '',
          [this.$t('common.deadline')]: item.deadline || '',
          [this.$t('common.status')]: item.status ? this.statuses.get(item.status)?.text || item.status : '',
          [this.$t('common.progress')]: `${this.progressPercentage(item.progress)}%`,
        }));
        const fileName = this.$t('governance.certification.campaigns');
        downloadAsType(exportData, format, `${fileName}.${format}`, fileName);
      } catch (error) {
        this.showErrorMessage(error, this.$t('governance.certificationTask.errors.exportError'));
      } finally {
        this.isExporting = false;
      }
    },
  },
};
</script>
<style lang="scss" scoped>
:deep(#dropdown-status) {
  button {
    color: $black;
    padding-left: 0;
    padding-right: 0;
  }
}
.fr-filters-nav {
  h3 {
    font-size: 0.875rem;
  }
}
</style>
