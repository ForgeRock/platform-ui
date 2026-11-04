<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div>
    <!-- Status Card -->
    <BCard
      class="mb-4"
      data-testid="status-card"
    >
      <BRow class="align-items-center">
        <BCol cols="4">
          <h5 class="mb-0">
            {{ $t('governance.certificationDetails.statusCardLabel') }}
          </h5>
        </BCol>
        <BCol cols="4">
          <BBadge
            data-testid="status-badge"
            :variant="statusVariants[campaign.status]"
          >
            {{ getStatusCampaignTranslationLabel(campaign.status) }}
          </BBadge>
        </BCol>
        <BCol
          v-if="campaign.status !== CampaignStates.EXPIRED && campaign.status !== CampaignStates.CLOSED && campaign.status !== CampaignStates.COMPLETE && campaign.status !== CampaignStates.CANCELLED"
          cols="4"
        >
          <FrActionsMenu
            right
            toggle-class="font-weight-normal campaign-actions-toggle"
          >
            <template #button-content>
              {{ $t('common.actions') }}
            </template>
              <BDropdownItem
                v-if="isCampaignOwnerOrAdmin && canEditCampaign"
                data-testid="edit-details-button"
                @click="$bvModal.show('EditDetailsModal')"
              >
                <FrIcon
                  icon-class="mr-2"
                  name="edit" />
                {{ $t('governance.certificationDetails.editDetailsButtonText') }}
              </BDropdownItem>
              <BDropdownItem
                v-if="showCampaignsActions"
                data-testid="update-deadline-button"
                @click="$bvModal.show('UpdateDeadlineModal')"
              >
                <FrIcon
                  icon-class="mr-2"
                  name="event" />
                {{ $t('governance.certificationDetails.updateDeadlineButtonText') }}
              </BDropdownItem>
              <BDropdownItem
                v-if="isRevokesExportable"
                data-testid="export-revocation-decisions-button"
                :disabled="isRevokesExporting"
                @click="$emit('exportRevokes')"
              >
                <FrIcon
                  icon-class="mr-2"
                  name="file_download" />
                {{ $t('governance.certificationDetails.exportRevocationDecisions') }}
              </BDropdownItem>
              <BDropdownItem
                v-if="campaign.status === CampaignStates.STAGING"
                data-testid="delete-campaign-button"
                @click="$bvModal.show('DeleteCampaignModal')"
              >
                <FrIcon
                  icon-class="mr-2"
                  name="delete" />
                {{ $t('governance.certificationDetails.deleteCampaignButtonText') }}
              </BDropdownItem>
              <BDropdownItem
                v-if="campaign.status === CampaignStates.STAGING"
                data-testid="activate-campaign-button"
                @click="$bvModal.show('ActivateCampaignModal')"
              >
                <FrIcon
                  icon-class="mr-2"
                  name="play_circle" />
                {{ $t('common.activate') }}
              </BDropdownItem>
              <BDropdownItem
                v-if="showCampaignsActions"
                data-testid="cancel-campaign-button"
                class="campaign-cancel-item"
                @click="$bvModal.show('CancelCampaignModal')"
              >
                <FrIcon
                  icon-class="mr-2"
                  name="cancel" />
                {{ $t('governance.certificationDetails.cancelCampaignButtonText') }}
              </BDropdownItem>
          </FrActionsMenu>
        </BCol>
      </BRow>
    </BCard>
    <!-- Campaign Details -->
    <BCard
      class="mb-4"
      data-testid="campaign-details-card"
    >
      <h2 class="h5 mb-4">
        {{ $t('governance.certificationDetails.campaingDetailsCardTitle') }}
      </h2>
      <BRow class="align-items-stretch">
        <BCol
          class="d-flex align-items-center justify-content-center"
          lg="6"
        >
          <FrCircleProgressBar
            data-testid="campaign-progress"
            :progress="progress"
            :size="256"
          >
            <template #count="{ count }">
              <h1 class="mb-0 display-4">
                {{ count.currentValue }}%
              </h1>
            </template>
            <template #caption>
              <p data-testid="campaign-progress-caption-text">
                {{
                  $t('governance.certificationDetails.campaignProgressCaptionText', {
                    complete: campaign.statistics?.primaryReviewer?.complete ?? 0,
                    total: campaign.statistics?.primaryReviewer?.total ?? 0,
                  })
                }}
              </p>
              <BButton
                variant="link"
                @click="goToAccessReviews"
              >
                {{ $t('governance.certificationDetails.accessReviewsLink') }}
              </BButton>
            </template>
          </FrCircleProgressBar>
        </BCol>
        <BCol lg="6">
          <BRow>
            <BCol
              cols="12"
              lg="6"
            >
              <dl data-testid="owner-info">
                <dt>
                  <small>{{ $t('governance.certificationDetails.campaignOwnerLabel') }}</small>
                </dt>
                <dd>
                  <div class="owner-info media align-items-center">
                    <BImg
                      class="mr-3 rounded-circle size-28"
                      :alt="campaignOwnerName"
                      :src="campaign.ownerInfo.profileImage || require('@forgerock/platform-shared/src/assets/images/avatar.png')"
                    />
                    <div class="owner-name media-body">
                      <div class="mb-0">
                        {{ campaignOwnerName }}
                      </div>
                      <div>
                        <small class="text-secondary m-0">
                          {{ campaign.ownerInfo.userName }}
                        </small>
                      </div>
                    </div>
                  </div>
                </dd>
              </dl>
            </BCol>
            <BCol
              cols="12"
              lg="6"
            >
              <dl data-testid="campaign-duration">
                <dt>
                  <small>{{ $t('governance.certificationDetails.campaignDurationLabel') }}</small>
                </dt>
                <dd>{{ campaignDuration }}</dd>
              </dl>
            </BCol>
            <BCol cols="6">
              <dl data-testid="campaign-start-date">
                <dt>
                  <small>{{ $t('governance.certificationDetails.campaignStartDateLabel') }}</small>
                </dt>
                <dd>{{ campaignStartDate }}</dd>
              </dl>
            </BCol>
            <BCol cols="6">
              <dl data-testid="campaign-deadline-date">
                <dt>
                  <small>{{ $t('governance.certificationDetails.campaignDeadlineLabel') }}</small>
                </dt>
                <dd class="d-flex align-items-center">
                  <span
                    v-if="campaign.status === 'in-progress'">
                    {{ campaignDeadlineFormatted }}
                  </span>
                  <FrIcon
                    v-else-if="campaign.status === 'expiring'"
                    icon-class="text-warning ml-2"
                    name="report_problem">
                    <template #prepend>
                      {{ campaignDeadlineFormatted }}
                    </template>
                  </FrIcon>
                  <FrIcon
                    v-else-if="campaign.status === 'overdue'"
                    icon-class="text-danger ml-1"
                    name="error_outline">
                    <template #prepend>
                      {{ campaignDeadlineFormatted }}
                    </template>
                  </FrIcon>
                </dd>
              </dl>
            </BCol>
          </BRow>
          <dl data-testid="campaign-description">
            <dt>
              <small>{{ $t('governance.certificationDetails.campaignDescriptionLabel') }}</small>
            </dt>
            <dd>
              <p class="max-lines max-lines-3 mb-2">
                {{ campaign.description }}
              </p>
              <BButton
                class="p-0"
                data-testid="show-description-button"
                variant="link"
                @click="$bvModal.show('ShowDescription')"
              >
                {{ $t('governance.certificationDetails.campaignDescriptionReadMoreLinkText') }}
              </BButton>
            </dd>
          </dl>
        </BCol>
      </BRow>
    </BCard>
    <!-- Charts -->
    <BRow class="align-items-stretch">
      <BCol
        class="mb-4"
        lg="4"
      >
        <FrVisualizationCard
          v-if="isEntitlementComposition || isIdentityProfile || isRoleComposition || isResource || isNhi"
          class="h-100"
          data-testid="chart-previous-decision"
          :title="$t('governance.certificationDetails.previousDecisionChartLabel')"
          :tooltip="$t('governance.certificationDetails.previousDecisionChartTooltip')"
        >
          <template #chart>
            <FrPieChart
              id="previous-decision-pie-chart"
              :height="120"
              :radius="50"
              :data="previousDecisionChart"
              :stroke-width="1"
              :width="120"
            />
          </template>
        </FrVisualizationCard>
        <FrVisualizationCard
          v-else
          class="h-100"
          data-testid="chart-users"
          :title="$t('governance.certificationDetails.usersChartLabel')"
          :tooltip="$t('governance.certificationDetails.usersChartTooltip')"
        >
          <template #chart>
            <FrPieChart
              id="users-pie-chart"
              :height="120"
              :radius="50"
              :data="campaignUsers"
              :stroke-width="1"
              :width="120"
            />
          </template>
        </FrVisualizationCard>
      </BCol>
      <BCol
        class="mb-4"
        lg="4"
      >
        <FrVisualizationCard
          class="h-100"
          data-testid="chart-decisions-breakdown"
          :title="$t('governance.certificationDetails.decisionsBreakdownChartLabel')"
          :tooltip="$t('governance.certificationDetails.decisionsBreakdownChartTooltip')"
        >
          <template #chart>
            <FrPieChart
              id="decisions-pie-chart"
              :height="120"
              :radius="50"
              :data="decisionsBreakdown"
              :no-data-label="noDataLabel"
              :stroke-width="1"
              :width="120"
            />
          </template>
        </FrVisualizationCard>
      </BCol>
      <BCol
        class="mb-4"
        lg="4"
      >
        <FrVisualizationCard
          class="h-100"
          data-testid="chart-decisions-by-app"
          :title="$t('governance.certificationDetails.decisionsByAppChartLabel')"
          :tooltip="$t('governance.certificationDetails.decisionsByAppChartTooltip')"
        >
          <template #chart>
            <FrPieChart
              id="application-pie-chart"
              :height="120"
              :radius="50"
              :data="decisionsByApp"
              :no-data-label="$t('governance.certificationDetails.decisionsByAppChartNoApplicationsLabel')"
              :stroke-width="1"
              :width="120"
            />
          </template>
        </FrVisualizationCard>
      </BCol>
    </BRow>
    <!-- Modals -->
    <FrUpdateDeadlineModal
      :loading="isUpdateDeadlineInProgress"
      @update-deadline="updateDeadline"
    />
    <FrEditDetailsModal
      :loading="isEditDetailsInProgress"
      :current-title="campaign.name"
      :current-owner="campaign.ownerInfo"
      @save="saveEditDetails"
    />
    <FrActivateCampaignModal @activate-campaign="activateCampaign" />
    <FrCancelCampaignModal @cancel-campaign="cancelCampaign" />
    <FrDeleteCampaignModal @delete-campaign="deleteCampaign" />
    <BModal
      id="ShowDescription"
      no-close-on-backdrop
      ok-only
      ok-variant="outline-primary"
      size="lg"
      title-class="h5"
      title-tag="h2"
      :ok-title="$t('governance.certificationDetails.showDescriptionModal.closeButtonText')"
      :title="$t('governance.certificationDetails.showDescriptionModal.title')">
      <div class="mb-4 d-block">
        {{ campaign.description }}
      </div>
    </BModal>
  </div>
