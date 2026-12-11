<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <FrFormWizard
    v-if="showWizard"
    @save="saveTemplate"
    @step-changed="currentStepIndex = $event"
    :is-saving="isSaving"
    :title="title"
    :breadcrumb-path="breadcrumbPath"
    :breadcrumb-title="breadcrumbTitle"
    data-testid="template-wizard"
    :edit="!!existingTemplateId"
    :tabs="tabComponents"
    :valid-form="isValid"
    progress-dots>
    <template
      v-for="tab in tabComponents"
      :key="tab.title"
      #[tab.title]>
      <Component
        :value="forms[tab.component]"
        :is="tab.component"
        :auto-id-enabled="autoIdEnabled"
        :email-template-options="emailTemplateOptions"
        :entity-type="entityType"
        :mutation-type="mutationType"
        :event-based="eventBased"
        :event-trigger-name="eventTriggerName"
        :filter-properties="eventFilterProperties"
        :grant-filter-properties="grantFilterProperties"
        :schema-resource="resolvedSchemaResource"
        :summary="summary"
        :type="type"
        :is-active-tab="currentStepIndex === tabIndex(tab)"
        @set-counts="setCounts"
        @toggle-valid="isValid = $event"
        @input="forms[tab.component] = $event" />
    </template>
  </FrFormWizard>
</template>

<script>
import {
  capitalize,
  cloneDeep,
  isEmpty,
  startCase,
} from 'lodash';
import { getFilterSchema, getIgaAutoIdConfig } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import useCertification from '@forgerock/platform-shared/src/composables/certification';
import NotificationMixin from '@forgerock/platform-shared/src/mixins/NotificationMixin';
import FrFormWizard from '@forgerock/platform-shared/src/components/FormWizard/FormWizard';
import FrEventDetails from '@forgerock/platform-shared/src/views/Governance/Events/EventEdit/EventDetails';
import { postTemplate, updateTemplate } from '@forgerock/platform-shared/src/api/governance/TemplateApi';
import { buildSavePayload, getFormValuesFromTemplate, normalizeFilterSchema } from '@forgerock/platform-shared/src/views/Governance/utils/certification';
import { getEmailNotificationTemplates } from '@forgerock/platform-shared/src/api/governance/NotificationTemplateApi';
import FrAdditionalOptions from './AdditionalOptions';
import FrDetailsForm from './DetailsForm';
import FrNotifications from './Notifications';
import FrSummaryStep from './SummaryStep';
import FrCustomization from './Customization/Customization';
import FrWhat from './What';
import FrWhen from './When';
import FrWho from './Who';
import { types } from '../templateTypes';

