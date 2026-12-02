<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BModal
    :id="modalId"
    :static="isTest"
    :visible="true"
    size="md"
    body-class="p-0"
    content-class="border-0"
    no-close-on-backdrop
    ok-only
    ok-variant="primary"
    :ok-title="$t('common.close')"
    :aria-label="modalAriaLabel"
    @hidden="$emit('close')">
    <template #modal-footer="{ close }">
      <span
        v-if="formattedScoredAt"
        class="risk-score-modal__scored-at mr-auto">
        {{ $t('governance.riskScore.scoredAt', { scoredAt: formattedScoredAt }) }}
      </span>
      <BButton
        variant="primary"
        @click="close()">
        {{ $t('common.close') }}
      </BButton>
    </template>
    <template #modal-header="{ close }">
      <BMedia
        class="align-items-center"
        no-body>
        <span class="risk-score-modal__icon">
          <FrIcon
            :name="headerIcon"
            icon-class="md-20" />
        </span>
        <div class="media-body ml-3">
          <small class="d-block text-muted">
            {{ $t(modalTitleKey) }}
          </small>
          <h2 class="mb-0 h5">
            {{ displayName }}
          </h2>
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

    <div class="p-4">
      <!-- Score summary card: score, band chip, gauge, top-factor sentence -->
      <div class="risk-score-modal__summary">
        <div class="risk-score-modal__score">
          {{ score }}
        </div>
        <div class="flex-grow-1 ml-4">
          <div class="risk-score-modal__gauge">
            <div
              v-for="level in gaugeLevels"
              :key="level.name"
              class="risk-score-modal__gauge-segment"
              :class="`risk-score-bg--${getRiskVariant(level.name)}`"
              :style="{ flexGrow: level.upperInclusive - level.lowerInclusive + 1 }" />
            <span
              class="risk-score-modal__gauge-marker"
              :style="{ left: markerPosition }"
              :aria-hidden="true" />
          </div>
          <div class="risk-score-modal__gauge-labels">
            <span
              v-for="level in gaugeLevels"
              :key="level.name"
              :style="{ flexGrow: level.upperInclusive - level.lowerInclusive + 1 }">
              {{ level.name }}
            </span>
          </div>
          <p class="risk-score-modal__narrative">
            {{ summary }}
          </p>
        </div>
      </div>

      <h3 class="h5 mb-3">
        {{ $t('governance.riskScore.whatsDriving') }}
      </h3>

      <!-- Ranked factor cards: label, description, points, bar.
           More than VISIBLE_FACTOR_COUNT factors collapse behind a show/hide toggle. -->
      <div
        v-for="factor in visibleFactors"
        :key="factor.key"
        class="risk-score-modal__factor">
        <div class="d-flex justify-content-between align-items-start">
          <div>
            <span class="risk-score-modal__factor-label">
              {{ factor.label || $t(`governance.riskScore.factors.${props.entity}.${factor.key}`) }}
            </span>
          </div>
          <span class="risk-score-modal__factor-points">
            +{{ formatPoints(factor.points) }}
          </span>
        </div>
        <p class="risk-score-modal__factor-description">
          {{ factorDescription(factor) }}
        </p>
        <BProgress height="6px">
          <BProgressBar
            :value="factor.score"
            :class="`risk-score-bg--${factorVariant(factor)}`" />
        </BProgress>
      </div>
      <BButton
        v-if="rankedFactors.length > visibleFactorCount"
        variant="link"
        class="p-0 risk-score-modal__factors-toggle"
        :aria-expanded="allFactorsVisible.toString()"
        @click="allFactorsVisible = !allFactorsVisible">
        {{ allFactorsVisible
          ? $t('common.showLess')
          : $t('governance.riskScore.showMoreFactors', { count: rankedFactors.length - visibleFactorCount }) }}
        <FrIcon
          :name="allFactorsVisible ? 'expand_less' : 'expand_more'"
          icon-class="ml-1" />
      </BButton>

      <!-- Confidence section from coverage -->
      <div
        v-if="confidence"
        class="risk-score-modal__confidence">
        <div class="d-flex justify-content-between align-items-center">
          <span class="d-flex align-items-center">
            <FrIcon
              :name="confidence.icon"
              :icon-class="`mr-2 risk-score-text--${confidence.variant}`" />
            <strong :class="`risk-score-text--${confidence.variant}`">
              {{ $t(`governance.riskScore.${confidence.tier}`) }}
            </strong>
          </span>
          <small>{{ $t('governance.riskScore.ofSignals', { coverage }) }}</small>
        </div>
        <BProgress
          height="4px"
          class="mt-2">
          <BProgressBar
            :value="coverage"
            variant="primary" />
        </BProgress>
        <p class="risk-score-modal__confidence-note">
          {{ $t('governance.riskScore.confidenceNote', {
            used: factors.used.length,
            total: totalFactorCount,
            unset: factors.unset.length,
            unsetPlural: factors.unset.length === 1 ? 'has' : 'have',
            disabled: factors.disabled.length,
            disabledPlural: factors.disabled.length === 1 ? 'is' : 'are',
          }) }}
        </p>
        <!-- Missing signals: factors with no data (unset) vs factors turned off (disabled) -->
        <BCollapse v-model="missingVisible">
          <div class="risk-score-modal__missing-groups">
            <div
              v-if="factors.unset.length"
              class="risk-score-modal__missing-group">
              <h4 class="risk-score-modal__missing-group-title">
                {{ $t('governance.riskScore.noDataHeading') }}
              </h4>
              <div class="risk-score-modal__missing-pills">
                <span
                  v-for="key in factors.unset"
                  :key="key"
                  class="risk-score-modal__missing-pill">
                  {{ factorLabel(key) }}
                </span>
              </div>
            </div>
            <div
              v-if="factors.disabled.length"
              class="risk-score-modal__missing-group">
              <h4 class="risk-score-modal__missing-group-title">
                {{ $t('governance.riskScore.turnedOffHeading') }}
              </h4>
              <div class="risk-score-modal__missing-pills">
                <span
                  v-for="key in factors.disabled"
                  :key="key"
                  class="risk-score-modal__missing-pill risk-score-modal__missing-pill--disabled">
                  {{ factorLabel(key) }}
                </span>
              </div>
            </div>
          </div>
        </BCollapse>
        <BButton
          variant="link"
          class="p-0"
          @click="missingVisible = !missingVisible">
          {{ missingVisible
            ? $t('common.hide')
            : $t('governance.riskScore.showMissingSignals') }}
          <FrIcon
            :name="missingVisible ? 'expand_less' : 'expand_more'"
            icon-class="ml-1" />
        </BButton>
      </div>
    </div>
  </BModal>
