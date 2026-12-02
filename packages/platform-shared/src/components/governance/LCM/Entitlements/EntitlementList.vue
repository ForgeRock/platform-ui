<!-- Copyright (c) 2025-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BContainer
    fluid
    :class="{ 'my-0 px-0': isEmbedded }">
    <FrHeader
      v-if="!isEmbedded"
      class="mb-4"
      :title="$t('governance.administer.entitlements.title')"
      :subtitle="$t('governance.administer.entitlements.subtitle')" />
    <FrGovResourceList
      :class="isEmbedded ? 'mb-0' : 'mb-5'"
      :is-embedded="isEmbedded"
      resource="entitlement"
      :additional-query-params="queryFilter"
      :custom-filter="forcedApplicationFilter"
      :columns="currentColumns"
      :query-fields="queryFields"
      :resource-function="getEntitlementList"
      :show-add-button="showAddButton"
      :show-errors="false"
      @add-clicked="showAddEntitlementModal"
      @row-clicked="navigateToEntitlementDetails">
      <template #toolbar-right>
        <BButton
          class="ml-2 toolbar-link-text text-dark"
          :aria-expanded="showFilters.toString()"
          aria-controls="entitlement-filters-panel"
          aria-labelledby="entitlement-filter-toggle-label"
          data-testid="filter-toggle"
          @click="showFilters = !showFilters"
          variant="link">
          <FrIcon name="filter_list">
            <span
              class="sr-only"
              id="entitlement-filter-toggle-label">
              {{ showFilters ? $t('governance.toolbar.hideFilters') : $t('governance.toolbar.showFilters') }}
            </span>
          </FrIcon>
        </BButton>
        <BButton
          class="ml-2 toolbar-link-text text-dark"
          :aria-label="$t('common.customizeColumns')"
          data-testid="column-picker-toggle"
          @click="openColumnsModal"
          variant="link">
          <FrIcon
            icon-class="md-24"
            name="view_column" />
        </BButton>
      </template>
      <template #toolbar-expanded>
        <BCollapse
          id="entitlement-filters-panel"
          :visible="showFilters">
          <div class="border-bottom p-4">
            <BRow>
              <BCol
                v-if="!applicationIds?.length"
                lg="6">
                <FrGovResourceSelect
                  v-model="applicationFilter"
                  resource-path="application"
                  :first-option="allApplicationsOption"
                  :initial-data="{ id: 'all' }">
                  <template
                    v-for="(slotName, index) in ['singleLabel', 'option']"
                    :key="index"
                    #[slotName]="{ option }">
                    <BMedia
                      v-if="option.value !== 'all'"
                      class="align-items-center"
                      no-body>
                      <div class="size-24 fr-app-logo-bg d-flex align-items-center justify-content-center mr-2">
                        <img
                          class="size-18"
                          :alt="$t('governance.resource.assignResourceModal.appLogoAltText', { appName: option.name })"
                          :onerror="onImageError"
                          :src="getApplicationLogo(option)">
                      </div>
                      <BMediaBody class="align-self-center overflow-hidden text-nowrap">
                        {{ option.text }}
                      </BMediaBody>
                    </BMedia>
                  </template>
                </FrGovResourceSelect>
              </BCol>
              <BCol lg="6">
                <FrField
                  v-model="ownerFilter"
                  :label="$t('common.entitlementOwner')" />
              </BCol>
            </BRow>
          </div>
        </BCollapse>
      </template>
      <template #cell(entitlement)="{ item }">
        <BMedia
          class="align-items-center"
          no-body>
          <BMediaAside class="align-self-center mr-4">
            <div class="size-36 fr-app-logo-bg d-flex align-items-center justify-content-center">
              <img
                class="size-24"
                :onerror="onImageError"
                :src="getApplicationLogo(item.application)"
                :alt="$t('common.logo')">
            </div>
          </BMediaAside>
          <BMediaBody class="align-self-center overflow-hidden text-nowrap">
            <p class="h5 mb-0">
              {{ item.application?.name }}
            </p>
            {{ getApplicationDisplayName(item.application) }}
          </BMediaBody>
        </BMedia>
      </template>
      <template #cell(displayName)="{ item }">
        {{ item.descriptor?.idx?.['/entitlement']?.displayName || blankValueIndicator }}
      </template>
      <template #cell(objectType)="{ item }">
        {{ item.item?.objectType || blankValueIndicator }}
      </template>
      <template #cell(accountAttribute)="{ item }">
        {{ getAccountAttribute(item) || blankValueIndicator }}
      </template>
      <template #cell(owner)="{ item }">
        <FrAvatarGroup
          v-if="normalizedOwners(item).length"
          :id="item.id"
          :users="normalizedOwners(item)" />
        <template v-else>
          {{ blankValueIndicator }}
        </template>
      </template>
      <template #cell(riskScore)="{ item }">
        <FrRiskScoreBadge
          :risk-score="item.riskScore"
          entity="entitlement"
          @open-modal="openRiskModal(item)" />
      </template>
    </FrGovResourceList>
    <FrColumnPicker
      v-bind="pickerProps"
      :available-columns="tableFields" />
    <EntitlementRiskScoreModal
      v-if="riskModalItem"
      :parsed-score="riskModalParsed"
      :display-name="riskModalItem.descriptor?.idx?.['/entitlement']?.displayName || blankValueIndicator"
      :entity-descriptor="riskModalItem.application?.name || ''"
      @close="riskModalItem = null" />
    <FrAddEntitlementModal />
  </BContainer>