export default {
  name: 'EditTemplate',
  components: {
    FrFormWizard,
    FrAdditionalOptions,
    FrCustomization,
    FrDetailsForm,
    FrEventDetails,
    FrNotifications,
    FrSummaryStep,
    FrWhat,
    FrWhen,
    FrWho,
  },
  mixins: [NotificationMixin],
  props: {
    type: {
      type: String,
      default: types.IDENTITY,
    },
    eventBased: {
      type: Boolean,
      default: false,
    },
    eventCert: {
      type: Object,
      default: () => ({}),
    },
    eventTriggerName: {
      type: String,
      default: '',
    },
    eventFilterProperties: {
      type: Array,
      default: () => [],
    },
    /**
     * Entity context for event-based certifications, forwarded to the
     * FrEventDetails tab. Defaults preserve the pre-genericization user
     * rendering when only the display name is known.
     */
    entityType: {
      type: String,
      default: 'user',
    },
    mutationType: {
      type: String,
      default: '',
    },
    /**
     * Resource prefix of the event condition schema (see EventEditManager).
     * Empty keeps the entity-type-as-resource default for non-event templates.
     */
    schemaResource: {
      type: String,
      default: '',
    },
    /* For an event based cert, isSavingEvent prop helps to update save button's local state. */
    isSavingEvent: {
      type: Boolean,
      default: false,
    },
  },
  setup() {
    const { template } = useCertification();
    return { template };
  },
  data() {
    const tabComponents = [
      {
        component: 'FrDetailsForm',
        title: this.$t('governance.editTemplate.details'),
      },
      {
        component: 'FrWhat',
        title: this.$t('governance.editTemplate.whatToCertify'),
      },
      {
        component: 'FrWhen',
        title: this.$t('governance.editTemplate.whenToCertify'),
      },
      {
        component: 'FrWho',
        title: this.$t('governance.editTemplate.whoWillCertify'),
      },
      {
        component: 'FrNotifications',
        title: this.$t('governance.editTemplate.notifications'),
      },
      {
        component: 'FrAdditionalOptions',
        title: this.$t('governance.editTemplate.additionalOptions'),
      },
      {
        component: 'FrCustomization',
        title: this.$t('governance.editTemplate.customization'),
      },
      {
        component: 'FrSummaryStep',
        title: this.$t('governance.editTemplate.summary'),
      },
    ];

    // add extra tab and change some tab titles for event based certs
    if (this.eventBased) {
      tabComponents.unshift({
        component: 'FrEventDetails',
        title: this.$t('governance.events.edit.eventDetails'),
      });

      const whatIndex = tabComponents.findIndex((tab) => tab.component === 'FrDetailsForm');
      tabComponents[whatIndex].title = this.$t('governance.editTemplate.certificationDetails');

      const whenIndex = tabComponents.findIndex((tab) => tab.component === 'FrWhen');
      tabComponents[whenIndex].title = this.$t('governance.editTemplate.duration');
    }

    return {
      autoIdEnabled: false,
      currentStepIndex: 0,
      emailTemplateOptions: [],
      emailTemplatesLoaded: false,
      existingTemplateId: null,
      grantFilterProperties: {},
      grantFilterPropertiesLoaded: false,
      isSaving: false,
      isValid: true,
      numAccounts: 0,
      numApplications: 0,
      numEntitlements: 0,
      numRoles: 0,
      numUsers: 0,
      numDecisions: 0,
      numAgents: 0,
      numResources: 0,
      types,
      tabComponents,
      forms: {
        // only used for event based certs
        FrEventDetails: {
          eventDescription: '',
          eventName: '',
          eventOwners: [],
          filter: {},
        },
        FrDetailsForm: {
          description: '',
          name: '',
          owner: '',
          ownerInfo: {},
          stagingEnabled: false,
        },
        FrWhat: {
          accountFilter: {},
          accountSelection: this.$t('governance.editTemplate.allAccounts'),
          appFilter: {},
          appSelection: this.$t('governance.editTemplate.allApplications'),
          decisionFilter: {},
          enableCertDecisionFilter: false,
          enableAccountGrant: true,
          enableEntitlementGrant: false,
          enableEntitlementCompositionGrant: false,
          enableRoleGrant: false,
          enableIdentityProfileGrant: false,
          enableRoleCompositionGrant: false,
          enableResourceGrant: false,
          enableNonHumanIdentityGrant: false,
          entitlementFilter: {},
          entitlementSelection: this.$t('governance.editTemplate.allEntitlements'),
          excludeConditionalAccess: true,
          excludeRoleBasedAccess: true,
          numAccounts: 0,
          numApplications: 0,
          numEntitlements: 0,
          numRoles: 0,
          numUsers: 0,
          numResources: 0,
          roleFilter: {},
          roleSelection: this.$t('governance.editTemplate.allRoles'),
          resourceFilter: {},
          resourceSelection: this.$t('governance.editTemplate.allResources'),
          singleApp: [],
          singleUser: '',
          singleUserInfo: {},
          userFilter: {},
          userSelection: this.$t('governance.editTemplate.allUsers'),
          platform: 'all',
        },
        FrWhen: {
          duration: 2,
          enableSchedule: false,
          scheduleConstraint: '',
          scheduleDuration: 30,
          scheduleTimespan: this.$t('governance.timespans.days'),
          timespan: this.$t('governance.timespans.weeks'),
        },
        FrWho: {
          certRole: '',
          certType: 'user',
          certUser: '',
          certUserInfo: {},
          defaultCertifier: '',
          defaultCertifierInfo: {},
          enableDefaultCertifier: false,
          certifierPath: '',
        },
        FrNotifications: {
          expirationDays: 1,
          expirationEmail: '',
          expirationIncludeCc: false,
          expirationIncludeOwner: false,
          expirationCcUserIds: [],
          expirationNotification: false,
          initialNotification: true,
          initialEmail: 'emailTemplate/certificationAssigned',
          reassignEmail: 'emailTemplate/certificationReassigned',
          reassignNotification: true,
          reminders: false,
          remindersDuration: 1,
          remindersDeferralPeriod: '',
          remindersDeferralPeriodEnabled: false,
          remindersDeferralPeriodTimespan: this.$t('governance.timespans.days'),
          remindersEmail: '',
          remindersIncludeCc: false,
          remindersIncludeOwner: false,
          remindersCcUserIds: [],
          remindersTimespan: this.$t('governance.timespans.days'),
        },
        FrAdditionalOptions: {
          allowBulkCertify: true,
          allowExceptions: true,
          requireJustification: {
            revoke: true,
            exceptionAllowed: true,
          },
          allowPartialSignoff: false,
          allowSelfCert: false,
          allowSelfCertification: false,
          closeAction: 'revoke',
          closeActionDuration: 10,
          closeActionTime: this.$t('governance.timespans.immediately'),
          escalation: false,
          escalationDeferralPeriod: '',
          escalationDeferralPeriodEnabled: false,
          escalationDeferralPeriodTimespan: this.$t('governance.timespans.days'),
          escalationFrequency: 7,
          escalationEmail: '',
          escalationOwner: '',
          escalationOwnerInfo: {},
          enableForward: true,
          enableReassign: true,
          expireOption: 2,
          reassignPermissions: {
            comment: true,
            makeDecision: true,
            reassign: true,
            signoff: true,
          },
          reassignUser: '',
          reassignUserInfo: {},
          reassignToSelector: this.$t('governance.editTemplate.role'),
          enableReassignmentDelegation: true,
          exceptionDuration: 2,
          exceptionTimespan: this.$t('governance.timespans.weeks'),
          processRemediation: false,
          remediationDuration: 10,
          remediationTime: this.$t('governance.timespans.immediately'),
          remediationTimespan: this.$t('governance.timespans.days'),
          selfCertFilter: this.$t('governance.editTemplate.allCertifiers'),
          type: this.type,
        },
        FrCustomization: {
          columnConfig: {},
          sortableColumnConfig: {},
        },
        FrSummaryStep: {},
      },
    };
  },
  computed: {
    breadcrumbPath() {
      return this.eventBased ? '/governance-events' : '/certification/templates';
    },
    breadcrumbTitle() {
      return this.eventBased ? this.$t('pageTitles.GovernanceEvents') : this.$t('governance.certification.title');
    },
    /**
     * Resource prefix for the event filter builder: the parent's resolved
     * schema resource when provided, else the entity type (whose schema
     * matches its own name), else user.
     */
    resolvedSchemaResource() {
      return this.schemaResource || this.entityType || 'user';
    },
    ownerInfo() {
      if (isEmpty(this.forms.FrDetailsForm.ownerInfo)) {
        return {
          ownerName: '',
          ownerUsername: '',
        };
      }
      const { givenName, sn, userName } = this.forms.FrDetailsForm.ownerInfo;
      return {
        ownerName: this.$t('common.userFullName', { givenName, sn }),
        ownerUsername: userName,
      };
    },
    showWizard() {
      return this.emailTemplatesLoaded && this.grantFilterPropertiesLoaded;
    },
    summary() {
      return {
        additionalOptions: {
          allowSelfCert: this.forms.FrAdditionalOptions.allowSelfCert,
          enableReassignmentDelegation: {
            enableReassignmentDelegationFlag: this.forms.FrAdditionalOptions.enableReassignmentDelegation,
            enableForward: this.forms.FrAdditionalOptions.enableForward,
            enableReassign: this.forms.FrAdditionalOptions.enableReassign,
          },
          requireJustification: {
            revoke: this.forms.FrAdditionalOptions.requireJustification.revoke,
            exceptionAllowed: this.forms.FrAdditionalOptions.requireJustification.exceptionAllowed,
          },
          allowExceptions: {
            enabled: this.forms.FrAdditionalOptions.allowExceptions,
            exceptionDuration: this.forms.FrAdditionalOptions.exceptionDuration,
            exceptionTimespan: this.forms.FrAdditionalOptions.exceptionTimespan,
          },
          allowBulkCertify: this.forms.FrAdditionalOptions.allowBulkCertify,
          allowPartialSignoff: this.forms.FrAdditionalOptions.allowPartialSignoff,
          processRemediationWorkFlow: this.forms.FrAdditionalOptions.processRemediation,
          escalation: this.forms.FrAdditionalOptions.escalation,
          escalationDeferralPeriod: this.forms.FrAdditionalOptions.escalationDeferralPeriod,
          escalationDeferralPeriodTimespan: this.forms.FrAdditionalOptions.escalationDeferralPeriodTimespan,
          escalationFrequency: this.forms.FrAdditionalOptions.escalationFrequency,
          escalationOwnerInfo: {
            sn: this.forms.FrAdditionalOptions.escalationOwnerInfo?.sn,
            givenName: this.forms.FrAdditionalOptions.escalationOwnerInfo?.givenName,
            profileImage: this.forms.FrAdditionalOptions.escalationOwnerInfo?.profileImage,
            userName: this.forms.FrAdditionalOptions.escalationOwnerInfo?.userName,
          },
        },
        description: this.forms.FrDetailsForm.description,
        name: this.forms.FrDetailsForm.name,
        owner: this.forms.FrDetailsForm.owner,
        ownerName: this.ownerInfo.ownerName,
        ownerUsername: this.ownerInfo.ownerUsername,
        staging: this.forms.FrDetailsForm.stagingEnabled,
        type: this.type,
        duration: {
          duration: this.forms.FrWhen.duration,
          timespan: this.forms.FrWhen.timespan,
        },
        onCampaignExpiration: {
          closeAction: this.forms.FrAdditionalOptions.closeAction,
          closeActionDuration: this.forms.FrAdditionalOptions.closeActionDuration,
          closeActionTime: this.forms.FrAdditionalOptions.closeActionTime,
          expireOption: this.forms.FrAdditionalOptions.expireOption,
          reassignUser: this.forms.FrAdditionalOptions.reassignUser,
          reassignRole: this.forms.FrAdditionalOptions.reassignRole,
          reassignToSelector: this.$t('governance.editTemplate.role'),
        },
        when: {
          enabled: this.forms.FrWhen.enableSchedule && !!this.forms.FrWhen.scheduleConstraint,
          constraint: this.forms.FrWhen.scheduleConstraint,
          duration: this.forms.FrWhen.scheduleDuration,
          timespan: this.forms.FrWhen.scheduleTimespan,
        },
        numAccounts: this.numAccounts,
        numApplications: this.numApplications,
        numEntitlements: this.numEntitlements,
        numRoles: this.numRoles,
        numUsers: this.numUsers,
        numResources: this.numResources,
        numDecisions: this.numDecisions,
        numAgents: this.numAgents,
        enableAccountGrant: this.forms.FrWhat.enableAccountGrant,
        enableEntitlementGrant: this.forms.FrWhat.enableEntitlementGrant,
        enableEntitlementCompositionGrant: this.forms.FrWhat.enableEntitlementCompositionGrant,
        enableRoleGrant: this.forms.FrWhat.enableRoleGrant,
        enableIdentityProfileGrant: this.forms.FrWhat.enableIdentityProfileGrant,
        enableRoleCompositionGrant: this.forms.FrWhat.enableRoleCompositionGrant,
        enableResourceGrant: this.forms.FrWhat.enableResourceGrant,
        enableNonHumanIdentityGrant: this.forms.FrWhat.enableNonHumanIdentityGrant,
        notifications: {
          assignmentNotification: this.forms.FrNotifications.initialNotification,
          escalation: this.forms.FrAdditionalOptions.escalation,
          escalationDeferralPeriod: this.forms.FrAdditionalOptions.escalationDeferralPeriod,
          escalationDeferralPeriodTimespan: this.forms.FrAdditionalOptions.escalationDeferralPeriodTimespan,
          escalationFrequency: this.forms.FrAdditionalOptions.escalationFrequency,
          expirationDays: this.forms.FrNotifications.expirationDays,
          expirationNotification: this.forms.FrNotifications.expirationNotification,
          expirationTiming: this.forms.FrNotifications.expirationTiming,
          reassignNotification: this.forms.FrNotifications.reassignNotification,
          reminders: this.forms.FrNotifications.reminders,
          remindersDuration: this.forms.FrNotifications.remindersDuration,
          remindersDeferralPeriod: this.forms.FrNotifications.remindersDeferralPeriod,
          remindersDeferralPeriodTimespan: this.forms.FrNotifications.remindersDeferralPeriodTimespan,
          remindersTimespan: this.forms.FrNotifications.remindersTimespan,
          escalationOwnerInfo: {
            sn: this.forms.FrAdditionalOptions.escalationOwnerInfo?.sn,
            givenName: this.forms.FrAdditionalOptions.escalationOwnerInfo?.givenName,
            profileImage: this.forms.FrAdditionalOptions.escalationOwnerInfo?.profileImage,
            userName: this.forms.FrAdditionalOptions.escalationOwnerInfo?.userName,
          },
        },
        eventDetails: {
          description: this.forms.FrEventDetails?.eventDescription,
          eventName: this.forms.FrEventDetails?.eventName,
          eventOwners: this.forms.FrEventDetails?.eventOwners,
        },
        who: {
          certType: this.forms.FrWho.certType,
          certUserInfo: this.forms.FrWho.certUserInfo,
          certRoleInfo: this.forms.FrWho.certRoleInfo,
          certifierPath: this.forms.FrWho.certifierPath,
          enableDefaultCertifier: this.forms.FrWho.enableDefaultCertifier,
          defaultCertifierInfo: this.forms.FrWho.defaultCertifierInfo,
        },
      };
    },
    title() {
      if (!this.eventBased) return this.$t('governance.editTemplate.title', { type: this.$t(`governance.editTemplate.types.${this.type}`) });
      return isEmpty(this.eventCert)
        ? this.$t('governance.editTemplate.certificationNew')
        : this.$t('governance.editTemplate.certificationEdit');
    },
  },
  mounted() {
    getFilterSchema(this.type)
      .then(({ data }) => {
        this.grantFilterProperties = normalizeFilterSchema(data);
      })
      .catch((err) => {
        this.showErrorMessage(err, this.$t('governance.certification.getFilterSchemaError'));
      }).finally(() => {
        this.grantFilterPropertiesLoaded = true;
      });
    if (!isEmpty(this.template) && !this.eventBased) {
      try {
        this.forms = cloneDeep(getFormValuesFromTemplate(this.template));
        this.existingTemplateId = this.template.id;
      } catch (error) {
        this.showErrorMessage(error, this.$t('governance.certification.getTemplateFieldValuesError'));
      }
    }

    // get email template list
    getEmailNotificationTemplates()
      .then(({ data }) => {
        this.emailTemplateOptions = data?.result.map((x) => ({
          text: x.displayName ? startCase(x.displayName) : startCase(x._id.split('/')[1]),
          value: 'emailTemplate/'.concat(x._id),
        })).sort((a, b) => a.text.trim().toLowerCase().localeCompare(b.text.trim().toLowerCase()));
      })
      .catch((err) => {
        this.showErrorMessage(err, this.$t('email.templates.errorRetrievingList'));
      }).finally(() => {
        this.emailTemplatesLoaded = true;
      });

    // User recommendations and predictions
    getIgaAutoIdConfig()
      .then(({ data }) => {
        this.autoIdEnabled = data?.enableAutoId || false;
      })
      .catch((err) => {
        this.showErrorMessage(err, this.$t('governance.certificationTask.errors.autoIdError'));
      });
  },
  methods: {
    capitalize,
    tabIndex(tab) {
      return this.tabComponents.findIndex(({ title }) => title === tab.title);
    },
    async saveTemplate() {
      if (this.eventBased) {
        this.$emit('save-event', { forms: this.forms, id: this.existingTemplateId });
      } else {
        const saveObj = buildSavePayload(this.type, this.forms);
        const saveFunction = this.existingTemplateId !== null
          ? updateTemplate(this.existingTemplateId, saveObj)
          : postTemplate(saveObj);
        try {
          this.isSaving = true;
          await saveFunction;
          this.displayNotification('success', this.$t('governance.templates.notifications.savingSuccess'));
          this.$router.push({
            name: 'Certification',
            params: { certificationTab: 'templates' },
          });
        } catch (err) {
          this.showErrorMessage(err, this.$t('governance.templates.errors.errorSavingTemplate'));
        } finally {
          this.isSaving = false;
        }
      }
    },
    setCounts(event) {
      const { objects } = event;
      this.numUsers = objects.user || 0;
      // agent cert types: distinctAgents = distinct agent accounts under the filter;
      // also serves as the Total Decision Items figure for agentProfile (one item per agent)
      this.numAgents = event.distinctAgents || 0;
      this.numDecisions = this.type === types.IDENTITYPROFILE ? this.numUsers : (event.count || 0);
      this.numApplications = objects.application || 0;
      this.numAccounts = objects.account || 0;
      this.numEntitlements = objects.entitlement || 0;
      this.numRoles = objects.role || 0;
      this.numResources = objects.resource || 0;
    },
  },
  watch: {
    eventCert: {
      deep: true,
      immediate: true,
      handler(newVal) {
        if (!isEmpty(newVal)) {
          try {
            const { eventDetails, certDetails } = newVal;
            const forms = getFormValuesFromTemplate(certDetails, true);
            this.forms = { ...forms, ...eventDetails };
            this.existingTemplateId = certDetails.id;
          } catch (error) {
            this.showErrorMessage(error, this.$t('governance.certification.getTemplateFieldValuesError'));
          }
        }
      },
    },
    /**
     * For an event based certification, watch the isSavingEvent prop to update save button's local state.
     * @param {boolean} newState - The new state of isSavingEvent prop.
    */
    isSavingEvent(newState) {
      if (this.eventBased) this.isSaving = newState;
    },
  },
};
</script>
