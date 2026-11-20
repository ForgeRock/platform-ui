<!-- Copyright (c) 2025-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template
  :key="roleId">
  <BContainer
    fluid>
    <FrSpinner
      v-if="isLoading"
      class="py-5" />
    <div v-else>
      <div class="mt-5 mb-3 d-flex justify-content-between">
        <FrHeader
          class="ml-3"
          :title="role?.role?.name"
        />
        <BButton
          variant="outline-primary"
          @click="downloadRole()">
          <FrIcon
            icon-class="mr-2"
            name="file_download">
            {{ $t('common.export') }}
          </FrIcon>
        </BButton>
      </div>
      <BCard class="mb-3">
        <BRow
          class="w-100 align-items-center d-flex justify-content-between mb-2">
          <BCol>
            <small>
              {{ i18n.global.t('governance.accessModeling.roleDetails.lastUpdated', { date: lastUpdated}) }}
            </small>
          </BCol>
          <BCol class="badge-col">
            <BBadge
              class="w-100px mr-2"
              :variant="getRoleStatusVariant(status)">
              <span>{{ capitalize(status) }}</span>
            </BBadge>
          </BCol>
          <BCol
            class="d-flex justify-content-end">
            <small>
              {{ i18n.global.t('governance.accessModeling.roleDetails.idDisplay', { id: role?.role?.id}) }}
            </small>
          </BCol>
        </BRow>
      </BCard>
      <BTabs
        content-class="mt-3"
        nav-class="fr-tabs"
        v-model="tabIndex"
        @activate-tab="tabActivated">
        <BTab
          :title="i18n.global.t('governance.accessModeling.roleDetails.tabs.details')"
          key="details"
          :active="tabIndex === 0"
          lazy>
          <FrDetailsTab
            :items="role"
            :read-only="role?.role?.status !== 'draft'"
            :type="'details'"
            :is-loading="isSaving"
            @update-tab-data="updateTabData" />
        </BTab>
        <BTab
          :title="$t('governance.accessModeling.roleDetails.tabs.entitlements')"
          key="entitlements"
          lazy>
          <BCard>
            <FrSearchInput
              v-model="entitlementSearchQuery"
              class="col-12 col-lg-auto p-0"
              data-testid="search-gov-resource-table"
              :placeholder="$t('common.search')"
              @clear="queryRoleEntitlements({ queryString: null })"
              @search="queryRoleEntitlements({ queryString: entitlementSearchQuery })" />
          </BCard>
          <FrEntitlementsTab
            :items="entitlementList"
            :count="entitlementTotalCount"
            is-active
            :is-loading="isSaving || isQuerying"
            :read-only="role.role.status !== 'draft'"
            :role-id="roleId"
            :role-schema="roleSchema"
            :role-status="status"
            @load-data="queryRoleEntitlements"
            @row-clicked="showEntitlementDetails"
            @update-tab-data="updateRoleRelationships" />
          <FrEntitlementModal
            :entitlement="selectedEntitlement"
            :glossary-schema="entitlementSchema || []"
            modal-id="roleEntitlementDetails" />
        </BTab>
        <BTab
          :title="$t('governance.accessModeling.roleDetails.tabs.members')"
          key="members">
          <BCard v-if="showAttributeDistribution">
            <h3
              class="h5 mb-3">
              {{ $t('governance.accessModeling.attributeDistribution') }}
            </h3>
            <BRow class="d-flex align-items-baseline">
              <BCol sm="4">
                <FrField
                  v-model="selectedAttribute"
                  type="select"
                  :name="$t('common.status')"
                  :options="attributeDropdownOptions"
                  :placeholder="$t('common.status')" />
              </BCol>
              <BCol sm="4">
                <small v-if="selectedAttribute">
                  {{ $t('governance.accessModeling.attributeUniqueValueCount', { count: attributeDistributionData[selectedAttribute].properties.length }) }}
                </small>
              </BCol>
            </BRow>
            <div
              v-if="selectedAttribute"
              class="mb-3">
              <div
                v-for="(prop, index) in attributeDistributionData[selectedAttribute].properties"
                :key="prop.key">
                <BRow
                  v-if="index < 5"
                  class="mt-4">
                  <BCol sm="2">
                    <small>{{ prop.key === 'NONE' ? $t('governance.accessModeling.attributeNone') : prop.key }}</small>
                  </BCol>
                  <BCol sm="7">
                    <BProgress
                      :max="membersTotalCount"
                      :value="prop.count" />
                  </BCol>
                  <BCol sm="3">
                    {{ `${prop.count} (${round((prop.count / membersTotalCount) * 100, 0)}%)` }}
                  </BCol>
                </BRow>
              </div>
              <div
                v-if="attributeDistributionData[selectedAttribute].properties.length > 5"
                class="mt-1" />
              <BCollapse v-model="showAll">
                <div
                  v-for="(prop, index) in attributeDistributionData[selectedAttribute].properties"
                  :key="prop.key">
                  <BRow
                    v-if="index >= 5"
                    class="mt-4">
                    <BCol sm="2">
                      <small>{{ prop.key }}</small>
                    </BCol>
                    <BCol sm="7">
                      <BProgress
                        :max="membersTotalCount"
                        :value="prop.count" />
                    </BCol>
                    <BCol sm="3">
                      {{ `${prop.count} (${round((prop.count / membersTotalCount) * 100, 0)}%)` }}
                    </BCol>
                  </BRow>
                </div>
              </BCollapse>
              <BButton
                v-if="attributeDistributionData[selectedAttribute].properties.length > 5"
                variant="link"
                class="p-0 mt-2"
                @click="showAll = !showAll">
                {{ showAll ? $t('common.showLess') : $t('common.showMore') }}
              </BButton>
            </div>
          </BCard>
          <BCard>
            <BRow>
              <BCol>
                <FrSearchInput
                  v-model="userSearchQuery"
                  class="w-100"
                  data-testid="search-gov-resource-table"
                  :placeholder="$t('common.search')"
                  @clear="queryRoleMembers({ queryString: null })"
                  @search="queryRoleMembers({ queryString: userSearchQuery })" />
              </BCol>
              <FrListOrganizer
                class="d-flex justify-content-end"
                :column-organizer-key="'role_mining_members_columns'"
                v-model="availableAttributeColumns"
                @list-updated="updateColumnList" />
            </BRow>
          </BCard>
          <FrMembersTab
            :read-only="role?.role?.status !== 'draft'"
            :custom-columns="attributeColumns"
            :items="memberList"
            :count="membersCurrentCount"
            :is-loading="isQuerying || isSaving"
            :role="role"
            :role-id="roleId"
            :role-status="status"
            :role-schema="roleSchema"
            @load-data="queryRoleMembers"
            @update-tab-data="updateRoleRelationships" />
        </BTab>
        <BTab
          v-if="tabs.includes('recommendations')"
          :title="$t('governance.accessModeling.roleDetails.tabs.recommendations')"
          key="recommendations"
          lazy>
          <FrRecommendations
            :entitlements="allEntitlementData"
            :role="role"
            :candidate-role="candidateRole"
            :user-schema="userSchema"
            :is-loading="isSaving"
            @save-recommendations="updateRoleRelationships" />
        </BTab>
      </BTabs>
      <BCard
        v-if="tabIndex === 0">
        <div class="d-flex float-left">
          <BButton
            variant="danger"
            :disabled="isSaving"
            @click="bvModal.show('modal-delete');">
            {{ $t('common.delete') }}
          </BButton>
        </div>
        <div class="d-flex float-right">
          <BButton
            v-if="status === 'draft'"
            variant="outline-secondary"
            class="save-button"
            :disabled="!isFormChanged || isSaving"
            @click="saveRoleWithCheck()">
            {{ $t('common.save') }}
          </BButton>
          <BButton
            v-if="status === 'draft'"
            :disabled="isSaving"
            variant="primary"
            @click="publishRoleWithCheck()">
            <FrIcon
              icon-class="mr-2"
              name="publish">
              {{ $t('common.publish') }}
            </FrIcon>
          </BButton>
          <BButton
            v-else-if="status === 'candidate'"
            :disabled="isSaving"
            variant="primary"
            @click="createDraftRoleWithCheck()">
            <FrIcon
              icon-class="mr-2"
              name="publish">
              {{ $t('common.draftRole') }}
            </FrIcon>
          </BButton>
        </div>
      </BCard>
      <FrDeleteModal
        id="modal-delete"
        :is-deleting="isSaving"
        :translated-item-type="$t('common.role')"
        :custom-message="$t('common.deleteRole')"
        @delete-item="deleteItem" />
      <FrRoleRequestProgressModal
        :is-testing="isTesting"
        :step-state="progressSteps"
        :similar-roles="similarRoles"
        :outcome="progressOutcome"
        :is-submitting="isSubmittingRequest"
        :can-continue="canReviewSimilarRoles"
        :threshold="similarityThreshold"
        :is-checking="isSimilarityChecking"
        :mode="progressModalMode"
        :title="progressModalTitle"
        @close="closeProgressModal"
        @retry="retryProgressStep"
        @continue="confirmSave"
        @submit-anyway="confirmSave"
        @update:threshold="similarityThreshold = $event"
        @recheck="runSimilarityStep" />
    </div>
    <FrRequestSubmitSuccessModal
      :request-id="requestId"
      router-path="AdministerRoles"
      :success-text="i18n.global.t('governance.administer.roles.successPublish')" />
  </BContainer>
