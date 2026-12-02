/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

/**
 * Helpers for the IGA risk scoring feature (IGA-4024).
 *
 * The scoring pipeline writes a riskScore block per entity into the
 * iga/risk_scores index, which ETL propagates into catalog/all_items records.
 * Several fields arrive as encoded strings rather than arrays/objects:
 *   - factorsUsed/Unset/Invalid/Disabled: pipe-joined factor keys ("a|b|c")
 *   - factorDetail: JSON string { factorKey: { score, weight, rawValue, label } }
 * This module parses those, maps scores to the config's risk bands, and
 * computes the per-factor "points" contribution shown in the UI.
 */

// IGA internal roles that grant risk score visibility in the enduser app —
// admins see it whenever the tenant config enables the feature
export const RISK_SCORE_ROLES = Object.freeze({
  RISK_SCORE_VIEW: 'risk_score_view',
  RISK_SCORE_ADMIN: 'risk_score_admin',
});

// Fallback bands mirroring the shipped risk_score_config.json
// (default-v1.5.0). Used when the tenant config isn't available — the config
// endpoint is admin-gated, but table cells render for all users.
export const DEFAULT_RISK_LEVELS = [
  { name: 'Very Low', lowerInclusive: 0, upperInclusive: 19 },
  { name: 'Low', lowerInclusive: 20, upperInclusive: 30 },
  { name: 'Medium', lowerInclusive: 31, upperInclusive: 59 },
  { name: 'High', lowerInclusive: 60, upperInclusive: 79 },
  { name: 'Critical', lowerInclusive: 80, upperInclusive: 100 },
];

/**
 * Find the risk band a score falls into.
 *
 * @param {Number|null} score the entity's 0-100 risk score (null when every
 *   factor was unset/disabled)
 * @param {Array} [riskLevels] bands from the tenant config
 *   ({ name, lowerInclusive, upperInclusive }); falls back to defaults
 * @returns {Object|null} the matching band, or null when score is null
 */
export function getRiskLevel(score, riskLevels = DEFAULT_RISK_LEVELS) {
  if (score === null || score === undefined) return null;
  const levels = riskLevels?.length ? riskLevels : DEFAULT_RISK_LEVELS;
  return levels.find((level) => score >= level.lowerInclusive && score <= level.upperInclusive) || null;
}

/**
 * Map a risk band name to the bootstrap badge/progress color the design
 * uses for it: green through red. Unrecognized names (custom tenant bands)
 * fall back to a neutral variant.
 *
 * @param {String} bandName band name from riskLevels
 * @returns {String} bootstrap-vue variant name
 */
export function getRiskVariant(bandName) {
  switch (bandName) {
    case 'Very Low':
    case 'Low':
      return 'success';
    case 'Medium':
      return 'warning';
    case 'High':
      return 'orange';
    case 'Critical':
      return 'danger';
    default:
      return 'secondary';
  }
}

/**
 * Parse the pipe-joined factor-key strings the scoring pipeline writes.
 *
 * @param {String} joined e.g. "isOrphan|isPrivileged"
 * @returns {Array} factor keys; empty when the field is absent
 */
export function parseFactorList(joined) {
  if (!joined) return [];
  return joined.split('|').filter((key) => key.length > 0);
}

/**
 * Parse the JSON-encoded factorDetail string into a stable order: used
 * factors first (sorted by their points contribution, descending), since the
 * "What's driving this score" list is ranked.
 *
 * @param {String} factorDetailJson JSON string, e.g.
 *   '{"isOrphan":{"score":100,"weight":25,"rawValue":true,"label":"Orphan Account"}}'
 * @returns {Object} { factorKey: { score, weight, rawValue, label } }
 */