</template>

<script>
import {
  BBadge,
  BButton,
  BCard,
  BCol,
  BDropdownItem,
  BImg,
  BModal,
  BRow,
} from 'bootstrap-vue';
import CertificationMixin from '@forgerock/platform-shared/src/mixins/Governance/Certification';
import dayjs from 'dayjs';
import FrActionsMenu from '@forgerock/platform-shared/src/components/ActionsMenu/ActionsMenu';
import FrCircleProgressBar from '@forgerock/platform-shared/src/components/CircleProgressBar';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrPieChart from '@forgerock/platform-shared/src/components/Visualization/Charts/PieChart';
import FrVisualizationCard from '@forgerock/platform-shared/src/components/Visualization/VisualizationCard';
import NotificationMixin from '@forgerock/platform-shared/src/mixins/NotificationMixin/';
import { CampaignStates } from '@forgerock/platform-shared/src/utils/governance/types';
import {
  updateCampaignDeadline,
  updateCampaign,
  activateCampaign,
  cancelCampaign,
  deleteCampaign,
} from '@forgerock/platform-shared/src/api/governance/CampaignApi';
import { getCampaignDuration } from '@forgerock/platform-shared/src/views/Governance/utils/certification';
import { DATE_FORMAT_MMM_D_COMMA_YYYY } from '@forgerock/platform-shared/src/utils/constants';
import { REVOKES_EXPORTABLE_CAMPAIGN_STATUSES } from '@forgerock/platform-shared/src/views/Governance/utils/revokeExportFilter';
import { uiTypeMap } from '../../../Templates/templateTypes';
import FrActivateCampaignModal from './ActivateCampaignModal';
import FrCancelCampaignModal from './CancelCampaignModal';
import FrDeleteCampaignModal from './DeleteCampaignModal';
import FrEditDetailsModal from './EditDetailsModal';
import FrUpdateDeadlineModal from './UpdateDeadlineModal';

