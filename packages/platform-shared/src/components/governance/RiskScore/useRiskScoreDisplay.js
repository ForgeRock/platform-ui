/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

/**
 * Display logic shared by the risk score badge popover and the full
 * breakdown modal: ranked top factors, the per-entity summary sentence, and
 * the confidence classification from the pipeline's coverage figure.
 */
import { computed } from 'vue';
import {
  getCoverageTier,
  getRiskLevel,
  getRiskVariant,
} from '@forgerock/platform-shared/src/utils/governance/riskScore';
import i18n from '@/i18n';

// Number of factors shown in the badge popover's "Top factors" list.
const TOP_FACTOR_COUNT = 2;

export function useRiskScoreDisplay(parsed, entity) {
  /**
   * Scored factors ranked by their points contribution, descending.
   * factorDetail is already points-annotated by parseRiskScore.
   */
  const rankedFactors = computed(() => {
    if (!parsed.value) return [];
    return Object.entries(parsed.value.factorDetail)
      .map(([key, detail]) => ({ key, ...detail }))
      .sort((a, b) => b.points - a.points);
  });

  const topFactors = computed(() => rankedFactors.value.slice(0, TOP_FACTOR_COUNT));

  /**
   * Bootstrap variant for a factor's progress bar, from the factor's own
   * 0-100 score banded the same way as the entity score.
   */
  function factorVariant(factor) {
    return getRiskVariant(getRiskLevel(factor.score ?? 0).name);
  }

  /**
   * Per-entity summary sentence. The backend's scoreNarrative is a
   * mechanical factor dump, so the UI builds its own one-liner from the top
   * contributing factor. Falls back to the factor's config label.
   */
  const summary = computed(() => {
    const top = topFactors.value[0];
    if (!top) return '';

    const label = top.label || i18n.global.t(`governance.riskScore.factors.${entity}.${top.key}`);
    return i18n.global.t(`governance.riskScore.summary.${entity}`, {
      factor: label,
      score: top.score,
    });
  });

  const tier = computed(() => getCoverageTier(parsed.value?.coverage));

  const confidence = computed(() => {
    if (!tier.value) return null;
    const icons = {
      lowConfidence: 'warning',
      moderateConfidence: 'info',
      highConfidence: 'check_circle',
    };
    return { ...tier.value, icon: icons[tier.value.tier] };
  });

  const confidenceText = computed(() => {
    if (!tier.value) return '';
    return i18n.global.t(`governance.riskScore.${tier.value.tier}`, {
      coverage: parsed.value.coverage,
    });
  });

  /**
   * Format a factor's points contribution: the design renders whole numbers
   * and a "<1" floor for sub-one contributions.
   */
  function formatPoints(points) {
    if (points > 0 && points < 1) return '<1';
    return `${Math.round(points)}`;
  }

  return {
    rankedFactors,
    topFactors,
    summary,
    confidence,
    confidenceText,
    factorVariant,
    formatPoints,
  };
}
