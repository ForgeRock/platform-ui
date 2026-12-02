<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div class="certification-task-container">
    <FrCertificationToolbar
      :actor-id="actorId"
      :campaign-details="campaignDetails"
      :hide-sign-off="hideSignOff"
      :is-complete="isComplete"
      :is-saving="isSaving"
      :task-status="taskStatus"
      @change-saving="setSaving"
      @review-forwarded="goToBackUrl"
      @sign-off="signOff" />
    <p
      v-if="loadFailed"
      class="lead text-center m-5">
      {{ $t("pages.loadPage.errorLoadingPage") }}
    </p>
    <template v-else>
      <FrCertificationDetails
        :totals="totals"
        :campaign-details="campaignDetails"
        :is-loading="isDetailsLoading" />
      <div class="border-top position-relative">
        <template v-if="!isGroupByAccount">
          <BTabs
            v-bv-tabs-a11y
            :nav-class="['fr-tabs', 'pl-4', { 'd-none': hideTabs}]"
            data-testid="certification-tasklist-tabs"
            lazy>
            <BTab
              v-for="tab in grantTypeTabs"
              :key="tab.key"
              title-link-class="py-4 text-capitalize"
              :data-testid="`cert-${tab.key}-tab`"
              :title="tab.label">
              <FrTaskList
                v-if="campaignId && actorId"
                :certification-grant-type="tab.key"
                :campaign-id="campaignId"
                :campaign-details="campaignDetails"
                :refresh-tasks="refreshTasks"
                :is-admin="isAdmin"
                :show-risk-score="showRiskScore"
                :actor-id="actorId"
                :task-status="taskStatus"
                :self-user-id="actorId"
                :exclude-self="showOwnAccessTab"
                @hide-group-by="hideGroupBy"
                @change-saving="setSaving"
                @check-progress="checkInProgress"
                @refresh-complete="refreshTasks = false"
                @signed-off="hideSignOff = true;"
                @set-totals="setTotals"
                @update-details="getCertificationDetails" />
            </BTab>
            <BTab
              v-if="showOwnAccessTab"
              title-link-class="py-4 text-capitalize"
              data-testid="cert-own-access-tab"
              :title="$t('governance.certificationTask.certificationTabs.ownAccess')">
              <BTabs
                v-if="ownAccessSubTabs.length > 1"
                v-bv-tabs-a11y
                nav-class="fr-tabs pl-3"
                data-testid="cert-own-access-subtabs"
                lazy>
                <BTab
                  v-for="subTab in ownAccessSubTabs"
                  :key="subTab.key"
                  title-link-class="py-3 text-capitalize"
                  :data-testid="`cert-own-access-${subTab.key}-subtab`"
                  :title="subTab.label">
                  <FrTaskList
                    v-if="campaignId && actorId"
                    :certification-grant-type="subTab.key"
                    :campaign-id="campaignId"
                    :campaign-details="campaignDetails"
                    :refresh-tasks="refreshTasks"
                    :is-admin="isAdmin"
                    :show-risk-score="showRiskScore"
                    :actor-id="actorId"
                    :task-status="taskStatus"
                    :self-user-id="actorId"
                    disable-decisions
                    @change-saving="setSaving"
                    @check-progress="checkInProgress"
                    @refresh-complete="refreshTasks = false"
                    @signed-off="hideSignOff = true;"
                    @set-totals="setTotals"
                    @update-details="getCertificationDetails" />
                </BTab>
              </BTabs>
              <FrTaskList
                v-else-if="campaignId && actorId"
                :certification-grant-type="ownAccessSubTabs[0]?.key"
                :campaign-id="campaignId"
                :campaign-details="campaignDetails"
                :refresh-tasks="refreshTasks"
                :is-admin="isAdmin"
                :show-risk-score="showRiskScore"
                :actor-id="actorId"
                :task-status="taskStatus"
                :self-user-id="actorId"
                disable-decisions
                @change-saving="setSaving"
                @check-progress="checkInProgress"
                @refresh-complete="refreshTasks = false"
                @signed-off="hideSignOff = true;"
                @set-totals="setTotals"
                @update-details="getCertificationDetails" />
            </BTab>
          </BTabs>
        </template>
        <FrTaskListGroupBy
          v-else
          certification-grant-type="accounts"
          :campaign-id="campaignId"
          :campaign-details="campaignDetails"
          :refresh-tasks="refreshTasks"
          :is-admin="isAdmin"
          :show-risk-score="showRiskScore"
          :actor-id="actorId"
          :show-group-by="isGroupByAccount"
          :task-status="taskStatus"
          @change-saving="setSaving"
          @check-progress="checkInProgress"
          @refresh-complete="refreshTasks = false"
          @signed-off="hideSignOff = true;"
          @set-totals="setTotals"
          @update-details="getCertificationDetails"
        />
        <FrField
          v-if="showGroupByField"
          class="mb-4 text-capitalize group-by-position"
          v-model="isGroupByAccount"
          name="certificationGroupByAccount"
          testid="certification-group-by-account"
          type="checkbox"
          :label="$t('governance.certificationTask.certificationTabs.groupByAccount')" />
      </div>
    </template>
    <FrDecisionsCompleteModal
      modal-id="certification-task-decisions-complete-modal"
      :campaign="campaignDetails"
      :totals="totals"
      :ok-function="signOff" />
  </div>
