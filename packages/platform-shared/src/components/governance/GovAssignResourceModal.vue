<!-- Copyright (c) 2024-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <VeeForm
    v-slot="{ meta: { valid } }"
    as="span">
    <BModal
      :aria-label="modalTitle"
      cancel-variant="outline-secondary"
      :id="modalId"
      no-close-on-backdrop
      size="lg"
      :static="isTesting"
      @hidden="stepIndex = STEPS.ChooseApplication"
      @show="initializeData">
      <template #modal-header="{ close }">
        <h1
          v-if="stepIndex === STEPS.ChooseApplication"
          class="h5 modal-title">
          {{ modalTitle }}
        </h1>
        <BMedia
          v-else
          class="align-items-center"
          no-body>
          <div class="size-48 fr-app-logo-bg d-flex align-items-center justify-content-center mr-4 align-self-center flex-shrink-0">
            <img
              class="size-36"
              :alt="$t('governance.resource.assignResourceModal.appLogoAltText')"
              :onerror="onImageError"
              :src="appLogoSource">
          </div>
          <BMediaBody>
            <small class="mb-0">
              {{ modalTitle }}
            </small>
            <h1 class="h5 modal-title mb-0">
              {{ selectedApplicationName }}
            </h1>
          </BMediaBody>
        </BMedia>
        <BButtonClose
          variant="link"
          class="ml-auto"
          @click="close">
          <FrIcon
            name="close"
            icon-class="md-24" />
        </BButtonClose>
      </template>
      <p class="mb-3">
        {{ stepDescription }}
      </p>
      <template v-if="stepIndex === STEPS.ChooseApplication">
        <FrGovResourceSelect
          v-model="selectedApplication"
          :initial-data="applicationInitialData"
          name="applicationSelect"
          resource-path="application"
          :option-function="applicationOptionFunction"
          :query-param-function="buildApplicationQueryParamFunction"
          :resource-function="searchApplicationsWithScopePermission"
          @selected:option="setValuesFromApplicationSelect">
          <template
            v-for="(slotName, index) in ['singleLabel', 'option']"
            :key="index"
            #[slotName]="{ option }">
            <BMedia
              no-body
              class="m-0 py-1 align-items-center">
              <div class="size-24 fr-app-logo-bg d-flex align-items-center justify-content-center mr-2">
                <img
                  :src="getApplicationLogo(option)"
                  :alt="$t('governance.resource.assignResourceModal.appLogoAltText', { appName: option.name })"
                  :onerror="onImageError"
                  class="size-18">
              </div>
              <BMediaBody>
                {{ option.text }}
              </BMediaBody>
            </BMedia>
          </template>
        </FrGovResourceSelect>
      </template>
      <template v-else>
        <div
          v-if="accountGrantsLoading"
          class="mb-3 text-center">
          <FrSpinner size="sm" />
        </div>
        <FrField
          v-else-if="accountGrants.length > 1"
          class="mb-3"
          type="select"
          :label="$t('common.account')"
          name="accountSelect"
          :options="accountGrants"
          :value="selectedAccountId"
          @input="selectedAccountId = $event" />
        <FrField
          v-if="accountTypeFieldActive"
          v-model="accountType"
          class="mb-3"
          name="accountType"
          type="select"
          :description="$t('governance.resource.assignResourceModal.accountTypeDescription')"
          :label="$t('common.accountType')"
          :options="accountTypeOptions" />
        <FrField
          v-model="selectedEntitlements"
          :internal-search="false"
          :label="$t('governance.resource.assignResourceModal.resourceToGrant', { resource: capitalizedResourceType })"
          name="entitlementSelect"
          :options="entitlementOptions"
          type="multiselect"
          validation="required"
          @search-change="debouncedSearch" />
        <FrField
          v-if="showJustification"
          class="mt-3"
          v-model="justificationText"
          data-testid="justification-field"
          name="justificationText"
          type="textarea"
          :label="$t('governance.accessRequest.newRequest.justification')"
          :validation="{ required: requireRequestJustification }" />
      </template>
      <template #modal-footer="{ cancel }">
        <div class="flex-grow-1">
          <BButton
            v-if="stepIndex !== STEPS.ChooseApplication"
            @click="changeStep(-1)"
            variant="link">
            {{ $t('common.previous') }}
          </BButton>
        </div>
        <BButton
          variant="link"
          @click="cancel">
          {{ $t('common.cancel') }}
        </BButton>
        <BButton
          v-if="stepIndex !== STEPS.ChooseEntitlement"
          @click="changeStep(1)"
          variant="primary"
          :disabled="!valid">
          {{ $t('common.next') }}
        </BButton>
        <FrButtonWithSpinner
          v-else
          :button-text="$t('governance.resource.assignResourceModal.grantResource', { resource: capitalizedResourceType })"
          :disabled="!valid || (accountGrants.length > 1 && !selectedAccountId) || accountTypeOptionsLoading"
          :show-spinner="isSaving"
          :spinner-text="$t('common.saving')"
          @click="submitAssignment" />
      </template>
    </BModal>
  </VeeForm>
