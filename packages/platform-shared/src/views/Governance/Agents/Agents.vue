<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BContainer fluid>
    <div class="mt-5">
      <FrHeader
        :title="$t('governance.agents.title')"
        :subtitle="$t('governance.agents.subtitle')" />
      <FrDiscoverAgentsModal />
      <div>
        <div class="my-5">
          <BRow class="mb-4">
            <BCol lg="6">
              <BCard>
                <div class="d-flex flex-column justify-content-center ml-2">
                  <div class="d-flex flex-row align-items-center">
                    <FrIcon
                      icon-class="size-28 d-flex align-items-center justify-content-center mr-1 color-darkgreen mt-n25"
                      name="travel_explore" />
                    <small class="font-weight-bold mb-0">
                      {{ $t('governance.agents.recentlyDiscovered') }}
                    </small>
                  </div>
                  <div class="d-flex align-items-end">
                    <p class="font-weight-bold mb-0 chart-text-large ml-1">
                      {{ $t('governance.agents.agentsCount', { count: counts.recentlyDiscovered }) }}
                    </p>
                    <small
                      v-if="recentlyDiscoveredIncrease !== 0"
                      class="d-flex align-items-end mr-2 align-self-center pb-1">
                      <FrIcon
                        icon-class="ml-1 mt-2 color-green"
                        name="arrow_drop_up" />
                      {{ $t('governance.agents.percentChange', { percent: Math.abs(recentlyDiscoveredIncrease) }) }}
                    </small>
                  </div>
                  <small class="text-muted ml-1">
                    {{ $t('governance.agents.recentlyDiscoveredText') }}
                  </small>
                </div>
              </BCard>
            </BCol>
            <BCol lg="6">
              <BCard>
                <div class="d-flex flex-row">
                  <FrCircleProgressBar
                    id="unreviewed-chart"
                    :progress="unreviewedPercentage"
                    :thickness="7"
                    :empty-thickness="7"
                    empty-color="#e7ebf0"
                    color="#ffb946"
                    :size="72">
                    <template #count="{}">
                      <small class="font-weight-bold mb-0">
                        {{ unreviewedPercentage }}%
                      </small>
                    </template>
                  </FrCircleProgressBar>
                  <div class="d-flex flex-column justify-content-center ml-3">
                    <div class="d-flex flex-row align-items-center">
                      <FrIcon
                        :icon-class="`size-28 d-flex align-items-center justify-content-center mr-1 color-darkyellow mt-n25`"
                        name="history" />
                      <small class="font-weight-bold mb-0">
                        {{ $t('governance.agents.reviewPending') }}
                      </small>
                    </div>
                    <p class="text-muted ml-1 font-weight-bold mb-0 chart-text-large">
                      {{ $t('governance.agents.agentsCount', { count: counts.unreviewed }) }}
                    </p>
                    <small class="text-muted ml-1">
                      {{ $t('governance.agents.unreviewedAgentsText') }}
                    </small>
                  </div>
                </div>
              </BCard>
            </BCol>
          </BRow>
          <BRow class="mb-4">
            <BCol lg="6">
              <BCard>
                <div class="d-flex flex-row">
                  <FrCircleProgressBar
                    id="no-custodians-chart"
                    :progress="noCustodiansPercentage"
                    :thickness="7"
                    :empty-thickness="7"
                    empty-color="#e7ebf0"
                    color="#da3a2b"
                    :size="72">
                    <template #count="{}">
                      <small class="font-weight-bold mb-0">
                        {{ noCustodiansPercentage }}%
                      </small>
                    </template>
                  </FrCircleProgressBar>
                  <div class="d-flex flex-column justify-content-center ml-3">
                    <div class="d-flex flex-row align-items-center">
                      <FrIcon
                        :icon-class="`size-28 d-flex align-items-center justify-content-center mr-1 color-darkred mt-n25`"
                        name="warning" />
                      <small class="font-weight-bold mb-0">
                        {{ $t('governance.agents.actionRequired') }}
                      </small>
                    </div>
                    <p class="text-muted ml-1 font-weight-bold mb-0 chart-text-large">
                      {{ $t('governance.agents.agentsCount', { count: counts.noCustodians }) }}
                    </p>
                    <small class="text-muted ml-1">
                      {{ $t('governance.agents.withoutCustodians') }}
                    </small>
                  </div>
                </div>
              </BCard>
            </BCol>
            <BCol lg="6">
              <BCard>
                <div class="d-flex flex-column justify-content-center ml-2">
                  <div class="d-flex flex-row align-items-center">
                    <FrIcon
                      :icon-class="`size-28 d-flex align-items-center justify-content-center mr-1 color-blue mt-n25`"
                      name="how_to_reg" />
                    <small class="font-weight-bold mb-0">
                      {{ $t('governance.agents.provisioned') }}
                    </small>
                  </div>
                  <p class="text-muted ml-1 font-weight-bold mb-0 chart-text-large">
                    {{ $t('governance.agents.accountsCount', { count: provisionedCount }) }}
                  </p>
                  <small class="text-muted ml-1">
                    {{ $t('governance.agents.provisionedAgentsText') }}
                  </small>
                </div>
              </BCard>
            </BCol>
          </BRow>
          <div class="d-flex justify-content-end mb-3">
            <BButton
              variant="primary"
              @click="bvModal.show('DiscoverAgentsModal')">
              <FrIcon
                icon-class="mr-2"
                name="travel_explore">
                {{ $t('governance.agents.discovery.button') }}
              </FrIcon>
            </BButton>
          </div>
          <BCard
            no-body
            class="card-tabs-vertical">
            <BTabs
              ref="agentTabs"
              v-if="selectedTab !== null"
              v-model="selectedTab"
              @activate-tab="tabActivated"
              nav-wrapper-class="d-none d-md-block agent-tabs"
              content-class="overflow-hidden position-inherit"
              pills
              vertical>
              <BTab
                v-for="(tab, index) in tabItems"
                class="nav-item"
                :key="tab.key"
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
                    <BButtonToolbar
                      class="btn-toolbar d-flex flex-row justify-content-between p-3 border-bottom-0 app-toolbar">
                      <div class="w-50">
                        <FrApplicationSearch
                          @search:applications="searchApplications"
                          @update:applications="updateApplications"
                          :applications="selectedApplications"
                          :application-search-results="applicationSearchResults" />
                      </div>
                      <FrSearchInput
                        v-model="searchQuery"
                        :placeholder="$t('common.search')"
                        @clear="clear"
                        @search="search(1)" />
                    </BButtonToolbar>
                  </BCardHeader>
                  <template v-if="tableLoading">
                    <FrSpinner class="py-5" />
                  </template>
                  <BTable
                    v-else-if="agents.length"
                    class="mb-0"
                    v-resizable-table="{ persistKey: 'agents' }"
                    responsive
                    hover
                    tbody-tr-class="cursor-pointer"
                    :fields="fields"
                    :items="agents"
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
                        <img
                          class="mr-3 size-28"
                          :alt="item.application.name"
                          :src="item.application.icon"
                          :onerror="onImageError">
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
                    <template #cell(actions)="{ item }">
                      <FrActionsCell
                        :divider="false"
                        :delete-option="false"
                        :edit-option="false">
                        <template #custom-bottom-actions>
                          <BDropdownItem @click="navigateToEdit(item.id)">
                            <template>
                              <FrIcon
                                icon-class="mr-2"
                                name="list_alt">
                                {{ $t('common.viewDetails') }}
                              </FrIcon>
                            </template>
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
                    :subtitle="$t('common.noResultsFound')" />
                  <FrPagination
                    v-if="totalPagedResults > entriesPerPage"
                    :value="currentPage"
                    :page-sizes="[10, 20, 30]"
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
  </BContainer>