</template>

<script setup>
import { computed, ref } from 'vue';
import {
  BButton,
  BButtonClose,
  BCollapse,
  BMedia,
  BModal,
  BProgress,
  BProgressBar,
} from 'bootstrap-vue';
import dayjs from 'dayjs';
import { v4 as uuid } from 'uuid';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import {
  DEFAULT_RISK_LEVELS,
  getRiskVariant,
} from '@forgerock/platform-shared/src/utils/governance/riskScore';
import i18n from '@/i18n';
import { useRiskScoreDisplay } from './useRiskScoreDisplay';

const props = defineProps({
  /** Parsed risk score (parseRiskScore output) for the scored entity */
  parsedScore: {
    type: Object,
    required: true,
  },
  /** Display name of the scored entity for the header */
  displayName: {
    type: String,
    required: true,
  },
  /** Entity descriptor shown next to the name ("Target · Group") */
  entityDescriptor: {
    type: String,
    default: '',
  },
  /** Scored entity type: entitlement (default), account, role, or user —
   *  selects the header label, factor labels and summary sentence */
  entity: {
    type: String,
    default: 'entitlement',
  },
  /**
   * Risk bands from the tenant config. No caller supplies this yet — the
   * config endpoint is admin-gated, so all viewers use the defaults for now;
   * threading it through is a later increment.
   */
  riskLevels: {
    type: Array,
    default: undefined,
  },
  /** Test hook: render BModal with :static so content mounts inline */
  isTest: {
    type: Boolean,
    default: false,
  },
});

defineEmits(['close']);

const modalId = `entitlement-risk-score-modal-${uuid()}`;
const missingVisible = ref(false);
// Factor cards collapse to the top three; the toggle reveals the rest
const allFactorsVisible = ref(false);

const parsed = computed(() => props.parsedScore);
const score = computed(() => parsed.value.score);
const coverage = computed(() => parsed.value.coverage ?? 0);
const factors = computed(() => parsed.value.factors);

const headerIcon = computed(() => ({
  entitlement: 'vpn_key',
  account: 'person',
  role: 'assignment_ind',
  user: 'person',
}[props.entity] || 'vpn_key'));

const modalTitleKey = computed(() => ({
  account: 'governance.riskScore.accountRiskScore',
  role: 'governance.riskScore.roleRiskScore',
  user: 'governance.riskScore.userRiskScore',
}[props.entity] || 'governance.riskScore.entitlementRiskScore'));

const gaugeLevels = computed(() => (props.riskLevels?.length ? props.riskLevels : DEFAULT_RISK_LEVELS));

const markerPosition = computed(() => `${Math.min(100, Math.max(0, score.value))}%`);

const {
  rankedFactors,
  summary,
  confidence,
  factorVariant,
  formatPoints,
} = useRiskScoreDisplay(parsed, props.entity);

// Number of factor cards shown before the show-more toggle appears
const visibleFactorCount = 3;
const visibleFactors = computed(() => (allFactorsVisible.value
  ? rankedFactors.value
  : rankedFactors.value.slice(0, visibleFactorCount)));

