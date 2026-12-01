<!-- Copyright (c) 2025-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BContainer
    fluid
    :class="{ 'px-0': isEmbedded }">
    <div :class="{ 'mt-5': !isEmbedded }">
      <FrHeader
        v-if="!isEmbedded"
        :title="i18n.global.t('common.accounts')"
        :subtitle="i18n.global.t('governance.accounts.subtitle')" />
      <div>
        <div :class="{ 'my-5': !isEmbedded }">
          <BCard
            no-body
            :class="{ 'card-tabs-vertical': !accountType, 'border-0': isEmbedded }">
            <BTabs
              ref="accountTabs"
              v-if="selectedTab !== null"
              v-model="selectedTab"
              @activate-tab="tabActivated"
              :nav-wrapper-class="accountType ? 'd-none' : 'd-none d-md-block account-tabs'"
              content-class="overflow-hidden position-inherit"
              pills
              vertical>
              <BTab
                v-for="(tab, index) in tabItems"
                class="nav-item"
                :key="`${tab.resourceName}_${index}`"
                :title="tab.displayName">
                <template #title>
                  <div class="d-flex justify-content-between">
                    <span class="text-truncate mr-2">
                      {{ tab.displayName }}
                    </span>
                    <span class="badge badge-light badge-pill align-self-center">
                      {{ i18n.global.n(counts[tab.key] || 0) }}
                    </span>
                  </div>
                </template>
                <template v-if="selectedTab === index">
                  <BCardHeader class="p-0">
                    <div
                      v-if="isAdmin"
                      class="w-100">
                      <BButton
                        class="ml-3 mr-3 mt-2"
                        variant="primary"
                        @click="showNewAccountModal">
                        <FrIcon
                          icon-class="mr-2"
                          name="add">
                          {{ $t('governance.accounts.newAccount.button') }}
                        </FrIcon>
                      </BButton>
                    </div>
                    <BButtonToolbar
                      class="btn-toolbar d-flex flex-row justify-content-between p-3 border-bottom-0 app-toolbar">
                      <div
                        v-if="!applicationIds"
                        class="w-50">
                        <FrApplicationSearch
                          @search:applications="searchApplications"
                          @update:applications="updateApplications"
                          :applications="selectedApplications"
                          :application-search-results="applicationSearchResults" />
                      </div>
                      <FrSearchInput
                        v-model="searchQuery"
                        :placeholder="i18n.global.t('common.search')"
                        @clear="clear"
                        @search="search(1)" />
                    </BButtonToolbar>
                  </BCardHeader>
                  <template v-if="tableLoading">
                    <FrSpinner class="py-5" />
                  </template>
                  <BTable
                    v-else-if="accounts.length"
                    class="mb-0"
                    v-resizable-table="{ persistKey: 'accounts' }"
                    responsive
                    hover
                    tbody-tr-class="cursor-pointer"
                    :fields="fields"
                    :items="accounts"
                    @row-clicked="navigateToEdit($event.id)"
                    no-local-sorting
                    no-sort-reset
                    :sort-desc="sortDesc"
                    :sort-by="sortBy"
                    @sort-changed="sortingChanged">
                    <template #cell(application)="{ item }">
                      <BMedia
                        class="align-items-center"
                        no-body>
                        <div class="size-36 fr-app-logo-bg d-flex align-items-center justify-content-center mr-3 flex-shrink-0">
                          <img
                            class="size-28"
                            :alt="item.application.name"
                            :src="item.application.icon"
                            :onerror="onImageError">
                        </div>
                        <BMediaBody class="align-self-center">
                          <div class="m-0 h5">
                            {{ item.application.name }}
                          </div>
                          <small class="text-muted">
                            {{ item.application.templateName }}
                          </small>
                        </BMediaBody>
                      </BMedia>
                    </template>
                    <template #cell(user)="{ item }">
                      <div>
                        <BMedia
                          v-if="item.user"
                          class="align-items-center"
                          no-body>
                          <BImg
                            class="mr-3 rounded-circle size-28"
                            :alt="item.user.fullName"
                            :src="safeImageSrc(item.user.profileImage, require('@forgerock/platform-shared/src/assets/images/avatar.png'))" />
                          <BMediaBody class="owner-name text-truncate">
                            <div class="mb-0 h5">
                              {{ item.user.fullName }}
                            </div>
                            <div class="text-secondary m-0">
                              {{ item.user.userName }}
                            </div>
                          </BMediaBody>
                        </BMedia>
                        <div v-else>
                          {{ blankValueIndicator }}
                        </div>
                      </div>
                    </template>
                    <template #cell(type)="{ item }">
                      <BBadge
                        class="w-100px"
                        :variant="getAccountTypeVariant(item.type)">
                        {{ item.type }}
                      </BBadge>
                    </template>
                    <template #cell(accountSubType)="{ item }">
                      <div
                        class="w-100px d-flex">
                        <FrIcon
                          :icon-class="`size-28 rounded-circle d-flex align-items-center justify-content-center mr-3 color-dark${getIcon(item, 'iconColor')} bg-light${getIcon(item, 'iconColor')} mt-n25`"
                          :name="getIcon(item, 'icon')" />
                        {{ getAccountSubType(item) }}
                      </div>
                    </template>
                    <template #cell(riskScore)="{ item }">
                      <FrRiskScoreBadge
                        :risk-score="item.riskScore"
                        entity="account"
                        @open-modal="riskModalItem = item" />
                    </template>
                    <template #cell(actions)="{ item }">
                      <FrActionsCell
                        :divider="false"
                        :delete-option="isAdmin"
                        :edit-option="false"
                        @delete-clicked="showDeleteConfirmModal(item)">
                        <template #custom-top-actions>
                          <BDropdownItem @click="navigateToEdit(item.id)">
                            <template>
                              <FrIcon
                                icon-class="mr-2"
                                name="list_alt">
                                {{ i18n.global.t('common.viewDetails') }}
                              </FrIcon>
                            </template>
                          </BDropdownItem>
                          <BDropdownItem
                            v-if="isAdmin"
                            @click="showEditAccountModal(item)">
                            <FrIcon
                              icon-class="mr-2"
                              name="edit">
                              {{ i18n.global.t('common.edit') }}
                            </FrIcon>
                          </BDropdownItem>
                        </template>
                        <template #custom-bottom-actions>
                          <BDropdownItem
                            v-if="isAdmin && !item.user && !isMachineAccount(item)"
                            @click="showAssignOwnerModal(item)">
                            <FrIcon
                              icon-class="mr-2"
                              name="person_add">
                              {{ i18n.global.t('governance.accounts.assignOwner.action') }}
                            </FrIcon>
                          </BDropdownItem>
                          <BDropdownItem
                            v-if="isAdmin && item.user && !isMachineAccount(item)"
                            @click="showUpdateOwnerModal(item)">
                            <FrIcon
                              icon-class="mr-2"
                              name="swap_horiz">
                              {{ i18n.global.t('governance.accounts.updateOwner.action') }}
                            </FrIcon>
                          </BDropdownItem>
                          <BDropdownItem
                            v-if="isAdmin && item.user && !isMachineAccount(item)"
                            @click="showRemoveOwnerConfirmModal(item)">
                            <FrIcon
                              icon-class="mr-2"
                              name="person_remove">
                              {{ i18n.global.t('governance.accounts.removeOwner.action') }}
                            </FrIcon>
                          </BDropdownItem>
                          <BDropdownItem
                            v-if="item.item?.decision?.accessRequest?.grantEndDate"
                            @click="showExtendRequestModal(item)">
                            <FrIcon
                              icon-class="mr-2"
                              name="edit">
                              {{ $t('governance.accessRequest.requestTypes.extendEndDate') }}
                            </FrIcon>
                          </BDropdownItem>
                        </template>
                      </FrActionsCell>
                    </template>
                  </BTable>
                  <FrNoData
                    v-else
                    :card="false"
                    class="mb-4"
                    icon="inbox"
                    :subtitle="i18n.global.t('common.noResultsFound')" />
                  <FrPagination
                    v-if="totalPagedResults > entriesPerPage"
                    :value="currentPage"
                    :per-page="entriesPerPage"
                    :total-rows="totalPagedResults"
                    @input="search($event)"
                    @on-page-size-change="pageSizeChange" />
                </template>
              </BTab>
            </BTabs>
          </BCard>
        </div>
      </div>
    </div>
    <FrExtendRequestModal
      :current-item="itemToExtendRequest" />
    <FrAddAccountModal @account-saved="search" />
    <FrEditAccountModal
      :current-item="itemToEdit"
      @account-saved="search" />
    <FrAssignOwnerModal
      :current-item="itemToAssignOwner"
      @hidden="itemToAssignOwner = null"
      @owner-saved="search" />
    <FrAssignOwnerModal
      :current-item="itemToUpdateOwner"
      is-update
      @hidden="itemToUpdateOwner = null"
      @owner-saved="search" />
    <FrRemoveOwnerModal
      :current-item="itemToRemoveOwner"
      @hidden="itemToRemoveOwner = null"
      @owner-removed="search" />
    <FrDeleteModal
      id="deleteAccountModal"
      :is-deleting="isDeleting"
      :translated-item-type="$t('common.account')"
      @hidden="hideDeleteConfirmModal"
      @delete-item="deleteAccountItem" />
    <FrRequestSubmitSuccessModal
      modal-id="delete-account-success"
      :request-id="deleteRequestId"
      :success-text="$t('governance.accounts.deleteAccount.success')" />
    <EntitlementRiskScoreModal
      v-if="riskModalItem"
      :parsed-score="riskModalParsed"
      :display-name="riskModalItem.displayName || riskModalItem.descriptor?.idx?.['/account']?.displayName || blankValueIndicator"
      entity="account"
      :entity-descriptor="riskModalItem.application?.name || ''"
      @close="riskModalItem = null" />
  </BContainer>