</template>
<script setup>
import {
  BButton,
  BCol,
  BCollapse,
  BContainer,
  BProgress,
  BRow,
  BTabs,
  BTab,
  BCard,
} from 'bootstrap-vue';
import {
  ref, onBeforeMount, computed,
} from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  capitalize, cloneDeep, isNull, filter, find, map, omit, round, isUndefined, uniq,
} from 'lodash';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import useBreadcrumb from '@forgerock/platform-shared/src/composables/breadcrumb';
import FrHeader from '@forgerock/platform-shared/src/components/PageHeader';
import FrField from '@forgerock/platform-shared/src/components/Field';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner/';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrSearchInput from '@forgerock/platform-shared/src/components/SearchInput';
import FrEntitlementModal from '@forgerock/platform-shared/src/components/governance/ObjectModals/EntitlementModal';
import FrDetailsTab from '@forgerock/platform-shared/src/components/governance/LCM/Roles/RoleDetailsTabs/DetailsTab';
import FrEntitlementsTab from '@forgerock/platform-shared/src/components/governance/LCM/Roles/EntitlementsTab';
import FrMembersTab from '@forgerock/platform-shared/src/components/governance/LCM/Roles/MembersTab';
import FrListOrganizer from '@forgerock/platform-shared/src/components/ListOrganizer';
import { displayNotification, showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import { getSchema } from '@forgerock/platform-shared/src/api/SchemaApi';
import { getGlossarySchema } from '@forgerock/platform-shared/src/utils/governance/glossary';
import { getFilterSchema } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import {
  getRoleDataById, getRoleList, deleteRole, createRole, modifyRole, getMemberDistribution,
} from '@forgerock/platform-shared/src/api/governance/RoleApi';
import { requestAction } from '@forgerock/platform-shared/src/api/governance/AccessRequestApi';
import { getRoleStatusVariant, getRoleDateText } from '@forgerock/platform-shared/src/utils/governance/accessModeling';
import useRoleSimilaritySaveFlow from '@forgerock/platform-shared/src/composables/governance/roleSimilaritySaveFlow';
import FrDeleteModal from '@forgerock/platform-shared/src/components/DeleteModal';
import FrRoleRequestProgressModal from '@forgerock/platform-shared/src/components/governance/LCM/Roles/RoleRequestProgressModal';
import FrRequestSubmitSuccessModal from '@forgerock/platform-shared/src/components/governance/LCM/RequestSubmitSuccessModal';
import { downloadFile } from '@forgerock/platform-shared/src/utils/downloadFile';
import FrRecommendations from './AccessModelingTabs/Recommendations';
import i18n from '@/i18n';

const { setBreadcrumb } = useBreadcrumb();
const { bvModal } = useBvModal();

const route = useRoute();
const router = useRouter();
const isFormChanged = ref(false);
const tabIndex = ref(0);
const role = ref({});
const candidateRole = ref({});
const isLoading = ref(true);
const memberList = ref([]);
const membersCurrentCount = ref(0);
const membersTotalCount = ref(0);
const entitlementList = ref([]);
const selectedEntitlement = ref({});
const candidateEntitlementList = ref([]);
const entitlementTotalCount = ref(0);
const selectedAttribute = ref(null);
const showAll = ref(false);
const attributeColumns = ref([]);
const availableAttributeColumns = ref([]);
const attributeDistributionData = ref({});
const attributeDropdownOptions = ref([]);
const isQuerying = ref(false);
const { roleId, status } = route.params;
// Drafts created from a pop-mining session role get their members from the mined memberIds
// list (passed via router state from PopulationRoleMiningRoleDetails.moveToDraft); the
// justification-based attribute distribution does not apply to them.
const showAttributeDistribution = ref(window.history.state?.hideAttributeDistribution !== true);
const userSchema = ref({});
const glossarySchema = ref({});
const roleSchema = ref({});
const entitlementSchema = ref({});
const userSearchQuery = ref('');
const entitlementSearchQuery = ref('');
const requestId = ref('');
const isTesting = ref(false);

const lastUpdated = computed(() => getRoleDateText(role.value?.role?.metadata?.modifiedDate));
const allEntitlementData = computed(() => entitlementList.value.concat(candidateEntitlementList.value));
const isSaving = ref(false);
const tabs = computed(() => (role.value?.role?.candidateRoleId?.length > 0
  ? ['details', 'entitlements', 'members', 'recommendations']
  : ['details', 'entitlements', 'members']));

/**
 * Download/export the role to a .json file
 */
function downloadRole() {
  const roleToExport = role.value;
  const roleJSON = JSON.stringify(roleToExport.role, null, '  ');
  const fileName = roleToExport.role.name || roleId;
  downloadFile(roleJSON, 'application/json', `role-${fileName}.json`);
}

function showEntitlementDetails(entitlement) {
  selectedEntitlement.value = entitlement;
  bvModal.value.show('roleEntitlementDetails');
}

async function getMembersTotalCount() {
  const { data } = await getRoleDataById(roleId, status, 'members', { _pageSize: 0 });
  membersTotalCount.value = data?.totalHits;
}

/**
 * Get the role glossary schema.
 */
async function getGlossarySchemaData() {
  try {
    // get glossary schema and values
    const data = await getGlossarySchema('role');
    const entitlementSchemaData = await getGlossarySchema('assignment');
    const roleSchemaData = await getSchema('managed/alpha_role');
    glossarySchema.value = data;
    entitlementSchema.value = entitlementSchemaData;
    roleSchema.value = map(roleSchemaData?.data.properties, (prop, key) => ({
      ...prop,
      propName: key,
    }));
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.administer.entitlements.errorGettingEntitlement'));
  }
}

/**
 * Queries the entitlements that belong to the given role
 * @param params query parameters
 */
async function queryRoleEntitlements(params = {}) {
  isQuerying.value = true;
  entitlementList.value = [];
  if (params.queryString && !isNull(params.queryString)) {
    params._queryFilter = `descriptor.idx./entitlement.displayName co '${params.queryString}'`;
    delete params.queryString;
  }
  if (params.sortBy) {
    params.sortKeys = `${params.sortDir === 'desc' ? '-' : ''}${params.sortBy}`;
  }
  if (params.currentPage) {
    params._pagedResultsOffset = (params.currentPage - 1) * (params.pageSize || 10);
  }

  const queryParams = omit(params, ['queryString', 'sortBy', 'sortDir', 'grantType']);
  queryParams._fields = 'application,catalog,descriptor,entitlement,entitlementOwner,glossary,item,keys,relationship';
  const { data } = await getRoleDataById(roleId, status, 'entitlements', queryParams);
  entitlementList.value = data?.result;
  entitlementTotalCount.value = data?.totalCount;
  isQuerying.value = false;
}

/**
 * Parse the member attribute distribution data to be displayed in the members tab
 * @param distributionData the distribution data to parse
 */
function parseAttributeDistribution(distributionData) {
  const newAttributeDropdownOptions = [];
  const newAttributeDistributionData = {};
  const newAttributeColumns = [{
    key: 'userName',
    label: i18n.global.t('common.user.userName'),
    initialSort: true,
    sortKey: 'userName',
    sortable: true,
    enabled: true,
  }];
  map(distributionData.memberProperties, (property) => {
    const matchingSchema = find(userSchema.value, (schema) => schema.key === property);
    const matchingDistributionProp = distributionData.distribution[property];
    newAttributeDistributionData[property] = {
      displayName: matchingSchema?.displayName,
      key: property,
      properties: matchingDistributionProp,
    };
    newAttributeDropdownOptions.push({
      text: matchingSchema?.displayName,
      value: property,
    });
    newAttributeColumns.push({
      key: property,
      label: matchingSchema?.displayName,
      sortKey: property,
      sortable: true,
      enabled: newAttributeColumns.length < 5,
    });
  });
  attributeDistributionData.value = newAttributeDistributionData;
  attributeDropdownOptions.value = newAttributeDropdownOptions;
  const selectedAttributeColumns = cloneDeep(newAttributeColumns).slice(0, 5);
  selectedAttributeColumns.unshift({
    key: 'selected',
    label: '',
    class: 'checkbox-column',
  });
  attributeColumns.value = selectedAttributeColumns;
  availableAttributeColumns.value = newAttributeColumns;
  selectedAttribute.value = newAttributeDropdownOptions[0]?.value || null;
}

/**
 * Update the member list with the members that have been added directly
 * @param members the updated list of members to set
 */
function enrichMemberList(members) {
  const addedRoleMembers = role.value?.role?.addedRoleMembers || [];
  memberList.value = members.map((member) => {
    const isAddedMember = addedRoleMembers.includes(member.id);
    member.editable = isAddedMember;
    return member;
  });
}

/**
 * Queries the members that belong to the given role
 * @param params query parameters
 */
async function queryRoleMembers(params = {}) {
  isQuerying.value = true;
  try {
    if (params.queryString && !isNull(params.queryString)) {
      params._queryFilter = `userName co '${params.queryString}' or givenName co '${params.queryString}' or sn co '${params.queryString}'`;
      delete params.queryString;
    }
    params._sortKeys = `${params.sortDir === 'desc' ? '-' : ''}${params.sortBy || 'userName'}`;
    if (params.currentPage) {
      params._pagedResultsOffset = (params.currentPage - 1) * (params.pageSize || 10);
    }
    const { data } = await getRoleDataById(roleId, status, 'members', params);

    enrichMemberList(data?.result);
    membersCurrentCount.value = data?.totalHits;
  } finally {
    isQuerying.value = false;
  }
}

/**
 * Sets the routing url
 * @param {number} index - currently selected tab index
 */
function tabActivated(index) {
  tabIndex.value = index;
}

/**
 * Retrieves the account from the API and sets the account data.
*/
async function getRole() {
  try {
    const rolePromises = [
      getRoleDataById(roleId, status),
      queryRoleEntitlements(),
      queryRoleMembers(),
      // The distribution endpoint aggregates justification-based membership, which pop-mining
      // drafts don't have — skip the call when the members tab hides the card.
      ...(showAttributeDistribution.value ? [getMemberDistribution(roleId, status)] : [Promise.resolve({ data: {} })]),
    ];
    const results = await Promise.all(rolePromises);
    if (showAttributeDistribution.value) {
      parseAttributeDistribution(results[3].data);
    } else {
      // The members table columns are also derived from the distribution response; without
      // it the table falls back to the default userName column set.
      parseAttributeDistribution({ memberProperties: [], distribution: {} });
    }
    const roleData = { ...results[0].data };
    if (roleData.role.candidateRoleId) {
      const searchParameters = {
        roleStatus: 'candidate',
        _queryFilter: `id eq '${roleData.role.candidateRoleId}'`,
      };
      const { data } = await getRoleList('role', searchParameters);
      const candidate = find(data.result, (r) => r.role.roleId !== roleId && r.role.entitlements?.length);
      let hasAdditionalEntitlements = false;
      if (candidate && candidate.role.entitlements) {
        map(candidate.role.entitlements, (entitlement) => {
          if (roleData.role.entitlements?.includes(entitlement)) {
            hasAdditionalEntitlements = true;
          }
        });
        if (hasAdditionalEntitlements) {
          const candidateData = await getRoleDataById(candidate.role.id, 'candidate', 'entitlements');
          candidateEntitlementList.value = candidateData.data?.result || [];
        }
      }
      candidateRole.value = candidate;
    }
    roleData.glossary = roleData.glossary?.idx?.['/role'] || {};
    role.value = roleData;
    enrichMemberList(memberList.value);
    getMembersTotalCount();
  } catch (e) {
    showErrorMessage(e, i18n.global.t('governance.accessModeling.failedGettingRole'));
  }
}

/**
 * Retrieves the user schema from the API to parse access patterns.
 */
async function getUserSchema() {
  const { data } = await getFilterSchema();
  userSchema.value = data.user;
}

async function deleteItem() {
  try {
    isSaving.value = true;
    await deleteRole(roleId, status);
    router.push({ name: 'AccessModeling' });
    displayNotification('success', i18n.global.t('governance.accessModeling.deleteSuccess'));
  } catch (error) {
    showErrorMessage(error, i18n.global.t('errors.deleteObject', { object: 'role' }));
  } finally {
    isSaving.value = false;
  }
}

/**
 * Show the success modal on save.
 */
function showSuccessModal() {
  bvModal.value.show('successful-submit');
}

/**
 * Updates the local list of columns
 * @param updatedColumnList List of columns to update
 */
function updateColumnList(updatedColumnList) {
  availableAttributeColumns.value = updatedColumnList;
  attributeColumns.value = updatedColumnList.filter((column) => column.enabled);
  attributeColumns.value.unshift({
    key: 'selected',
    label: '',
    class: 'checkbox-column',
  });
}

/**
 * Submit the publish access request (the save flow's submitAction). The
 * publish payload is built from the role's current state; relationships may
 * carry pending entitlement/member updates captured at button click.
 * @param {Object} relationships - Pending entitlement/member updates.
 * @returns {String} The done-step note shown in the progress modal.
 */
async function submitPublishRole(relationships = {}) {
  const { id, roleStatus, ...object } = role.value.role;
  const payload = {
    role: {
      roleId: id,
      status,
      object: {
        ...object,
        ...(relationships?.entitlements ? { entitlements: relationships.entitlements } : {}),
        ...(relationships?.addedRoleMembers ? { addedRoleMembers: relationships.addedRoleMembers } : {}),
      },
      glossary: role.value.glossary,
    },
  };
  const { data } = await requestAction('publishRole', 'publish', null, payload);
  requestId.value = data.id;
  return i18n.global.t('governance.administer.roles.requestProgress.noteRequestCreated', { requestId: data.id });
}

/**
 * Create a draft role from a candidate (the save flow's saveAction), then
 * navigate to it.
 */
async function createDraftRole() {
  const { id, name } = role.value.role;
  const payload = {
    role: {
      candidateRoleId: id,
      name,
    },
  };
  let newRoleId;
  try {
    const { data } = await createRole(payload);
    newRoleId = data.role.id;
    displayNotification('success', i18n.global.t('governance.accessModeling.draftSuccess'));
  } catch (error) {
    showErrorMessage(error, i18n.global.t('errors.savingObject', { object: 'role' }));
  }
  if (newRoleId) {
    router.push({
      name: 'AccessModelingDetails',
      params: {
        status: 'draft',
        roleId: newRoleId,
        tab: 'details',
      },
    });
  }
}

/**
 * Save the role via a direct modifyRole call (the save flow's saveAction).
 * @param {Object} relationships - Pending entitlement/member updates captured
 *   at save time; falls back to the role object's own lists.
 */
async function saveRole(relationships = {}) {
  const {
    name, description, justifications, entitlements, addedRoleMembers,
  } = role.value.role;
  if (role.value.glossary?.idx) {
    delete role.value.glossary.idx;
  }
  const payload = {
    role: {
      ...role.value.role,
      name,
      description,
      justifications: justifications || [],
      entitlements: relationships?.entitlements || entitlements,
      addedRoleMembers: relationships?.addedRoleMembers || addedRoleMembers,
    },
    glossary: {
      ...role.value.glossary,
    } || {},
  };
  delete payload.role.metadata;
  try {
    await modifyRole(roleId, status, payload);
    displayNotification('success', i18n.global.t('governance.accessModeling.roleDetails.saveSuccess'));
    await getRole();
  } catch (error) {
    showErrorMessage(error, i18n.global.t('errors.savingObject', { object: 'role' }));
  }
}

// Explicit saves/publishes run the similarity check first via the shared save
// flow; implicit saves (entitlement/member/justification changes auto-save)
// keep going straight through, for parity with the LCM flow
const saveFlow = useRoleSimilaritySaveFlow({
  // The working entitlement list from the role object — the same list the save
  // payload sends, so the check reflects what is about to be saved
  getEntitlementIds: () => role.value?.role?.entitlements || [],
  getExcludeRoleId: () => roleId,
  openModal: () => bvModal.value.show('role-request-progress-modal'),
  closeModal: () => bvModal.value.hide('role-request-progress-modal'),
  // 'draft' marks the candidate→draft creation; anything else is a modifyRole
  // save carrying pending relationships
  saveAction: (saveArg) => (saveArg === 'draft' ? createDraftRole() : saveRole(saveArg)),
  submitAction: (relationships) => submitPublishRole(relationships),
  onSuccess: showSuccessModal,
  isSavingRef: isSaving,
});
const {
  similarRoles,
  isSimilarityChecking,
  isSubmittingRequest,
  canReviewSimilarRoles,
  progressOutcome,
  similarityThreshold,
  progressSteps,
  modalMode: progressModalMode,
  startSaveFlow,
  runSimilarityStep,
  retryProgressStep,
  confirmSave,
  closeProgressModal,
} = saveFlow;

/**
 * Run the similarity check in the progress modal, then save via modifyRole
 * once the user confirms.
 * @param {Object} relationships - Pending entitlement/member updates.
 */
function saveRoleWithCheck(relationships = {}) {
  return startSaveFlow(relationships, { isRequestFlow: false });
}

/**
 * Run the similarity check in the progress modal, then submit the publish
 * request once the user confirms.
 * @param {Object} relationships - Pending entitlement/member updates.
 */
function publishRoleWithCheck(relationships = {}) {
  return startSaveFlow(relationships, { isRequestFlow: true });
}

/**
 * Run the similarity check in the progress modal, then create the draft role
 * once the user confirms. The candidate role is excluded from the results so
 * it can't match its own entitlements.
 */
function createDraftRoleWithCheck() {
  return startSaveFlow('draft', { isRequestFlow: false });
}

// Draft Role creation makes a new role; the other explicit saves update one
const progressModalTitle = computed(() => (status === 'candidate'
  ? i18n.global.t('governance.administer.roles.requestProgress.title')
  : i18n.global.t('governance.administer.roles.requestProgress.updateTitle')));

/**
 * Queries the entitlements that belong to the given role
 * @param params query parameters
 */
async function updateRoleRelationships(type, operation, data) {
  if (operation === 'load') return; // Role LCM functionality
  const relationshipData = {};
  // Implicit saves skip the similarity check (explicit saves only, matching
  // LCM); they manage the shared busy ref directly since the save flow doesn't
  // drive them
  const implicitSave = async () => {
    isSaving.value = true;
    try {
      await saveRole(relationshipData);
    } finally {
      isSaving.value = false;
    }
  };
  if (type === 'entitlements') {
    let roleEntitlements = role.value.role.entitlements || [];
    map(data, (entitlement) => {
      if (!entitlement.operation) {
        // For components that pass in a global operation, set it on each entitlement for easier processing in this function
        entitlement.operation = operation;
      }
      if (entitlement.operation === 'add') {
        roleEntitlements.push(entitlement.id);
      } else {
        roleEntitlements = filter(roleEntitlements, (id) => id !== entitlement.id);
      }
    });
    relationshipData.entitlements = uniq(roleEntitlements);
    await implicitSave();
  } else if (type === 'members') {
    if (operation === 'add') {
      relationshipData.addedRoleMembers = uniq((role.value.role.addedRoleMembers || []).concat(map(data, (member) => (member.id || member._id))));
      await implicitSave();
    } else if (operation === 'remove') {
      const idsToRemove = map(data, 'id');
      const newMembers = filter((role.value.role.addedRoleMembers || []), (member) => idsToRemove.indexOf(member) < 0);
      relationshipData.addedRoleMembers = newMembers;
      await implicitSave();
    }
  } else if (type === 'justifications') {
    if (!role.value.role.justifications) {
      role.value.role.justifications = [];
    }
    map(data, (justification) => {
      if (justification.operation === 'add') {
        role.value.role.justifications.push(justification.id);
      } else if (justification.operation === 'remove') {
        role.value.role.justifications = filter(role.value.role.justifications, (j) => j !== justification.id);
      }
    });
    role.value.role.justifications = uniq(role.value.role.justifications);
    await saveRole();
  }
}

/**
 * Handles changes to all tabs and saves the updates locally.
 * * * @param {String} tabUpdated - The tab being updated.
 * * * @param {String} operation - The operation being performed.
 * * * @param {Array | Object} data - The data associated with the operation.
 */
async function updateTabData(tabUpdated, operation, data) {
  if (isUndefined(data)) return;
  if (tabUpdated === 'details') {
    role.value.role = {
      ...role.value.role,
      ...data.role,
    };
    role.value.glossary = {
      ...role.value.glossary,
      ...data.glossary,
    };
  }
  isFormChanged.value = true;
}

onBeforeMount(async () => {
  isFormChanged.value = false;
  const matchedTab = tabs.value
    .findIndex((key) => key === route.params.tab);
  tabIndex.value = matchedTab > -1 ? matchedTab : 0;
  setBreadcrumb('/access-modeling', i18n.global.t('governance.accessModeling.title'));
  isLoading.value = true;
  await getUserSchema();
  await getGlossarySchemaData();
  await getRole();
  isLoading.value = false;
});

</script>

<style lang="scss" scoped>
.access-card {
  height: 325px;
}

.save-button {
  margin-right: 5px;
}

.badge-col {
  text-align: center;
}
</style>
