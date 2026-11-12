/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import createApplication, {
  createAicApplication,
  createOAuth2Client,
  deleteApplication,
  deleteOAuth2Client,
  deleteProvisionerConfig,
  getApplication,
  getReconJobsForApp,
} from '@e2e/api/applicationsApi.e2e';
import { deleteJob } from '@e2e/api/jobsApi.e2e';
import {
  createAicOAuth2Client,
  createIDMAdminUser,
  createIDMUser,
  deleteAicOAuth2Client,
  deleteIDMAdminUser,
  deleteIDMUser,
} from '@e2e/api/managedApi.e2e';
import { deleteSaml2Entity } from '@e2e/api/saml2Api.e2e';

export default class ApplicationApiSteps {
  static createdManagedAppIds = [];

  static createdClientIds = [];

  static createdApplicationIds = [];

  static createdUiAppNames = [];

  static trackedSamlManagedAppIds = [];

  static trackedAicConnectorUserIds = [];

  static trackedOwnerUserIds = [];

  static get applicationResourceName() {
    return Cypress.env('IS_FRAAS') ? 'alpha_application' : 'application';
  }

  static trackNextCreation(clientId) {
    const managedResource = Cypress.env('IS_FRAAS') ? 'alpha_application' : 'application';
    cy.intercept('POST', `/openidm/managed/${managedResource}?_action=create`, (req) => {
      req.continue((res) => {
        if (res.statusCode === 201 && res.body?._id) {
          ApplicationApiSteps.createdManagedAppIds.push(res.body._id);
        }
      });
    }).as('createManagedApplication');
    cy.intercept('PUT', `**/agents/OAuth2Client/${clientId}`, (req) => {
      req.continue((res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          ApplicationApiSteps.createdClientIds.push(clientId);
        }
      });
    }).as('createOAuth2Client');
  }

  /** Create a minimal native/spa application via API and track its id for cleanup. */
  static createApplication(appName) {
    return createApplication({
      name: appName,
      templateName: 'web',
      templateVersion: '2.0',
      authoritative: false,
    }).then((response) => {
      expect(response.status).to.equal(201);
      ApplicationApiSteps.createdApplicationIds.push(response.body._id);
      return response;
    });
  }

  /**
   * Create a native/SPA custom application the same way the UI does: an AM OAuth2
   * client linked to an IDM managed application via ssoEntities.oidcId. Both the
   * managed application id and the client id are tracked for cleanup.
   * @param {Object} options
   * @param {string} options.appName - Name of the managed application (also used as clientName)
   * @param {string} options.clientId - Client id for the AM OAuth2 client
   * @param {string} options.ownerId - Managed user id set as the application owner
   * @returns {Cypress.Chainable} The response from the create application request
   */
  static createNativeSpaApplication({ appName, clientId, ownerId }) {
    return ApplicationApiSteps.createNativeSpaApplicationWithOwners({ appName, clientId, ownerIds: [ownerId] });
  }

  /**
   * Create a native/SPA custom application with one or more owners. The owners
   * array shape mirrors what the UI wizard saves (one owners edge per user).
   * @param {Object} options
   * @param {string} options.appName - Name of the managed application (also used as clientName)
   * @param {string} options.clientId - Client id for the AM OAuth2 client
   * @param {string[]} options.ownerIds - Managed user ids set as the application owners
   * @returns {Cypress.Chainable} The response from the create application request
   */
  static createNativeSpaApplicationWithOwners({ appName, clientId, ownerIds }) {
    const userResource = Cypress.env('IS_FRAAS') ? 'alpha_user' : 'user';
    return createOAuth2Client(clientId, appName).then(() => {
      ApplicationApiSteps.createdClientIds.push(clientId);
      return createApplication({
        name: appName,
        owners: ownerIds.map((ownerId) => ({ _ref: `managed/${userResource}/${ownerId}`, _refProperties: {} })),
        templateName: 'native',
        templateVersion: '1.0',
        ssoEntities: { oidcId: clientId },
      }).then((response) => {
        expect(response.status).to.equal(201);
        ApplicationApiSteps.createdApplicationIds.push(response.body._id);
        return response;
      });
    });
  }

  /**
   * Create a SAML custom application via API the same way the UI wizard does:
   * a managed application with templateName 'saml' and empty ssoEntities (the
   * AM entity providers are only created later via the Sign On tab's Set Up SSO flow).
   * Tracked by deleteSamlApplicationCleanup so the AM entity providers (if the test
   * configured SSO) are deleted before the managed application.
   * @param {Object} options
   * @param {string} options.appName - Name of the managed application
   * @param {string} options.ownerId - Managed user id set as the application owner
   * @returns {Cypress.Chainable} The response from the create application request
   */
  static createSamlApplication({ appName, ownerId }) {
    const userResource = Cypress.env('IS_FRAAS') ? 'alpha_user' : 'user';
    return createApplication({
      name: appName,
      owners: [{ _ref: `managed/${userResource}/${ownerId}`, _refProperties: {} }],
      templateName: 'saml',
      // keep in sync with the latest saml template version on the app-templates CDN
      templateVersion: '1.3',
      ssoEntities: {},
    }).then((response) => {
      expect(response.status).to.equal(201);
      ApplicationApiSteps.trackedSamlManagedAppIds.push(response.body._id);
      return response;
    });
  }

  /**
   * Delete tracked SAML applications the way the UI does: AM entity providers
   * first (hosted IdP, then remote SP), then the managed application. Applications
   * already deleted (e.g. by a UI delete in the test) and entity providers already
   * gone are treated as success, so the cleanup never fails a passing test.
   */
  static deleteSamlApplicationCleanup() {
    return cy.wrap([...ApplicationApiSteps.trackedSamlManagedAppIds]).then((ids) => {
      if (!ids.length) return cy.wrap(null);
      ApplicationApiSteps.trackedSamlManagedAppIds = [];

      return cy.wrap(ids).each((id) => getApplication(id).then((getResponse) => {
        // App already gone (e.g. deleted through the UI) — nothing to clean up
        if (!getResponse.isOkStatusCode) return null;

        const ssoEntities = getResponse.body.ssoEntities || {};
        return cy.wrap(null)
          .then(() => {
            if (ssoEntities.idpPrivateId) {
              return deleteSaml2Entity(ssoEntities.idpPrivateId, 'hosted');
            }
            return null;
          })
          .then(() => {
            if (ssoEntities.spPrivateId) {
              return deleteSaml2Entity(ssoEntities.spPrivateId, 'remote');
            }
            return null;
          })
          .then(() => deleteApplication(id).then((deleteResponse) => {
            // 404 means the app was already deleted (e.g. through the UI)
            if (!deleteResponse.isOkStatusCode && deleteResponse.status !== 404) {
              throw new Error(`Failed to delete managed application ${id} — tenant may be in a dirty state. Status: ${deleteResponse.status}`);
            }
          }));
      }));
    });
  }

  /**
   * Delete every tracked application and OAuth2 client. Managed applications
   * are deleted first, tolerating already-deleted apps and removing any AM
   * SAML entity providers their ssoEntities reference (hosted IdP, then remote
   * SP), then the OAuth2 clients. A failure to delete leaves the tenant dirty
   * during the afterEach — it fails the test.
   */
  static deleteCreatedApplications() {
    const managedIds = [
      ...ApplicationApiSteps.createdManagedAppIds,
      ...ApplicationApiSteps.createdApplicationIds,
    ];
    const clientIds = [...ApplicationApiSteps.createdClientIds];
    ApplicationApiSteps.createdManagedAppIds = [];
    ApplicationApiSteps.createdClientIds = [];
    ApplicationApiSteps.createdApplicationIds = [];

    const deleteManagedApps = managedIds.length
      ? cy.wrap(managedIds).each((id) => ApplicationApiSteps.deleteManagedApplication(id))
      : cy.wrap(null);

    return deleteManagedApps.then(() => {
      if (!clientIds.length) return cy.wrap(null);
      return cy.wrap(clientIds).each((id) => deleteOAuth2Client(id).then((response) => {
        if (!response.isOkStatusCode) {
          throw new Error(`Failed to delete OAuth2 client ${id} — tenant may be in a dirty state. Status: ${response.status}`);
        }
      }));
    });
  }

  /**
   * Delete one managed application: AM SAML entity providers from its
   * ssoEntities first, then the application itself. Both steps tolerate the
   * resource already being gone (e.g. deleted through the UI under test).
   * @param {string} id - Managed application id to delete
   * @returns {Cypress.Chainable}
   */
  static deleteManagedApplication(id) {
    return getApplication(id).then((getResponse) => {
      if (!getResponse.isOkStatusCode) return null;

      const ssoEntities = getResponse.body.ssoEntities || {};
      return cy.wrap(null)
        .then(() => {
          if (ssoEntities.idpPrivateId) {
            return deleteSaml2Entity(ssoEntities.idpPrivateId, 'hosted');
          }
          return null;
        })
        .then(() => {
          if (ssoEntities.spPrivateId) {
            return deleteSaml2Entity(ssoEntities.spPrivateId, 'remote');
          }
          return null;
        })
        .then(() => deleteApplication(id).then((deleteResponse) => {
          // 404 means the app was already deleted (e.g. through the UI)
          if (!deleteResponse.isOkStatusCode && deleteResponse.status !== 404) {
            throw new Error(`Failed to delete managed application ${id} — tenant may be in a dirty state. Status: ${deleteResponse.status}`);
          }
        }));
    });
  }

  /**
   * Tracks a UI-created application name so afterEach can derive and delete the
   * reconciliation jobs the provisioner scheduled (ids <ConnectorName>FullRecon /
   * <ConnectorName>IncrementalRecon, where the connector name derives from the app
   * name) plus the provisioner's connector config and mappings.
   * @param {string} appName - Name the application was created with in the UI
   */
  static trackUiCreatedApp(appName) {
    ApplicationApiSteps.createdUiAppNames.push(appName);
  }

  /**
   * AIC-as-app recipe: seeds the openidm-admin user + OIDC client the connector
   * authenticates as, creates a dedicated plain owner user, and creates the AIC
   * catalog application pointing at this tenant — the whole setup derives from the
   * tenant itself, so no external application or shared credentials are needed.
   * The connector user, OIDC client and owner user are tracked for cleanup
   * (deleteCreatedAicConnectorUsers / deleteCreatedOwnerUsers — the app's owners
   * edge is a reference, so deleting the app leaves the owner user behind); the
   * application is pushed onto createdApplicationIds.
   * @param {string} appName - Application name
   * @returns {Cypress.Chainable<{appId: string, connectorUserId: string, ownerId: string, ownerUserName: string}>}
   */
  static seedAicApplicationWithConnectorUser(appName) {
    const ownerUserName = `e2eTestUser${Date.now()}${Math.floor(Math.random() * 1000)}`;
    return cy.wrap(null).then(() => createIDMUser({
      userName: ownerUserName,
      givenName: ownerUserName,
      sn: 'test',
    })).then((ownerResponse) => {
      expect(ownerResponse.status, 'create owner user').to.equal(201);
      const ownerId = ownerResponse.body._id;
      ApplicationApiSteps.trackedOwnerUserIds.push(ownerId);
      return createIDMAdminUser(`zzAic${Date.now()}@example.com`).then((connectorUser) => {
        expect(connectorUser.status, 'create connector user').to.equal(201);
        const connectorUserId = connectorUser.body._id;
        ApplicationApiSteps.trackedAicConnectorUserIds.push(connectorUserId);
        return createAicOAuth2Client(connectorUserId).then((clientResponse) => {
          expect(clientResponse.status, 'create AIC OIDC client').to.be.oneOf([200, 201]);
          return createAicApplication({ name: appName, ownerId }).then((appResponse) => {
            expect(appResponse.status, 'create AIC application').to.equal(201);
            ApplicationApiSteps.trackUiCreatedApp(appName);
            ApplicationApiSteps.createdApplicationIds.push(appResponse.body._id);
            return {
              appId: appResponse.body._id,
              connectorUserId,
              ownerId,
              ownerUserName,
            };
          });
        });
      });
    });
  }

  /**
   * Deletes the OIDC clients + openidm-admin connector users created by
   * seedAicApplicationWithConnectorUser. Both steps tolerate the resource already
   * being gone (e.g. a UI flow under test deleted it).
   */
  static deleteCreatedAicConnectorUsers() {
    const userIds = [...ApplicationApiSteps.trackedAicConnectorUserIds];
    ApplicationApiSteps.trackedAicConnectorUserIds = [];
    return cy.wrap(userIds).then((ids) => {
      if (!ids.length) return null;
      return cy.wrap(ids).each((id) => cy.wrap(null)
        .then(() => deleteAicOAuth2Client(id))
        .then(() => deleteIDMAdminUser(id)));
    });
  }

  /**
   * Deletes the plain owner users created by seedAicApplicationWithConnectorUser
   * (application deletion only drops the owners reference, not the user). Tolerates
   * the resource already being gone.
   */
  static deleteCreatedOwnerUsers() {
    const userIds = [...ApplicationApiSteps.trackedOwnerUserIds];
    ApplicationApiSteps.trackedOwnerUserIds = [];
    return cy.wrap(userIds).then((ids) => {
      if (!ids.length) return null;
      return cy.wrap(ids).each((id) => deleteIDMUser(id, false));
    });
  }

  /**
   * Deletes every reconciliation job scheduled by UI-created applications (matched via
   * the Jobs page's own queryFilter). Tracking is cleared by deleteCreatedProvisionerConfigs.
   */
  static deleteReconJobsForCreatedApps() {
    return cy.wrap(null).then(() => {
      const appNames = [...ApplicationApiSteps.createdUiAppNames];
      if (!appNames.length) return null;

      return cy.wrap(appNames).each((appName) => getReconJobsForApp(appName).then((response) => {
        const jobIds = (response.body?.result ?? []).map((job) => job._id);
        return cy.wrap(jobIds).each((jobId) => deleteJob(jobId, undefined, { failOnStatusCode: false }));
      }));
    });
  }

  /**
   * Deletes the provisioner connector config and mappings created for UI-created
   * applications, then clears the tracking list. Called after
   * deleteReconJobsForCreatedApps in afterEach.
   */
  static deleteCreatedProvisionerConfigs() {
    return cy.wrap(null).then(() => {
      const appNames = [...ApplicationApiSteps.createdUiAppNames];
      ApplicationApiSteps.createdUiAppNames = [];
      if (!appNames.length) return null;

      return cy.wrap(appNames).each((appName) => deleteProvisionerConfig(appName)).then(() => null);
    });
  }
}
