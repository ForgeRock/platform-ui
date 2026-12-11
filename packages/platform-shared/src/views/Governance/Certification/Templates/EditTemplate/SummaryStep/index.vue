<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div class="p-4 flex-grow-1 overflow-auto h-100">
    <BContainer
      fluid
      class="pt-4">
      <FrEventDetailsSummary
        v-if="eventBased"
        class="border-bottom mb-4"
        :summary="summary.eventDetails"
        :event-trigger-name="eventTriggerName" />
      <BRow class="border-bottom mb-4 pb-4">
        <BCol lg="3">
          <h1 class="h5">
            {{ eventBased ? $t('governance.editTemplate.certificationDetails') : $t('governance.editTemplate.details') }}
          </h1>
        </BCol>
        <BCol lg="4">
          <dl>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.name') }}</small>
            </dt>
            <dd>{{ summary.name }}</dd>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.type') }}</small>
            </dt>
            <dd>{{ type }}</dd>
          </dl>
        </BCol>
        <BCol lg="4">
          <dl>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.description') }}</small>
            </dt>
            <dd>{{ summary.description || blankValueIndicator }}</dd>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.owner') }}</small>
            </dt>
            <dd>
              {{ summary.ownerName }}
              <small class="text-muted text-truncate">
                {{ summary.ownerUsername }}
              </small>
            </dd>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.staging') }}</small>
            </dt>
            <dd>{{ stagingText }}</dd>
          </dl>
        </BCol>
      </BRow>
      <BRow class="border-bottom mb-4 pb-4">
        <BCol lg="3">
          <h5>{{ $t('governance.editTemplate.whatToCertify') }}</h5>
        </BCol>
        <BCol lg="4">
          <dl>
            <template v-if="isAgentType">
              <dt
                class="mb-1"
                data-testid="summary-agents">
                <small class="text-capitalize">{{ $t('common.agents') }}</small>
              </dt>
              <dd
                class="mb-4"
                data-testid="summary-agent-count">
                {{ summary.numAgents }}
              </dd>
            </template>
            <template v-if="summary.enableAccountGrant && !isAgentProfile">
              <dt
                class="mb-1"
                data-testid="summary-account">
                <small>{{ $t('common.accounts') }}</small>
              </dt>
              <dd
                class="mb-4"
                data-testid="summary-account-count">
                {{ summary.numAccounts }}
              </dd>
            </template>
            <template v-if="(summary.enableAccountGrant || summary.enableEntitlementGrant || summary.enableEntitlementCompositionGrant || summary.enableResourceGrant || summary.enableNonHumanIdentityGrant) && !isAgentProfile">
              <dt class="mb-1">
                <small>{{ $t('common.applications') }}</small>
              </dt>
              <dd class="mb-4">
                {{ summary.numApplications }}
              </dd>
            </template>
            <template v-if="summary.enableResourceGrant || summary.enableNonHumanIdentityGrant">
              <dt
                class="mb-1"
                data-testid="summary-resource">
                <small>{{ $t('common.resources') }}</small>
              </dt>
              <dd
                data-testid="summary-resource-count">
                {{ summary.numResources }}
              </dd>
            </template>
            <template v-if="summary.enableEntitlementGrant || summary.enableEntitlementCompositionGrant">
              <dt
                class="mb-1"
                data-testid="summary-entitlement">
                <small>{{ $t('common.entitlements') }}</small>
              </dt>
              <dd
                data-testid="summary-entitlement-count">
                {{ summary.numEntitlements }}
              </dd>
            </template>
            <template v-if="summary.enableRoleGrant || summary.enableRoleCompositionGrant">
              <dt
                class="mb-1"
                data-testid="summary-role">
                <small>{{ $t('common.roles') }}</small>
              </dt>
              <dd
                data-testid="summary-role-count">
                {{ summary.numRoles }}
              </dd>
            </template>
            <template v-if="isIdentityProfile">
              <dt class="mb-1">
                <small>{{ $t('common.users') }}</small>
              </dt>
              <dd class="mb-4">
                {{ summary.numUsers }}
              </dd>
              <dt class="mb-1">
                <small>{{ $t('governance.editTemplate.totalDecisionItems') }}</small>
              </dt>
              <dd>
                {{ summary.numDecisions }}
              </dd>
            </template>
          </dl>
        </BCol>
        <BCol lg="4">
          <dl>
            <template v-if="!isEntitlementComposition && !isIdentityProfile && !isRoleComposition && !isAgentType && !isResource && !isNhi">
              <dt class="mb-1">
                <small>{{ $t('common.users') }}</small>
              </dt>
              <dd
                class="mb-4">
                {{ summary.numUsers }}
              </dd>
            </template>
            <template v-if="!isIdentityProfile">
              <dt class="mb-1">
                <small>{{ $t('governance.editTemplate.totalDecisionItems') }}</small>
              </dt>
              <dd>
                {{ summary.numDecisions }}
              </dd>
            </template>
          </dl>
        </BCol>
      </BRow>
      <BRow class="border-bottom mb-4 pb-4">
        <BCol lg="3">
          <h5>{{ $t('governance.editTemplate.whenToCertify') }}</h5>
        </BCol>
        <BCol lg="4">
          <dl>
            <template v-if="summary.when.enabled">
              <dt class="mb-1">
                <small>{{ $t('governance.editTemplate.when') }}</small>
              </dt>
              <dd class="mb-4">
                {{ when }}
              </dd>
              <dt class="mb-1">
                <small>{{ $t('common.start') }}</small>
              </dt>
              <dd class="mb-4">
                {{ start }}
              </dd>
            </template>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.duration') }}</small>
            </dt>
            <dd class="mb-4">
              {{ duration }}
            </dd>
            <template v-if="summary.when.enabled">
              <dt class="mb-1">
                <small>{{ $t('common.end') }}</small>
              </dt>
              <dd>
                {{ end }}
              </dd>
            </template>
          </dl>
        </BCol>
      </BRow>
      <BRow
        v-if="summary.who"
        class="border-bottom mb-4 pb-4">
        <BCol lg="3">
          <h5>{{ $t('governance.editTemplate.whoWillCertify') }}</h5>
        </BCol>
        <BCol lg="4">
          <dl>
            <dt
              class="mb-1"
              data-testid="summary-who-certifier-type">
              <small>{{ $t('governance.editTemplate.certifierType') }}</small>
            </dt>
            <dd
              class="mb-4"
              data-testid="summary-who-certifier-type-value">
              {{ certifierTypeLabel }}
            </dd>
            <template v-if="summary.who.certType === 'user' || summary.who.certType === 'role'">
              <dt class="mb-1">
                <small>{{ $t('governance.editTemplate.certifier') }}</small>
              </dt>
              <dd
                class="mb-4"
                data-testid="summary-who-certifier-name">
                {{ certifierName }}
              </dd>
            </template>
            <template v-if="summary.who.certType === 'custom'">
              <dt class="mb-1">
                <small>{{ $t('governance.editTemplate.certifierPath') }}</small>
              </dt>
              <dd
                class="mb-4"
                data-testid="summary-who-certifier-path">
                {{ summary.who.certifierPath || blankValueIndicator }}
              </dd>
            </template>
            <template v-if="summary.who.enableDefaultCertifier">
              <dt class="mb-1">
                <small>{{ $t('governance.editTemplate.defaultCertifier') }}</small>
              </dt>
              <dd data-testid="summary-who-default-certifier">
                {{ defaultCertifierName }}
              </dd>
            </template>
          </dl>
        </BCol>
      </BRow>
      <BRow class="border-bottom mb-4 pb-4">
        <BCol lg="3">
          <h5>{{ $t('governance.editTemplate.notifications') }}</h5>
        </BCol>
        <BCol lg="8">
          <dl>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.notificationsSummary.initialNotification') }}</small>
            </dt>
            <dd
              v-if="summary.notifications.assignmentNotification"
              data-testid="summary-notification-assignmentNotification"
              class="mb-4">
              <span
                v-html="$t('governance.editTemplate.notificationsSummary.sendInitialNotification')" />
            </dd>
            <dd v-else>
              {{ blankValueIndicator }}
            </dd>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.notificationsSummary.reassignNotification') }}</small>
            </dt>
            <dd
              v-if="summary.notifications.reassignNotification"
              data-testid="summary-notification-reassignNotification"
              class="mb-4">
              <span
                v-html="$t('governance.editTemplate.notificationsSummary.sendReassignNotification')" />
            </dd>
            <dd v-else>
              {{ blankValueIndicator }}
            </dd>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.notificationsSummary.expirationNotification') }}</small>
            </dt>
            <dd
              v-if="summary.notifications.expirationNotification"
              data-testid="summary-notification-expirationNotification"
              class="mb-4">
              <span
                v-if="summary.notifications.expirationTiming === 'before'"
                v-html="$t('governance.editTemplate.notificationsSummary.sendExpirationNotification', {
                  numDay: summary.notifications.expirationDays
                })" />
              <span
                v-else
                v-html="$t('governance.editTemplate.notificationsSummary.sendExpirationNotificationWhenExpires')" />
            </dd>
            <dd v-else>
              {{ blankValueIndicator }}
            </dd>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.notificationsSummary.reminders') }}</small>
            </dt>
            <dd
              v-if="summary.notifications.reminders"
              data-testid="summary-notification-reminders"
              class="mb-4">
              <span
                v-html="$t('governance.editTemplate.notificationsSummary.sendReminders', {
                  duration: summary.notifications.remindersDuration,
                  timeSpan: summary.notifications.remindersTimespan,
                })" />
              <span
                v-if="summary.notifications.remindersDeferralPeriod > 0"
                data-testid="summary-notification-reminders-deferral"
                v-html="$t('governance.editTemplate.notificationsSummary.deferralPeriod', {
                  duration: summary.notifications.remindersDeferralPeriod,
                  timeSpan: summary.notifications.remindersDeferralPeriodTimespan,
                })" />
            </dd>
            <dd v-else>
              {{ blankValueIndicator }}
            </dd>
          </dl>
        </BCol>
      </BRow>
      <BRow
        v-if="summary.additionalOptions"
        class="mb-4 pb-4">
        <BCol lg="3">
          <h5>{{ $t('governance.editTemplate.additionalOptions') }}</h5>
        </BCol>
        <BCol lg="4">
          <dl>
            <template v-if="!isEntitlementComposition && !isRoleComposition && !isAgentType && !isResource && !isNhi">
              <dt class="mb-1">
                <small>{{ startCaseTranslationKey('governance.editTemplate.allowSelfCert') }}</small>
              </dt>
              <dd class="mb-4">
                {{ getYesOrNoLabel(summary.additionalOptions.allowSelfCert) }}
              </dd>
            </template>
            <dt class="mb-1">
              <small>{{ startCaseTranslationKey('governance.editTemplate.allowExceptions') }}</small>
            </dt>
            <dd class="mb-4">
              <span>{{ getExceptionLabel }}</span>
            </dd>
            <dt class="mb-1">
              <small>{{ startCaseTranslationKey('governance.editTemplate.allowPartialSignoff') }}</small>
            </dt>
            <dd class="mb-4">
              {{ getYesOrNoLabel(summary.additionalOptions.allowPartialSignoff) }}
            </dd>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.notificationsSummary.escalation') }}</small>
            </dt>
            <dd
              v-if="summary.additionalOptions.escalation"
              data-testid="summary-notification-escalation"
              class="mb-4">
              <span
                v-html="$t('governance.editTemplate.notificationsSummary.sendEscalation', {
                  duration: summary.additionalOptions.escalationDuration,
                  timeSpan: summary.additionalOptions.escalationTimespan,
                })" />
            </dd>
            <dd
              v-if="summary.additionalOptions.escalation"
              data-testid="summary-notification-escalation-image">
              <div class="owner-info media align-items-center">
                <BImg
                  class="mr-3 rounded-circle size-28"
                  :alt="campaignOwnerName"
                  :src="safeImageSrc(summary.additionalOptions.escalationOwnerInfo.profileImage, require('@forgerock/platform-shared/src/assets/images/avatar.png'))"
                />
                <div class="owner-name media-body">
                  <div class="mb-0">
                    {{ campaignOwnerName }}
                  </div>
                  <div>
                    <small class="text-secondary m-0">
                      {{ summary.additionalOptions.escalationOwnerInfo.userName }}
                    </small>
                  </div>
                </div>
              </div>
              <div
                v-if="summary.additionalOptions.escalationDeferralPeriod > 0"
                class="mt-2"
                data-testid="summary-notification-escalation-deferral">
                {{ $t('governance.editTemplate.notificationsSummary.deferralPeriodForEscalation', {
                  duration: summary.additionalOptions.escalationDeferralPeriod,
                  timeSpan: summary.additionalOptions.escalationDeferralPeriodTimespan,
                }) }}
              </div>
            </dd>
            <dd v-else>
              {{ blankValueIndicator }}
            </dd>
          </dl>
        </BCol>
        <BCol lg="4">
          <dl>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.enableReassignment') }}</small>
            </dt>
            <dd
              v-if="thereIsReassignment && summary.additionalOptions.enableReassignmentDelegation.enableReassignmentDelegationFlag"
              class="mb-4">
              <BBadge
                v-if="summary.additionalOptions.enableReassignmentDelegation.enableForward"
                class="w-auto"
                variant="success">
                <FrIcon
                  icon-class="mr-2"
                  name="check">
                  {{ $t('governance.editTemplate.forward') }}
                </FrIcon>
              </BBadge>
              <BBadge
                v-if="summary.additionalOptions.enableReassignmentDelegation.enableReassign"
                class="w-auto"
                variant="success">
                <FrIcon
                  icon-class="mr-2"
                  name="check">
                  {{ $t('governance.editTemplate.reassign') }}
                </FrIcon>
              </BBadge>
            </dd>
            <dd v-else>
              {{ blankValueIndicator }}
            </dd>
            <dt class="mb-1">
              <small>{{ startCaseTranslationKey('governance.editTemplate.allowBulkCertify') }}</small>
            </dt>
            <dd class="mb-4">
              {{ getYesOrNoLabel(summary.additionalOptions.allowBulkCertify) }}
            </dd>
            <dt class="mb-1">
              <small>{{ startCaseTranslationKey('governance.editTemplate.processRemediationWorkFlow') }}</small>
            </dt>
            <dd
              v-if="thereIsRemediation"
              class="mb-4">
              {{ getYesOrNoLabel(summary.additionalOptions.processRemediationWorkFlow) }}
            </dd>
            <dd v-else>
              {{ blankValueIndicator }}
            </dd>
            <dt class="mb-1">
              <small>{{ $t('governance.editTemplate.onCampaignExpiration') }}</small>
            </dt>
            <dd>
              {{ onCampaignExpiration }}
            </dd>
          </dl>
        </BCol>
      </BRow>
    </BContainer>
  </div>
