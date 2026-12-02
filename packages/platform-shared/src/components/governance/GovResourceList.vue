<!-- Copyright (c) 2025-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BCard
    no-body
    :class="{ 'border-0': isEmbedded }">
    <BCardHeader class="p-0 border-bottom-0 flex-column flex-lg-row">
      <BButtonToolbar>
        <div class="mb-lg-0 mr-lg-1 ">
          <BButton
            v-if="showAddButton"
            variant="primary"
            @click="$emit('add-clicked')">
            <FrIcon
              icon-class="mr-2"
              name="add">
              {{ $t('common.newObject', { object: resourceName}) }}
            </FrIcon>
          </BButton>
        </div>
        <FrSearchInput
          v-if="queryThreshold > 0"
          :placeholder="$t('common.search')"
          :describedby-id="searchHelpTextId"
          @clear="search('')"
          v-model="searchValue"
          @search="search(searchValue)"
          @input="filterChange"
          @search-input-focus="setHelpTextFromSearchLength"
          @search-input-blur="removeHelpText"
          class="ml-auto w-50"
          :class="{'fr-search-focus': hasFocus, 'flex-grow-1': false}">
          <template #append>
            <BInputGroupText>
              <!-- aria-describedby target for the search input. Always rendered (populated
                whenever the value is below the query threshold) and plain text inside <small>
                — no nested <div>, which is invalid HTML and breaks accname resolution. -->
              <small
                :id="searchHelpTextId"
                class="form-text text-muted text-break d-none d-md-block"
                :class="{ 'text-danger': submitBeforeLengthValid, shake: submitBeforeLengthValid}">
                {{ searchHelpText }}
              </small>
              <!-- Separate live region so focus-driven text isn't announced twice: the hint
                above is already read on focus via aria-describedby. -->
              <span
                class="sr-only"
                aria-live="polite">
                {{ searchStateAnnouncement }}
              </span>
            </BInputGroupText>
          </template>
        </FrSearchInput>
        <FrSearchInput
          v-else
          class="ml-auto"
          v-model="searchValue"
          @clear="search('')"
          @search="search(searchValue)" />
        <slot name="toolbar-right" />
      </BButtonToolbar>
    </BCardHeader>
    <slot name="toolbar-expanded" />
    <!-- count collapses 0 to null: BTable's show-empty already renders and announces the no-results state (role="alert"),
      so the announcer only covers the result-count announcement, without duplicating it -->
    <FrSearchResultsAnnouncer
      :count="activeQuery ? totalRows : null"
      :resource="resourceName" />
    <BTable
      v-resizable-table="{ persistKey: `governance-resource-list-${listName}` }"
      class="mb-0"
      hover
      responsive
      show-empty
      tbody-tr-class="cursor-pointer tr-gov-resource-list"
      :busy="isLoading"
      :empty-text="$t('common.noObjectFound', { object: pluralizeAnyString(resource) })"
      :fields="columns"
      :items="items"
      @row-clicked="$emit('row-clicked', $event)"
      @sort-changed="handleSort($event)">
      <template #table-busy>
        <div class="text-center text-danger p-3">
          <FrSpinner />
        </div>
      </template>
      <template
        v-for="(key, slotName) in $slots"
        #[slotName]="slotData">
        <slot
          :name="slotName"
          v-bind="slotData" />
      </template>
      <template #cell(actions)="{ item }">
        <FrActionsCell
          wrapper-class="pr-2"
          :delete-option="false"
          :divider="false"
          edit-option
          @edit-clicked="$emit('row-clicked', item)"
          @delete-clicked="$emit('delete-clicked', item)">
          <template #custom-bottom-actions>
            <BDropdownItem
              v-if="item.canDelete"
              @click="$emit('delete-clicked', item)">
              <FrIcon
                icon-class="mr-2"
                name="delete">
                {{ $t('common.delete') }}
              </FrIcon>
            </BDropdownitem>
          </template>
        </FrActionsCell>
      </template>
    </BTable>
    <FrPagination
      :value="currentPage"
      :per-page="currentPageSize"
      :total-rows="totalRows"
      :last-page="lastPage"
      :dataset-size="datasetSize"
      @input="pageChange($event)"
      @on-page-size-change="pageSizeChange($event)" />
  </BCard>
