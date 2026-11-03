/**
 * Copyright (c) 2024-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import shared from './Shared';

describe('setFeatureFlags', () => {
  it('sets roleRequestMembersEnabled when VUE_APP_FRAAS and VUE_APP_ENABLE_GOVERNANCE_DEV are true', () => {
    const state = { roleRequestMembersEnabled: false, governanceEnabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_FRAAS: 'true',
      VUE_APP_ENABLE_GOVERNANCE_DEV: 'true',
    });
    expect(state.roleRequestMembersEnabled).toBe(true);
    expect(state.governanceEnabled).toBe(true);
  });

  it('does not set roleRequestMembersEnabled when only VUE_APP_ENABLE_GOVERNANCE is true', () => {
    const state = { roleRequestMembersEnabled: false, governanceEnabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_FRAAS: 'true',
      VUE_APP_ENABLE_GOVERNANCE: 'true',
    });
    expect(state.roleRequestMembersEnabled).toBe(false);
    expect(state.governanceEnabled).toBe(true);
  });

  it('sets MCP and login2 flags when their env vars are true', () => {
    const state = { mcpFeatureEnabled: false, mcpConfigEnabled: false, login2Enabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_FRAAS: 'true',
      VUE_APP_ENABLE_REMOTE_MCP_FEATURE: 'true',
      VUE_APP_ENABLE_MCP_CONFIG: 'true',
      VUE_APP_ENABLE_LOGIN2: 'true',
    });
    expect(state.mcpFeatureEnabled).toBe(true);
    expect(state.mcpConfigEnabled).toBe(true);
    expect(state.login2Enabled).toBe(true);
  });

  it('does not set MCP or login2 flags when their env vars are absent', () => {
    const state = { mcpFeatureEnabled: false, mcpConfigEnabled: false, login2Enabled: false };
    shared.mutations.setFeatureFlags(state, { VUE_APP_FRAAS: 'true' });
    expect(state.mcpFeatureEnabled).toBe(false);
    expect(state.mcpConfigEnabled).toBe(false);
    expect(state.login2Enabled).toBe(false);
  });

  it('does not set MCP or login2 flags when their env vars are false', () => {
    const state = { mcpFeatureEnabled: false, mcpConfigEnabled: false, login2Enabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_FRAAS: 'true',
      VUE_APP_ENABLE_REMOTE_MCP_FEATURE: 'false',
      VUE_APP_ENABLE_MCP_CONFIG: 'false',
      VUE_APP_ENABLE_LOGIN2: 'false',
    });
    expect(state.mcpFeatureEnabled).toBe(false);
    expect(state.mcpConfigEnabled).toBe(false);
    expect(state.login2Enabled).toBe(false);
  });

  it('does not set MCP or login2 flags outside FRaaS builds', () => {
    const state = { mcpFeatureEnabled: false, mcpConfigEnabled: false, login2Enabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_ENABLE_REMOTE_MCP_FEATURE: 'true',
      VUE_APP_ENABLE_MCP_CONFIG: 'true',
      VUE_APP_ENABLE_LOGIN2: 'true',
    });
    expect(state.mcpFeatureEnabled).toBe(false);
    expect(state.mcpConfigEnabled).toBe(false);
    expect(state.login2Enabled).toBe(false);
  });

  it('sets gatewayConfigServiceEnabled when VUE_APP_ENABLE_GATEWAY_CONFIG_SERVICE is true', () => {
    const state = { gatewayConfigServiceEnabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_ENABLE_GATEWAY_CONFIG_SERVICE: 'true',
    });
    expect(state.gatewayConfigServiceEnabled).toBe(true);
  });

  it('does not set gatewayConfigServiceEnabled from VUE_APP_FRAAS alone — the flag is the single source of truth', () => {
    const state = { gatewayConfigServiceEnabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_FRAAS: 'true',
    });
    expect(state.gatewayConfigServiceEnabled).toBe(false);
  });

  it('does not set gatewayConfigServiceEnabled when the flag is false', () => {
    const state = { gatewayConfigServiceEnabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_FRAAS: 'true',
      VUE_APP_ENABLE_GATEWAY_CONFIG_SERVICE: 'false',
    });
    expect(state.gatewayConfigServiceEnabled).toBe(false);
  });

  it('sets protectedResourcesEnabled when VUE_APP_ENABLE_PROTECTED_RESOURCES is true', () => {
    const state = { protectedResourcesEnabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_ENABLE_PROTECTED_RESOURCES: 'true',
    });
    expect(state.protectedResourcesEnabled).toBe(true);
  });

  it('does not set protectedResourcesEnabled when the flag is false', () => {
    const state = { protectedResourcesEnabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_ENABLE_PROTECTED_RESOURCES: 'false',
    });
    expect(state.protectedResourcesEnabled).toBe(false);
  });

  it('sets idmLocalizationEnabled when VUE_APP_IDM_LOCALIZATION is true', () => {
    const state = { idmLocalizationEnabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_IDM_LOCALIZATION: 'true',
    });
    expect(state.idmLocalizationEnabled).toBe(true);
  });

  it('does not set idmLocalizationEnabled when VUE_APP_IDM_LOCALIZATION is absent', () => {
    const state = { idmLocalizationEnabled: false };
    shared.mutations.setFeatureFlags(state, {});
    expect(state.idmLocalizationEnabled).toBe(false);
  });

  it('does not set idmLocalizationEnabled when VUE_APP_IDM_LOCALIZATION is false', () => {
    const state = { idmLocalizationEnabled: false };
    shared.mutations.setFeatureFlags(state, {
      VUE_APP_IDM_LOCALIZATION: 'false',
    });
    expect(state.idmLocalizationEnabled).toBe(false);
  });
});

describe('setBaseURLs gatewayConfigBaseURL', () => {
  let windowSpy;

  beforeEach(() => {
    windowSpy = jest.spyOn(window, 'window', 'get');
  });

  afterEach(() => {
    windowSpy.mockRestore();
  });

  it('derives /gateway on the origin of an absolute IDM URL, stripping its path', () => {
    const state = {};
    shared.mutations.setBaseURLs(state, {
      VUE_APP_IDM_URL: 'https://tenant.example.com/openidm',
    });
    expect(state.idmBaseURL).toBe('https://tenant.example.com/openidm');
    expect(state.gatewayConfigBaseURL).toBe('https://tenant.example.com/gateway');
  });

  it('resolves a relative IDM URL against window.location.href before deriving /gateway', () => {
    const state = {};
    windowSpy.mockImplementation(() => ({
      location: {
        href: 'https://my.fancy.domain.com/platform/',
      },
    }));
    shared.mutations.setBaseURLs(state, {
      VUE_APP_IDM_URL: '/openidm',
    });
    expect(state.idmBaseURL).toBe('https://my.fancy.domain.com/openidm');
    expect(state.gatewayConfigBaseURL).toBe('https://my.fancy.domain.com/gateway');
  });

  it('does not touch gatewayConfigBaseURL when no IDM URL is configured (stays at its default/previous value)', () => {
    const state = { idmBaseURL: '', gatewayConfigBaseURL: 'https://stale.example.com/gateway' };
    shared.mutations.setBaseURLs(state, {});
    expect(state.idmBaseURL).toBe('');
    expect(state.gatewayConfigBaseURL).toBe('https://stale.example.com/gateway');
  });
});

describe('setRiskScoresEnabled', () => {
  it('sets riskScoresEnabled only when the config payload carries enableRiskScores true', () => {
    const state = { riskScoresEnabled: false };
    shared.mutations.setRiskScoresEnabled(state, { enableRiskScores: true });
    expect(state.riskScoresEnabled).toBe(true);
  });

  it('keeps riskScoresEnabled false for a false payload, a missing key, or a failed call', () => {
    const falseState = { riskScoresEnabled: false };
    shared.mutations.setRiskScoresEnabled(falseState, { enableRiskScores: false });
    expect(falseState.riskScoresEnabled).toBe(false);

    const missingKeyState = { riskScoresEnabled: false };
    shared.mutations.setRiskScoresEnabled(missingKeyState, {});
    expect(missingKeyState.riskScoresEnabled).toBe(false);

    const nullState = { riskScoresEnabled: false };
    shared.mutations.setRiskScoresEnabled(nullState, null);
    expect(nullState.riskScoresEnabled).toBe(false);
  });
});

describe('should handle relative paths for FRaaS urls', () => {
  let windowSpy;

  beforeEach(() => {
    windowSpy = jest.spyOn(window, 'window', 'get');
  });

  afterEach(() => {
    windowSpy.mockRestore();
  });

  it('should set environment URLs to default FQDN if FQDN supplied', () => {
    const state = {};
    const testEnv = {
      VUE_APP_FRAAS: 'true',
      VUE_APP_ENABLE_WSFED: 'true',
      VUE_APP_ENABLE_GOVERNANCE: 'true',
      VUE_APP_FRAAS_ENV_URL: 'https://openam-default.forgeblocks.com/environment',
      VUE_APP_ANALYTICS_API_URL: 'https://openam-default.forgeblocks.com/dashboard',
      VUE_APP_FRAAS_LOGGING_URL: 'https://openam-default.forgeblocks.com/keys',
      VUE_APP_FRAAS_MONITORING_URL: 'https://openam-default.forgeblocks.com/monitoring',
      VUE_APP_IGA_API_URL: 'https://openam-default.forgeblocks.com/iga',
      VUE_APP_IGA_ORCHESTRATION_API_URL: 'https://openam-default.forgeblocks.com/auto',
      VUE_APP_FRAAS_FEDERATION_ENFORCEMENT_URL: 'https://openam-default.forgeblocks.com/environment/federation/enforcement',
      VUE_APP_PINGFEDERATE_URL: 'https://openam-default.forgeblocks.com/ws/admin',
    };
    windowSpy.mockImplementation(() => ({
      location: {
        href: 'https://openam-default.forgeblocks.com',
      },
    }));
    shared.mutations.setBaseURLs(state, testEnv);
    expect(state.fraasEnvironmentUrl).toBe('https://openam-default.forgeblocks.com/environment');
    expect(state.analyticsURL).toBe('https://openam-default.forgeblocks.com/dashboard');
    expect(state.fraasLoggingKeyURL).toBe('https://openam-default.forgeblocks.com/keys');
    expect(state.fraasMonitoringURL).toBe('https://openam-default.forgeblocks.com/monitoring');
    expect(state.igaApiUrl).toBe('https://openam-default.forgeblocks.com/iga');
    expect(state.igaOrchestrationApiUrl).toBe('https://openam-default.forgeblocks.com/auto');
    expect(state.fraasFederationUrl).toBe('https://openam-default.forgeblocks.com/environment/federation/enforcement');
    expect(state.pingFederateUrl).toBe('https://openam-default.forgeblocks.com/ws/admin');
  });

  it('should set environment URLs to window domain if relative paths supplied', () => {
    const state = {};
    const testEnv = {
      VUE_APP_FRAAS: 'true',
      VUE_APP_ENABLE_WSFED: 'true',
      VUE_APP_ENABLE_GOVERNANCE: 'true',
      VUE_APP_FRAAS_ENV_URL: '/environment',
      VUE_APP_ANALYTICS_API_URL: '/dashboard',
      VUE_APP_FRAAS_LOGGING_URL: '/keys',
      VUE_APP_FRAAS_MONITORING_URL: '/monitoring',
      VUE_APP_IGA_API_URL: '/iga',
      VUE_APP_IGA_ORCHESTRATION_API_URL: '/auto',
      VUE_APP_FRAAS_FEDERATION_ENFORCEMENT_URL: '/environment/federation/enforcement',
      VUE_APP_PINGFEDERATE_URL: '/ws/admin',
    };
    windowSpy.mockImplementation(() => ({
      location: {
        href: 'https://my.fancy.domain.com',
      },
    }));
    shared.mutations.setBaseURLs(state, testEnv);
    expect(state.fraasEnvironmentUrl).toBe('https://my.fancy.domain.com/environment');
    expect(state.analyticsURL).toBe('https://my.fancy.domain.com/dashboard');
    expect(state.fraasLoggingKeyURL).toBe('https://my.fancy.domain.com/keys');
    expect(state.fraasMonitoringURL).toBe('https://my.fancy.domain.com/monitoring');
    expect(state.igaApiUrl).toBe('https://my.fancy.domain.com/iga');
    expect(state.igaOrchestrationApiUrl).toBe('https://my.fancy.domain.com/auto');
    expect(state.fraasFederationUrl).toBe('https://my.fancy.domain.com/environment/federation/enforcement');
    expect(state.pingFederateUrl).toBe('https://my.fancy.domain.com/ws/admin');
  });

  it('should set the applicationApiUrl from an absolute VUE_APP_APPLICATION_API_URL', () => {
    const state = {};
    shared.mutations.setBaseURLs(state, {
      VUE_APP_APPLICATION_API_URL: 'https://tenant.example.com/applications',
    });
    expect(state.applicationApiUrl).toBe('https://tenant.example.com/applications');
  });

  it('should resolve a relative VUE_APP_APPLICATION_API_URL against the page origin', () => {
    const state = {};
    windowSpy.mockImplementation(() => ({
      location: {
        href: 'https://my.fancy.domain.com/platform/',
      },
    }));
    shared.mutations.setBaseURLs(state, {
      VUE_APP_APPLICATION_API_URL: '/applications',
    });
    expect(state.applicationApiUrl).toBe('https://my.fancy.domain.com/applications');
  });

  it('should leave applicationApiUrl at its default when no URL is configured', () => {
    const state = { applicationApiUrl: null };
    shared.mutations.setBaseURLs(state, {});
    expect(state.applicationApiUrl).toBe(null);
  });
});

describe('setBaseURLs journeyAIAgentVersion', () => {
  it('should default journeyAIAgentVersion to 1.0 when no version is configured', () => {
    const state = {};
    const testEnv = {
      VUE_APP_FRAAS: 'true',
      VUE_APP_ENABLE_JOURNEY_AI: 'true',
      VUE_APP_HELIX_JOURNEY_AGENT_VERSION: '',
    };
    shared.mutations.setBaseURLs(state, testEnv);
    expect(state.journeyAIAgentVersion).toBe('1.0');
  });

  it('should use the configured journeyAIAgentVersion when one is set', () => {
    const state = {};
    const testEnv = {
      VUE_APP_FRAAS: 'true',
      VUE_APP_ENABLE_JOURNEY_AI: 'true',
      VUE_APP_HELIX_JOURNEY_AGENT_VERSION: 'draft',
    };
    shared.mutations.setBaseURLs(state, testEnv);
    expect(state.journeyAIAgentVersion).toBe('draft');
  });
});