</template>

<script setup>
import {
  BButton,
  BButtonToolbar,
  BCard,
  BCardHeader,
  BContainer,
  BImg,
  BMedia,
  BMediaBody,
  BTab,
  BTabs,
  BTable,
} from 'bootstrap-vue';
import {
  ref, computed, onMounted,
} from 'vue';
import { useRouter } from 'vue-router';
import { capitalize } from 'lodash';
import FrCircleProgressBar from '@forgerock/platform-shared/src/components/CircleProgressBar';
import FrHeader from '@forgerock/platform-shared/src/components/PageHeader';
import FrNoData from '@forgerock/platform-shared/src/components/NoData';
import FrPagination from '@forgerock/platform-shared/src/components/Pagination';
import FrSearchInput from '@forgerock/platform-shared/src/components/SearchInput';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrApplicationSearch from '@forgerock/platform-shared/src/components/governance/ApplicationSearch/ApplicationSearch';
import FrActionsCell from '@forgerock/platform-shared/src/components/cells/ActionsCell';
import { onImageError } from '@forgerock/platform-shared/src/utils/applicationImageResolver';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { getAgents } from '@forgerock/platform-shared/src/api/governance/AgentApi';
import { showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import {
  getResource, getIgaUiConfig, getGrants, getUsers,
} from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import { getApplicationLogo, loadAppTemplates } from '@forgerock/platform-shared/src/utils/appSharedUtils';
import { escapeQueryFilterValue } from '@forgerock/platform-shared/src/utils/queryFilterUtils';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import { safeImageSrc } from '@forgerock/platform-shared/src/utils/safeImageSrc';
import agentConstants from './utils/agentConstants';
import { getAgentDisplayName, getAgentTemplateLabel } from './utils/agentUtility';
import { useAgentConfig, resolveAgentIcon } from './utils/useAgentConfig';
import FrDiscoverAgentsModal from './DiscoverAgentsModal';
import i18n from '@/i18n';

const router = useRouter();
const currentPage = ref(1);
const entriesPerPage = ref(10);
const totalPagedResults = ref(0);
const tableLoading = ref(true);
const agents = ref([]);
const sortBy = ref('displayName');
const sortDesc = ref(false);
const searchQuery = ref('');
const previousQuery = ref('');
const selectedTab = ref(null);
const applicationSearchResults = ref([]);
const selectedApplications = ref([]);
const queryAll = ref(true);
const chartTotalsSet = ref(false);
const chartTotalAll = ref(0);
const provisionedCount = ref(0);
const { bvModal } = useBvModal();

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
      key: 'description',
      class: 'w-160px',
      label: i18n.global.t('governance.agents.description'),
      sortable: false,
    },
    {
      key: 'actions',
      label: '',
      sortable: false,
      class: 'w-5 justify-content-end col-actions',
    },
  ];
  return tableFields;
});
const { loadConfig, agentTemplateIcons, agentTemplateSources } = useAgentConfig();

