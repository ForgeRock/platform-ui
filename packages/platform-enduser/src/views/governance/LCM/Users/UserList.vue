<!-- Copyright (c) 2025-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BContainer
    fluid
    class="my-5">
    <FrHeader
      class="mb-4"
      :title="$t('governance.administer.users.title')"
      :subtitle="$t('governance.administer.users.subtitle')" />
    <FrGovResourceList
      v-if="activeColumns.length && queryFields.length"
      class="mb-5"
      resource="user"
      :columns="activeColumns"
      :query-fields="queryFields"
      :resource-function="resourceFunction"
      :use-iga-users="useIgaUsers"
      :custom-filter="customUserFilter"
      :show-add-button="allowCreate"
      :query-threshold="queryThreshold"
      @row-clicked="navigateToUserDetails"
      @add-clicked="showAddUserModal"
      @delete-clicked="showDeleteModal">
      <template #toolbar-right>
        <BButton
          class="ml-2 toolbar-link-text"
          variant="link"
          :aria-label="$t('common.customizeColumns')"
          data-testid="column-picker-toggle"
          @click="openColumnsModal">
          <FrIcon
            icon-class="md-24"
            name="view_column" />
        </BButton>
      </template>
      <template #cell(name)="{ item }">
        <FrUserBasicInfo
          :pic-dimension="28"
          :user="item" />
      </template>
      <template #cell(manager)="{ item }">
        <FrUserBasicInfo
          v-if="item.manager"
          :pic-dimension="28"
          :user="item.manager" />
      </template>
      <template #cell(email)="{ item }">
        {{ item.mail }}
      </template>
      <template #cell(status)="{ item }">
        <BBadge
          class="w-100px"
          :variant="item.accountStatus === 'active' ? 'success' : 'light'">
          {{ $t(item.accountStatus === 'active' ? 'common.active' : 'common.inactive') }}
        </BBadge>
      </template>
      <template #cell(riskScore)="{ item }">
        <FrRiskScoreBadge
          :risk-score="item.riskScore"
          entity="user"
          @open-modal="riskModalItem = item" />
      </template>
    </FrGovResourceList>
    <FrColumnPicker
      v-bind="pickerProps"
      :available-columns="tableFields" />
    <EntitlementRiskScoreModal
      v-if="riskModalItem"
      :parsed-score="parseRiskScore(riskModalItem.riskScore)"
      :display-name="userDisplayName(riskModalItem)"
      :entity-descriptor="riskModalItem.userName || ''"
      entity="user"
      @close="riskModalItem = null" />
    <FrAddUserModal />
    <FrDeleteUserModal
      :user-id="deleteUserId" />
  </BContainer>
</template>

<script setup>
/**
 * This component is used to display the entitlements list.
 * Supports searching and pagination
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  BBadge,
  BContainer,
} from 'bootstrap-vue';
import FrColumnPicker from '@forgerock/platform-shared/src/components/ColumnPicker/ColumnPicker';
import useColumnPicker from '@forgerock/platform-shared/src/composables/useColumnPicker';
import { has } from 'lodash';
import FrGovResourceList from '@forgerock/platform-shared/src/components/governance/GovResourceList';
import FrHeader from '@forgerock/platform-shared/src/components/PageHeader';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrUserBasicInfo from '@forgerock/platform-shared/src/components/UserGroupList/UserBasicInfo';
import FrRiskScoreBadge from '@forgerock/platform-shared/src/components/governance/RiskScore/RiskScoreBadge';
import EntitlementRiskScoreModal from '@forgerock/platform-shared/src/components/governance/RiskScore/EntitlementRiskScoreModal';
import { parseRiskScore } from '@forgerock/platform-shared/src/utils/governance/riskScore';
import { getManagedResourceList } from '@forgerock/platform-shared/src/api/ManagedResourceApi';
import { getUsers, getFilterSchema } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import { getPrivileges } from '@forgerock/platform-shared/src/api/governance/PermissionsApi';
import { showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import { useGovernanceStore } from '@forgerock/platform-shared/src/stores/governance';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import store from '@/store';
import FrAddUserModal from './Add/AddUserModal';
import FrDeleteUserModal from './Delete/DeleteUserModal';
import i18n from '@/i18n';

// composables
const router = useRouter();
const { bvModal } = useBvModal();
const { userId } = useUserStore();
const { setPrivileges, privileges } = useGovernanceStore();
const userAgentProperty = store.state.govAgentProperty;
const customUserFilter = computed(() => (userAgentProperty ? `!(${userAgentProperty} eq 'agent')` : null)); // Filter out a subset of users automatically

// data
const allowCreate = ref(false);
const deleteUserId = ref(null);
const riskModalItem = ref(null);
const filterSchemaFields = ref([]);
const userViewPrivileges = ref([]);
const queryThreshold = ref(0);
// Viewers with a risk score role get the list from the IGA
// governance/user endpoint, which enriches rows with the riskScore block
const useIgaUsers = store.state.govRiskScoring;
// riskScore rides along on the IGA list so the badge can read it — it goes in
// the _fields projection only, never the searchable fields: it is not an IDM
// schema field and a `riskScore sw "<term>"` clause is invalid against the
// object-typed value
const igaFieldProjection = 'riskScore';

/**
 * Resolves the list data source: IGA users (risk-score enriched) when the
 * viewer has a risk score role, IDM managed users otherwise. The IGA
 * governance/user contract takes the underscore forms (_queryFilter,
 * _sortKeys, _pagedResultsOffset, _fields) directly — getUsers does not
 * underscore-prefix — so GovResourceList's bare keys are mapped here.
 * @param {string} resourcePath - unused; kept for GovResourceList's signature
 * @param {Object} queryParams - page size/offset, fields, sort, and filter
 * @returns {Promise} list response with result rows and totalCount
 */