</template>

<script setup>
import {
  BBadge,
  BButton,
  BButtonToolbar,
  BCard,
  BCardHeader,
  BContainer,
  BDropdownItem,
  BImg,
  BMedia,
  BMediaBody,
  BTab,
  BTabs,
  BTable,
} from 'bootstrap-vue';
import {
  computed,
  onMounted,
  ref,
  watch,
} from 'vue';
import { useRouter } from 'vue-router';
import { capitalize, find } from 'lodash';
import FrHeader from '@forgerock/platform-shared/src/components/PageHeader';
import FrNoData from '@forgerock/platform-shared/src/components/NoData';
import FrPagination from '@forgerock/platform-shared/src/components/Pagination';
import FrSearchInput from '@forgerock/platform-shared/src/components/SearchInput';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrApplicationSearch from '@forgerock/platform-shared/src/components/governance/ApplicationSearch/ApplicationSearch';
import FrActionsCell from '@forgerock/platform-shared/src/components/cells/ActionsCell';
import FrDeleteModal from '@forgerock/platform-shared/src/components/DeleteModal';
import FrRequestSubmitSuccessModal from '@forgerock/platform-shared/src/components/governance/LCM/RequestSubmitSuccessModal';
import { onImageError } from '@forgerock/platform-shared/src/utils/applicationImageResolver';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { getAccounts } from '@forgerock/platform-shared/src/api/governance/AccountApi';
import { submitCustomRequest } from '@forgerock/platform-shared/src/api/governance/AccessRequestApi';
import { showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import { getResource } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import { getApplicationLogo, loadAppTemplates } from '@forgerock/platform-shared/src/utils/appSharedUtils';
import FrExtendRequestModal from '@forgerock/platform-shared/src/components/governance/ExtendRequestModal/ExtendRequestModal';
import FrAddAccountModal from '@forgerock/platform-shared/src/components/governance/LCM/Accounts/Add/AddAccountModal';
import FrEditAccountModal from '@forgerock/platform-shared/src/components/governance/LCM/Accounts/Edit/EditAccountModal';
import FrRiskScoreBadge from '@forgerock/platform-shared/src/components/governance/RiskScore/RiskScoreBadge';
import EntitlementRiskScoreModal from '@forgerock/platform-shared/src/components/governance/RiskScore/EntitlementRiskScoreModal';
import { parseRiskScore } from '@forgerock/platform-shared/src/utils/governance/riskScore';
import FrAssignOwnerModal from '@forgerock/platform-shared/src/components/governance/LCM/Accounts/Assign/AssignOwnerModal';
import FrRemoveOwnerModal from '@forgerock/platform-shared/src/components/governance/LCM/Accounts/Remove/RemoveOwnerModal';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import { safeImageSrc } from '@forgerock/platform-shared/src/utils/safeImageSrc';
import accountConstants from './utils/accountConstants';
import { getAccountTypeVariant, getAccountDisplayName } from './utils/accountUtility';
import i18n from '@/i18n';

const props = defineProps({
  isEmbedded: {
    type: Boolean,
    default: false,
  },
  applicationIds: {
    type: Array,
    default: null,
  },
  applicationName: {
    type: String,
    default: '',
  },
  // Side-tab key this view is hosted under when embedded, so detail views can
  // return the breadcrumb to the originating side tab
  objectTab: {
    type: String,
    default: '',
  },
  // Pre-selected account type filter — hides this view's own filter tabs and
  // renders only the table (used when the selection is hosted in the object
  // explorer's side nav)
  accountType: {
    type: String,
    default: '',
  },
  // Renders the risk score column and its sort
  showRiskScore: {
    type: Boolean,
    default: false,
  },
});

const router = useRouter();
const currentPage = ref(1);
const entriesPerPage = ref(10);
const totalPagedResults = ref(0);
const tableLoading = ref(true);
const accounts = ref([]);
const sortBy = ref('displayName');
const sortDesc = ref(false);
const searchQuery = ref('');
const previousQuery = ref('');
const selectedTab = ref(0);
const applicationSearchResults = ref([]);
const selectedApplications = ref([]);
const queryAll = ref(true);
const itemToExtendRequest = ref(null);
const itemToEdit = ref(null);
const itemToAssignOwner = ref(null);
const itemToUpdateOwner = ref(null);
const itemToRemoveOwner = ref(null);
const itemToDelete = ref(null);
const isDeleting = ref(false);
const deleteRequestId = ref('');
const userStore = useUserStore();
const isAdmin = computed(() => userStore.adminUser);
const riskModalItem = ref(null);
const { bvModal } = useBvModal();

const riskModalParsed = computed(() => (riskModalItem.value
  ? parseRiskScore(riskModalItem.value.riskScore)
  : null));

const fields = computed(() => {
  const tableFields = [
    {
      key: 'application',
      class: 'w-240px',
      label: i18n.global.t('common.application'),
      sortable: true,
    },
    {
      key: 'displayName',
      label: i18n.global.t('common.displayName'),
      sortable: true,
    },
    {
      key: 'type',
      class: 'w-160px',
      label: i18n.global.t('governance.accounts.type'),
      sortable: false,
    },
    {
      key: 'user',
      class: 'w-240px',
      label: i18n.global.t('governance.accounts.user'),
      sortable: false,
    },
    {
      key: 'accountSubType',
      class: 'w-240px',
      label: i18n.global.t('governance.accounts.accountSubType'),
      sortable: false,
    },
    {
      key: 'riskScore',
      label: i18n.global.t('governance.riskScore.riskScoreColumn'),
      sortable: true,
      class: 'w-140px fr-no-resize',
    },
    {
      key: 'actions',
      label: i18n.global.t('common.actions'),
      sortable: false,
      class: 'w-120px justify-content-end fr-no-resize sticky-right',
    },
  ];
  // Risk score column renders only when the host passes the config gate
  if (!props.showRiskScore) {
    return tableFields.filter((field) => field.key !== 'riskScore');
  }
  // Don't show type or user for machine tab
  if (selectedTab.value === 3) {
    return tableFields.filter((field) => field.key !== 'type' && field.key !== 'user');
  }
  // Don't show user for uncorrelated tab
  if (selectedTab.value === 2) {
    return tableFields.filter((field) => field.key !== 'user' && field.key !== 'accountSubType');
  }
  if (selectedTab.value === 1 || selectedTab.value === 0) {
    return tableFields.filter((field) => field.key !== 'accountSubType');
  }
  return tableFields;
});
const tabItems = [
  {
    displayName: i18n.global.t('governance.accounts.tabs.all'),
    key: 'all',
    queryFilter: '',
  },
  {
    displayName: i18n.global.t('governance.accounts.tabs.correlated'),
    key: 'correlated',
    queryFilter: 'user.id sw ""',
  },
  {
    displayName: i18n.global.t('governance.accounts.tabs.uncorrelated'),
    key: 'uncorrelated',
    queryFilter: `!(user.id co "") and !(glossary.idx./account.accountType eq "${accountConstants.ACCOUNT_TYPES.MACHINE}")`,
  },
  {
    displayName: i18n.global.t('governance.accounts.tabs.machine'),
    key: 'machine',
    queryFilter: `glossary.idx./account.accountType eq "${accountConstants.ACCOUNT_TYPES.MACHINE}"`,
  },
];
const counts = ref({
  all: 0,
  correlated: 0,
  uncorrelated: 0,
  machine: 0,
});

// When the account type is hosted in the object explorer's side nav, the internal
// filter tabs are hidden: seed the selection from the prop before the first search
if (props.accountType) {
  const typeIndex = tabItems.findIndex((tab) => tab.key === props.accountType);
  if (typeIndex > -1) selectedTab.value = typeIndex;
}

/**
 * Get sort field to send to query
 * @param sortByVal string The field to sort by
 */
function getSortParam(sortByVal) {
  switch (sortByVal.value) {
    case 'application':
      return 'application.name';
    case 'displayName':
      return 'descriptor.idx./account.displayName';
    case 'user':
      return 'user.userName';
    case 'riskScore':
      return 'riskScore.score';
    default:
      return sortBy.value;
  }
}

/**
 * Builds the query filter for accounts based on the current search query, selected applications, and the active tab
 * @param tab integer The tab key index to get the query filter for
 */
function getQueryFilterForAccounts(tab) {
  const searchQueryFilter = searchQuery.value
    ? `(user.userName co '${searchQuery.value}' or descriptor.idx./account.displayName co '${searchQuery.value}')`
    : '';
  const activeApplicationIds = props.applicationIds ?? selectedApplications.value;
  const selectedApplicationQueryFilter = activeApplicationIds.length > 0
    ? `(${activeApplicationIds.map((app) => `application.id eq '${app}'`).join(' or ')})`
    : '';

  const tabQueryFilter = tabItems[tab]?.queryFilter || '';

  const nonAgentFilter = `!(glossary.idx./account.accountType eq "${accountConstants.ACCOUNT_TYPES.AGENT}")`;

  const filters = [searchQueryFilter, selectedApplicationQueryFilter, tabQueryFilter, nonAgentFilter].filter(Boolean);
  return filters.length > 0 ? filters.join(' and ') : 'true';
}

/**
 * Sets the total counts on the local property
 * @param results Array The results from the API calls
 */
function setCounts(results) {
  const newCounts = {};
  for (let i = 0; i < tabItems.length; i += 1) {
    const tab = tabItems[i];
    if (queryAll.value || i === selectedTab.value) {
      newCounts[tab.key] = results[i]?.data?.totalCount || 0;
    } else {
      newCounts[tab.key] = counts.value[tab.key] || 0;
    }
  }
  counts.value = newCounts;
}

/**
 * Search accounts
 * @param page number|null The page number to search for, if null current page is used
 */
async function search(page = null) {
  if (page) currentPage.value = page;

  tableLoading.value = true;
  const searchParameters = {
    pagedResultsOffset: (currentPage.value - 1) * entriesPerPage.value,
    pageSize: entriesPerPage.value,
    sortKeys: getSortParam(sortBy),
    sortDir: sortDesc.value ? 'desc' : 'asc',
    queryFilter: getQueryFilterForAccounts(selectedTab.value),
  };
  // riskScore.score is a number; without the int hint the backend sorts it as a string
  if (getSortParam(sortBy) === 'riskScore.score') {
    searchParameters.sortType = 'int';
  }

  // When the account type is hosted externally (object explorer side nav), the
  // internal filter tabs are hidden and their counts are never rendered — skip
  // querying them so re-filtering doesn't fire ~4x redundant requests
  const collectCounts = !props.accountType;

  if (collectCounts && previousQuery.value !== searchQuery.value) {
    // When search term changes, query all tabs to update counts
    queryAll.value = true;
    previousQuery.value = searchQuery.value;
  }

  try {
    const accountPromises = tabItems.map((tab, index) => {
      if (index === selectedTab.value) {
        return getAccounts(searchParameters);
      }
      if (collectCounts && queryAll.value) {
        return getAccounts({
          pageSize: 0,
          queryFilter: getQueryFilterForAccounts(index),
        });
      }
      return null;
    });
    const accountResults = await Promise.all(accountPromises);
    const { data } = accountResults[selectedTab.value];
    const processedData = data?.result.map((item) => {
      const processedItem = {
        ...item,
      };
      const applicationIcon = item?.application?.icon || getApplicationLogo(item.application);
      if (applicationIcon) processedItem.application.icon = applicationIcon;
      if (processedItem.user) {
        const fullName = i18n.global.t('common.userFullName', {
          givenName: processedItem.user.givenName,
          sn: processedItem.user.sn,
        }).trim();
        if (fullName) processedItem.user.fullName = fullName;
      }
      processedItem.displayName = getAccountDisplayName(processedItem);
      processedItem.type = capitalize(processedItem?.glossary?.idx?.['/account']?.accountType || accountConstants.ACCOUNT_TYPES.DEFAULT);
      return processedItem;
    });
    totalPagedResults.value = data.totalCount;
    accounts.value = processedData;
    setCounts(accountResults);
    queryAll.value = false;
  } catch (error) {
    showErrorMessage(error, error?.response?.data?.message || i18n.global.t('governance.accounts.failedToLoad'));
    totalPagedResults.value = 0;
    accounts.value = [];
    queryAll.value = true;
  } finally {
    tableLoading.value = false;
  }
}

/**
 * Handles sort changes
 * @param ctx object The sorting context from the table
 */
function sortingChanged(ctx) {
  const sortableFields = fields.value.filter((field) => field.sortable).map((field) => field.key);
  if (sortableFields.indexOf(ctx.sortBy) === -1) {
    // Ignore sort changes on non-sortable fields causing search issues
    return;
  }
  sortBy.value = ctx.sortBy;
  sortDesc.value = ctx.sortDesc;
  currentPage.value = 1;
  search();
}

// Mirror external selections of the hosted account type (object explorer side
// nav) — declared after search because it calls it on re-filter
watch(() => props.accountType, (type) => {
  if (!type) return;
  const index = tabItems.findIndex((tab) => tab.key === type);
  if (index > -1 && index !== selectedTab.value) {
    selectedTab.value = index;
    search(1);
  }
});

/**
 * Query params identifying the embedding application, so the details view can
 * return the breadcrumb to this application's Objects tab. Null when standalone.
 * @returns {Object|null} The origin query params, or null when not application-scoped
 */
function getOriginQuery() {
  if (!props.applicationIds?.length) return null;
  return {
    originAppId: props.applicationIds[0],
    originAppName: props.applicationName,
    ...(props.objectTab ? { originObjectTab: props.objectTab } : {}),
  };
}

/**
 * Navigate to the given account by id
 * @param accountId string The account ID to navigate to
 */
function navigateToEdit(accountId) {
  router.push({
    name: 'AccountsDetails',
    params: {
      accountId,
      tab: 'details',
    },
    ...(props.applicationIds?.length ? { query: getOriginQuery() } : {}),
  });
}

/**
  * Shows modal to extend Grant's end date
  * @param {item} current access item of the table that is being extended
  */
function showExtendRequestModal(item) {
  itemToExtendRequest.value = item;
  bvModal.value.show('ExtendRequestModal');
}

/**
 * Shows the modal for creating a new account.
 */
function showNewAccountModal() {
  bvModal.value.show('newAccountModal');
}

/**
 * Shows the modal for editing an account's properties.
 * @param {Object} item Account object to edit
 */
function showEditAccountModal(item) {
  itemToEdit.value = item;
  bvModal.value.show('editAccountModal');
}

/**
 * Shows the modal for assigning an owner to an account.
 * @param {Object} item Account object to assign an owner to
 */
function showAssignOwnerModal(item) {
  itemToAssignOwner.value = item;
  bvModal.value.show('assignOwnerModal');
}

/**
 * Shows the modal for updating (replacing) an account's owner.
 * @param {Object} item Account object to update the owner of
 */
function showUpdateOwnerModal(item) {
  itemToUpdateOwner.value = item;
  bvModal.value.show('updateOwnerModal');
}

/**
 * Shows the confirmation modal for removing an account's owner.
 * @param {Object} item Account object to remove the owner from
 */
function showRemoveOwnerConfirmModal(item) {
  itemToRemoveOwner.value = item;
  bvModal.value.show('removeOwnerModal');
}

/**
 * Shows the confirmation modal for deleting an account.
 * @param {Object} item Account object to delete
 */
function showDeleteConfirmModal(item) {
  itemToDelete.value = item;
  bvModal.value.show('deleteAccountModal');
}

/**
 * Hides the confirmation modal for deleting an account.
 */
function hideDeleteConfirmModal() {
  itemToDelete.value = null;
  bvModal.value.hide('deleteAccountModal');
}

/**
 * Deletes the selected account by submitting a custom governance request.
 */
async function deleteAccountItem() {
  isDeleting.value = true;
  try {
    const { data } = await submitCustomRequest('deleteAccount', {
      // admin context marks the request for auto-approval by the backend workflow
      ...(isAdmin.value ? { common: { context: { type: 'admin' } } } : {}),
      account: {
        accountId: itemToDelete.value.keys.accountId,
        applicationId: itemToDelete.value.application?.id,
      },
    });
    deleteRequestId.value = data.id;
    await search();
    hideDeleteConfirmModal();
    bvModal.value.show('delete-account-success');
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.request.requestError'));
    hideDeleteConfirmModal();
  } finally {
    isDeleting.value = false;
  }
}

/**
 * Whether the account is a machine account. Machine accounts are custodian-managed
 * and have no owner concept, so owner actions must not be offered on their rows.
 * @param {Object} item Account object
 * @returns {Boolean} True when the account's glossary type is machine
 */
function isMachineAccount(item) {
  return item?.glossary?.idx?.['/account']?.accountType === accountConstants.ACCOUNT_TYPES.MACHINE;
}

/**
 * Navigate to the given account by id
 * @param item Account Object
 */
function getAccountSubType(item) {
  if (!item.glossary.idx['/account'].accountSubtype) {
    return blankValueIndicator;
  }
  return find(accountConstants.ACCOUNT_SUBTYPES, { value: item.glossary.idx['/account'].accountSubtype })?.text;
}

/**
 * Handle getting icon
 * @param item Account object
 * @param type Type of icon data being retrieved
 */
function getIcon(item, type) {
  if (type === 'iconColor') return find(accountConstants.ACCOUNT_SUBTYPES, { value: item.glossary.idx['/account'].accountSubtype })?.iconColor;
  return find(accountConstants.ACCOUNT_SUBTYPES, { value: item.glossary.idx['/account'].accountSubtype })?.icon;
}

/**
 * Clear search query and reset pagination
 */
function clear() {
  searchQuery.value = '';
  currentPage.value = 1;
  search();
}

/**
 * Handle page size changes
 * @param pageSize number The number of entries per page
 */
function pageSizeChange(pageSize) {
  entriesPerPage.value = pageSize;
  search();
}

function tabActivated(newTab) {
  if (newTab !== selectedTab.value) {
    selectedTab.value = newTab;
    search(1);
  }
}

/**
 * Search the IGA commons for applications for the entitlement application filter field
 * @param {String} queryString query string to search applications
 */
async function updateApplications(applications) {
  try {
    selectedApplications.value = applications;
    queryAll.value = true;
    search(1);
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.accounts.errors.errorSearchingAccounts'));
  }
}

/**
 * Search the IGA commons for applications for the entitlement application filter field
 * @param {String} queryString query string to search applications
 */
async function searchApplications(queryString) {
  try {
    const { data } = await getResource('application', { queryString, authoritative: false });
    applicationSearchResults.value = data?.result || [];
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.resource.errors.errorSearchingApplications'));
  }
}

onMounted(async () => {
  await loadAppTemplates();
  search();
});

</script>
<style lang="scss" scoped>
.app-toolbar {
  .fr-search-input-holder {
    width: 30%;
  }
}

:deep(.account-tabs) {
  li {
    a {
      &.active {
        .badge {
          background-color: $blue;
          color: white;
        }
      }
    }
  }
}
</style>