export default {
  name: 'CampaignDetailsOverview',
  components: {
    BBadge,
    BButton,
    BCard,
    BCol,
    BDropdownItem,
    BImg,
    BModal,
    BRow,
    FrActionsMenu,
    FrEditDetailsModal,
    FrIcon,
    FrUpdateDeadlineModal,
    FrPieChart,
    FrVisualizationCard,
    FrActivateCampaignModal,
    FrCancelCampaignModal,
    FrDeleteCampaignModal,
    FrCircleProgressBar,
  },
  mixins: [
    CertificationMixin,
    NotificationMixin,
  ],
  props: {
    campaign: {
      type: Object,
      required: true,
    },
    isRevokesExporting: {
      type: Boolean,
      default: false,
    },
    /**
     * IGA-1116: whether the current caller may take the revokes worklist
     * out of the product (campaign owner or governance admin). Owned by the
     * parent, which knows the current user.
     */
    isCampaignOwnerOrAdmin: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      campaignDeadline: this.campaign.deadline,
      CampaignStates,
      isActivateCamapignInProgress: false,
      isCancelCamapignInProgress: false,
      isDeleteCamapignInProgress: false,
      isEditDetailsInProgress: false,
      isUpdateDeadlineInProgress: false,
      noDataLabel: this.$t('governance.certificationDetails.decisionsBreakdownChartNoDecisionsLabel'),
      statusVariant: null,
      statusVariants: {
        active: 'success',
        cancelled: 'light',
        closed: 'light',
        completed: 'success',
        creating: 'warning',
        expired: 'danger',
        expiring: 'warning',
        'in-progress': 'success',
        overdue: 'danger',
        pending: 'light',
        staging: 'light',
        'signed-off': 'success',
      },
      styles: {
        blue: '#1a73e8',
        green: '#22a75f',
        orchid: '#ba4de1',
        skyblue: '#61e2e2',
        yellow: '#ffb946',
        whitesmoke: '#f5f7f9',
      },
    };
  },
  computed: {
    campaignOwnerName() {
      return this.$t('governance.certificationDetails.ownerNameLabel', {
        givenName: this.campaign.ownerInfo.givenName,
        sn: this.campaign.ownerInfo.sn,
      });
    },
    campaignDuration() {
      return getCampaignDuration(this.campaign.stageDuration);
    },
    campaignStartDate() {
      return this.campaign.startDate ? dayjs(this.campaign.startDate).format(DATE_FORMAT_MMM_D_COMMA_YYYY) : '–';
    },
    campaignDeadlineFormatted() {
      return this.campaignDeadline ? dayjs(this.campaignDeadline).format(DATE_FORMAT_MMM_D_COMMA_YYYY) : '–';
    },
    campaignUsers() {
      const usersChartColors = {
        new: this.styles.green,
        previous: this.styles.blue,
      };
      return Object.entries(this.campaign.statistics?.userCount || {})
        .map(([key, value]) => ({
          label: this.$t(`governance.certificationDetails.usersChartItemsLabel.${key}`),
          color: usersChartColors[key],
          value,
        }));
    },
    decisionsBreakdown() {
      const decisionsBreakdownChartColors = {
        certify: this.styles.green,
        revoke: this.styles.blue,
        exception: this.styles.yellow,
      };
      return Object.entries(this.campaign.statistics?.currentDecision || {})
        .filter(([key]) => Object.keys(decisionsBreakdownChartColors).includes(key))
        .map(([key, value]) => ({
          label: this.$t(`governance.certificationDetails.decisionsBreakdownChartItemsLabel.${key}`),
          color: decisionsBreakdownChartColors[key],
          value,
        }));
    },
    decisionsByApp() {
      const colors = [this.styles.green, this.styles.blue, this.styles.yellow, this.styles.orchid, this.styles.skyblue];
      const result = Object.entries(this.campaign.statistics.decisionsByApplication || {})
        .sort(([, valueA], [, valueB]) => valueB - valueA)
        .reduce((acc, [key, value], index) => {
          if (index < 5) {
            acc.push({
              color: colors[index],
              label: key,
              value,
            });
          } else {
            if (index === 5) {
              acc[4].label = this.$t('governance.certificationDetails.decisionsBreakdownChartItemsLabelOther');
            }
            acc[4].value += value;
          }
          return acc;
        }, []);
      if (result.length === 0) {
        return [{ label: '', value: 0, color: this.styles.whitesmoke }];
      }
      return result;
    },
    progress() {
      const progress = this.campaign.progress * 100;
      return progress >= 50
        ? Math.floor(progress)
        : Math.ceil(progress);
    },
    showCampaignsActions() {
      const excludeStatuses = [CampaignStates.STAGING, CampaignStates.COMPLETE, CampaignStates.SIGNED_OFF];
      return !excludeStatuses.includes(this.campaign.status);
    },
    isEntitlementComposition() {
      return this.campaign.certificationType === uiTypeMap.ENTITLEMENTCOMPOSITION;
    },
    isIdentityProfile() {
      return this.campaign.certificationType === uiTypeMap.IDENTITYPROFILE;
    },
    isRoleComposition() {
      return this.campaign.certificationType === uiTypeMap.ROLECOMPOSITION;
    },
    isResource() {
      return this.campaign.certificationType === uiTypeMap.RESOURCE;
    },
    isNhi() {
      return this.campaign.certificationType === uiTypeMap.NONHUMANIDENTITY;
    },
    canEditCampaign() {
      return this.campaign.status === CampaignStates.IN_PROGRESS || this.campaign.status === CampaignStates.EXPIRING;
    },
    /**
     * IGA-1116: the revokes worklist is an owner/admin remediation artifact,
     * not a reviewer report — the item shows only for those callers, and
     * only once the campaign is signed-off (the filter selects signed-off
     * certifications, which cannot exist before that).
     */
    isRevokesExportable() {
      return this.isCampaignOwnerOrAdmin
        && REVOKES_EXPORTABLE_CAMPAIGN_STATUSES.includes(this.campaign?.status);
    },
    previousDecisionChart() {
      const colors = [this.styles.green, this.styles.blue];
      const stats = this.campaign.statistics?.previousDecision || {};
      const previouslyReviewed = stats.previouslyReviewed || 0;
      const total = stats.total || 0;
      const neverCertified = Math.max(total - previouslyReviewed, 0);

      return [
        {
          color: colors[0],
          label: this.$t('governance.certificationDetails.previousDecisionChartItemsLabel.previouslyReviewed'),
          value: previouslyReviewed,
        },
        {
          color: colors[1],
          label: this.$t('governance.certificationDetails.previousDecisionChartItemsLabel.neverCertified'),
          value: neverCertified,
        },
      ];
    },
  },
  methods: {
    updateDeadline(newDeadline) {
      this.isUpdateDeadlineInProgress = true;
      updateCampaignDeadline(this.campaign.id, newDeadline).then((response) => {
        this.campaignDeadline = response.deadline;
        this.displayNotification('success', this.$t('governance.certificationDetails.deadlineSuccessfullyUpdatedMessage'));
        this.$bvModal.hide('UpdateDeadlineModal');
      }).catch((error) => {
        this.showErrorMessage(error, this.$t('governance.certificationDetails.errors.errorUpdatingDeadlineDefault'));
      }).finally(() => {
        this.isUpdateDeadlineInProgress = false;
      });
    },
    saveEditDetails({ title, ownerInfo }) {
      const payload = {};
      if (title) payload.name = title;
      if (ownerInfo) payload.ownerId = ownerInfo.id || ownerInfo._id;

      if (!Object.keys(payload).length) {
        this.$bvModal.hide('EditDetailsModal');
        return;
      }

      this.isEditDetailsInProgress = true;
      updateCampaign(this.campaign.id, payload).then(() => {
        if (title) this.$emit('update:name', title);
        if (ownerInfo) this.$emit('update:ownerInfo', ownerInfo);
        this.displayNotification('success', this.$t('governance.certificationDetails.campaignDetailsUpdated'));
        this.$bvModal.hide('EditDetailsModal');
        this.$emit('refresh-campaign');
      }).catch((error) => {
        this.showErrorMessage(error, this.$t('governance.certificationDetails.errors.errorUpdatingCampaignDetailsDefault'));
      }).finally(() => {
        this.isEditDetailsInProgress = false;
      });
    },
    activateCampaign() {
      this.isActivateCamapignInProgress = true;
      activateCampaign(this.campaign.id).then((response) => {
        this.$emit('update:status', response.status);
        this.displayNotification('success', this.$t('governance.certificationDetails.campaignSuccessfullyActivated'));
        this.$bvModal.hide('ActivateCampaignModal');
      }).catch((error) => {
        this.showErrorMessage(error, this.$t('governance.certificationDetails.errors.errorActivatingCampaignDefault'));
      }).finally(() => {
        this.isActivateCamapignInProgress = false;
      });
    },
    cancelCampaign() {
      this.isCancelCamapignInProgress = true;
      cancelCampaign(this.campaign.id).then(() => {
        this.displayNotification('success', this.$t('governance.certificationDetails.campaignSuccessfullyCanceled'));
        this.$bvModal.hide('CancelCampaignModal');
        this.$router.push({
          name: 'Certification',
          params: {
            certificationTab: 'overview',
          },
        });
      }).catch((error) => {
        this.showErrorMessage(error, this.$t('governance.certificationDetails.errors.errorCancelingCampaignDefault'));
      }).finally(() => {
        this.isCancelCamapignInProgress = false;
      });
    },
    deleteCampaign() {
      this.isDeleteCamapignInProgress = true;
      deleteCampaign(this.campaign.id).then(() => {
        this.displayNotification('success', this.$t('governance.certificationDetails.campaignSuccessfullyDeleted'));
        this.$bvModal.hide('DeleteCampaignModal');
        this.$router.push({ name: 'Certification' });
      }).catch((error) => {
        this.showErrorMessage(error, this.$t('governance.certificationDetails.errors.errorDeletingCampaignDefault'));
      }).finally(() => {
        this.isDeleteCamapignInProgress = false;
      });
    },
    goToAccessReviews() {
      this.$router.push({
        name: 'CampaignDetails',
        params: {
          campaignId: this.campaign.id,
          tab: 'access-reviews',
        },
      });
    },
  },
};
</script>