</template>

<script>
import useBreadcrumb from '@forgerock/platform-shared/src/composables/breadcrumb';
import { uiTypeMap } from '@forgerock/platform-shared/src/views/Governance/Certification/Templates/templateTypes';
import {
  BTabs,
  BTab,
} from 'bootstrap-vue';
import bvTabsA11y from '@forgerock/platform-shared/src/directives/bvTabsA11y';
import {
  getCertificationDetails,
  getInProgressTasksByCampaign,
  getCertificationTasksListByCampaign,
  signOffCertificationTasks,
} from '@forgerock/platform-shared/src/api/governance/CertificationApi';
import { getBasicFilter } from '@forgerock/platform-shared/src/utils/governance/filters';
import NotificationMixin from '@forgerock/platform-shared/src/mixins/NotificationMixin';
import FrField from '@forgerock/platform-shared/src/components/Field';
import FrCertificationDetails from './TaskHeader/CertificationDetails';
import FrCertificationToolbar from './TaskHeader/CertificationToolbar';
import FrTaskList from './TaskList';
import FrDecisionsCompleteModal from './TaskList/modals/DecisionsCompleteModal/DecisionsCompleteModal';
import FrTaskListGroupBy from './TaskListGroupBy';

const OWN_ACCESS_ELIGIBLE_GRANT_TYPES = ['accounts', 'entitlements', 'roles', 'identityProfile'];

