<!-- Copyright (c) 2024-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BModal
    :id="modalId"
    :aria-label="roleObj?.name ? `${$t('governance.certificationTask.roleDetails')}: ${roleObj.name}` : $t('governance.certificationTask.roleDetails')"
    body-class="p-0"
    no-body
    no-close-on-backdrop
    ok-only
    ok-variant="outline-primary"
    size="xl"
    :ok-title="$t('common.done')"
    :static="isTesting">
    <template #modal-header="{ close }">
      <BMedia
        class="align-items-center"
        data-testid="role-modal-header"
        no-body>
        <div class="media-body">
          <small class="mb-1">
            {{ $t('governance.certificationTask.roleDetails') }}
          </small>
          <h5 class="mb-0">
            {{ roleObj.name }}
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
        class="p-4"
        :title="$t('common.details')">
        <BRow>
          <dt class="col-lg-4">
            {{ $t('common.description') }}
          </dt>
          <dd
            class="col-lg-8 mb-4"
            data-testid="role-description">
            {{ roleObj.description || blankValueIndicator }}
          </dd>
          <dt class="col-lg-4 mb-4">
            {{ $t('common.roleOwner') }}
          </dt>
          <dd class="col-lg-8 mb-4">
            <FrUserGroupList
              v-if="roleOwners.length"
              :users-list="roleOwners"
              :users-to-display="3" />
            <template v-else>
              {{ blankValueIndicator }}
            </template>
          </dd>
        </BRow>
        <FrGlossaryDisplayForm
          data-testid="role-glossary"
          :display-data="displayData"
          :glossary-schema="filteredGlossarySchema"
          :glossary-values="glossaryValues" />
      </BTab>
      <BTab
        :title="$t('common.applications')">
        <FrApplicationsTab
          :applications="roleApplications" />
      </BTab>
    </BTabs>
  </BModal>
</template>

<script setup>
import {
  BButtonClose, BModal, BMedia, BTab, BTabs, BRow,
} from 'bootstrap-vue';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { normalizeOwners } from '@forgerock/platform-shared/src/utils/governance/entitlements';
import FrGlossaryDisplayForm from '@forgerock/platform-shared/src/components/governance/GlossaryDisplayForm';
import FrUserGroupList from '@forgerock/platform-shared/src/components/UserGroupList/UserGroupList';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import { computed } from 'vue';
import bvTabsA11y from '@forgerock/platform-shared/src/directives/bvTabsA11y';
import FrApplicationsTab from './ApplicationTab/ApplicationTab';

defineOptions({
  directives: {
    'bv-tabs-a11y': bvTabsA11y,
  },
});

const props = defineProps({
  displayData: {
    type: Object,
    default: () => ({}),
  },
  glossarySchema: {
    type: Array,
    default: () => [],
  },
  isTesting: {
    type: Boolean,
    default: false,
  },
  modalId: {
    type: String,
    default: 'role-modal',
  },
  roleDetails: {
    type: Object,
    default: () => ({}),
  },
});

const filteredGlossarySchema = computed(() => props?.glossarySchema?.filter((glossaryProp) => (glossaryProp.name !== 'roleOwner')));
const glossaryValues = computed(() => props?.roleDetails?.glossary?.idx?.['/role'] || {});
const roleOwners = computed(() => normalizeOwners(props?.roleDetails?.roleOwner));
const roleApplications = computed(() => props?.roleDetails?.applications || []);
const roleObj = computed(() => props?.roleDetails?.role);

</script>
