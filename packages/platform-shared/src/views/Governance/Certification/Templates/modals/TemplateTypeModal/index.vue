<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BModal
    id="CampaignTemplateTypeModal"
    :cancel-title="$t('common.cancel')"
    cancel-variant="link"
    no-close-on-backdrop
    size="xl"
    title-class="h5"
    title-tag="h2"
    :ok-title="$t('common.next')"
    :ok-disabled="!selectedCampaignTemplateType"
    :title="$t('governance.campaignTemplateTypeModal.newCertificationCampaignTemplate')"
    @ok="nextStep()">
    <div class="modal-step">
      <h5>
        {{ $t('governance.campaignTemplateTypeModal.campaignType') }}
      </h5>
      <p class="mb-4">
        {{ $t('governance.campaignTemplateTypeModal.chooseType') }}
      </p>
      <div class="fr-template-type-list">
        <FrCardRadioInput
          class="mb-3"
          :radio-value="types.IDENTITY"
          name="selectCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="person"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 rounded border mr-4 color-green border-green" />
            <BMediaBody>
              <h3
                class="h5"
                :aria-label="$t('governance.editTemplate.templateType.identity')">
                {{ $t('governance.editTemplate.templateType.identity') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.identityCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
        <FrCardRadioInput
          class="mb-3"
          :radio-value="types.ENTITLEMENT"
          name="selectedCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="assignment_turned_in"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 rounded border mr-4 border-pink color-pink" />
            <BMediaBody>
              <h3
                class="h5"
                :aria-label="$t('governance.campaignTemplateTypeModal.entitlementAssignmentCertification')">
                {{ $t('governance.campaignTemplateTypeModal.entitlementAssignmentCertification') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.entitlementAssignmentCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
        <FrCardRadioInput
          class="mb-3"
          :radio-value="types.ROLEMEMBERSHIP"
          name="selectedCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="assignment_ind"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 rounded border mr-4 border-yellow color-yellow" />
            <BMediaBody>
              <h3
                class="h5"
                :aria-label="$t('governance.campaignTemplateTypeModal.roleMembershipCertification')">
                {{ $t('governance.campaignTemplateTypeModal.roleMembershipCertification') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.roleMembershipCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
        <FrCardRadioInput
          class="mb-3"
          :radio-value="types.ENTITLEMENTCOMPOSITION"
          name="selectedCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="assignment_turned_in"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 mr-4 rounded border border-blue color-blue" />
            <BMediaBody>
              <h3
                class="h5"
                :aria-label="$t('governance.campaignTemplateTypeModal.entitlementCompositionCertification')">
                {{ $t('governance.campaignTemplateTypeModal.entitlementCompositionCertification') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.entitlementCompositionCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
        <FrCardRadioInput
          :radio-value="types.IDENTITYPROFILE"
          name="selectedCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="person"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 mr-4 rounded border border-teal color-teal" />
            <BMediaBody>
              <h3 class="h5">
                {{ $t('governance.campaignTemplateTypeModal.identityProfileCertification') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.identityProfileCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
        <FrCardRadioInput
          class="mb-3"
          :radio-value="types.ROLECOMPOSITION"
          name="selectedCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="assignment_ind"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 mr-4 rounded border color-red border-red" />
            <BMediaBody>
              <h3 class="h5">
                {{ $t('governance.campaignTemplateTypeModal.roleCompositionCertification') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.roleCompositionCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
        <FrCardRadioInput
          v-if="governanceAgentsEnabled"
          class="mb-3"
          :radio-value="types.AGENTPROFILE"
          name="selectedCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="smart_toy"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 mr-4 rounded border mr-4 border-purple color-purple" />
            <BMediaBody>
              <h3
                class="h5"
                :aria-label="$t('governance.campaignTemplateTypeModal.agentProfileCertification')">
                {{ $t('governance.campaignTemplateTypeModal.agentProfileCertification') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.agentProfileCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
        <FrCardRadioInput
          v-if="governanceAgentsEnabled"
          class="mb-3"
          :radio-value="types.AGENTACCESS"
          name="selectedCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="smart_toy"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 mr-4 rounded border mr-4 border-teal color-teal" />
            <BMediaBody>
              <h3
                class="h5"
                :aria-label="$t('governance.campaignTemplateTypeModal.agentAccessCertification')">
                {{ $t('governance.campaignTemplateTypeModal.agentAccessCertification') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.agentAccessCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
        <FrCardRadioInput
          class="mb-3"
          :radio-value="types.RESOURCE"
          name="selectedCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="inventory_2"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 mr-4 rounded border color-purple border-purple" />
            <BMediaBody>
              <h3
                class="h5">
                {{ $t('governance.campaignTemplateTypeModal.resourceCertification') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.resourceCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
        <FrCardRadioInput
          v-if="governanceDevEnabled"
          class="mb-3"
          :radio-value="types.NONHUMANIDENTITY"
          name="selectedCampaignTemplateType"
          v-model="selectedCampaignTemplateType">
          <BMedia no-body>
            <FrIcon
              name="inventory_2"
              icon-class="d-flex fr-realm-stamp align-items-center justify-content-center p-3 mr-4 rounded border color-orange border-orange" />
            <BMediaBody>
              <h3
                class="h5">
                {{ $t('governance.campaignTemplateTypeModal.nonHumanIdentityCertification') }}
              </h3>
              <div class="d-block">
                {{ $t('governance.campaignTemplateTypeModal.nonHumanIdentityCertificationMessage') }}
              </div>
            </BMediaBody>
          </BMedia>
        </FrCardRadioInput>
      </div>
    </div>
  </BModal>
</template>

<script>
import {
  BMedia,
  BMediaBody,
  BModal,
} from 'bootstrap-vue';
import FrCardRadioInput from '@forgerock/platform-shared/src/components/CardRadioInput';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import useCertification from '@forgerock/platform-shared/src/composables/certification';
import { types } from '@forgerock/platform-shared/src/views/Governance/Certification/Templates/templateTypes';

export default {
  name: 'TemplateTypeModal',
  components: {
    BMedia,
    BMediaBody,
    BModal,
    FrCardRadioInput,
    FrIcon,
  },
  setup() {
    const { setTemplate } = useCertification();
    return { setTemplate };
  },
  data() {
    return {
      selectedCampaignTemplateType: null,
      types,
    };
  },
  computed: {
    governanceAgentsEnabled() {
      return this.$store.state.SharedStore.governanceAgentsEnabled;
    },
    governanceDevEnabled() {
      return this.$store.state.SharedStore.governanceDevEnabled;
    },
  },
  methods: {
    nextStep() {
      this.setTemplate({});
      this.$router.push({
        name: 'CertificationTemplate',
        params: {
          type: this.selectedCampaignTemplateType,
        },
      });
    },
  },
};
</script>

<style lang="scss" scoped>
.fr-template-type-list {
  @media (min-width: 992px) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }

  :deep(.card-input) {
    height: 100%;
    margin-bottom: 0;
  }
}
</style>