</template>

<script setup>
/**
 * @description Dialog used for managing the assigning of governance resources.
 *
 * @param {Array} entitlementOptions - available entitlements for select field
 * @param {string} resourceType - Required resource type being assigned
 */
import {
  computed,
  defineProps,
  onMounted,
  ref,
  watch,
} from 'vue';
import { capitalize, debounce } from 'lodash';
import {
  BButton,
  BButtonClose,
  BMedia,
  BMediaBody,
  BModal,
} from 'bootstrap-vue';
import { Form as VeeForm } from 'vee-validate';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner';
import FrField from '@forgerock/platform-shared/src/components/Field';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import { onImageError } from '@forgerock/platform-shared/src/utils/applicationImageResolver';
import { getApplicationLogo } from '@forgerock/platform-shared/src/utils/appSharedUtils';
import FrGovResourceSelect from '@forgerock/platform-shared/src/components/governance/GovResourceSelect';
import { getApplicationList } from '@forgerock/platform-shared/src/api/governance/EntitlementApi';
import { getUserGrants } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import i18n from '@/i18n';

const props = defineProps({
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
  isSaving: {
    type: Boolean,
    default: false,
  },
  isTesting: {
    type: Boolean,
    default: false,
  },
  parentResourceName: {
    type: String,
    required: true,
  },
  resourceType: {
    type: String,
    required: true,
  },
  modalId: {
    type: String,
    default: 'userEntitlementModal',
  },
  userId: {
    type: String,
    default: '',
  },
  requireRequestJustification: {
    type: Boolean,
    default: false,
  },
  showJustification: {
    type: Boolean,
    default: true,
  },
  /** Scope permission for the application search (end users see only permitted apps). */
  scopePermission: {
    type: String,
    default: 'createEntitlement',
  },
  /**
   * Master visibility gate for the account type select (role + Accounts feature context).
   * The field additionally requires an options provider and entitlements resource type.
   */
  showAccountType: {
    type: Boolean,
    default: false,
  },
  /**
   * (applicationId) => Promise<{text, value}[]>. Must resolve (never reject);
   * an empty array means the app has no account types, hiding the field and granting
   * without _accountType (preserves legacy-edge behavior for non-provisioned apps).
   */
  accountTypeOptionsProvider: {
    type: Function,
    default: null,
  },
});

const emit = defineEmits(['assign-resources', 'get-entitlements']);

const DEFAULT_ACCOUNT_TYPE = 'default';

// Data
// Cache of every entitlement option seen this session (searches replace the
// option list) — keeps the assignmentId resolvable at submit time.
const entitlementOptionsCache = ref({});
// Tokens sequence the modal-owned loaders: the provider is cached per app in the
// admin wiring, so a slow uncached response can resolve after a later fast one.
// Only the latest-issued request may write state or clear its loading flag.
let accountGrantsRequestToken = 0;
let accountTypeOptionsRequestToken = 0;
const accountGrants = ref([]);
const accountGrantsLoading = ref(false);
const accountType = ref(DEFAULT_ACCOUNT_TYPE);
const accountTypeOptions = ref([]);
const accountTypeOptionsLoading = ref(false);
const appLogoSource = ref('');
let debouncedSearch;
const selectedAccountId = ref(null);
const justificationText = ref('');
const selectedApplication = ref('');
const selectedApplicationName = ref('');
const selectedEntitlements = ref([]);
const stepIndex = ref(0);
const STEPS = Object.freeze({
  ChooseApplication: 0,
  ChooseEntitlement: 1,
});