/**
 * Tab queryFilter: templateName OR aiAgentSource (discovered agents may lack
 * the templateName); templates without a source fall back to the template id.
 */
function buildTemplateQueryFilter(template, templateSources) {
  const templateNameFilter = `application.templateName sw "${template}"`;
  const sourceName = templateSources[template] || template;
  return `(${templateNameFilter} or application.aiAgentSource eq "${sourceName}")`;
}

function buildTabItems(templates, templateSources = {}, templateDisplayNames = {}) {
  const namedTemplates = templates.filter((t) => t !== 'default');
  return [
    {
      displayName: i18n.global.t('governance.agents.tabs.all'),
      key: 'all',
      queryFilter: '',
    },
    ...namedTemplates.map((template) => ({
      displayName: getAgentTemplateLabel({ id: template, displayName: templateDisplayNames[template] }),
      key: template,
      queryFilter: buildTemplateQueryFilter(template, templateSources),
    })),
    {
      displayName: i18n.global.t('governance.agents.tabs.custom'),
      key: 'custom',
      queryFilter: namedTemplates.length
        ? `!(${namedTemplates.map((template) => buildTemplateQueryFilter(template, templateSources)).join(' or ')})`
        : '',
    },
  ];
}

function buildCounts(templates) {
  const namedTemplates = templates.filter((t) => t !== 'default');
  return {
    all: 0,
    custom: 0,
    noCustodians: 0,
    recentlyDiscovered: 0,
    unreviewed: 0,
    ...namedTemplates.reduce((acc, template) => {
      acc[template] = 0;
      return acc;
    }, {}),
  };
}