</template>

<script setup>
/**
 * This component is used to display the entitlements list.
 * Supports searching and pagination
 */
import {
  computed,
  onMounted,
  ref,
  watch,
} from 'vue';
import {
  BButton,
  BCol,
  BCollapse,
  BContainer,
  BMedia,
  BMediaAside,
  BMediaBody,
  BRow,
} from 'bootstrap-vue';
import { useRouter } from 'vue-router';
import FrAvatarGroup from '@forgerock/platform-shared/src/components/AvatarGroup/AvatarGroup';
import FrField from '@forgerock/platform-shared/src/components/Field';
import FrGovResourceList from '@forgerock/platform-shared/src/components/governance/GovResourceList';
import FrGovResourceSelect from '@forgerock/platform-shared/src/components/governance/GovResourceSelect';
import FrHeader from '@forgerock/platform-shared/src/components/PageHeader';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import { getFilterSchema } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import { getEntitlementList, getApplicationList } from '@forgerock/platform-shared/src/api/governance/EntitlementApi';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { onImageError } from '@forgerock/platform-shared/src/utils/applicationImageResolver';
import { getApplicationLogo, getApplicationDisplayName } from '@forgerock/platform-shared/src/utils/appSharedUtils';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import { getAccountAttribute, normalizeOwners } from '@forgerock/platform-shared/src/utils/governance/entitlements';
import { parseRiskScore } from '@forgerock/platform-shared/src/utils/governance/riskScore';
import FrRiskScoreBadge from '@forgerock/platform-shared/src/components/governance/RiskScore/RiskScoreBadge';
import EntitlementRiskScoreModal from '@forgerock/platform-shared/src/components/governance/RiskScore/EntitlementRiskScoreModal';
import FrAddEntitlementModal from '@forgerock/platform-shared/src/components/governance/LCM/Roles/AddEntitlementModal';
import FrColumnPicker from '@forgerock/platform-shared/src/components/ColumnPicker/ColumnPicker';
import useColumnPicker from '@forgerock/platform-shared/src/composables/useColumnPicker';
import i18n from '@/i18n';

// composables
const router = useRouter();
const { bvModal } = useBvModal();

// props
const props = defineProps({
  // When set, the list renders without the page header/application filter and is
  // force-scoped to those applications (used when embedded in an application page)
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
  // Hosts gate risk score visibility on the SharedStore.riskScoresEnabled
  // config; pass false to drop the column entirely
  showRiskScore: {
    type: Boolean,
    default: false,
  },
});

// data
const filterSchema = ref({});

const baseTableFields = [
  {
    key: 'entitlement',
    label: i18n.global.t('common.entitlement'),
    initialSort: true,
    sortKey: 'application.name',
    sortable: true,
  },
  {
    key: 'displayName',
    label: i18n.global.t('common.displayName'),
    sortKey: 'descriptor.idx./entitlement.displayName',
    sortable: true,
  },
  {
    key: 'objectType',
    label: i18n.global.t('common.objectType'),
  },
  {
    key: 'accountAttribute',
    label: i18n.global.t('common.accountAttribute'),
  },
  {
    key: 'owner',
    label: i18n.global.t('common.owner'),
    sortKey: 'entitlementOwner.givenName',
    sortable: true,
  },
  {
    key: 'riskScore',
    label: i18n.global.t('governance.riskScore.riskScoreColumn'),
    sortable: true,
    sortKey: 'riskScore.score',
    class: 'w-140px fr-no-resize',
  },
];

// riskScore rides along so the table can render the risk score badge —
// the backend projects the response to this field list (ES _source filter)
const queryFields = ['application', 'descriptor', 'entitlementOwner', 'item', 'glossary', 'riskScore'];

const tableFields = computed(() => [
  // Hosts gate risk score visibility on the SharedStore.riskScoresEnabled
  // config; showRiskScore: false drops the column
  ...baseTableFields.filter((col) => props.showRiskScore || col.key !== 'riskScore'),
  ...(filterSchema.value.entitlement || []).filter((field) => field.type !== 'managedObject').map((field) => ({
    key: field.key.includes('glossary.') ? field.key.replace('glossary.', 'glossary.idx./entitlement.') : field.key,
    label: field.displayName,
  })),
  {
    key: 'actions',
    label: i18n.global.t('common.actions'),
    class: 'w-120px fr-no-resize sticky-right',
  },
]);

