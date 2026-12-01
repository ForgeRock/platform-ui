<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BModal
    ref="modalRef"
    :ok-title="$t('common.done')"
    body-class="p-0"
    content-class="border-0"
    :id="modalId"
    :static="isTest"
    no-close-on-backdrop
    ok-only
    ok-variant="outline-primary"
    scrollable
    size="xl"
    @shown="fixDialogAccessibleName()">
    <template #modal-header="{ close }">
      <BMedia
        class="align-items-center"
        no-body>
        <BImg
          class="mr-3 rounded-circle"
          height="36"
          width="36"
          alt=""
          :src="safeImageSrc(user && user.profileImage, require('@forgerock/platform-shared/src/assets/images/avatar.png'))"
          fluid />
        <div class="media-body">
          <h2
            id="userDetailsModal-title"
            class="h5 m-0">
            {{ userFullName }}
          </h2>
          <small class="text-muted">
            {{ user && user.userName }}
          </small>
        </div>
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
    <BTabs
      v-bv-tabs-a11y
      class="card-tabs-vertical"
      pills
      vertical>
      <BTab
        active
        :title="$t('governance.certificationTask.lineItemDetailsModal.userDetailsTabText')">
        <FrUserDetailsTab
          v-if="user"
          :display-properties="displayProperties"
          :manager="manager"
          :user="user" />
      </BTab>
      <template v-if="!onlyDetails">
        <BTab :title="$t('common.roles')">
          <FrRolesTab :roles="userDetails.userRoles" />
        </BTab>
        <BTab :title="$t('common.accounts')">
          <FrAccountsTab :accounts="userDetails.userAccounts" />
        </BTab>
        <BTab :title="$t('common.entitlements')">
          <FrEntitlementsTab :entitlements="userDetails.userEntitlements" />
        </BTab>
      </template>
    </BTabs>
  </BModal>
</template>

<script>
/**
 * Modal displaying user details with optional roles, accounts, and entitlements tabs.
 * @component GovernanceUserDetailsModal
 * @prop {Array} displayProperties - User attribute keys to display in the details tab
 * @prop {Object} manager - Optional manager object passed to the user details tab
 * @prop {Object} user - User object (givenName, sn, userName, profileImage)
 * @prop {Object} userDetails - Object containing userRoles, userAccounts, userEntitlements result sets
 * @prop {String} modalId - BModal id used to programmatically show/hide the modal
 * @prop {Boolean} onlyDetails - When true, hides the roles, accounts, and entitlements tabs
 */
import {
  BButtonClose,
  BModal,
  BTab,
  BTabs,
  BMedia,
  BImg,
} from 'bootstrap-vue';
import bvTabsA11y from '@forgerock/platform-shared/src/directives/bvTabsA11y';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import { safeImageSrc } from '@forgerock/platform-shared/src/utils/safeImageSrc';
import FrUserDetailsTab from './UserDetailsTab';
import FrEntitlementsTab from './EntitlementsTab';
import FrRolesTab from './RolesTab';
import FrAccountsTab from './AccountsTab';

/**
 * BModal passes template attrs to its outer wrapper div, not to the
 * role="dialog" element it renders internally. So aria-labelledby set on
 * <BModal> in the template never reaches the dialog. This function sets it
 * directly on the dialog DOM element after BModal has rendered.
 */
function fixDialogAccessibleName() {
  const refEl = this.$refs.modalRef?.$el;
  const modalEl = refEl instanceof Element ? refEl : document.getElementById(this.modalId);
  if (!modalEl) return;
  modalEl.setAttribute('aria-labelledby', 'userDetailsModal-title');
}

export default {
  name: 'GovernanceUserDetailsModal',
  components: {
    BButtonClose,
    BImg,
    BMedia,
    BModal,
    BTab,
    BTabs,
    FrAccountsTab,
    FrEntitlementsTab,
    FrIcon,
    FrRolesTab,
    FrUserDetailsTab,
  },
  directives: {
    'bv-tabs-a11y': bvTabsA11y,
  },
  methods: {
    safeImageSrc,
    fixDialogAccessibleName,
  },
  props: {
    displayProperties: {
      type: Array,
      default: () => [],
    },
    manager: {
      type: Object,
      default: () => ({}),
    },
    user: {
      type: Object,
      required: true,
    },
    userDetails: {
      type: Object,
      required: true,
      default: () => ({
        userAccounts: {},
        userEntitlements: {},
        userRoles: {},
      }),
    },
    modalId: {
      type: String,
      default: 'GovernanceUserDetailsModal',
    },
    // Render the modal in static mode (inline, no teleport). Set true in unit tests.
    isTest: {
      type: Boolean,
      default: false,
    },
    onlyDetails: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    userFullName() {
      return this.$t('common.userFullName', {
        givenName: this.user?.givenName,
        sn: this.user?.sn,
      });
    },
  },
};
</script>
<style lang="scss" scoped>
  /* Anchors have no href (see v-bv-tabs-a11y) — restore the pointer cursor. */
  :deep(.nav-pills .nav-link) {
    cursor: pointer;
  }
</style>
