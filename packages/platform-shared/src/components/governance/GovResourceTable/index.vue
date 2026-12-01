<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div id="gov-resource-table-component">
    <BCard
      class="border-0 shadow-none"
      no-body>
      <BCardHeader class="p-0">
        <BButtonToolbar
          v-if="allowAdd || allowSearch || $slots['toolbar-actions'] || $slots['toolbar-left']"
          class="justify-content-between p-3 border-bottom-0">
          <BButton
            v-if="allowAdd"
            variant="primary"
            @click="addEvent ? $emit(addEvent, $event) : $bvModal.show(`${modalId}-show`)">
            <FrIcon
              icon-class="mr-2"
              name="add">
              {{ $t('common.addObject', { object: capitalizedPluralGrantType }) }}
            </FrIcon>
          </BButton>
          <FrSearchInput
            v-if="allowSearch"
            v-model="searchQuery"
            class="col-12 col-lg-auto p-0"
            data-testid="search-gov-resource-table"
            :placeholder="$t('common.search')"
            @clear="loadData({ paginationPage: 1, searchQuery: '' }, true)"
            @search="loadData({ paginationPage: 1 }, true)" />
          <FrSearchResultsAnnouncer
            :count="activeQuery ? totalCount : null"
            :resource="grantType" />
          <div
            v-if="$slots['toolbar-left']"
            class="d-flex align-items-center">
            <slot name="toolbar-left" />
          </div>
          <div
            v-if="$slots['toolbar-actions']"
            class="ml-auto d-flex align-items-center">
            <slot name="toolbar-actions" />
          </div>
        </BButtonToolbar>
        <slot name="below-toolbar" />
      </BCardHeader>
      <div v-if="isLoading">
        <FrSpinner class="py-5" />
        <div class="text-center pb-4 font-bold">
          {{ $t('common.loading') }}
        </div>
      </div>
      <FrNoData
        v-else-if="items.length === 0"
        class="border-0 shadow-none"
        icon="people"
        body-class="mb-5"
        data-testid="gov-resource-table-no-results-first-load"
        :title="$t('governance.access.noRecordFound', { grantType: pluralizedGrantType })"
        :subtitle="isNoResultsFirstLoad ? getNoResultsText() : $t('common.noResultsHelp')" />
      <BTable
        v-else
        v-resizable-table="{ persistKey: `gov-resource-${parentResourceName}` }"
        v-model:sort-by="sortBy"
        v-model:sort-desc="sortDesc"
        :busy="isLoading"
        :caption="$t('governance.access.resourceTableCaption', { grantType: pluralizedGrantType })"
        class="mb-0"
        :class="{ 'cursor-pointer': showViewDetails }"
        data-testid="gov-resource-table"
        :fields="fieldsWithSelected"
        :hover="showViewDetails"
        id="gov-resource-table"
        :items="itemsWithAssignment"
        no-local-sorting
        no-sort-reset
        ref="gov-resource-table"
        responsive
        table-class="fr-sr-caption"
        :selectable="allowSelect"
        @row-selected="onRowSelected"
        @row-clicked="onRowClicked"
        @sort-changed="sortChanged">
        <template #head(selected)>
          <div
            class="cursor-pointer"
            @click="onToggleSelectAll">
            <BFormCheckbox
              class="pl-3"
              disabled
              v-model="allRowsSelected">
              <span class="sr-only">
                {{ $t('common.select') }}
              </span>
            </BFormCheckbox>
          </div>
        </template>
        <template #cell(selected)="data">
          <BFormCheckbox
            v-if="!data.item.assignment || data.item.assignment === directAssignment"
            class="pl-3"
            :id="`rowSelectCheckbox_${grantType}_${data.index}`"
            @change="onCheckboxClicked(data)"
            v-model="data.rowSelected">
            <span class="sr-only">
              {{ $t('common.selectSelection', { selection: data.item.name || '' }) }}
            </span>
          </BFormCheckbox>
        </template>
        <template #cell(accountName)="{ item }">
          <p class="mb-0 text-truncate text-dark">
            {{ getResourceDisplayName(item, '/account') }}
          </p>
        </template>
        <template #cell(appName)="{ item }">
          <BMedia no-body>
            <BMediaAside class="mr-4 align-self-center">
              <div class="size-36 fr-app-logo-bg d-flex align-items-center justify-content-center">
                <img
                  alt=""
                  :src="getApplicationLogo(item.application) || require('@forgerock/platform-shared/src/assets/images/placeholder.svg')"
                  aria-hidden="true"
                  :onerror="onImageError"
                  class="size-24">
              </div>
            </BMediaAside>
            <BMediaBody class="text-truncate">
              <h2 class="h5 mb-0 text-truncate">
                {{ item.application?.name }}
              </h2>
              <small class="text-muted">
                {{ getDisplayName(item) }}
              </small>
            </BMediaBody>
          </BMedia>
        </template>
        <template #cell(entitlementNameAppName)="{ item }">
          <BMedia no-body>
            <BMediaAside class="mr-4 align-self-center">
              <div class="size-36 fr-app-logo-bg d-flex align-items-center justify-content-center">
                <img
                  alt=""
                  :src="getApplicationLogo(item.application) || require('@forgerock/platform-shared/src/assets/images/placeholder.svg')"
                  aria-hidden="true"
                  :onerror="onImageError"
                  class="size-24">
              </div>
            </BMediaAside>
            <BMediaBody class="text-truncate">
              <h2 class="h5 mb-0 text-truncate">
                {{ getResourceDisplayName(item, '/entitlement') }}
              </h2>
              <small class="text-muted">
                {{ item.application?.name }}
              </small>
            </BMediaBody>
          </BMedia>
        </template>
        <template #cell(entitlementName)="{ item }">
          <p class="mb-0 text-truncate text-dark">
            {{ getResourceDisplayName(item, '/entitlement') }}
          </p>
        </template>
        <template #cell(roleName)="{ item }">
          <BMedia
            no-body
            class="d-flex align-items-end">
            <div class="d-flex align-items-center justify-content-center rounded rounded-circle bg-light mr-3 text-dark icon">
              <BMediaAside
                vertical-align="center"
                class="ml-3">
                <FrIcon name="assignment_ind" />
              </BMediaAside>
            </div>
            <BMediaBody
              class="text-truncate"
              vertical-align="center">
              <h2 class="h5 text-truncate">
                {{ item.role?.name }}
              </h2>
            </BMediaBody>
          </BMedia>
        </template>
        <template #cell(status) />
        <template #cell(timeConstraint)="{ item }">
          <p class="mb-0">
            {{ formatConstraintDate(item.relationship.temporalConstraints) || blankValueIndicator }}
          </p>
        </template>
        <template #cell(grantStartDate)="{ item }">
          <p class="mb-0">
            {{ getFormattedDateTime(item.item?.decision?.accessRequest?.grantStartDate) || blankValueIndicator }}
          </p>
        </template>
        <template #cell(grantEndDate)="{ item }">
          <p class="mb-0">
            {{ getFormattedDateTime(item.item?.decision?.accessRequest?.grantEndDate) || blankValueIndicator }}
          </p>
        </template>
        <template #cell(assignment)="{ item }">
          <BBadge
            class="font-weight-normal w-100px"
            data-testid="status-badge"
            :variant="item.assignment === directAssignment ? 'success' : 'light'">
            {{ item.assignment }}
          </BBadge>
        </template>
        <template #cell(prediction)=" { item }">
          <div
            v-if="Boolean(item.prediction)"
            class="row align-items-center pl-3">
            <FrRecommendationIcon
              :prediction="getPredictionDisplay(item)"
              :auto-id-settings="this.$store.state.govAutoIdSettings"
              type="recommendation"
              :id="item.ent_id || item.id" />
          </div>
        </template>
        <template #cell(riskScore)="{ item }">
          <FrRiskScoreBadge
            v-if="showRiskScore"
            :risk-score="item.riskScore"
            :entity="riskScoreEntity"
            @open-modal="riskModalItem = item" />
        </template>
        <template #row-details="{ item }">
          <slot
            name="row-details"
            :item="item" />
        </template>
        <template
          v-for="(_, name) in cellSlots"
          #[name]="slotData"
          :key="name">
          <slot
            :name="name"
            v-bind="slotData" />
        </template>
        <template #cell(actions)="{ item }">
          <FrActionsCell
            v-if="item.assignment === directAssignment || item.assignment === staticAssignment || showViewDetails"
            test-id="relationship-menu"
            :delete-option="false"
            :divider="false"
            :edit-option="false">
            <template #custom-top-actions>
              <BDropdownItem
                v-if="showViewDetails"
                @click.stop="handleRowClick(item)">
                <!-- .stop prevents the table row-click handler from also firing,
                     which would immediately re-toggle the details row we just opened -->
                <FrIcon
                  icon-class="mr-2"
                  name="list_alt">
                  {{ $t('common.viewDetails') }}
                </FrIcon>
              </BDropdownItem>
              <BDropdownItem
                v-if="showRequest"
                @click="showRequestModal(item)">
                <FrIcon
                  icon-class="mr-2"
                  name="list_alt">
                  {{ $t('common.request') }}
                </FrIcon>
              </BDropdownItem>
              <BDropdownItem
                v-if="item.assignment === directAssignment || item.assignment === staticAssignment || resourceIsRole"
                @click="showRevokeModal([item])">
                <FrIcon
                  icon-class="mr-2"
                  name="delete">
                  {{ $t('common.revoke') }}
                </FrIcon>
              </BDropdownItem>
              <BDropdownItem
                v-if="item.item?.decision?.accessRequest?.grantEndDate"
                test-id="extend-grant-action"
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
      <FrPagination
        v-if="totalCount"
        v-model="paginationPage"
        aria-controls="gov-resource-table"
        :per-page="paginationPageSize"
        :total-rows="totalCount"
        @change="loadData({ paginationPage: $event })"
        @on-page-size-change="loadData({ paginationPageSize: $event, paginationPage: 1 })" />
    </BCard>
    <FrGovAssignResourceModal
      :account-type-options-provider="accountTypeOptionsProvider"
      :entitlement-options="entitlementOptions"
      :initial-application-id="initialApplicationId"
      :initial-application-logo="initialApplicationLogo"
      :initial-application-name="initialApplicationName"
      :is-saving="assigningResource"
      :modal-id="modalId + '-show'"
      :parent-resource-name="parentResourceName"
      :require-request-justification="requireRequestJustification"
      :resource-type="pluralizedGrantType"
      :scope-permission="scopePermission"
      :show-account-type="showAccountTypeField"
      :show-justification="showJustification"
      :user-id="userId"
      @assign-resources="$emit('assign-resources', $event)"
      @get-entitlements="$emit('get-entitlements', $event)" />
    <FrRevokeRequestModal
      :require-request-justification="!parentResourceName && requireRequestJustification"
      :modal-id="revokeModalId"
      :show-spinner="assigningResource"
      @submission="$emit('revoke-items', { ...$event, itemsToRevoke })" />
    <FrExtendRequestModal
      :current-item="itemToExtendRequest" />
    <BModal
      :id="`${modalId}-revoke-from-role`"
      no-close-on-backdrop
      :title="$t('governance.access.revokeEntitlement', itemsToRevoke.length)">
      {{ $t('governance.access.confirmRevokeEntitlement', itemsToRevoke.length) }}
      <template #modal-footer="{ cancel }">
        <BButton
          variant="link"
          class="text-danger"
          @click="cancel()">
          {{ $t('common.cancel') }}
        </BButton>
        <FrButtonWithSpinner
          :button-text="$t('common.revoke')"
          :disabled="assigningResource"
          :show-spinner="assigningResource"
          :spinner-text="$t('governance.access.revoking')"
          variant="danger"
          @click="$emit('revoke-items', itemsToRevoke)" />
      </template>
    </BModal>
    <BModal
      :id="`${modalId}-request`"
      no-close-on-backdrop
      :title="$t('governance.access.requestEntitlement')">
      {{ $t('governance.access.confirmRequestEntitlement') }}
      <template #modal-footer="{ cancel }">
        <BButton
          variant="link"
          @click="cancel()">
          {{ $t('common.cancel') }}
        </BButton>
        <FrButtonWithSpinner
          :button-text="$t('common.request')"
          :disabled="assigningResource"
          :show-spinner="assigningResource"
          :spinner-text="$t('governance.access.requesting')"
          @click="submitRequest($t('governance.lcm.justification.adminEntitlementGrant'))" />
      </template>
    </BModal>
    <FrUserEntitlementModal
      :show-account-tab="!resourceIsRole"
      :display-data="grantDisplayData"
      :grant="grantDetails"
      :glossary-schema="glossarySchema"
      :is-loading="grantDisplayDataLoading"
      :modal-id="modalId" />
    <FrAccountModal
      v-if="accountModalGrant"
      :grant="accountModalGrant"
      :modal-id="accountModalId"
      @hidden="accountModalGrant = null" />
    <EntitlementRiskScoreModal
      v-if="riskModalItem"
      :parsed-score="parseRiskScore(riskModalItem.riskScore)"
      :display-name="riskModalDisplayName"
      :entity="riskScoreEntity"
      :entity-descriptor="riskModalItem.application?.name || ''"
      @close="riskModalItem = null" />
    <FrFloatingActionBar
      v-if="!showRemoveButton"
      :buttons="actionBarButtons"
      :count="selectedItems.length"
      @deselect="onToggleSelectAll(false)"
      @revoke="showRevokeModal(selectedItems)" />
  </div>