export default {
  name: 'CertificationTask',
  mixins: [
    NotificationMixin,
  ],
  components: {
    BTab,
    BTabs,
    FrCertificationDetails,
    FrCertificationToolbar,
    FrDecisionsCompleteModal,
    FrField,
    FrTaskList,
    FrTaskListGroupBy,
  },
  directives: {
    'bv-tabs-a11y': bvTabsA11y,
  },
  props: {
    isAdmin: {
      type: Boolean,
      default: false,
    },
    // Whether the viewer may see the risk score column (hosts pass the
    // SharedStore.riskScoresEnabled config; enduser also checks the risk
    // score roles) — threaded to every task list
    showRiskScore: {
      type: Boolean,
      default: false,
    },
  },
  setup() {
    const { setBreadcrumb } = useBreadcrumb();
    return { setBreadcrumb };
  },
  data() {
    return {
      actorId: null,
      campaignDetails: {},
      campaignId: null,
      certifierId: null,
      hideSignOff: true,
      isDetailsLoading: false,
      isSaving: false,
      loadFailed: false,
      refreshTasks: false,
      taskStatus: null,
      totals: null,
      isGroupByAccount: false,
      showGroupByAccount: true,
      backUrl: '/access-reviews',
      notifiedUserOfCompletion: false,
      certifierHasOwnItems: false,
      certifierOwnItemCounts: null,
    };
  },
  computed: {
    hideTabs() {
      return this.grantTypeTabs.length === 1 && !this.showOwnAccessTab;
    },
    showOwnAccessTab() {
      if (!(this.campaignDetails.allowSelfCertification === false
        || this.campaignDetails.selfCertificationRule === 'none')) {
        return false;
      }
      if (!this.ownAccessSubTabs.some((tab) => OWN_ACCESS_ELIGIBLE_GRANT_TYPES.includes(tab.key))) {
        return false;
      }
      return this.certifierHasOwnItems;
    },
    showOwnAccessCandidate() {
      return (this.campaignDetails.allowSelfCertification === false
        || this.campaignDetails.selfCertificationRule === 'none')
        && this.ownAccessSubTabs.some((tab) => OWN_ACCESS_ELIGIBLE_GRANT_TYPES.includes(tab.key));
    },
    ownAccessSubTabs() {
      return this.grantTypeTabs.filter((tab) => OWN_ACCESS_ELIGIBLE_GRANT_TYPES.includes(tab.key)
        && (this.certifierOwnItemCounts === null || this.certifierOwnItemCounts[tab.key] > 0));
    },
    grantTypeTabs() {
      const tabs = [];
      // agentProfile items are the agent account records themselves (no linked user);
      // the agentProfile tab is the single review view, so no accounts tab
      if (this.isAccountTargetFilter && this.campaignDetails.certificationType !== uiTypeMap.AGENTPROFILE) {
        tabs.push({
          key: 'accounts',
          label: this.$t('governance.certificationTask.certificationTabs.accounts'),
        });
      }
      if (this.isEntitlementTargetFilter) {
        tabs.push({
          key: 'entitlements',
          label: this.$t('governance.certificationTask.certificationTabs.entitlements'),
        });
      }
      if (this.isRoleTargetFilter) {
        tabs.push({
          key: 'roles',
          label: this.$t('common.roles'),
        });
      }
      if (this.isEntitlementCompositionTargetFilter) {
        tabs.push({
          key: 'entitlementComposition',
          label: this.$t('governance.certificationTask.certificationTabs.entitlementComposition'),
        });
      }
      if (this.isIdentityProfileTargetFilter) {
        tabs.push({
          key: 'identityProfile',
          label: this.$t('governance.certificationTask.certificationTabs.identityProfile'),
        });
      }
      if (this.campaignDetails.certificationType === uiTypeMap.AGENTPROFILE) {
        tabs.push({
          key: 'agentProfile',
          label: this.$t('governance.certificationTask.certificationTabs.agentProfile'),
        });
      }
      // agentAccess campaigns generate only the standard grant item types
      // (accountGrant/entitlementGrant/roleMembership) — the grant tabs above
      // already cover every item, so no agentAccess tab
      if (this.isRoleCompositionTargetFilter) {
        tabs.push({
          key: 'roleComposition',
          label: this.$t('governance.certificationTask.certificationTabs.roleComposition'),
        });
      }
      if (this.isResourceTargetFilter) {
        tabs.push({
          key: 'resource',
          label: this.isNonHumanIdentityTargetFilter
            ? this.$t('governance.certificationTask.certificationTabs.nonHumanIdentity')
            : this.$t('governance.certificationTask.certificationTabs.resource'),
        });
      }
      return tabs;
    },
    isComplete() {
      return this.totals?.NONE === undefined;
    },
    isEntitlementCertificationType() {
      return this.campaignDetails.certificationType === 'entitlement';
    },
    isAccountTargetFilter() {
      return this.isGrantType('accountGrant');
    },
    isEntitlementTargetFilter() {
      return this.isGrantType('entitlementGrant');
    },
    isRoleTargetFilter() {
      return this.isGrantType('roleMembership');
    },
    isEntitlementCompositionTargetFilter() {
      return this.isGrantType('entitlement');
    },
    isIdentityProfileTargetFilter() {
      return this.campaignDetails.certificationType === uiTypeMap.IDENTITYPROFILE;
    },
    isRoleCompositionTargetFilter() {
      return this.isGrantType('role');
    },
    isResourceTargetFilter() {
      return this.isGrantType('resource');
    },
    isNonHumanIdentityTargetFilter() {
      return this.campaignDetails.certificationType === uiTypeMap.NONHUMANIDENTITY;
    },
    showGroupByField() {
      return this.isAccountTargetFilter && this.isEntitlementTargetFilter && !this.isRoleTargetFilter && this.showGroupByAccount;
    },
  },
  methods: {
    checkCertifierOwnItems() {
      const selfId = this.actorId?.replace(/^managed\/user\//, '');
      const eligibleTabs = this.grantTypeTabs.filter((tab) => OWN_ACCESS_ELIGIBLE_GRANT_TYPES.includes(tab.key));
      const typeByTabKey = {
        accounts: 'accountGrant',
        entitlements: 'entitlementGrant',
        roles: 'roleMembership',
        identityProfile: 'user',
      };
      const queries = eligibleTabs.map((tab) => getCertificationTasksListByCampaign(
        { pageSize: 1, pageNumber: 0 },
        this.campaignId,
        {
          targetFilter: {
            operator: 'AND',
            operand: [
              getBasicFilter('EQUALS', 'decision.certification.actors.id', this.actorId),
              getBasicFilter('EQUALS', 'item.type', typeByTabKey[tab.key]),
              getBasicFilter('EQUALS', 'user.id', selfId),
            ],
          },
        },
      )
        .then(({ data }) => ({ key: tab.key, count: data.totalCount }))
        .catch(() => ({ key: tab.key, count: null })));

      Promise.all(queries).then((results) => {
        const counts = {};
        results.forEach(({ key, count }) => {
          counts[key] = count;
        });
        this.certifierOwnItemCounts = counts;
        this.certifierHasOwnItems = results.some(({ count }) => count > 0);
      });
    },
    getCertificationDetails() {
      this.isDetailsLoading = true;

      getCertificationDetails(this.campaignId)
        .then(({ data }) => {
          this.loadFailed = false;
          this.campaignDetails = data;
          this.actorId = this.$route.query.actorId;
          if (this.showOwnAccessCandidate) {
            this.checkCertifierOwnItems();
          }
        })
        .catch((error) => {
          this.loadFailed = true;
          this.showErrorMessage(error, this.$t('governance.certificationTask.errors.certificationDetailError'));
        })
        .finally(() => {
          this.isDetailsLoading = false;
        });
    },
    setSaving() {
      this.isSaving = !this.isSaving;
    },
    checkInProgress() {
      getInProgressTasksByCampaign(this.campaignId, this.isAdmin, this.taskStatus, this.actorId).then(({ data }) => {
        // verifies if the user has at least one sign-off permission for line items
        const atLeastOneSignoffPermission = (item) => {
          const reviewer = item.decision.certification.actors.find((actor) => actor.id === this.actorId);
          return reviewer?.permissions?.signoff;
        };
        const hasSignoffPermission = data.result.some(atLeastOneSignoffPermission);
        this.hideSignOff = !data.result.length || !hasSignoffPermission;
      });
    },
    signOff() {
      this.setSaving();
      this.$bvModal.hide('certification-task-decisions-complete-modal'); // Close modal if open
      signOffCertificationTasks(this.campaignDetails.id, this.actorId)
        .catch((error) => {
          this.showErrorMessage(error, this.$t('governance.certificationTask.errors.signOffError'));
        }).finally(() => {
          this.refreshTasks = true;
          this.setSaving();
          if (this.isComplete) {
            this.goToBackUrl();
          }
        });
    },
    goToBackUrl() {
      this.$router.push(this.backUrl);
    },
    hideGroupBy() {
      this.isGroupByAccount = false;
      this.showGroupByAccount = false;
    },
    /**
     * Verifies if a grant type is present in the campaign using the target filter types property.
     * @param {string} type - type of grant
     */
    isGrantType(type) {
      return this.campaignDetails.targetFilter?.type?.includes(type);
    },
    setTotals(totals) {
      const areAllItemsCompleted = totals?.total > 0 && (totals?.NONE === 0 || totals?.NONE === undefined);
      const isActiveTask = this.taskStatus === 'active';
      // If task is active, all items are completed, and user has not been notified on this visit, show the modal.
      if (!this.notifiedUserOfCompletion && isActiveTask && areAllItemsCompleted) {
        this.$bvModal.show('certification-task-decisions-complete-modal');
        this.notifiedUserOfCompletion = true; // Once set to true the modal will not show again unless the user leaves and comes back or reloads
      }
      this.totals = totals;
    },
  },
  mounted() {
    this.campaignId = this.$route?.params?.campaignId;
    this.actorId = this.$route.query.actorId;
    this.taskStatus = this.$route.query.taskStatus;
    this.getCertificationDetails();
    if (this.isAdmin) {
      this.backUrl = `/certification/campaigns/${this.campaignId}/access-reviews`;
    }
    this.setBreadcrumb(this.backUrl, this.$t('governance.certificationTask.backLink'));
  },
};
</script>
<style lang="scss" scoped>
  .certification-task-container {
    background-color: var(--bg-white);
    min-height: 100vh;
  }
  /* Anchors have no href (see v-bv-tabs-a11y) — restore the pointer cursor. */
  .certification-task-container :deep(.fr-tabs .nav-link) {
    cursor: pointer;
  }
  .group-by-position {
    position: absolute;
    top: 25px;
    right: 45px;
  }
</style>
