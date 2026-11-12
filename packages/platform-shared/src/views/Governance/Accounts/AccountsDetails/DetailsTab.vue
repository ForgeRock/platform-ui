<!-- Copyright (c) 2025-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <FrSpinner
    v-if="loading"
    class="py-5" />
  <template v-else>
    <BCard class="mb-3">
      <BRow
        class="w-100 align-items-center mb-2">
        <BCol sm="4">
          <p class="h5 mb-0">
            {{ $t('governance.accounts.accountType') }}
          </p>
        </BCol>
        <BCol sm="4">
          <BBadge
            class="w-100px"
            :variant="getAccountTypeVariant(accountType)">
            {{ accountType }}
          </BBadge>
        </BCol>
        <BCol
          v-if="!readOnly"
          class="d-flex justify-content-end"
          sm="4">
          <BButton
            v-if="canAssignOwner"
            variant="link"
            class="mr-3"
            @click="showAssignOwnerModal">
            {{ i18n.global.t('governance.accounts.assignOwner.action') }}
          </BButton>
          <BButton
            variant="link"
            @click="editAccountDetails">
            {{ $t('governance.accounts.modal.update') }}
          </BButton>
        </BCol>
      </BRow>
      <BRow class="w-100 align-items-center mb-2">
        <BCol sm="4">
          <p class="h5">
            {{ $t('governance.access.startDate') }}
          </p>
        </BCol>
        <BCol sm="4">
          <p class="h5">
            {{ getFormattedDateTime(account.item?.decision?.accessRequest?.grantStartDate) || blankValueIndicator }}
          </p>
        </BCol>
      </BRow>
      <BRow class="w-100 align-items-center mb-2">
        <BCol sm="4">
          <p class="h5">
            {{ $t('governance.access.endDate') }}
          </p>
        </BCol>
        <BCol sm="4">
          <p class="h5">
            {{ getFormattedDateTime(account.item?.decision?.accessRequest?.grantEndDate, false) || blankValueIndicator }}
          </p>
        </BCol>
      </BRow>
      <BRow
        v-if="isMachine"
        class="w-100 align-items-center mb-2">
        <BCol sm="4">
          <p class="h5 mb-0">
            {{ $t('governance.accounts.accountSubType') }}
          </p>
        </BCol>
        <BCol
          sm="4"
          class="text-gray-900 d-flex">
          <FrIcon
            :icon-class="`size-28 rounded-circle d-flex align-items-center justify-content-center mr-3 color-dark${accountSubTypeObject?.iconColor} bg-light${accountSubTypeObject?.iconColor} mt-n25`"
            :name="accountSubTypeObject?.icon" />
          {{ accountSubType }}
        </BCol>
      </BRow>
    </BCard>
    <BCard
      v-if="isCorrelated || isMachine"
      class="mb-3">
      <BRow class="w-100 align-items-center">
        <BCol
          v-if="!isMachine"
          sm="6"
          class="mb-2 h5">
          {{ i18n.global.t('governance.accounts.owner') }}
        </BCol>
        <BCol
          v-else
          sm="6"
          class="mb-2 h5">
          {{ i18n.global.t('governance.accounts.custodians') }}
        </BCol>
        <BCol
          v-if="canManageOwner"
          sm="6"
          class="d-flex justify-content-end">
          <BButton
            variant="link"
            @click="showUpdateOwnerModal">
            {{ i18n.global.t('governance.accounts.updateOwner.action') }}
          </BButton>
          <BButton
            variant="link"
            class="ml-3"
            @click="showRemoveOwnerModal">
            {{ i18n.global.t('governance.accounts.removeOwner.action') }}
          </BButton>
        </BCol>
      </BRow>
      <BRow>
        <BCol
          v-for="actor in actors"
          class="mb-2"
          :key="actor._id"
          sm="3">
          <FrUserDetails :user-object="actor" />
        </BCol>
      </BRow>
    </BCard>
    <BCard>
      <div
        class="d-flex justify-content-between"
        :class="{ 'section-header': enableCollapse }"
        @click="emit('toggle-collapse')">
        <h1 class="h5">
          {{ i18n.global.t('governance.accounts.details.detailsTab.title') }}
        </h1>
        <FrIcon
          v-if="enableCollapse"
          :name="!isCollapsed ? 'keyboard_arrow_down' : 'chevron_right'"
          class="ml-2" />
      </div>
      <BCollapse :visible="!isCollapsed">
        <div class="mt-4">
          <BRow
            v-for="([leftColumnAttribute, rightColumnAttribute], index) in displayPairs"
            :key="index">
            <BCol
              sm="3"
              class="weight-600">
              {{ leftColumnAttribute.key }}
            </BCol>
            <BCol
              sm="3"
              class="mb-3 text-gray-900">
              {{ leftColumnAttribute.value ?? blankValueIndicator }}
            </BCol>
            <template v-if="rightColumnAttribute">
              <BCol
                sm="3"
                class="weight-600">
                {{ rightColumnAttribute.key }}
              </BCol>
              <BCol
                sm="3"
                class="mb-3 text-gray-900">
                {{ rightColumnAttribute.value ?? blankValueIndicator }}
              </BCol>
            </template>
          </BRow>
        </div>
      </BCollapse>
    </BCard>
  </template>
  <FrEditAccountModal
    :current-item="account"
    :is-testing="isTesting"
    @account-saved="getGlossary" />
  <FrAssignOwnerModal
    :current-item="itemToAssignOwner"
    :is-testing="isTesting"
    @hidden="itemToAssignOwner = null"
    @owner-saved="emit('owner-changed')" />
  <FrAssignOwnerModal
    :current-item="itemToUpdateOwner"
    is-update
    :is-testing="isTesting"
    @hidden="itemToUpdateOwner = null"
    @owner-saved="emit('owner-changed')" />
  <FrRemoveOwnerModal
    :current-item="itemToRemoveOwner"
    :is-testing="isTesting"
    @hidden="itemToRemoveOwner = null"
    @owner-removed="emit('owner-changed')" />