</template>

<script>
import { capitalize, countBy } from 'lodash';
import {
  BBadge,
  BButton,
  BButtonToolbar,
  BCard,
  BCardHeader,
  BDropdownItem,
  BFormCheckbox,
  BMedia,
  BMediaAside,
  BMediaBody,
  BModal,
  BTable,
} from 'bootstrap-vue';
import { pluralizeValue } from '@forgerock/platform-shared/src/utils/PluralizeUtils';
import { getApplicationDisplayName, getApplicationLogo } from '@forgerock/platform-shared/src/utils/appSharedUtils';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { getGlossarySchema, getGrantById, getUserGrantById } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import { onImageError } from '@forgerock/platform-shared/src/utils/applicationImageResolver';
import FrActionsCell from '@forgerock/platform-shared/src/components/cells/ActionsCell';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner/';
import FrFloatingActionBar from '@forgerock/platform-shared/src/components/FloatingActionBar/FloatingActionBar';
import FrUserEntitlementModal from '@forgerock/platform-shared/src/components/governance/UserEntitlementModal';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrNoData from '@forgerock/platform-shared/src/components/NoData';
import FrPagination from '@forgerock/platform-shared/src/components/Pagination';
import FrSearchInput from '@forgerock/platform-shared/src/components/SearchInput';
import FrSearchResultsAnnouncer from '@forgerock/platform-shared/src/components/SearchResultsAnnouncer';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner/';
import NotificationMixin from '@forgerock/platform-shared/src/mixins/NotificationMixin';
import { formatConstraintDate, getFormattedDateTime } from '@forgerock/platform-shared/src/utils/governance/temporalConstraints';
import FrRecommendationIcon from '@forgerock/platform-shared/src/components/governance/Recommendations/RecommendationIcon';
import { getPredictionDisplayInfo } from '@forgerock/platform-shared/src/utils/governance/prediction';
import FrRiskScoreBadge from '@forgerock/platform-shared/src/components/governance/RiskScore/RiskScoreBadge';
import EntitlementRiskScoreModal from '@forgerock/platform-shared/src/components/governance/RiskScore/EntitlementRiskScoreModal';
import { parseRiskScore } from '@forgerock/platform-shared/src/utils/governance/riskScore';
import FrAccountModal from '../ObjectModals/AccountModal';
import FrGovAssignResourceModal from '../GovAssignResourceModal';
import FrRevokeRequestModal from '../RevokeRequestModal';
import FrExtendRequestModal from '../ExtendRequestModal/ExtendRequestModal';
import i18n from '@/i18n';

