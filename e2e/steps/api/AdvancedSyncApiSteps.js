/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import { deleteJob } from '@e2e/api/jobsApi.e2e';
import ApplicationApiSteps from '@e2e/steps/api/ApplicationApiSteps';
import { capitalize } from 'lodash';

/**
 * API steps for Advanced Sync state: tracks mapping config ids created through the
 * UI and the AS schedule jobs the seeded applications generate, so afterEach can
 * clean them up ahead of the application deletion that cascades them.
 */
export default class AdvancedSyncApiSteps {
  static mappingIds = [];

  /**
   * The connector (provisioner) name the UI derives from an application name:
   * app name with [space-_] stripped (Provisioning/index.vue configurePageState).
   * @param {string} appName - Application name
   * @returns {string} Connector name
   */
  static connectorNameForApp(appName) {
    return appName.replace(/[\s-_]/g, '');
  }

  /**
   * The name the UI derives for mapping ids: lodash capitalize over the connector
   * name (getAdvancedMappingNames: `system${capitalize(connectorId)}${capitalize(objectType)}`),
   * so everything after the first character is LOWER-cased — camelCase would re-split
   * acronym runs ('ASC' → 'Asc') and never match the real id.
   * @param {string} appName - Application name
   * @returns {string} Capitalized connector name (e.g. 'AutomatedASC25096…' → 'Automatedasc25096…')
   */
  static camelNameForApp(appName) {
    return capitalize(AdvancedSyncApiSteps.connectorNameForApp(appName));
  }

  /**
   * Lists the scheduler jobs whose id contains any tracked app's digit suffix (AS
   * schedule ids embed both apps' names in <baseName>FullRecon /
   * <baseName>IncrementalRecon; the random digits survive the id's casing either
   * way and are unique per test).
   * @returns {Cypress.Chainable<string[]>} Matching job ids
   */
  static listCreatedSyncJobs() {
    return cy.wrap(null).then(() => {
      const digits = [...new Set(ApplicationApiSteps.createdUiAppNames.map((name) => name.replace(/\D/g, '')))]
        .filter(Boolean)
        .map((suffix) => `_id co "${suffix}"`);
      if (!digits.length) return [];
      const queryFilter = `(${digits.join(' or ')}) and (invokeContext/action/ eq 'reconcile' or invokeContext/action/ eq 'liveSync')`;
      return cy.request({
        method: 'GET',
        url: `https://${Cypress.env('FQDN')}/openidm/scheduler/job?_queryFilter=${encodeURIComponent(queryFilter)}`,
        headers: {
          authorization: `Bearer ${Cypress.env('ACCESS_TOKEN').access_token}`,
        },
        // cleanup runs in afterEach — a transient 503 must not fail the test
        failOnStatusCode: false,
      }).then((response) => (response.body?.result ?? []).map((job) => job._id));
    });
  }

  /**
   * Intercepts the mapping PUT the Sync Data modal (and any mapping save) issues and
   * tracks the created/updated mapping id from the response, so tests that create
   * sync data through the UI stay self-cleaning.
   */
  static interceptMappingSave() {
    cy.intercept('PUT', '**/openidm/config/mapping/**', (req) => {
      req.continue((res) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.body?._id) {
          if (!AdvancedSyncApiSteps.mappingIds.includes(res.body._id)) {
            AdvancedSyncApiSteps.mappingIds.push(res.body._id);
          }
        }
      });
    }).as('advancedSyncMappingSave');
  }

  /**
   * Deletes every scheduler job whose id embeds a tracked app's digit suffix
   * (belt-and-braces ahead of the UI delete flow, which removes them itself).
   */
  static deleteCreatedSyncJobs() {
    return AdvancedSyncApiSteps.listCreatedSyncJobs().then((jobIds) => {
      if (!jobIds.length) return null;
      return cy.wrap(jobIds).each((jobId) => deleteJob(jobId, undefined, { failOnStatusCode: false }));
    });
  }

  /**
   * Deletes every tracked mapping config. 404s are tolerated (the UI delete flow
   * under test may have removed it already).
   */
  static deleteCreatedSyncData() {
    const ids = [...AdvancedSyncApiSteps.mappingIds];
    AdvancedSyncApiSteps.mappingIds = [];
    return cy.wrap(ids).then((mappingIds) => {
      if (!mappingIds.length) return null;
      return cy.wrap(mappingIds).each((mappingId) => cy.request({
        method: 'DELETE',
        url: `https://${Cypress.env('FQDN')}/openidm/config/mapping/${mappingId}`,
        headers: {
          authorization: `Bearer ${Cypress.env('ACCESS_TOKEN').access_token}`,
        },
        failOnStatusCode: false,
      }));
    });
  }

  /** Clears all tracking (for tests that deleted state through the UI). */
  static reset() {
    AdvancedSyncApiSteps.mappingIds = [];
  }
}