const capitalizedResourceType = computed(() => capitalize(props.resourceType));
// Seeds the remounted step-0 picker (Previous from step 1) with the current selection,
// so it restores by id instead of re-searching the id as an application name. Shape
// mirrors the commons/search application resource that applicationOptionFunction expects.
const applicationInitialData = computed(() => (
  selectedApplication.value
    ? { id: selectedApplication.value.split('/').pop(), application: { name: selectedApplicationName.value } }
    : {}
));
const showAccountTypeField = computed(() => props.showAccountType
  && props.resourceType === 'entitlements'
  && typeof props.accountTypeOptionsProvider === 'function');
// Empty options after loading means the app has no account types: hide the field
// and grant without an accountType (provider contract).
const accountTypeFieldActive = computed(() => (
  showAccountTypeField.value && !accountTypeOptionsLoading.value && accountTypeOptions.value.length > 0));
const modalTitle = computed(() => {
  if (stepIndex.value === STEPS.ChooseApplication) {
    return i18n.global.t('governance.resource.assignResourceModal.title', { resourceType: i18n.global.t('common.entitlements') });
  }
  return i18n.global.t('governance.resource.assignResourceModal.titleSecondStep', { resourceType: i18n.global.t('common.entitlements') });
});
const stepDescription = computed(() => {
  if (stepIndex.value === STEPS.ChooseApplication) {
    return i18n.global.t('governance.resource.assignResourceModal.stepOneDescription', { resource: props.resourceType, managedResource: props.parentResourceName });
  }
  return i18n.global.t('governance.resource.assignResourceModal.stepTwoDescription', { appName: selectedApplicationName.value, resource: props.resourceType, managedResource: props.parentResourceName });
});

function buildApplicationQueryParamFunction(query) {
  let baseFilter = 'application.objectTypes.accountAttribute co ""';
  // Role contexts (role details' entitlements tab, or granting a role to a user) exclude
  // disconnected applications — matches GovResourceTable's resourceIsRole check
  if (props.resourceType === 'roles' || props.parentResourceName?.endsWith?.('role')) {
    baseFilter += ' and !(application.isDisconnected eq "true")';
  }
  return {
    pageSize: 10,
    queryFilter: query ? `application.name co "${query}" and ${baseFilter}` : baseFilter,
  };
}

/**
 * Threads the scopePermission prop into getApplicationList (GovResourceSelect
 * calls resourceFunction with (resource, queryParams) only).
 * @param {String} resource resource identifier passed through
 * @param {Object} queryParams query parameters from the query param function
 */
function searchApplicationsWithScopePermission(resource, queryParams) {
  return getApplicationList(resource, queryParams, false, props.scopePermission);
}

function applicationOptionFunction(resource) {
  return {
    ...resource.application,
    id: resource.id,
    text: resource.application?.name,
    value: `managed/application/${resource.id}`,
  };
}

function getEntitlements(searchValue) {
  const applicationPath = selectedApplication.value.split('/');
  emit('get-entitlements', { searchValue, selectedApplicationId: applicationPath[applicationPath.length - 1] });
}

async function fetchAccountGrants() {
  if (!props.userId) return;
  const applicationPath = selectedApplication.value.split('/');
  const applicationId = applicationPath[applicationPath.length - 1];
  accountGrantsRequestToken += 1;
  const requestToken = accountGrantsRequestToken;
  accountGrantsLoading.value = true;
  accountGrants.value = [];
  selectedAccountId.value = null;
  try {
    const { data } = await getUserGrants(props.userId, {
      grantType: 'account',
      _pageSize: 10,
      _pagedResultsOffset: 0,
      _fields: 'keys,descriptor',
      _queryFilter: `application.id eq '${applicationId}'`,
    });
    // A newer request (app re-select, step change, modal reopen) supersedes this one
    if (requestToken !== accountGrantsRequestToken) return;
    accountGrants.value = (data?.result || []).flatMap((grant) => {
      const displayName = grant.descriptor?.idx?.['/account']?.displayName;
      const accountId = grant.keys?.accountId;
      return displayName && accountId ? [{ text: displayName, value: accountId }] : [];
    });
    if (accountGrants.value.length === 1) {
      selectedAccountId.value = accountGrants.value[0].value;
    }
  } finally {
    if (requestToken === accountGrantsRequestToken) {
      accountGrantsLoading.value = false;
    }
  }
}

