<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <span class="risk-score-cell">
    <span
      v-if="hasScore"
      :id="popoverId"
      ref="badge"
      data-testid="risk-score-badge"
      class="risk-score-badge"
      :class="`risk-score-badge--${variant}`"
      role="button"
      tabindex="0"
      :aria-label="ariaLabel"
      @click.stop="openModal"
      @keydown.enter.stop.prevent="openModal"
      @keydown.space.stop.prevent="openModal">
      <span
        class="risk-score-badge__dot"
        :class="`risk-score-badge__dot--${variant}`"
        aria-hidden="true" />
      <span>{{ score }}</span>
    </span>
    <span
      v-else
      class="text-muted">
      {{ blankValueIndicator }}
    </span>

    <BPopover
      v-if="hasScore"
      :target="popoverId"
      triggers="hover focus"
      placement="left"
      custom-class="risk-score-popover"
      boundary="viewport">
      <template #title>
        <span class="risk-score-popover__score">
          {{ score }}
          <small>/100</small>
        </span>
        <BBadge
          pill
          class="risk-score-popover__band"
          :class="`risk-score-popover__band--${variant}`">
          {{ $t('governance.riskScore.bandRiskLabel', { band: bandName }) }}
        </BBadge>
      </template>
      <div
        v-if="summary"
        class="risk-score-popover__summary">
        {{ summary }}
      </div>
      <template v-if="topFactors.length">
        <div class="risk-score-popover__header-row">
          <span class="risk-score-popover__header-label">
            {{ $t('governance.riskScore.topFactors') }}
          </span>
          <span class="risk-score-popover__header-label">
            {{ $t('governance.riskScore.points') }}
          </span>
        </div>
        <div
          v-for="factor in topFactors"
          :key="factor.key"
          class="risk-score-popover__factor">
          <span class="risk-score-popover__factor-label">
            {{ factor.label }}
          </span>
          <BProgress
            height="4px"
            class="risk-score-popover__factor-bar">
            <BProgressBar
              :value="factor.score"
              :class="`risk-score-bg--${factorVariant(factor)}`" />
          </BProgress>
          <span class="risk-score-popover__factor-points">
            +{{ formatPoints(factor.points) }}
          </span>
        </div>
      </template>
      <div
        v-if="confidence"
        class="risk-score-popover__confidence">
        <FrIcon
          :name="confidence.icon"
          :icon-class="`risk-score-popover__confidence-icon risk-score-text--${confidence.variant}`" />
        <span :class="`risk-score-text--${confidence.variant}`">
          {{ confidenceText }}
        </span>
      </div>
      <div class="risk-score-popover__footer">
        <BButton
          variant="link"
          class="p-0"
          @click="openModal">
          {{ $t('governance.riskScore.viewFullBreakdown') }}
          <FrIcon
            name="arrow_forward"
            icon-class="ml-1" />
        </BButton>
      </div>
    </BPopover>
  </span>
</template>

<script setup>
import { computed, ref } from 'vue';
import {
  BBadge,
  BButton,
  BPopover,
  BProgress,
  BProgressBar,
} from 'bootstrap-vue';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { parseRiskScore } from '@forgerock/platform-shared/src/utils/governance/riskScore';
import { useRiskScoreDisplay } from './useRiskScoreDisplay';

const props = defineProps({
  /** riskScore block from a governance record (catalog/all_items enrichment) */
  riskScore: {
    type: Object,
    default: undefined,
  },
  /** Entity type — selects the summary template and aggregation mode */
  entity: {
    type: String,
    required: true,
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
});

const emit = defineEmits(['open-modal']);

const badge = ref(null);
const popoverId = `risk-score-popover-${Math.random().toString(36).slice(2)}`;

const parsed = computed(() => parseRiskScore(props.riskScore, { riskLevels: props.riskLevels }));
const hasScore = computed(() => parsed.value !== null);
const score = computed(() => parsed.value?.score);
const variant = computed(() => parsed.value?.variant ?? 'secondary');
const bandName = computed(() => parsed.value?.band?.name ?? '');

const {
  topFactors,
  summary,
  confidence,
  confidenceText,
  factorVariant,
  formatPoints,
} = useRiskScoreDisplay(parsed, props.entity);

const ariaLabel = computed(() => `${bandName.value} risk: ${score.value} of 100. ${summary.value}`);

function openModal() {
  emit('open-modal', parsed.value);
}
</script>

<style lang="scss" scoped>
.risk-score-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  border-radius: 16px;
  cursor: pointer;
  font-weight: 600;

  // Text shades are darker than the theme fill colors — the fill colors
  // measure below WCAG AA 4.5:1 on white (see .risk-score-text--* in main.scss)
  &--success { color: #1b8252; }
  &--warning { color: #9a6700; }
  &--orange { color: #c05600; }
  &--danger { color: #c0392b; }

  // Dots stay on the saturated fill colors: they're decorative (the score
  // number and band pill carry the meaning), so 3:1 doesn't apply
  &__dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;

    &--success { background-color: $green; }
    &--warning { background-color: $yellow; }
    &--orange { background-color: $orange; }
    &--danger { background-color: $red; }
  }

  &:hover,
  &:focus-visible {
    outline: 2px solid $blue;
    outline-offset: 1px;
  }
}
</style>

<!-- Popover content teleports to body, so these cannot be scoped -->
<style lang="scss">
.risk-score-popover {
  width: 320px;
  max-width: 320px;
  border: 0;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba($black, 0.18);

  .popover-header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px 16px 12px;
    border-bottom: 0;
    background-color: transparent;
    color: $gray-900;
  }

  .popover-body {
    padding: 0 16px 4px;
  }

  &__score {
    font-size: 2.25rem;
    font-weight: 300;
    line-height: 1;
    color: $gray-900;

    small {
      font-size: 1rem;
      color: $gray-600;
    }
  }

  &__band {
    font-size: 0.8125rem;
    font-weight: 600;

    // Soft tinted pills (design uses band color at low opacity on band color).
    // Text uses the darker AA shades — the fill colors measure below 4.5:1
    // against both white and the tinted pill backgrounds.
    &--success {
      background-color: rgba($green, 0.15);
      color: #177451;
    }

    &--warning {
      background-color: rgba($yellow, 0.2);
      color: #8a5a00;
    }

    &--orange {
      background-color: rgba($orange, 0.15);
      color: #a84a00;
    }

    &--danger {
      background-color: rgba($red, 0.12);
      color: #c0392b;
    }

    &--secondary {
      background-color: $gray-200;
      color: $gray-700;
    }
  }

  &__summary {
    padding-bottom: 8px;
    border-bottom: 1px solid $gray-200;
    color: $gray-900;
  }

  &__header-row {
    display: flex;
    justify-content: space-between;
    padding: 8px 0 4px;
  }

  &__header-label {
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: $gray-500;
  }

  &__factor {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 0;
  }

  &__factor-label {
    flex: 1 1 40%;
    color: $gray-900;
  }

  &__factor-bar {
    flex: 1 1 30%;
  }

  &__factor-points {
    flex: 0 0 auto;
    min-width: 40px;
    text-align: right;
    font-weight: 600;
    color: $gray-900;
  }

  &__confidence {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 10px 0;
    font-size: 0.875rem;
  }

  &__confidence-icon {
    font-size: 1.25rem;
    line-height: 1;
  }

  &__footer {
    padding: 8px 0 12px;
    border-top: 1px solid $gray-200;
  }
}
</style>