const {
  activeColumns,
  open: openColumnsModal,
  pickerProps,
} = useColumnPicker(
  () => tableFields.value,
  {
    // v2: riskScore added as a default column — bumping the key drops
    // pre-riskScore saved selections once so the new default set applies
    storageKey: () => 'governance-entitlements-column-picker-v2',
    defaultColumns: () => tableFields.value.filter(
      (col) => col.key === 'actions' || baseTableFields.some((c) => c.key === col.key),
    ),
  },
);

// data
const applicationFilter = ref('');
const ownerFilter = ref('');
const queryFilter = ref('');
const showFilters = ref(false);
const showAddButton = ref(false);
const riskModalItem = ref(null);

const allApplicationsOption = {
  text: i18n.global.t('common.allApplications'),
  value: 'all',
};
const currentColumns = computed(() => activeColumns.value);

const riskModalParsed = computed(() => (riskModalItem.value
  ? parseRiskScore(riskModalItem.value.riskScore)
  : null));

/**
 * Opens the risk score breakdown modal for an entitlement row.
 * @param {Object} item - The entitlement row carrying a riskScore block
 */
function openRiskModal(item) {
  riskModalItem.value = item;
}

/**
 * Query params identifying the embedding application, so detail views can
 * return the breadcrumb to this application's Objects tab. Empty when standalone.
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
 * Query filter force-scoping the list to the embedding application(s).
 * Passed as customFilter to GovResourceList, which always ANDs it with any
 * user-driven search/filter — users cannot remove or bypass it.
 * @returns {string|null} The application.id query filter, or null when standalone
 */
const forcedApplicationFilter = computed(() => (props.applicationIds?.length
  ? `(${props.applicationIds.map((id) => `application.id eq '${id}'`).join(' or ')})`
  : null));

/**
 * Navigates to the details page of the specified entitlement.
 * @param {Object} entitlement - The entitlement object containing details to navigate to.
 */
function navigateToEntitlementDetails(entitlement) {
  router.push({
    name: 'EntitlementDetails',
    params: { entitlementId: entitlement.id },
    ...(props.applicationIds?.length ? { query: getOriginQuery() } : {}),
  });
}

/**
 * Displays the modal for adding a new entitlement.
 */
function showAddEntitlementModal() {
  bvModal.value.show('add-entitlement-modal');
}

/**
 * Builds the filter query parameters for entitlements based on the provided application ID and owner query.
 * @param {string} applicationId - The ID of the application for which to build the filter query parameters.
 * @param {string} ownerQuery - The query string representing the owner filter criteria.
 * @returns {Object} The filter query parameters object.
 */
function buildFilterQueryParams(applicationId, ownerQuery) {
  const filters = [];
  const ownerFields = ['entitlementOwner.userName', 'entitlementOwner.givenName', 'entitlementOwner.sn'];
  // Skip the app clause when no application is selected (or when embedded, where the
  // select is hidden and scoping is enforced by the forcedApplicationFilter)
  if (applicationId && applicationId !== 'managed/application/all') filters.push(`application.id eq "${applicationId.split('/').pop()}"`);
  if (ownerQuery) filters.push(`(${ownerFields.map((field) => `${field} co "${ownerQuery}"`).join(' or ')})`);
  return filters.join(' and ');
}

function normalizedOwners(item) {
  return normalizeOwners(item.entitlementOwner);
}

watch(() => applicationFilter.value, (newVal) => {
  queryFilter.value = buildFilterQueryParams(newVal, ownerFilter.value);
});

watch(() => ownerFilter.value, (newVal) => {
  queryFilter.value = buildFilterQueryParams(applicationFilter.value, newVal);
});

onMounted(async () => {
  try {
    if (!props.applicationIds) {
      // The add-entitlement flow is only offered on the standalone list; skip the
      // probe when embedded in an application page (button stays hidden)
      const queryParams = {
        pageSize: 10,
        queryFilter: 'application.objectTypes.accountAttribute co ""',
      };
      const { data } = await getApplicationList(null, queryParams);
      showAddButton.value = data.totalCount > 0;
    }
  } catch {
    showAddButton.value = false;
  }

  try {
    const { data: schemaData } = await getFilterSchema();
    filterSchema.value = schemaData;
  } catch {
    // schema failure is non-critical; base columns remain available
  }
});

</script>

<style lang="scss" scoped>
:deep {
  .w-70px {
    width: 70px;
  }

  .tr-gov-resource-list {
    height: 82px;
  }
}

.toolbar-link-text {
  color: $gray-900;
}
</style>