export function parseFactorDetail(factorDetailJson) {
  if (!factorDetailJson) return {};
  try {
    const parsed = JSON.parse(factorDetailJson);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch (e) {
    return {};
  }
}

/**
 * Compute each scored factor's contribution to the final score ("points" in
 * the design). With the weightedAverage aggregation an UNSET factor's weight
 * is redistributed across the scored ones, so a factor's share of the final
 * score is score × weight / Σ(scored weights). With "sum" the denominator is
 * the scale max (100) — weight is not redistributed.
 *
 * @param {Object} factorDetail parsed factor detail (see parseFactorDetail)
 * @param {String} [aggregation] the entity's aggregation mode
 *   ("weightedAverage" default, or "sum")
 * @param {Number} [scoreScaleMax] scale max; only used by the "sum" mode
 * @returns {Object} { factorKey: { ...detail, points } } — points rounded to
 *   one decimal; values below 0.05 come back as 0 so the UI can render "<1"
 */
export function getFactorPoints(factorDetail, aggregation = 'weightedAverage', scoreScaleMax = 100) {
  const entries = Object.entries(factorDetail);
  const denominator = aggregation === 'sum'
    ? scoreScaleMax
    : entries.reduce((sum, [, detail]) => sum + detail.weight, 0);

  return entries.reduce((result, [key, detail]) => {
    const raw = denominator > 0 ? (detail.score * detail.weight) / denominator : 0;
    // Keep one decimal: formatPoints renders sub-1 positives as "<1" (per the
    // design) and must still distinguish them from a true zero contribution.
    const points = Math.round(raw * 10) / 10;
    result[key] = { ...detail, points };
    return result;
  }, {});
}

/**
 * Confidence classification from the coverage figure the pipeline writes
 * (Σ used factor weights / Σ enabled factor weights). Low coverage means the
 * score is preliminary — missing factors score somewhere in 0-100 carrying
 * the uncovered weight share, so the true score is bounded by
 * [score × c, score × c + 100 × (1 − c)].
 *
 * Thresholds are a UI convention; the backend only provides coverage.
 *
 * @param {Number|null} coverage 0-100, or null when absent
 * @returns {{ tier: String, variant: String }|null} tier is
 *   "lowConfidence" | "moderateConfidence" | "highConfidence"; null when
 *   coverage is unknown (no confidence section rendered)
 */
export function getCoverageTier(coverage) {
  if (coverage === null || coverage === undefined) return null;
  if (coverage < 50) return { tier: 'lowConfidence', variant: 'danger' };
  if (coverage < 75) return { tier: 'moderateConfidence', variant: 'info' };
  return { tier: 'highConfidence', variant: 'success' };
}

/**
 * Parse a riskScore block from a governance record into the shape the badge
 * and modal render. Returns null for records without a score (or an
 * unparseable one) so callers can fall back to a blank indicator.
 *
 * @param {Object} riskScore the record's riskScore block, or undefined
 * @param {Array} [riskLevels] tenant config bands (optional)
 * @param {String} [aggregation] the entity's aggregation mode
 * @param {Number} [scoreScaleMax] scale max for "sum" aggregation
 * @returns {Object|null} { score, band, variant, coverage, tier, factors: {
 *   used, unset, invalid, disabled }, factorDetail (with points), scoredAt,
 *   configVersion }
 */
export function parseRiskScore(riskScore, {
  riskLevels = DEFAULT_RISK_LEVELS,
  aggregation = 'weightedAverage',
  scoreScaleMax = 100,
} = {}) {
  if (!riskScore || riskScore.score === null || riskScore.score === undefined) return null;

  const band = getRiskLevel(riskScore.score, riskLevels);
  const factorDetail = getFactorPoints(
    parseFactorDetail(riskScore.factorDetail),
    aggregation,
    scoreScaleMax,
  );

  return {
    score: riskScore.score,
    band,
    variant: getRiskVariant(band?.name),
    coverage: riskScore.coverage ?? null,
    tier: getCoverageTier(riskScore.coverage),
    factors: {
      used: parseFactorList(riskScore.factorsUsed),
      unset: parseFactorList(riskScore.factorsUnset),
      invalid: parseFactorList(riskScore.factorsInvalid),
      disabled: parseFactorList(riskScore.factorsDisabled),
    },
    factorDetail,
    scoredAt: riskScore.scoredAt || null,
    configVersion: riskScore.configVersion || null,
  };
}