export default {
  name: 'GovResourceTable',
  components: {
    BBadge,
    BButton,
    BButtonToolbar,
    BCard,
    BCardHeader,
    BDropdownItem,
    BFormCheckbox,
    BMedia,
    BMediaAside,
    BMediaBody,
    BModal,
    BTable,
    FrAccountModal,
    FrActionsCell,
    FrButtonWithSpinner,
    FrFloatingActionBar,
    FrGovAssignResourceModal,
    FrIcon,
    FrNoData,
    FrPagination,
    FrRevokeRequestModal,
    FrExtendRequestModal,
    FrSearchInput,
    FrSearchResultsAnnouncer,
    FrSpinner,
    FrUserEntitlementModal,
    FrRecommendationIcon,
    FrRiskScoreBadge,
    EntitlementRiskScoreModal,
  },
  mixins: [
    NotificationMixin,
  ],
  props: {
    addEvent: {
      type: String,
      default: '',
    },
    allowAdd: {
      type: Boolean,
      default: false,
    },
    allowSelect: {
      type: Boolean,
      default: false,
    },
    allowSearch: {
      type: Boolean,
      default: true,
    },
    entitlementOptions: {
      type: Array,
      default: () => [],
    },
    initialApplicationId: {
      type: String,
      default: '',
    },
    initialApplicationLogo: {
      type: String,
      default: '',
    },
    initialApplicationName: {
      type: String,
      default: '',
    },
    fields: {
      type: Array,
      required: true,
    },
    grantType: {
      type: String,
      required: true,
    },
    items: {
      type: Array,
      default: () => [],
    },
    modalId: {
      type: String,
      default: 'gov-resource',
    },
    noDataText: {
      type: String,
      default: '',
    },
    parentResourceName: {
      type: String,
      default: '',
    },
    requireRequestJustification: {
      type: Boolean,
      default: false,
    },
    savingStatus: {
      type: String,
      default: '',
    },
    showRemoveButton: {
      type: Boolean,
      default: false,
    },
    showViewDetails: {
      type: Boolean,
      default: false,
    },
    externalViewDetails: {
      type: Boolean,
      default: false,
    },
    showRequest: {
      type: Boolean,
      default: false,
    },
    // Renders the risk score badge column when a riskScore field is supplied
    // in `fields` and the row data carries the riskScore block
    showRiskScore: {
      type: Boolean,
      default: false,
    },
    showJustification: {
      type: Boolean,
      default: true,
    },
    scopePermission: {
      type: String,
      default: 'createEntitlement',
    },
    totalCount: {
      type: Number,
      default: 0,
    },
    autoId: {
      type: Object,
      default: () => ({}),
    },
    userSchema: {
      type: Object,
      default: () => ({}),
    },
    defaultSortDesc: {
      type: Boolean,
      default: null,
    },
    useFieldForSort: {
      type: Boolean,
      default: false,
    },
    loading: {
      type: Boolean,
      default: null,
    },
    /**
     * (applicationId) => Promise<{text, value}[]> supplying account type options for the
     * assign modal's account type select; forwarded from the parent (admin-only wiring).
     */
    accountTypeOptionsProvider: {
      type: Function,
      default: null,
    },
    userId: {
      type: String,
      default: '',
    },
  },
  data() {
    return {
      actionBarButtons: [{
        event: 'revoke',
        icon: 'close',
        iconClass: 'text-danger',
        label: i18n.global.t('common.revoke'),
      }],
      activeQuery: false,
      announcerLoadFromQuery: false,
      allRowsSelected: false,
      accountModalGrant: null,
      blankValueIndicator,
      directAssignment: this.$t('common.direct'),
      glossarySchema: [],
      grantDetails: {},
      grantDisplayData: {},
      grantDisplayDataLoading: false,
      isLoading: true,
      isNoResultsFirstLoad: null,
      paginationPage: 1,
      paginationPageSize: 10,
      itemsToRevoke: [],
      itemToRequest: [],
      itemToExtendRequest: null,
      riskModalItem: null,
      roleBasedAssignment: this.$t('pages.assignment.roleBased'),
      ruleBasedAssignment: this.$t('pages.assignment.ruleBased'),
      searchQuery: '',
      selectedItems: [],
      sortDesc: this.defaultSortDesc,
      sortBy: null,
      staticAssignment: this.$t('common.static'),
    };
  },
  async mounted() {
    this.loadData({ sortBy: this.fields[0].key });
    if (this.showViewDetails) {
      try {
        const { data } = await getGlossarySchema();
        this.glossarySchema = data['/openidm/managed/assignment'];
      } catch (error) {
        this.showErrorMessage(error, this.$t('governance.certificationTask.errors.glossaryError'));
      }
    }
  },
  computed: {
    assigningResource() {
      return this.savingStatus === 'saving';
    },
    // Forwards any cell(*) slots from the parent through to BTable, excluding slots
    // GovResourceTable already owns to prevent parents from accidentally overriding them.
    cellSlots() {
      const ownedSlots = new Set([
        'row-details', 'cell(selected)', 'cell(accountName)', 'cell(appName)',
        'cell(entitlementNameAppName)', 'cell(entitlementName)', 'cell(roleName)',
        'cell(status)', 'cell(timeConstraint)', 'cell(assignment)',
        'cell(prediction)', 'cell(riskScore)', 'cell(actions)',
      ]);
      return Object.fromEntries(
        Object.keys(this.$slots)
          .filter((name) => name.startsWith('cell(') && !ownedSlots.has(name))
          .map((name) => [name, true]),
      );
    },
    capitalizedPluralGrantType() {
      return capitalize(this.pluralizedGrantType);
    },
    fieldsWithSelected() {
      if (this.allowSelect) {
        return [
          {
            key: 'selected',
            label: '',
            class: 'checkbox-column fr-no-resize sticky-left',
          },
          ...this.fields,
        ];
      }
      return this.fields;
    },
    itemsWithAssignment() {
      // _showDetails must NOT be set here — mutating inside a computed breaks
      // BTable's row-details reactivity because the computed re-runs and resets
      // the flag on every render. BTable manages _showDetails itself via toggleDetails.
      return this.items.map((item) => ({
        ...item,
        assignmentId: item.assignment?.id,
        assignment: this.assignmentHandler(item),
      }));
    },
    noDataSubtitle() {
      return this.isNoResultsFirstLoad ? this.$t('governance.access.noResultsUser', { grantType: this.pluralizedGrantType }) : this.$t('common.noResultsHelp');
    },
    pluralizedGrantType() {
      return pluralizeValue(this.grantType);
    },
    resourceIsRole() {
      return this.parentResourceName.endsWith('role');
    },
    // Optional chaining: this component renders in non-Vuex contexts (Storybook)
    showAccountTypeField() {
      return !!this.$store?.state?.SharedStore?.accountsEnabled
        && this.resourceIsRole
        && this.grantType === 'entitlement';
    },
    revokeModalId() {
      return `${this.modalId}-revoke`;
    },
    isAccount() {
      return this.grantType === 'account';
    },
    // Derived from modalId rather than declared as a prop so the account modal
    // always shares the parent table's modal namespace
    accountModalId() {
      return `${this.modalId}-account`;
    },
    riskScoreEntity() {
      if (this.grantType === 'role') return 'role';
      if (this.grantType === 'account') return 'account';
      return 'entitlement';
    },
    riskModalDisplayName() {
      if (!this.riskModalItem) return '';
      if (this.grantType === 'role') return this.riskModalItem.role?.name || '';
      if (this.grantType === 'account') {
        return this.getResourceDisplayName(this.riskModalItem, '/account') || '';
      }
      return this.getResourceDisplayName(this.riskModalItem, '/entitlement') || '';
    },
  },
  methods: {
    assignmentHandler(membership) {
      switch (membership.item?.type) {
        case 'accountGrant':
          return this.grantTypeLabel(membership);
        case 'entitlementGrant':
          return this.grantTypeLabel(membership);
        case 'roleMembership': {
          // Newer memberships carry grantTypes[] with per-grant conditional flags;
          // older ones a flat relationship.conditional.
          const grantTypes = membership?.relationship?.properties?.grantTypes;
          const isConditional = Array.isArray(grantTypes)
            ? grantTypes.some((gt) => gt.conditional === true)
            : membership?.relationship?.conditional === true;
          return isConditional ? this.ruleBasedAssignment : this.directAssignment;
        }
        default:
          return '';
      }
    },
    convertFieldNameToSortKey(fieldName) {
      const sortByUser = {
        accountName: 'descriptor.idx./account.displayName',
        appName: 'application.name',
        entitlementName: 'descriptor.idx./entitlement.displayName',
        entitlementNameAppName: 'descriptor.idx./entitlement.displayName',
        riskScore: 'riskScore.score',
        roleName: 'role.name',
        status: '',
      };
      return this.resourceIsRole ? 'name' : sortByUser[fieldName] ?? (this.useFieldForSort ? fieldName : null);
    },
    formatConstraintDate,
    getFormattedDateTime,
    getApplicationLogo,
    parseRiskScore,
    getDisplayName(item) {
      if (this.grantType === 'account') {
        return this.getResourceDisplayName(item, '/account');
      }
      return getApplicationDisplayName(item.application);
    },
    getResourceDisplayName(item, resource) {
      if (this.resourceIsRole) {
        return item.name;
      }
      return item.descriptor?.idx?.[resource]?.displayName;
    },
    getNoResultsText() {
      if (this.parentResourceName && this.parentResourceName === 'account') {
        return this.$t('governance.access.noResultsAccount', { grantType: this.pluralizedGrantType });
      }
      if (this.parentResourceName && this.parentResourceName === 'agent') {
        return this.$t('governance.access.noResultsAgent', { grantType: this.pluralizedGrantType });
      }
      return this.$t('governance.access.noResultsUser', { grantType: this.pluralizedGrantType });
    },
    /**
     * Manupa recommendations prediction value to
     * @param {Object} item - table recommendation item object
     */
    getPredictionDisplay(item) {
      return getPredictionDisplayInfo(item, this.autoId, this.userSchema);
    },
    /**
     * Determines the assignment label for accounts and entitlements
     * @param {Object} membership - table membership item object
     */
    grantTypeLabel(membership) {
      const grantTypes = membership?.relationship?.properties?.grantTypes;
      const isDisconnected = membership?.application?.isDisconnected;
      if (grantTypes) {
        const foundGrantType = grantTypes.find((grantType) => grantType.id === membership?.relationship?.id);
        if (foundGrantType) {
          return foundGrantType.grantType === 'role' ? this.roleBasedAssignment : this.directAssignment;
        }
        return '';
      }
      // Returning everything for disconnected apps as direct until role based access introduced
      if (isDisconnected) {
        return this.directAssignment;
      }
      return '';
    },
    handleRowClick(item) {
      if (this.$slots['row-details']) {
        item._showDetails = !item._showDetails;
        return;
      }
      if (this.showViewDetails && this.grantType === 'account' && !this.externalViewDetails) {
        // Copy `account` as well — deleting from a shallow copy would still
        // mutate the parent's row data through the shared reference
        this.accountModalGrant = {
          ...item,
          account: item.account ? { ...item.account } : item.account,
        };
        delete this.accountModalGrant.account?.metadata;
        delete this.accountModalGrant.account?.proxyAddresses;
        this.$nextTick(() => {
          this.$bvModal.show(this.accountModalId);
        });
        return;
      }
      if (this.showViewDetails && this.grantType === 'entitlement' && !this.externalViewDetails) {
        this.grantDetails = { ...item };
        this.grantDisplayData = {};
        this.grantDisplayDataLoading = !!(this.userId && item.compositeId);
        this.$bvModal.show(this.modalId);
        if (this.userId && item.compositeId) {
          const requestId = Symbol('viewDetailsRequest');
          this._viewDetailsRequestId = requestId;
          getUserGrantById(this.userId, item.compositeId).then(({ data }) => {
            if (this._viewDetailsRequestId !== requestId) return;
            this.grantDisplayData = data?._displayData || {};
          }).catch(() => getGrantById(item.id).then(({ data }) => {
            if (this._viewDetailsRequestId !== requestId) return;
            this.grantDisplayData = data?._displayData || {};
          }).catch(() => {})).finally(() => {
            if (this._viewDetailsRequestId === requestId) this.grantDisplayDataLoading = false;
          });
        }
      } else if (this.showViewDetails) {
        this.$emit('row-clicked', item);
      } else if (this.$slots['row-details']) {
        item._showDetails = !item._showDetails;
      }
    },
    /**
     * Obtains a list of resources to display
     * @param {Object} updatedParams - Optional (default {}) any params that need to be updated for new query
     * @param {Boolean} loadFromQuery - Optional flag (default false) to indicate if the load is triggered by a search query in the component
     */
    loadData(updatedParams = {}, loadFromQuery = false) {
      Object.keys(updatedParams).forEach((key) => {
        this[key] = updatedParams[key];
      });
      this.isLoading = true;
      const params = {
        pageSize: this.paginationPageSize,
        pageNumber: this.paginationPage - 1,
        sortDir: this.sortDesc ? 'desc' : 'asc',
        sortBy: this.convertFieldNameToSortKey(this.sortBy),
        grantType: this.grantType,
      };
      if (this.searchQuery) {
        params.queryString = this.searchQuery;
      }
      this.$emit('load-data', params);
      // Reset the announcer so each search gets a fresh empty -> text transition, even when a new search returns the same result count.
      this.activeQuery = false;
      this.announcerLoadFromQuery = loadFromQuery;
    },
    /**
     * Selects or unselects  specific table row
     * @param {Object} row details of table row
     */
    onCheckboxClicked(row) {
      if (row.rowSelected) {
        this.$refs['gov-resource-table'].selectRow(row.index);
      } else {
        this.$refs['gov-resource-table'].unselectRow(row.index);
      }
    },
    onImageError,
    /**
     * Verifies selected row is a row that should be able to be revoked, and adds to selected array if so
     * @param {Array} selectedItems Currently selected table rows
     */
    onRowSelected(selectedItems) {
      this.selectedItems = [];
      selectedItems.forEach((item) => {
        if (item.assignment === this.roleBasedAssignment) {
          const index = this.itemsWithAssignment.findIndex((itemWithAssignment) => itemWithAssignment.compositeId === item.compositeId);
          this.$refs['gov-resource-table'].unselectRow(index);
        } else {
          this.selectedItems.push(item);
        }
      });
      const selectableItemsOnPage = countBy(this.itemsWithAssignment, (itemWithAssignment) => !itemWithAssignment.assignment || itemWithAssignment.assignment === this.directAssignment).true;
      this.allRowsSelected = selectedItems.length === selectableItemsOnPage;
    },
    /**
     * With view details enabled, forwards the click to handleRowClick, which
     * opens the account or entitlement details modal and otherwise emits
     * row-clicked. Otherwise toggles the row-details slot, if provided, and
     * emits row-clicked.
     * @param {Object} item The table row clicked
     * @param {Number} index The index of the clicked row
     * @param {MouseEvent} event The native click event
     */
    onRowClicked(item, index, event) {
      if (this.showViewDetails) {
        // checkbox clicks select the row rather than opening the account modal
        if (!(this.isAccount && event?.target?.closest?.('.checkbox-column'))) {
          this.handleRowClick(item);
        }
        return;
      }
      if (this.$slots['row-details']) {
        item._showDetails = !item._showDetails;
      }
      this.$emit('row-clicked', item);
    },
    /**
     * Toggles all checkboxes on or off
     * @param {Boolean} toggleAll Whether all checkboxes should be checked or not
     */
    onToggleSelectAll(toggleAll = true) {
      const grid = this.$refs['gov-resource-table'];

      if (grid) {
        if (!this.allRowsSelected && toggleAll) {
          grid.selectAllRows();
        } else {
          grid.clearSelected();
        }
      }
    },
    /**
     * Shows one of two revoke modals
     * @param {Array} itemsToRevoke list of items that are being revoked
     */
    showRevokeModal(itemsToRevoke) {
      // ActionsMenu component manages focus on trigger elements when modals are opened/closed.
      // To avoid conflicts, we defer showing the modal until the next tick.
      this.$nextTick(() => {
        this.itemsToRevoke = itemsToRevoke;
        if (this.resourceIsRole) {
          this.$bvModal.show(`${this.modalId}-revoke-from-role`);
        } else {
          this.$bvModal.show(this.revokeModalId);
        }
      });
    },
    /**
     * Shows the request modal
     * @param {object} item list of items that are being revoked
     */
    showRequestModal(item) {
      // ActionsMenu component manages focus on trigger elements when modals are opened/closed.
      // To avoid conflicts, we defer showing the modal until the next tick.
      this.$nextTick(() => {
        this.itemToRequest = [item];
        this.$bvModal.show(`${this.modalId}-request`, [item?.catalog?.id]);
      });
    },
    /**
     * Emits the request-confirmation modal's submission in the standard assign-resources
     * payload shape: entitlements as { entitlementId, assignmentId } objects, matching the
     * assign modal — assignmentId is the identifier the IGA user-path helper publishes
     * @param {String} justification pre-filled justification for admin-requested grants
     */
    submitRequest(justification) {
      this.$emit('assign-resources', {
        entitlements: this.itemToRequest.map((item) => ({
          entitlementId: item?.catalog?.id,
          assignmentId: item?.assignment?.id,
        })),
        justification,
      });
    },
    /**
     * Shows modal to extend Grant's end date
     * @param {item} current access item of the table that is being extended
     */
    showExtendRequestModal(item) {
      // ActionsMenu component manages focus on trigger elements when modals are opened/closed.
      // To avoid conflicts, we defer showing the modal until the next tick.
      this.$nextTick(() => {
        this.itemToExtendRequest = item;
        this.$bvModal.show('ExtendRequestModal');
      });
    },
    sortChanged(event) {
      const { sortBy, sortDesc } = event;
      this.loadData({ sortBy, sortDesc, paginationPage: 1 });
    },
  },
  watch: {
    savingStatus(status) {
      if (status === 'success') {
        this.onToggleSelectAll(false);
        this.$bvModal.hide(`${this.modalId}-show`);
        this.$bvModal.hide(`${this.modalId}-request`);
        this.loadData();
      } else if (status === 'requestsRevoked') {
        this.onToggleSelectAll(false);
        this.$bvModal.hide(this.revokeModalId);
      } else if (status === 'resourcesRevoked') {
        this.onToggleSelectAll(false);
        this.$bvModal.hide(`${this.modalId}-revoke-from-role`);
        this.loadData();
      } else if (status === 'error') {
        this.$bvModal.hide(`${this.modalId}-request`);
      }
    },
    items(items) {
      this.isNoResultsFirstLoad = !items.length && this.isNoResultsFirstLoad === null;
      this.isLoading = false;
      this.activeQuery = this.announcerLoadFromQuery;
    },
    loading(val) {
      if (val !== null) {
        this.isLoading = val;
      }
    },
  },
};
</script>

<style lang="scss" scoped>
.icon {
  height: 34px;
  width: 34px;
}
</style>