const tabItems = ref(buildTabItems(Object.values(agentConstants.AGENT_TEMPLATES)));
const counts = ref(buildCounts(Object.values(agentConstants.AGENT_TEMPLATES)));
const noCustodiansPercentage = computed(() => {
  if (chartTotalAll.value === 0) return 0;
  const percentage = Math.round((counts.value.noCustodians / chartTotalAll.value) * 100);
  return Number.isNaN(percentage) ? 0 : percentage;
});
const unreviewedPercentage = computed(() => {
  if (chartTotalAll.value === 0) return 0;
  const percentage = Math.round((counts.value.unreviewed / chartTotalAll.value) * 100);
  return Number.isNaN(percentage) ? 0 : percentage;
});
const recentlyDiscoveredIncrease = computed(() => {
  const previous = chartTotalAll.value - counts.value.recentlyDiscovered;
  if (previous <= 0) return 0;
  const percentage = Math.round((counts.value.recentlyDiscovered / previous) * 100);
  return Number.isNaN(percentage) ? 0 : percentage;
});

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
    default:
      return sortBy.value;
  }
}

/**
 * Builds the query filter for agents based on the current search query, selected applications, and the active tab
 * @param tab integer The tab key index to get the query filter for
 */
function getQueryFilterForAgents(tab, additionalFilters = []) {
  const escapedSearchQuery = escapeQueryFilterValue(searchQuery.value);
  const searchQueryFilter = searchQuery.value
    ? `(user.userName co '${escapedSearchQuery}' or descriptor.idx./account.displayName co '${escapedSearchQuery}')`
    : '';
  const selectedApplicationQueryFilter = selectedApplications.value.length > 0
    ? `(${selectedApplications.value.map((app) => `application.id eq '${app}'`).join(' or ')})`
    : '';

  const tabQueryFilter = tabItems.value[tab]?.queryFilter || '';

  const filters = [searchQueryFilter, selectedApplicationQueryFilter, tabQueryFilter, ...additionalFilters].filter(Boolean);
  return filters.length > 0 ? filters.join(' and ') : 'true';
}

/**
 * Sets the total counts on the local property
 * @param results Array The results from the API calls
 */
function setCounts(results) {
  const newCounts = {};
  for (let i = 0; i < tabItems.value.length; i += 1) {
    const tab = tabItems.value[i];
    if (queryAll.value || i === selectedTab.value) {
      newCounts[tab.key] = results[i]?.data?.totalCount || 0;
    } else {
      newCounts[tab.key] = counts.value[tab.key] || 0;
    }
  }
  if (!chartTotalsSet.value) {
    // Only set the chart values once per page, do not reset them on every following search.
    chartTotalAll.value = newCounts.all || 0;
    newCounts.recentlyDiscovered = results[results.length - 3]?.data?.totalCount || 0;
    newCounts.noCustodians = results[results.length - 2]?.data?.totalCount || 0;
    newCounts.unreviewed = results[results.length - 1]?.data?.totalCount || 0;
    chartTotalsSet.value = true;
  } else {
    newCounts.recentlyDiscovered = counts.value.recentlyDiscovered;
    newCounts.noCustodians = counts.value.noCustodians;
    newCounts.unreviewed = counts.value.unreviewed;
  }
  counts.value = newCounts;
}