/**
 * Loads account type options for the selected application from the provider.
 * Resets the selection to the default type; an empty/failed result hides the field.
 * Sequenced by token: the provider is cached per app upstream, so an uncached app's
 * slow response can otherwise land after a later cached one and show wrong options.
 */
async function loadAccountTypeOptions() {
  if (!showAccountTypeField.value || !selectedApplication.value) return;
  const applicationId = selectedApplication.value.split('/').pop();
  accountTypeOptionsRequestToken += 1;
  const requestToken = accountTypeOptionsRequestToken;
  accountType.value = DEFAULT_ACCOUNT_TYPE;
  accountTypeOptions.value = [];
  accountTypeOptionsLoading.value = true;
  try {
    const options = await props.accountTypeOptionsProvider(applicationId) || [];
    if (requestToken !== accountTypeOptionsRequestToken) return;
    accountTypeOptions.value = options;
  } catch {
    // Provider contract is resolve-never-reject, but guard anyway: no options = hidden field
    if (requestToken === accountTypeOptionsRequestToken) {
      accountTypeOptions.value = [];
    }
  } finally {
    if (requestToken === accountTypeOptionsRequestToken) {
      accountTypeOptionsLoading.value = false;
    }
  }
}

/**
 * Adds the given options to the cache, so the assignmentId of an entitlement selected
 * earlier remains resolvable at submit time even after a search replaces the options.
 */
function cacheEntitlementOptions(options) {
  options.forEach((option) => {
    entitlementOptionsCache.value[option.value] = option;
  });
}

function initializeData() {
  // Invalidate any in-flight requests from the previous modal session first — the
  // reopen path may not issue new requests (no initialApplicationId), so a stale
  // response would otherwise find its token still current and write state
  accountGrantsRequestToken += 1;
  accountTypeOptionsRequestToken += 1;
  accountGrantsLoading.value = false;
  entitlementOptionsCache.value = {};
  cacheEntitlementOptions(props.entitlementOptions);
  selectedEntitlements.value = [];
  accountGrants.value = [];
  selectedAccountId.value = null;
  justificationText.value = '';
  accountType.value = DEFAULT_ACCOUNT_TYPE;
  accountTypeOptions.value = [];
  accountTypeOptionsLoading.value = false;
  if (props.initialApplicationId) {
    selectedApplication.value = `managed/application/${props.initialApplicationId}`;
    selectedApplicationName.value = props.initialApplicationName;
    appLogoSource.value = props.initialApplicationLogo;
    stepIndex.value = STEPS.ChooseEntitlement;
    getEntitlements('');
    fetchAccountGrants();
    loadAccountTypeOptions();
  } else {
    selectedApplication.value = '';
    selectedApplicationName.value = '';
    appLogoSource.value = '';
    stepIndex.value = STEPS.ChooseApplication;
  }
}

function setValuesFromApplicationSelect(option) {
  // The remounted picker's restore emits an empty option when the selected app isn't
  // in the fetched page — keep the modal's name/logo rather than blanking them.
  if (!option.name) return;
  selectedApplicationName.value = option.name;
  appLogoSource.value = getApplicationLogo(option);
}

watch(() => props.entitlementOptions, cacheEntitlementOptions, { immediate: true });

function submitAssignment() {
  const entitlements = selectedEntitlements.value.map((id) => ({
    entitlementId: id,
    assignmentId: entitlementOptionsCache.value[id]?.assignmentId,
  }));
  emit('assign-resources', {
    entitlements,
    accountId: selectedAccountId.value,
    justification: justificationText.value,
    ...(accountTypeFieldActive.value && { accountType: accountType.value }),
  });
}

function changeStep(changeValue) {
  stepIndex.value += changeValue;
  if (stepIndex.value === STEPS.ChooseApplication) {
    selectedEntitlements.value = [];
    accountGrants.value = [];
    selectedAccountId.value = null;
    accountType.value = DEFAULT_ACCOUNT_TYPE;
    accountTypeOptions.value = [];
    accountTypeOptionsLoading.value = false;
  } else {
    getEntitlements('');
    fetchAccountGrants();
    loadAccountTypeOptions();
  }
}

onMounted(() => {
  debouncedSearch = debounce(getEntitlements, 500);
});
</script>