</template>

<script>
import {
  BBadge,
  BCol,
  BContainer,
  BRow,
  BImg,
} from 'bootstrap-vue';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import DateMixin from '@forgerock/platform-shared/src/mixins/DateMixin';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import {
  startCase,
} from 'lodash';
import FrEventDetailsSummary from '@forgerock/platform-shared/src/views/Governance/Events/EventEdit/EventDetailsSummary';
import { safeImageSrc } from '@forgerock/platform-shared/src/utils/safeImageSrc';
import { types, uiTypeMap, isAgentType } from '../../templateTypes';

export default {
  name: 'SummaryStep',
  components: {
    BBadge,
    BCol,
    BContainer,
    BImg,
    BRow,
    FrEventDetailsSummary,
    FrIcon,
  },
  mixins: [DateMixin],
  props: {
    eventBased: {
      type: Boolean,
      default: false,
    },
    eventTriggerName: {
      type: String,
      default: '',
    },
    summary: {
      type: Object,
      default: () => {},
    },
  },
  data() {
    return {
      blankValueIndicator,
      types,
      uiTypeMap,
    };
  },
  methods: {
    safeImageSrc,
    startCaseTranslationKey(translationKey) {
      return startCase(this.$t(translationKey));
    },
    getYesOrNoLabel(booleanParam) {
      return this.summary.additionalOptions ? startCase((booleanParam ? this.$t('common.yes') : this.$t('common.no'))) : blankValueIndicator;
    },
  },
  computed: {
    campaignOwnerName() {
      return this.$t('common.userFullName', {
        givenName: this.summary.notifications?.escalationOwnerInfo?.givenName,
        sn: this.summary.notifications?.escalationOwnerInfo?.sn,
      });
    },
    getExceptionLabel() {
      const { enabled, exceptionTimespan, exceptionDuration } = this.summary.additionalOptions.allowExceptions;
      return enabled ? this.$t('governance.timespans.allowExceptionFor', { exceptionDuration, exceptionTimespan }) : blankValueIndicator;
    },
    thereIsReassignment() {
      return !!(this.summary.additionalOptions && this.summary.additionalOptions.enableReassignmentDelegation.enableForward);
    },
    thereIsRemediation() {
      return !!(this.summary.additionalOptions && this.summary.additionalOptions.processRemediationWorkFlow);
    },
    type() {
      return this.$t(`governance.editTemplate.templateType.${this.uiTypeMap[this.summary.type]}`) || '';
    },
    stagingText() {
      return this.summary.staging
        ? this.$t('common.on')
        : this.$t('common.off');
    },
    when() {
      return `${this.$t('common.every')} ${this.summary.when.duration} ${this.summary.when.timespan}`;
    },
    start() {
      if (!this.summary.when.constraint) return '';
      const date = new Date(this.summary.when.constraint.split('/')[0]);
      return `${this.daysOfWeek[date.getDay()]}, ${this.monthNames[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
    },
    end() {
      if (!this.summary.when.constraint) return '';
      const date = new Date(this.summary.when.constraint.split('/')[1]);
      return `${this.daysOfWeek[date.getDay()]}, ${this.monthNames[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
    },
    duration() {
      return `${this.summary.duration.duration} ${this.summary.duration.timespan}`;
    },
    onCampaignExpiration() {
      const values = this.summary.onCampaignExpiration;
      if (values.expireOption === 0) {
        const baseText = this.$t('governance.editTemplate.onCampaignExpirationBase', { action: values.closeAction, actionTime: values.closeActionTime });
        return values.closeActionTime === this.$t('governance.timespans.immediately')
          ? baseText
          : `${baseText} ${this.$t('governance.editTemplate.onCampaignExpirationFinal', { closeActionDuration: values.closeActionDuration })}`;
      }
      if (values.expireOption === 1) return this.$t('governance.editTemplate.reassignTo', { givenName: values.reassignUser.givenName, sn: values.reassignUser.sn });
      if (values.expireOption === 2) return this.$t('governance.editTemplate.doNothing');
      return '';
    },
    certifierTypeLabel() {
      if (!this.summary.who) return blankValueIndicator;
      const certTypeKeyMap = {
        user: 'governance.editTemplate.user',
        role: 'governance.editTemplate.role',
        manager: 'governance.editTemplate.manager',
        organizationAdmin: 'governance.editTemplate.organizationAdmin',
        entitlementOwner: 'governance.editTemplate.entitlementOwner',
        roleOwner: 'governance.editTemplate.roleOwner',
        custodian: 'governance.editTemplate.custodian',
        applicationOwner: 'governance.editTemplate.applicationOwner',
        custom: 'governance.editTemplate.custom',
      };
      const key = certTypeKeyMap[this.summary.who.certType];
      return key ? this.$t(key) : blankValueIndicator;
    },
    certifierName() {
      if (!this.summary.who) return blankValueIndicator;
      const { certType, certUserInfo, certRoleInfo } = this.summary.who;
      if (certType === 'user' && certUserInfo?.givenName) {
        return this.$t('common.userFullName', { givenName: certUserInfo.givenName, sn: certUserInfo.sn });
      }
      if (certType === 'role' && certRoleInfo?.name) {
        return certRoleInfo.name;
      }
      return blankValueIndicator;
    },
    defaultCertifierName() {
      const info = this.summary.who?.defaultCertifierInfo;
      if (!info?.givenName) return blankValueIndicator;
      return this.$t('common.userFullName', { givenName: info.givenName, sn: info.sn });
    },
    isAgentType() {
      return isAgentType(this.summary.type);
    },
    isAgentProfile() {
      return this.summary.type === types.AGENTPROFILE;
    },
    isEntitlementComposition() {
      return this.summary.type === types.ENTITLEMENTCOMPOSITION;
    },
    isIdentityProfile() {
      return this.summary.type === types.IDENTITYPROFILE;
    },
    isRoleComposition() {
      return this.summary.type === types.ROLECOMPOSITION;
    },
    isResource() {
      return this.summary.type === types.RESOURCE;
    },
    isNhi() {
      return this.summary.type === types.NONHUMANIDENTITY;
    },
  },
};
</script>