function resourceFunction(resourcePath, queryParams) {
  if (!useIgaUsers) return getManagedResourceList(resourcePath, queryParams);
  const {
    fields, pageSize, pagedResultsOffset, sortKeys, sortType, queryFilter, totalPagedResultsPolicy,
    ...rest
  } = queryParams;
  const igaParams = {
    _fields: [fields, igaFieldProjection].filter(Boolean).join(','),
    _pageSize: pageSize,
    _pagedResultsOffset: pagedResultsOffset,
    ...rest,
  };
  if (sortKeys) igaParams._sortKeys = sortKeys;
  if (sortType) igaParams._sortType = sortType;
  if (queryFilter) igaParams._queryFilter = queryFilter;
  return getUsers(igaParams);
}

/**
 * Full display name for the risk score modal header, falling back through
 * given+sn to userName.
 * @param {Object} user - the user row carrying the riskScore block
 * @returns {String} display name
 */
function userDisplayName(user) {
  if (user.givenName && user.sn) return `${user.givenName} ${user.sn}`;
  return user.userName || user.givenName || user.sn || '';
}
const availableColumns = [
  {
    column: {
      key: 'name',
      label: i18n.global.t('common.name'),
      initialSort: true,
      sortable: true,
      sortKey: 'givenName',
    },
    permissions: ['userName', 'givenName', 'sn'],
  },
  {
    column: {
      key: 'email',
      label: i18n.global.t('common.email'),
      sortable: true,
      sortKey: 'mail',
    },
    permissions: ['mail'],
  },
  {
    column: {
      key: 'status',
      label: i18n.global.t('common.status'),
      class: 'w-250px',
      sortable: true,
      sortKey: 'accountStatus',
    },
    permissions: ['accountStatus'],
  },
  // Risk score column renders only when the viewer has
  // risk score roles; the badge cell reads item.riskScore
  // (empty permissions: gated by the store flag, not an IDM VIEW property)
  ...((store.state.govRiskScoring) ? [{
    column: {
      key: 'riskScore',
      label: i18n.global.t('governance.riskScore.riskScoreColumn'),
      sortable: true,
      sortKey: 'riskScore.score',
      class: 'w-140px fr-no-resize',
    },
    permissions: [],
  }] : []),
];

/**
 * Displays a modal dialog to confirm the deletion of a user.
 * @param {Object} user - The user object containing details of the user to be deleted.
 */
function showDeleteModal(user) {
  deleteUserId.value = user._id;
  bvModal.value.show('delete-user-modal');
}

/**
 * Displays the modal for adding a new user.
 */
function showAddUserModal() {
  bvModal.value.show('add-user-modal');
}

/**
 * Navigates to the details page of the specified user.
 * @param {Object} user - The user object containing details to navigate to.
 */
