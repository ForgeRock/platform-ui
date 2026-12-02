<!-- Copyright (c) 2025-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BContainer
    fluid
    class="my-5">
    <div v-if="entitlement">
      <FrHeaderWithImage
        :title="`${getApplicationDisplayName(entitlement.application)} ${entitlement.item?.objectType}`"
        :subtitle="entitlement.descriptor?.idx?.['/entitlement']?.displayName"
        :image-source="getApplicationLogo(entitlement.application)">
        <FrRiskScoreBadge
          v-if="showRiskScore && entitlement.riskScore"
          class="mt-2"
          :risk-score="entitlement.riskScore"
          entity="entitlement"
          @open-modal="showRiskModal = true" />
      </FrHeaderWithImage>
      <BTabs
        nav-class="fr-tabs"
        lazy>
        <BTab
          class="mt-4"
          :title="$t('common.details')">
          <FrDetails
            :entitlement="entitlement" />
        </BTab>
        <BTab
          v-if="viewGrants"
          class="mt-4"
          :title="$t('common.users')">
          <FrUsers
            :application-id="entitlement?.application?.id"
            :entitlement-id="entitlementId" />
        </BTab>
      </BTabs>
    </div>
    <EntitlementRiskScoreModal
      v-if="showRiskModal"
      :parsed-score="parseRiskScore(entitlement.riskScore)"
      :display-name="entitlement.descriptor?.idx?.['/entitlement']?.displayName || blankValueIndicator"
      :entity-descriptor="entitlement.application?.name || ''"
      @close="showRiskModal = false" />
  </BContainer>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue';
import {
  BContainer,
  BTabs,
  BTab,
} from 'bootstrap-vue';
import { useRoute } from 'vue-router';
import { getEntitlementById } from '@forgerock/platform-shared/src/api/governance/EntitlementApi';
import { getApplicationLogo, getApplicationDisplayName } from '@forgerock/platform-shared/src/utils/appSharedUtils';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { parseRiskScore } from '@forgerock/platform-shared/src/utils/governance/riskScore';
import FrRiskScoreBadge from '@forgerock/platform-shared/src/components/governance/RiskScore/RiskScoreBadge';
import EntitlementRiskScoreModal from '@forgerock/platform-shared/src/components/governance/RiskScore/EntitlementRiskScoreModal';
import useBreadcrumb from '@forgerock/platform-shared/src/composables/breadcrumb';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import FrHeaderWithImage from '@forgerock/platform-shared/src/components/HeaderWithImage/HeaderWithImage';
import FrDetails from './Tabs/Details';
import FrUsers from './Tabs/Users';
import i18n from '@/i18n';

const userStore = useUserStore();

// Composables
const route = useRoute();
const { setBreadcrumb } = useBreadcrumb();

defineProps({
  // Hosts gate risk score visibility on the SharedStore.riskScoresEnabled
  // config (enduser additionally checks the risk score roles)
  showRiskScore: {
    type: Boolean,
    default: false,
  },
});

const entitlementId = ref(route.params.entitlementId);
const entitlement = ref(null);
const showRiskModal = ref(false);
const viewGrants = computed(() => (entitlement.value?.permissions?.viewGrants));

/**
 * Get the entitlement details by ID.
 */
async function loadEntitlement() {
  const { data } = await getEntitlementById(entitlementId.value);
  entitlement.value = data;
}

onMounted(() => {
  let breadcrumbPath = '/administer/entitlements';
  let breadcrumbText = i18n.global.t('pageTitles.AdministerEntitlements');
  if (route.query.originAppId) {
    // Entered from an application's Objects tab — return the breadcrumb to that side tab
    breadcrumbPath = `/applications/unmanaged/edit/${route.query.originAppId}/objects${route.query.originObjectTab ? `/${route.query.originObjectTab}` : ''}`;
    breadcrumbText = route.query.originAppName || i18n.global.t('common.application');
  } else if (userStore.adminUser) {
    breadcrumbPath = '/entitlements';
  }
  setBreadcrumb(breadcrumbPath, breadcrumbText);
  loadEntitlement();
});

</script>
