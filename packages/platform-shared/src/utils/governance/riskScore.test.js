/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import {
  DEFAULT_RISK_LEVELS,
  getRiskLevel,
  getRiskVariant,
  parseFactorList,
  parseFactorDetail,
  getFactorPoints,
  getCoverageTier,
  parseRiskScore,
} from './riskScore';

const FACTOR_DETAIL_JSON = JSON.stringify({
  roleGovernance: {
    score: 100, weight: 18, rawValue: 1, label: 'Role Governance',
  },
  holderCount: {
    score: 2, weight: 12, rawValue: 13, label: 'Number of Holders',
  },
  overProvisioned: {
    score: 0, weight: 12, rawValue: false, label: 'Over-Provisioned',
  },
  outlier: {
    score: 0, weight: 12, rawValue: false, label: 'Narrow Distribution',
  },
});

describe('riskScore utils', () => {
  describe('getRiskLevel', () => {
    it('returns null for a null or undefined score', () => {
      expect(getRiskLevel(null)).toBeNull();
      expect(getRiskLevel(undefined)).toBeNull();
    });

    it('bands scores per the default config bands', () => {
      expect(getRiskLevel(0).name).toBe('Very Low');
      expect(getRiskLevel(19).name).toBe('Very Low');
      expect(getRiskLevel(20).name).toBe('Low');
      expect(getRiskLevel(31).name).toBe('Medium');
      expect(getRiskLevel(60).name).toBe('High');
      expect(getRiskLevel(80).name).toBe('Critical');
      expect(getRiskLevel(100).name).toBe('Critical');
    });

    it('uses tenant config bands when provided', () => {
      const custom = [{ name: 'Tiny', lowerInclusive: 0, upperInclusive: 100 }];
      expect(getRiskLevel(50, custom).name).toBe('Tiny');
    });

    it('falls back to defaults for an empty config array', () => {
      expect(getRiskLevel(85, []).name).toBe('Critical');
    });
  });

  describe('getRiskVariant', () => {
    it('maps band names to variants', () => {
      expect(getRiskVariant('Very Low')).toBe('success');
      expect(getRiskVariant('Low')).toBe('success');
      expect(getRiskVariant('Medium')).toBe('warning');
      expect(getRiskVariant('High')).toBe('orange');
      expect(getRiskVariant('Critical')).toBe('danger');
    });

    it('returns secondary for unknown band names', () => {
      expect(getRiskVariant('Tenant Custom Band')).toBe('secondary');
    });
  });

  describe('parseFactorList', () => {
    it('splits pipe-joined keys and drops empties', () => {
      expect(parseFactorList('a|b|c')).toEqual(['a', 'b', 'c']);
      expect(parseFactorList('a||b')).toEqual(['a', 'b']);
    });

    it('returns an empty array for absent fields', () => {
      expect(parseFactorList(undefined)).toEqual([]);
      expect(parseFactorList('')).toEqual([]);
    });
  });

  describe('parseFactorDetail', () => {
    it('parses the JSON-encoded detail object', () => {
      const parsed = parseFactorDetail('{"a":{"score":1}}');
      expect(parsed).toEqual({ a: { score: 1 } });
    });

    it('returns an empty object for absent or malformed JSON', () => {
      expect(parseFactorDetail(undefined)).toEqual({});
      expect(parseFactorDetail('not-json{')).toEqual({});
    });
  });

  describe('getFactorPoints', () => {
    it('divides by the sum of scored weights (weightedAverage)', () => {
      const detail = parseFactorDetail(FACTOR_DETAIL_JSON);
      const points = getFactorPoints(detail);
      // denominator = 18 + 12 + 12 + 12 = 54
      expect(points.roleGovernance.points).toBeCloseTo((100 * 18) / 54, 1); // 33.3
      expect(points.holderCount.points).toBeCloseTo((2 * 12) / 54, 1); // 0.4
    });

    it('divides by the scale max for the sum aggregation (account)', () => {
      const detail = {
        isOrphan: {
          score: 100, weight: 25, rawValue: true, label: 'Orphan',
        },
      };
      const points = getFactorPoints(detail, 'sum', 100);
      expect(points.isOrphan.points).toBe(25);
    });

    it('keeps one decimal so sub-1 contributions stay distinct from zero', () => {
      const detail = {
        tiny: {
          score: 2, weight: 12, rawValue: 13, label: 'Tiny',
        },
      };
      const points = getFactorPoints({
        tiny: detail.tiny,
        big: {
          score: 100, weight: 18, rawValue: 1, label: 'Big',
        },
      });
      // 2*12/30 = 0.8 → "<1" in the UI, but not floored to 0
      expect(points.tiny.points).toBe(0.8);
    });
  });

  describe('getCoverageTier', () => {
    it('classifies coverage into low/moderate/high', () => {
      expect(getCoverageTier(25).tier).toBe('lowConfidence');
      expect(getCoverageTier(54).tier).toBe('moderateConfidence');
      expect(getCoverageTier(70).tier).toBe('moderateConfidence');
      expect(getCoverageTier(75).tier).toBe('highConfidence');
    });

    it('returns null for absent coverage', () => {
      expect(getCoverageTier(null)).toBeNull();
      expect(getCoverageTier(undefined)).toBeNull();
    });
  });

  describe('parseRiskScore', () => {
    it('returns null for records without a score block or score', () => {
      expect(parseRiskScore(undefined)).toBeNull();
      expect(parseRiskScore({})).toBeNull();
      expect(parseRiskScore({ score: null, coverage: 50 })).toBeNull();
    });

    it('parses a full riskScore block into the display shape', () => {
      const parsed = parseRiskScore({
        score: 34,
        coverage: 54,
        factorsUsed: 'roleGovernance|holderCount|overProvisioned|outlier',
        factorsUnset: 'entitlementCriticality|isPrivileged|applicationCriticality',
        factorsInvalid: '',
        factorsDisabled: 'policyConflictCount|entitlementReviewAge',
        factorDetail: FACTOR_DETAIL_JSON,
        scoredAt: '2026-10-01T18:12:00Z',
        configVersion: 'default-v1.5.0',
      });

      expect(parsed.score).toBe(34);
      expect(parsed.band.name).toBe('Medium');
      expect(parsed.variant).toBe('warning');
      expect(parsed.tier.tier).toBe('moderateConfidence');
      expect(parsed.factors.unset).toHaveLength(3);
      expect(parsed.factors.disabled).toEqual(['policyConflictCount', 'entitlementReviewAge']);
      expect(parsed.factorDetail.roleGovernance.points).toBeCloseTo(33.3, 1);
      expect(parsed.scoredAt).toBe('2026-10-01T18:12:00Z');
    });

    it('hands back the default bands when none are provided', () => {
      const parsed = parseRiskScore({ score: 85, factorDetail: '{}' });
      expect(parsed.band.name).toBe('Critical');
    });
  });

  describe('DEFAULT_RISK_LEVELS', () => {
    it('covers the full 0-100 scale with contiguous bands', () => {
      expect(DEFAULT_RISK_LEVELS[0].lowerInclusive).toBe(0);
      expect(DEFAULT_RISK_LEVELS[DEFAULT_RISK_LEVELS.length - 1].upperInclusive).toBe(100);
      for (let i = 1; i < DEFAULT_RISK_LEVELS.length; i += 1) {
        expect(DEFAULT_RISK_LEVELS[i].lowerInclusive)
          .toBe(DEFAULT_RISK_LEVELS[i - 1].upperInclusive + 1);
      }
    });
  });
});