</template>

<script setup>
/**
 * This component is used to display a list of resources used for governance LCM.
 */
import {
  BButton,
  BButtonToolbar,
  BCard,
  BCardHeader,
  BDropdownItem,
  BTable,
  BInputGroupText,
} from 'bootstrap-vue';
import {
  computed,
  ref,
  watch,
} from 'vue';
import { pluralizeAnyString } from '@forgerock/platform-shared/src/utils/PluralizeUtils';
import { showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import { getPermissionsForUsers } from '@forgerock/platform-shared/src/api/governance/PermissionsApi';
import { v4 as uuid } from 'uuid';
import FrActionsCell from '@forgerock/platform-shared/src/components/cells/ActionsCell';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrPagination from '@forgerock/platform-shared/src/components/Pagination';
import FrSearchInput from '@forgerock/platform-shared/src/components/SearchInput';
import FrSearchResultsAnnouncer from '@forgerock/platform-shared/src/components/SearchResultsAnnouncer';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import { DatasetSize } from '@forgerock/platform-shared/src/components/Pagination/types';
import { generateSearchQuery } from '@forgerock/platform-shared/src/utils/queryFilterUtils';
import i18n from '@/i18n';

defineEmits(['add-clicked', 'delete-clicked', 'row-clicked']);

const props = defineProps({
  columns: {
    type: Array,
    required: true,
  },
  queryFields: {
    type: Array,
    default: () => [],
  },
  resource: {
    type: String,
    required: true,
  },
  resourceFunction: {
    type: Function,
    required: true,
  },
  // When true, the user list is served by the IGA governance/user endpoint
  // (risk-score enriched) instead of the IDM managed-resource query — the
  // response reports totalCount and has no pagedResultsCookie
  useIgaUsers: {
    type: Boolean,
    default: false,
  },
  listName: {
    type: String,
    default: '',
  },
  customFilter: {
    type: String,
    default: null,
  },
  additionalQueryParams: {
    type: String,
    default: '',
  },
  showAddButton: {
    type: Boolean,
    default: true,
  },
  showErrors: {
    type: Boolean,
    default: true,
  },
  queryThreshold: {
    type: Number,
    default: 0,
  },
  datasetSize: {
    type: String,
    default: DatasetSize.LARGE,
  },
  // When set, renders without the card border (hosted inside another card/tabs layout)
  isEmbedded: {
    type: Boolean,
    default: false,
  },
});

const isLoading = ref(false);
const items = ref([]);
const currentPage = ref(1);
const currentPageSize = ref(10);
const searchValue = ref('');
const totalRows = ref(0);
const sortBy = ref('');
const sortDesc = ref(null);
const lastPage = ref(null);
const searchHelpText = ref('');
// Unique per component instance
const searchHelpTextId = ref(`fr-search-help-${uuid()}`);

// sr-only live region text announcing search-state changes while typing — never on
// focus/blur, since the hint above is already read on focus (would announce twice).
const searchStateAnnouncement = ref('');
const hasFocus = ref(false);
const submitBeforeLengthValid = ref(false);
// True once the user commits a search or clears one; keyed on the action rather than the
// query text so a cleared search still announces its refreshed result count
const searchInitiated = ref(false);
// Gates the results announcer off the committed search; reset at the start of
// every load so a new search re-announces even with an unchanged result count
const activeQuery = ref(false);

const resourceName = computed(() => {
  switch (props.resource) {
    case 'user':
      return i18n.global.t('common.user.user');
    case 'role':
      return i18n.global.t('common.role');
    case 'organization':
      return i18n.global.t('common.organization');
    case 'entitlement':
      return i18n.global.t('common.entitlement');
    default:
      return props.resource;
  }
});

const resourcePath = computed(() => {
  switch (props.resource) {
    case 'user':
      return 'alpha_user';
    case 'role':
      return 'alpha_role';
    case 'organization':
      return 'alpha_organization';
    default:
      return props.resource;
  }
});

const totalResultsPath = computed(() => {
  switch (props.resource) {
    case 'user':
      // The IGA user list (getUsers) reports totalCount like entitlements;
      // the IDM managed-resource list uses totalPagedResults
      return props.useIgaUsers ? 'totalCount' : 'totalPagedResults';
    case 'role':
    case 'organization':
      return 'totalPagedResults';
    case 'entitlement':
    case 'resource':
      return 'totalCount';
    default:
      return '';
  }
});

/**
 * Retrieves the query fields based on the provided resource type.
 *
 * @param {string} resourceType - The type of resource for which to get the query fields.
 * @returns {Array} An array of query fields corresponding to the specified resource type.
 */
function getQueryFields(resourceType) {
  if (props.queryFields.length > 0) {
    return props.queryFields;
  }

  switch (resourceType) {
    case 'user':
      return ['userName', 'givenName', 'sn', 'mail'];
    case 'role':
    case 'organization':
      return ['name', 'description'];
    case 'entitlement':
      return ['application', 'descriptor', 'entitlementOwner', 'item'];
    default:
      return [];
  }
}

/**
 * Generates query string fields based on the provided resource type.
 *
 * @param {string} resourceType - The type of resource for which to generate query string fields.
 * @returns {Array} An array containing the query string fields for the specified resource type.
 */
function getQueryStringFields(resourceType) {
  switch (resourceType) {
    case 'user':
    case 'organization':
      return getQueryFields(resourceType).map((field) => `/${field}`);
    case 'entitlement':
      return ['descriptor.idx./entitlement.displayName'];
    case 'resource':
      return ['resource.displayName'];
    case 'role':
      return ['role.name', 'role.description'];
    default:
      return ['*'];
  }
}

/**
 * Syncs the hint text with the current search value and focus state: the constraint hint
 * stays populated while the value is below the query threshold (so the aria-describedby
 * target always has content); the transient "Press Enter" hint only applies while focused.
 */
function updateSearchHelpText() {
  if (!props.queryThreshold) {
    searchHelpText.value = '';
  } else if (searchValue.value.length < props.queryThreshold) {
    searchHelpText.value = i18n.global.t('listResource.searchInProgressText', { queryThreshold: props.queryThreshold });
  } else if (hasFocus.value) {
    searchHelpText.value = i18n.global.t('listResource.searchActiveText');
  } else {
    // Unfocused and above threshold: nothing left to describe.
    searchHelpText.value = '';
  }

  if (searchValue.value.length === 0 || searchValue.value.length >= props.queryThreshold) {
    submitBeforeLengthValid.value = false;
  }
}

function setHelpTextFromSearchLength() {
  hasFocus.value = true;
  updateSearchHelpText();
}

function filterChange(filter) {
  const previousLength = searchValue.value.length;
  searchValue.value = filter;
  updateSearchHelpText();

  // Announce via the live region only on threshold crossings while typing; focus-driven
  // text comes from the visible hint instead.
  const wasBelow = previousLength < props.queryThreshold;
  const isBelow = searchValue.value.length < props.queryThreshold;
  if (wasBelow !== isBelow) {
    searchStateAnnouncement.value = isBelow
      ? i18n.global.t('listResource.searchInProgressText', { queryThreshold: props.queryThreshold })
      : i18n.global.t('listResource.searchActiveText');
  }
}
function removeHelpText() {
  hasFocus.value = false;
  updateSearchHelpText();
  // Clear the live region so no stale announcement precedes the next focus.
  searchStateAnnouncement.value = '';
}

/**
 * Generates a query parameter string for a given resource type.
 *
 * @param {string} resourceType - The type of resource to query.
 * @param {string} queryString - The query string to include in the parameters.
 * @param {number} page - The page number for pagination.
 * @param {number} pageSize - The number of items per page for pagination.
 * @returns {string} The generated query parameter string.
 */
function queryParamFunction(resourceType, queryString, page, pageSize) {
  const queryParams = {};
  queryParams.fields = getQueryFields(resourceType).join(',');
  queryParams.pageSize = pageSize;
  queryParams.pagedResultsOffset = (page - 1) * pageSize;

  // handle query string and additional query params
  let queryFilter;
  if (queryString) {
    let tempQuery;
    if (resourceType === 'user') {
      tempQuery = generateSearchQuery(queryString, getQueryFields(resourceType).filter((item) => item !== 'accountStatus'));
    } else {
      tempQuery = getQueryStringFields(resourceType).map((field) => `${field} co "${queryString}"`).join(' or ');
    }
    queryFilter = props.additionalQueryParams
      ? [`(${tempQuery})`, `(${props.additionalQueryParams})`].join(' and ')
      : tempQuery;
  } else {
    queryFilter = props.additionalQueryParams
      ? props.additionalQueryParams
      : true;
  }

  // handle sorting
  if (sortBy.value) {
    queryParams.sortKeys = sortDesc.value
      ? `-${sortBy.value}`
      : sortBy.value;
    // numeric columns sort lexicographically without the backend's int hint
    if (sortBy.value === 'riskScore.score') {
      queryParams.sortType = 'int';
    }
  }
  queryParams.queryFilter = queryFilter;
  if (props.customFilter) {
    // Allows the parent component to pass in a filter that is always applied to this component
    queryParams.queryFilter = queryFilter === true
      ? props.customFilter
      : `(${queryFilter}) and ${props.customFilter}`;
  }

  if (resourceType !== 'entitlement') queryParams.totalPagedResultsPolicy = 'EXACT';

  return queryParams;
}

/**
 * Asynchronously loads data for the component.
 * This function fetches necessary data and handles any required processing.
 */
async function loadData() {
  isLoading.value = true;
  // Reset the announcer so each search gets a fresh empty -> text transition,
  // even when a new search returns the same result count
  activeQuery.value = false;
  props.columns.forEach((column) => {
    if (props.queryThreshold && 'sortable' in column) {
      if (searchValue.value.length > props.queryThreshold) {
        column.sortable = true;
      } else {
        column.sortable = false;
      }
    }
  });
  try {
    const queryParams = queryParamFunction(props.resource, searchValue.value, currentPage.value, currentPageSize.value);
    const { data } = await props.resourceFunction(resourcePath.value, queryParams);

    if (props.resource === 'user') {
      // IDM managed-user rows key on _id; IGA governance user rows on id
      const userKey = (user) => user._id ?? user.id;
      const userIds = data.result.map(userKey);
      const { data: permissionsData } = await getPermissionsForUsers(userIds, 'deleteUser');
      items.value = data.result.map((user) => {
        const userPermissions = permissionsData.result.find((permission) => permission.id === userKey(user));
        return {
          ...user,
          canDelete: userPermissions?.permissions?.deleteUser,
        };
      });
      if (props.useIgaUsers) {
        // The IGA list reports totalCount, so totalRows already drives pagination
        lastPage.value = true;
      } else if (data.pagedResultsCookie) {
        lastPage.value = false;
      } else {
        lastPage.value = true;
      }
    } else {
      items.value = data.result;
    }
    // totalRows should be set irrespective of the resource type, as the pagination component relies on this value to determine the number of pages.
    totalRows.value = data[totalResultsPath.value];
  } catch (error) {
    if (props.showErrors) showErrorMessage(error, i18n.global.t('errors.errorRetrievingResources', { resource: props.resource }));
    items.value = [];
    totalRows.value = 0;
  } finally {
    isLoading.value = false;
    // BTable's show-empty announces the no-results state (role="alert"), so the
    // announcer covers only the result count; 0 collapses to null (silent)
    activeQuery.value = Boolean(searchInitiated.value && totalRows.value);
  }
}

/**
 * Searches for resources based on the provided query.
 *
 * @param {string} query - The search query to filter resources.
 */
function search(query) {
  if (query === '') {
    submitBeforeLengthValid.value = false;
    currentPage.value = 1;
    searchValue.value = query;
    searchInitiated.value = true;
    loadData();
    return;
  }
  if (searchValue.value.length >= props.queryThreshold) {
    submitBeforeLengthValid.value = false;
    currentPage.value = 1;
    searchValue.value = query;
    searchInitiated.value = true;
    loadData();
  } else {
    submitBeforeLengthValid.value = true;
  }
}

/**
 * Handles the change in page for the resource list.
 *
 * @param {number} pageNum - The new page number selected by the user.
 */
function pageChange(pageNum) {
  currentPage.value = pageNum;
  loadData();
}

/**
 * Handles the change in page size for the resource list.
 *
 * @param {number} size - The new page size selected by the user.
 */
function pageSizeChange(size) {
  currentPageSize.value = size;
  currentPage.value = 1;
  loadData();
}

/**
 * Handles the sorting logic for the resource list.
 *
 * @param {Object} params - The sorting parameters.
 * @param {string} params.sortBy - The new field to sort by.
 * @param {boolean} params.sortDesc - Indicates whether the sorting is in descending order.
 */
function handleSort({ sortBy: newSortBy, sortDesc: newSortDesc }) {
  sortBy.value = props.columns.find((column) => column.key === newSortBy)?.sortKey || newSortBy;
  sortDesc.value = newSortDesc;
  currentPage.value = 1;
  loadData();
}

/**
 * Sets the initial sorting configuration for the resource list.
 * This function is responsible for defining the default sorting
 * behavior when the component is initialized.
 */
function setInitialSort() {
  const initialSort = props.columns.find((column) => column.initialSort);
  if (initialSort && (!props.queryThreshold && !props.queryThreshold > 0) && !sortBy.value) {
    sortBy.value = initialSort.sortKey || initialSort.key;
    sortDesc.value = false;
  }
}

setInitialSort();
loadData();

watch(
  () => props.columns,
  () => {
    if (sortBy.value) {
      const sortColumnExists = props.columns.some(
        (column) => (column.sortKey || column.key) === sortBy.value,
      );
      if (!sortColumnExists) {
        sortBy.value = '';
        sortDesc.value = null;
        // If the current sort column is removed, reset to initial sort if it exists
        setInitialSort();
        loadData();
        return;
      }
    }
    setInitialSort();
  },
);

watch(
  () => props.additionalQueryParams,
  () => {
    currentPage.value = 1;
    loadData();
  },
);

watch(
  () => props.queryFields,
  () => {
    loadData();
  },
  { deep: true },
);

// Initialize the hint on render and when the threshold changes, so the description
// is populated before the first focus/keystroke.
watch(
  () => props.queryThreshold,
  () => {
    updateSearchHelpText();
  },
  { immediate: true },
);

</script>

<style lang="scss" scoped>
:deep(.table tr:not(.b-table-empty-row) td) {
    cursor: pointer;
  }

.toolbar-divider {
  background-color: $gray-200;
  width: 1px;
}

.fr-icon-input-right {
  margin-top: 5px;
}

.input-group-text {
  border: none;
}
.shake {
    animation: shake 0.82s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
    transform: translate3d(0, 0, 0);
    backface-visibility: hidden;
    perspective: 1000px;
  }

  @keyframes shake {
    10%,
    90% {
      transform: translate3d(-1px, 0, 0);
    }

    20%,
    80% {
      transform: translate3d(2px, 0, 0);
    }

    30%,
    50%,
    70% {
      transform: translate3d(-4px, 0, 0);
    }

    40%,
    60% {
      transform: translate3d(4px, 0, 0);
    }
  }

:deep(.btn-link.text-dark:hover) {
  background-color: #f6f8fa;
}
</style>