function navigateToUserDetails(user) {
  router.push({
    name: 'UserDetails',
    params: { userId: user._id },
  });
}

/**
 * Checks if the current user has the required privilege for a specific field.
 *
 * @param {string} field - The name of the field to check privileges for.
 * @returns {boolean} - Returns true if the user has the privilege, otherwise false.
 */
function hasPrivilege(field) {
  return userViewPrivileges.value.indexOf(field) > -1;
}

const columnsWithPermissions = computed(() => availableColumns.map((column) => {
  if (column.permissions.every((permission) => hasPrivilege(permission))) {
    return column;
  }
  return null;
}).filter((column) => column !== null));

const tableFields = computed(() => {
  const columns = columnsWithPermissions.value.map((column) => column.column);

  columns.push(...filterSchemaFields.value);

  columns.push({
    key: 'actions',
    label: i18n.global.t('common.actions'),
    class: 'w-120px fr-no-resize sticky-right',
  });

  return columns;
});

const {
  activeColumns,
  open: openColumnsModal,
  pickerProps,
} = useColumnPicker(
  () => tableFields.value,
  {
    storageKey: () => 'governance-users-column-picker',
    defaultColumns: () => tableFields.value.filter(
      (col) => col.key === 'actions' || columnsWithPermissions.value.some((c) => c.column.key === col.key),
    ),
  },
);

const queryFields = computed(() => {
  const fields = [];

  columnsWithPermissions.value.forEach((column) => {
    column.permissions.forEach((permission) => {
      fields.push(permission);
    });
  });

  activeColumns.value.forEach((column) => {
    const schemaField = filterSchemaFields.value.find((f) => f.key === column.key);
    if (schemaField) {
      if (schemaField.type === 'managedObject') {
        fields.push(column.key, `${column.key}/*`);
      } else {
        fields.push(column.key);
      }
    }
  });

  return fields;
});

/**
 * Fetches the list of privileges for the user from IDA and IGA.
 * IDM permissions are used to determine the columns to be displayed in the user list.
 * IGA permissions are used to determine if the user can create a new user.
 */
async function getIdmAndIgaPrivileges() {
  try {
    const [, { data: privilegesData }] = await Promise.all([
      setPrivileges('managed/alpha_user'),
      getPrivileges(userId),
    ]);
    userViewPrivileges.value = privileges['managed/alpha_user'].VIEW?.allowed
      ? privileges['managed/alpha_user'].VIEW.properties || []
      : [];
    if (privilegesData.permissions.includes('createUser')) allowCreate.value = true;
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.user.errorGettingPrivileges'));
  }
}

/**
 * Fetches the filter schema and populates filterSchemaFields with the fields
 * the current user has permission to view.
 */
async function loadFilterSchemaFields() {
  try {
    const { data: schemaData } = await getFilterSchema();
    filterSchemaFields.value = (schemaData.user || [])
      .filter((field) => ((field.type !== 'managedObject' && field.type !== 'object') || field.name === 'manager') && !field.isMultiValue && userViewPrivileges.value.includes(field.name))
      .map((field) => ({ key: field.name, label: field.displayName, type: field.type }));
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.user.errorGettingSchema'));
  }
}

/**
 * Gets the minimumUIFilterLength setting from uiConfig and if no setting exists there does a _countOnly query
 * on the specified managed object then if the number of records exceeds 1000 the minimumUIFilterLength is set to 3
 * else it is set to 0.
 *
 * @param {string} managedObjectName - Required name of managed object to get minimumUIFilterLength for
 * @returns {number} number representing minimumUIFilterLength
 */
async function getMinimumUIFilterLength(managedObjectName) {
  const defaultMinimumUIFilterLength = 3;
  const { uiConfig } = store.state.SharedStore;
  queryThreshold.value = uiConfig && has(uiConfig.configuration?.platformSettings?.managedObjectsSettings, `${managedObjectName}.minimumUIFilterLength`) ? uiConfig.configuration.platformSettings.managedObjectsSettings[managedObjectName].minimumUIFilterLength : defaultMinimumUIFilterLength;
}

getIdmAndIgaPrivileges().then(loadFilterSchemaFields);
getMinimumUIFilterLength('alpha_user');

</script>

<style lang="scss" scoped>
:deep {
  .w-70px {
    width: 70px;
  }
}

.toolbar-link-text {
  color: $gray-900;
}
</style>
