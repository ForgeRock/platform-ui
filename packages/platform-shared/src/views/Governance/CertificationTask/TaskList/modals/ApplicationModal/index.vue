<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BModal
    :aria-label="application.name ? `${displayName}: ${application.name}` : $t('common.application')"
    body-class="p-0"
    content-class="border-0"
    :id="modalId"
    :static="isTest"
    no-close-on-backdrop
    ok-only
    ok-variant="outline-primary"
    size="xl"
    :ok-title="$t('common.done')">
    <template #modal-header="{ close }">
      <BMedia
        class="align-items-center"
        no-body>
        <div class="size-48 fr-app-logo-bg d-flex align-items-center justify-content-center mr-3">
          <img
            height="36"
            width="36"
            alt=""
            :onerror="onImageError"
            :src="logo">
        </div>
        <div class="media-body">
          <small class="mb-1">
            {{ displayName }}
          </small>
          <h5 class="mb-0">
            {{ application.name }}
          </h5>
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
        :title="$t('governance.certificationTask.lineItemDetailsModal.applicationDetailsTabText')">
        <div class="p-4">
          <dl class="row">
            <dt class="col-lg-4">
              {{ $t('governance.certificationTask.lineItemDetailsModal.applicationDetailsTab.nameLabel') }}
            </dt>
            <dd class="col-lg-8 mb-4">
              {{ application.name }}
            </dd>
            <dt class="col-lg-4">
              {{ $t('common.description') }}
            </dt>
            <dd class="col-lg-8 mb-4">
              {{ application.description || blankValueIndicator }}
            </dd>
            <dt class="col-lg-4">
              {{ $t('governance.certificationTask.lineItemDetailsModal.applicationDetailsTab.ownerLabel') }}
            </dt>
            <dd class="col-lg-8 mb-4">
              <BMedia
                v-for="(owner, i) in application.applicationOwners"
                :key="i"
                class="align-items-center"
                no-body>
                <BImg
                  class="mr-3 rounded-circle"
                  height="36"
                  width="36"
                  alt=""
                  :src="safeImageSrc(owner.profileImage, require('@forgerock/platform-shared/src/assets/images/avatar.png'))"
                  fluid />
                <div class="media-body">
                  <h5 class="m-0">
                    {{ getFullName(owner.givenName, owner.sn) }}
                  </h5>
                  <small class="text-muted">
                    {{ owner.userName }}
                  </small>
                </div>
              </BMedia>
            </dd>
          </dl>
          <FrGlossaryDisplayForm
            :display-data="displayData"
            :glossary-schema="glossarySchema"
            :glossary-values="glossaryValues" />
        </div>
      </BTab>
    </BTabs>
  </BModal>
</template>

<script>
/**
 * Modal displaying application details including owner info and glossary attributes.
 * @component ApplicationModal
 * @prop {Object} application - Application object (name, description, applicationOwners, glossary)
 * @prop {Array} glossarySchema - Glossary attribute schema for the display form
 * @prop {String} modalId - BModal id used to programmatically show/hide the modal
 */
import {
  BButtonClose,
  BImg,
  BModal,
  BMedia,
  BTab,
  BTabs,
} from 'bootstrap-vue';
import bvTabsA11y from '@forgerock/platform-shared/src/directives/bvTabsA11y';
import FrGlossaryDisplayForm from '@forgerock/platform-shared/src/components/governance/GlossaryDisplayForm';
import { getApplicationDisplayName, getApplicationLogo } from '@forgerock/platform-shared/src/utils/appSharedUtils';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { onImageError } from '@forgerock/platform-shared/src/utils/applicationImageResolver';
import { safeImageSrc } from '@forgerock/platform-shared/src/utils/safeImageSrc';

export default {
  name: 'ApplicationModal',
  components: {
    BButtonClose,
    BImg,
    BModal,
    BMedia,
    BTab,
    BTabs,
    FrGlossaryDisplayForm,
    FrIcon,
  },
  directives: {
    'bv-tabs-a11y': bvTabsA11y,
  },
  props: {
    application: {
      type: Object,
      default: () => ({}),
    },
    displayData: {
      type: Object,
      default: () => ({}),
    },
    glossarySchema: {
      type: Array,
      default: () => ([]),
    },
    modalId: {
      type: String,
      default: 'CertificationTaskApplicationModal',
    },
    // Render the modal in static mode (inline, no teleport). Set true in unit tests.
    isTest: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      blankValueIndicator,
    };
  },
  computed: {
    logo() {
      return getApplicationLogo(this.application);
    },
    displayName() {
      return getApplicationDisplayName(this.application);
    },
    glossaryValues() {
      return this.application.glossary?.idx?.['/application'] || {};
    },
  },
  methods: {
    safeImageSrc,
    getFullName(givenName, sn) {
      return this.$t('common.userFullName', {
        givenName,
        sn,
      });
    },
    onImageError,
  },
};
</script>
<style lang="scss" scoped>
  /* Anchors have no href (see v-bv-tabs-a11y) — restore the pointer cursor. */
  :deep(.nav-pills .nav-link) {
    cursor: pointer;
  }
</style>