<style lang="scss" scoped>
  .owner-info {
    margin-top: 2px;

    .owner-name {
      line-height: 1.25rem;
    }
  }

  // The actions menu's own style forces dark text on its toggle; restore the
  // blue link look for this labeled button — text, caret and border in the
  // same primary blue, with a larger hover backdrop and generous right margin.
  .menu-container :deep(.campaign-actions-toggle) {
    color: var(--primary) !important;
    border: 1px solid var(--primary) !important;
    border-radius: 50rem;
    padding: 0.375rem 0.75rem !important;
    margin-right: 4rem;
    font-size: 0.875rem;
    line-height: 1.5;
  }

  .menu-container :deep(.campaign-actions-toggle::after) {
    // bootstrap caret inherits currentColor — it already follows the blue
    border-top-color: var(--primary) !important;
  }

  // Cancel Campaign is a destructive action: render its item in red even
  // though bootstrap-vue drops the utility class on custom dropdown items —
  // the class lands on the li while bootstrap colors the inner a.dropdown-item,
  // so both are targeted (the icon ligature inherits from them).
  :deep(.campaign-cancel-item),
  :deep(.campaign-cancel-item a),
  :deep(.campaign-cancel-item span) {
    color: var(--danger, #dc3545) !important;
  }
</style>