const formattedScoredAt = computed(() => (parsed.value.scoredAt
  ? dayjs(parsed.value.scoredAt).format('MMM D, YYYY · h:mm A')
  : ''));

const modalAriaLabel = computed(() => i18n.global.t(modalTitleKey.value));

const totalFactorCount = computed(() => {
  const {
    used, unset, invalid, disabled,
  } = factors.value;
  return used.length + unset.length + invalid.length + disabled.length;
});

/**
 * Raw-value → human sentence mappers for the entitlement factors that carry
 * a readable rawValue. Booleans stringify cleanly; RANGE factors
 * (roleGovernance is a 0-1 ratio) bucket on the value. Falls back to ''
 * when the factor has no dedicated description (the bar and points carry
 * the meaning). Only the entitlement entity currently has descriptive
 * sentences — account/role factors fall back to ''.
 */
function factorDescription(factor) {
  if (props.entity !== 'entitlement') return '';
  const raw = factor.rawValue;
  switch (factor.key) {
    case 'entitlementCriticality':
    case 'applicationCriticality':
      return i18n.global.t(`governance.riskScore.descriptions.entitlement.${raw ? 'criticalityTrue' : 'criticalityFalse'}`);
    case 'overProvisioned':
      return i18n.global.t(`governance.riskScore.descriptions.entitlement.overProvisioned${raw ? 'True' : 'False'}`);
    case 'outlier':
      return i18n.global.t(`governance.riskScore.descriptions.entitlement.outlier${raw ? 'True' : 'False'}`);
    case 'roleGovernance':
      // RANGE factor: fraction of grants not governed by roles
      if (raw === 0) return i18n.global.t('governance.riskScore.descriptions.entitlement.roleGovernanceNone');
      if (raw >= 0.99) return i18n.global.t('governance.riskScore.descriptions.entitlement.roleGovernanceAll');
      return i18n.global.t('governance.riskScore.descriptions.entitlement.roleGovernanceSome');
    default:
      return '';
  }
}

/** Label for a missing-signal row; rawValue is absent so use config label fallback */
function factorLabel(key) {
  return i18n.global.t(`governance.riskScore.factors.${props.entity}.${key}`);
}
</script>

<style lang="scss" scoped>
.risk-score-modal {
  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background-color: $light-blue;
    color: $primary;
  }

  &__summary {
    display: flex;
    align-items: flex-start;
    padding: 16px;
    margin-bottom: 24px;
    border: 1px solid $gray-300;
    border-radius: 8px;
  }

  &__score {
    font-size: 3rem;
    font-weight: 300;
    line-height: 1;

    small {
      font-size: 1rem;
      color: $gray-600;
    }
  }

  &__gauge {
    position: relative;
    display: flex;
    height: 8px;
    border-radius: 4px;
    overflow: visible;
  }

  &__gauge-segment {
    min-width: 0;

    &:first-child { border-radius: 4px 0 0 4px; }
    &:last-child { border-radius: 0 4px 4px 0; }
  }

  &__gauge-marker {
    position: absolute;
    top: -6px;
    width: 2px;
    height: 20px;
    background-color: $gray-800;
    transform: translateX(-1px);
  }

  &__gauge-labels {
    display: flex;
    margin-top: 4px;
    font-size: 0.75rem;
    color: $gray-600;

    > span {
      min-width: 0;
      text-align: center;
    }
  }

  &__narrative {
    margin-top: 12px;
    margin-bottom: 0;
  }

  &__factor {
    padding: 12px 0;
    border-top: 1px solid $gray-300;
  }

  &__factor-label {
    font-weight: 600;
  }

  &__factor-points {
    font-weight: 600;
  }

  &__factor-description {
    min-height: 20px;
    margin: 4px 0 8px;
  }

  &__confidence {
    padding: 16px 0 8px;
    margin-top: 16px;
    border-top: 1px solid $gray-300;
  }

  &__confidence-note {
    margin: 12px 0 8px;
  }

  &__factors-toggle {
    display: block;
    padding: 4px 0;
  }

  &__missing-groups {
    padding: 16px;
    margin-bottom: 12px;
    border-radius: 8px;
    background-color: $gray-100;
  }

  &__missing-group {
    &:not(:last-child) {
      margin-bottom: 16px;
    }
  }

  &__missing-group-title {
    margin-bottom: 8px;
    font-size: 0.875rem;
    font-weight: 600;
    color: $gray-900;
  }

  &__missing-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  &__missing-pill {
    padding: 4px 12px;
    border: 1px solid $gray-300;
    border-radius: 6px;
    background-color: $white;
    font-size: 0.875rem;
    color: $gray-900;

    // Disabled factors read as inactive vs factors that simply lack data yet
    &--disabled {
      border-style: dashed;
      color: $gray-600;
    }
  }

  &__scored-at {
    font-size: 0.875rem;
    color: $gray-600;
  }
}
</style>