/**
 * Search agents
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
    queryFilter: getQueryFilterForAgents(selectedTab.value),
  };

  if (previousQuery.value !== searchQuery.value) {
    // When search term changes, query all tabs to update counts
    queryAll.value = true;
    previousQuery.value = searchQuery.value;
  }

  try {
    const agentPromises = tabItems.value.map((tab, index) => {
      if (index === selectedTab.value) {
        return getAgents(searchParameters);
      }
      if (queryAll.value) {
        return getAgents({
          pageSize: 0,
          queryFilter: getQueryFilterForAgents(index),
        });
      }
      return null;
    });
    if (!chartTotalsSet.value) {
      agentPromises.push(getAgents({ pageSize: 0, queryFilter: getQueryFilterForAgents(selectedTab.value, [`metadata.createdDate gt '${new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()}'`]) })); // Get the recently discovered count for the chart display
      agentPromises.push(getAgents({ pageSize: 0, queryFilter: getQueryFilterForAgents(selectedTab.value, ["!(glossary.idx./account.actors co '')"]) })); // Get the no custodians count for the chart display
      agentPromises.push(getAgents({ pageSize: 0, queryFilter: getQueryFilterForAgents(selectedTab.value, ["!(item.decision.certification.status eq 'signed-off')"]) })); // Get the unreviewed count for the chart display
    }
    const agentResults = await Promise.all(agentPromises);
    const { data } = agentResults[selectedTab.value];
    const processedData = data?.result?.map((item) => {
      const processedItem = {
        ...item,
      };
      // application.icon -> template config icon -> app-template image lookup
      const applicationIcon = resolveAgentIcon(
        item?.application,
        agentTemplateIcons.value,
        agentTemplateSources.value,
      ) || getApplicationLogo(item.application);
      if (applicationIcon) processedItem.application.icon = applicationIcon;
      if (processedItem.user) {
        const fullName = i18n.global.t('common.userFullName', {
          givenName: processedItem.user.givenName,
          sn: processedItem.user.sn,
        }).trim();
        if (fullName) processedItem.user.fullName = fullName;
      }
      processedItem.displayName = getAgentDisplayName(processedItem);
      processedItem.description = item.account?.description || blankValueIndicator;
      processedItem.type = capitalize(processedItem?.glossary?.idx?.['/account']?.accountType || agentConstants.ACCOUNT_TYPES.DEFAULT);
      return processedItem;
    });
    totalPagedResults.value = data.totalCount;
    agents.value = processedData || [];
    setCounts(agentResults);
    queryAll.value = false;
  } catch (error) {
    showErrorMessage(error, error?.response?.data?.message || i18n.global.t('governance.agents.failedToLoad'));
    totalPagedResults.value = 0;
    agents.value = [];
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

/**
 * Navigate to the given agent by id
 * @param agentId string The agent ID to navigate to
 */
function navigateToEdit(agentId) {
  router.push({
    name: 'AgentsDetails',
    params: {
      agentId,
      tab: 'details',
    },
  });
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
    showErrorMessage(error, i18n.global.t('governance.agents.errors.errorSearchingAgents'));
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

/**
 * Calculates the number of additional account grants that are held by agents (i.e. not the agents themselves)
 */
async function queryProvisionedCount() {
  try {
    const { data: config } = await getIgaUiConfig();
    const userProperty = config?.agents?.userProperty;
    if (!userProperty) return;
    const [{ data }, { data: grantsData }] = await Promise.all([
      getUsers({
        _pageSize: 0,
        _queryFilter: `${userProperty} eq 'agent'`,
      }),
      getGrants({
        _pageSize: 0,
        _queryFilter: `user.${userProperty} eq 'agent' and item.type eq 'accountGrant'`,
      }),
    ]);
    const agentUsers = data?.totalCount || 0;
    const agentAccountGrants = grantsData?.totalCount || 0;
    provisionedCount.value = Math.max(0, agentAccountGrants - agentUsers);
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.agents.errors.errorLoadingProvisionedCount'));
  }
}

onMounted(async () => {
  const [config] = await Promise.all([loadConfig(), loadAppTemplates()]);
  tabItems.value = buildTabItems(config.agentTemplates, config.agentTemplateSources, config.agentTemplateDisplayNames);
  counts.value = buildCounts(config.agentTemplates);
  selectedTab.value = 0;
  queryProvisionedCount();
  search();
});

</script>
<style lang="scss" scoped>
.app-toolbar {
  .fr-search-input-holder {
    width: 30%;
  }
}

.chart-text-large {
  font-size: 1.275rem;
}

:deep(.agent-tabs) {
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