</template>

<script setup>
import {
  onMounted, ref, computed, watch,
} from 'vue';
import {
  capitalize, find,
} from 'lodash';
import {
  BButton, BCard, BCollapse, BRow, BCol, BBadge,
} from 'bootstrap-vue';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import FrUserDetails from '@forgerock/platform-shared/src/components/governance/UserDetails';
import FrEditAccountModal from '@forgerock/platform-shared/src/components/governance/LCM/Accounts/Edit/EditAccountModal';
import FrAssignOwnerModal from '@forgerock/platform-shared/src/components/governance/LCM/Accounts/Assign/AssignOwnerModal';
import FrRemoveOwnerModal from '@forgerock/platform-shared/src/components/governance/LCM/Accounts/Remove/RemoveOwnerModal';
import { getAccountGlossaryAttributesData } from '@forgerock/platform-shared/src/api/governance/AccountApi';
import { showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { getManagedResourceList } from '@forgerock/platform-shared/src/api/ManagedResourceApi';
import { getGlossarySchema } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import dayjs from 'dayjs';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import { getFormattedDateTime } from '@forgerock/platform-shared/src/utils/governance/temporalConstraints';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import { getAccountTypeVariant } from '../utils/accountUtility';
import accountConstants from '../utils/accountConstants';
import i18n from '@/i18n';

const props = defineProps({
  account: {
    type: Object,
    required: true,
  },
  readOnly: {
    type: Boolean,
    default: true,
  },
  isTesting: {
    type: Boolean,
    default: false,
  },
  useExistingGlossary: {
    type: Boolean,
    default: false,
  },
  isCollapsed: {
    type: Boolean,
    default: false,
  },
  enableCollapse: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['toggle-collapse', 'owner-changed']);
const { bvModal } = useBvModal();
const userStore = useUserStore();
const glossarySchema = ref([]);
const glossaryValues = ref({});
const accountType = ref('Default');
const accountSubType = ref(null);
const actors = ref([]);
const displayPairs = ref([]);
const loading = ref(true);
const accountSubTypeObject = ref({});

const isAdmin = computed(() => userStore.adminUser);
const isCorrelated = computed(() => props.account?.user);
const isMachine = computed(() => accountType.value.toLowerCase() === accountConstants.ACCOUNT_TYPES.MACHINE);
// Owner management is admin-gated like the list view's owner actions, and only
// meaningful for correlated, non-machine accounts; machine accounts show the
// same card for custodians, which are not managed through these actions.
const canManageOwner = computed(() => !props.readOnly && isAdmin.value && isCorrelated.value && !isMachine.value);
// A first owner can only be assigned while the account has none; machine accounts are
// custodian-managed (no owner concept), and the list view offers the same action for
// unowned accounts.
const canAssignOwner = computed(() => !props.readOnly && isAdmin.value && !isCorrelated.value && !isMachine.value);
const itemToAssignOwner = ref(null);
const itemToUpdateOwner = ref(null);
const itemToRemoveOwner = ref(null);

/**
 * Shows the modal for assigning a first owner to the account.
 */
function showAssignOwnerModal() {
  itemToAssignOwner.value = props.account;
  bvModal.value.show('assignOwnerModal');
}

/**
 * Shows the modal for updating (replacing) the account's owner.
 */
function showUpdateOwnerModal() {
  itemToUpdateOwner.value = props.account;
  bvModal.value.show('updateOwnerModal');
}

/**
 * Shows the confirmation modal for removing the account's owner.
 */
function showRemoveOwnerModal() {
  itemToRemoveOwner.value = props.account;
  bvModal.value.show('removeOwnerModal');
}

/**
 * Returns display friendly values for glossary attributes
 * @param val Value to be shown
 * @param type Type of data
 */
function getGlossaryDisplayValue(val, type) {
  if (val === null || val === undefined) {
    return null;
  }
  if (type === 'date') {
    return dayjs(val).format('MMM D, YYYY');
  }
  return val;
}

/**
 * Builds the display object for the account's owner used by FrUserDetails.
 * @param {Object} user - The correlated user of the account.
 */
function buildOwnerActor(user) {
  return {
    _id: user._id,
    userName: user.userName,
    sn: user.sn,
    givenName: user.givenName,
    profileImage: user.profileImage,
    fullName: i18n.global.t('common.userFullName', {
      givenName: user.givenName,
      sn: user.sn,
    }).trim(),
  };
}

// The parent refreshes the account after an owner is updated or removed, so keep the
// displayed owner in sync with the re-fetched account.
watch(() => props.account.user, (user) => {
  if (user) {
    actors.value = [buildOwnerActor(user)];
  } else if (!isMachine.value) {
    actors.value = [];
  }
});

async function getActorsInfo() {
  let actorsList = [];
  try {
    if (glossaryValues.value?.actors && glossaryValues.value?.actors.length > 0) {
      const userFilter = glossaryValues.value.actors.map((actor) => `_id eq '${actor.split('/').pop()}'`).join(' or ');
      const params = {
        _queryFilter: userFilter,
        fields: 'userName,sn,givenName,profileImage,_id',
        sortKeys: 'userName',
      };
      const { data } = await getManagedResourceList('alpha_user', params);
      actorsList = data.result.map((user) => {
        const fullName = i18n.global.t('common.userFullName', {
          givenName: user.givenName,
          sn: user.sn,
        }).trim();
        if (fullName) user.fullName = fullName;
        return user;
      });
    }
  } catch (e) {
    actorsList = glossaryValues.value?.actors?.map((actor) => ({
      userName: actor,
    })) || [];
  }
  return actorsList;
}

async function getGlossaryValues() {
  try {
    // If glossary data is passed in and should be used, e.g. on a certification decision item, use that instead of querying
    if (props.useExistingGlossary) {
      return props.account?.glossary?.idx?.['/account'] || {};
    }
    const { data } = await getAccountGlossaryAttributesData(props.account?.keys?.accountId);
    const { _displayData, ...glossaryData } = data;
    return glossaryData;
  } catch (error) {
    if (error.response && error.response.status !== 404) {
      showErrorMessage(error, i18n.global.t('governance.glossary.queryAttrError', { resourceType: i18n.global.t('common.account') }));
    }
    return props.account?.glossary?.idx?.['/account'] || {};
  }
}

/**
 * Get glossary information for the account
 */
async function getGlossary() {
  try {
    const [glossaryValuesResult, glossarySchemaResult] = await Promise.all([
      getGlossaryValues(),
      getGlossarySchema(),
    ]);

    glossaryValues.value = glossaryValuesResult;
    glossarySchema.value = glossarySchemaResult.data['/iga/governance/account'];

    accountType.value = capitalize(glossaryValues.value?.accountType || accountConstants.ACCOUNT_TYPES.DEFAULT);
    accountSubTypeObject.value = find(accountConstants.ACCOUNT_SUBTYPES, { value: glossaryValues.value?.accountSubtype });
    accountSubType.value = accountSubTypeObject.value?.text || capitalize(glossaryValues.value?.accountSubtype) || blankValueIndicator;

    if (isCorrelated.value) {
      actors.value = [buildOwnerActor(props.account.user)];
    } else {
      actors.value = await getActorsInfo();
    }

    const displayArray = glossarySchema.value.map((entry) => {
      if (['actors', 'accountType', 'accountSubtype'].includes(entry.name)) {
        // These are displayed elsewhere on the page
        return null;
      }
      return {
        key: entry.displayName,
        value: getGlossaryDisplayValue(glossaryValues.value[entry.name], entry.type),
      };
    }).filter((item) => !!item).sort((a, b) => a.key.localeCompare(b.key));
    for (let i = 0; i < displayArray.length; i += 2) {
      displayPairs.value.push([displayArray[i], displayArray[i + 1]]);
    }
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.glossary.queryAttrError', { resourceType: i18n.global.t('common.account') }));
  }
  loading.value = false;
}

function editAccountDetails() {
  bvModal.value.show('editAccountModal');
}

onMounted(() => {
  getGlossary();
});
</script>
<style lang="scss" scoped>

.weight-600 {
  font-weight: 600;
}

.text-gray-900 {
  color: $gray-900
}

.section-header {
  cursor: pointer;
}
</style>
