/**
 * Copyright 2024-2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import {
  putAMResource,
  putTreeNode,
  putIDMResource,
  getIDMThemes,
  deleteAMResource,
  deleteTreeNode,
  deleteIDMResource,
  postAMResource,
} from '../api/journeyApi.e2e';
import { updateThemes } from './themeutils';

class JourneyCleanupManager {
  constructor() {
    this.journeys = [];
    this.generatedFiles = [];
  }

  add(journey) {
    this.journeys.push(journey);
  }

  addGeneratedFile(filePath) {
    this.generatedFiles.push(filePath);
  }

  clear() {
    this.journeys = [];
    this.generatedFiles = [];
  }

  getAll() {
    return this.journeys;
  }

  cleanup() {
    if (this.journeys.length > 0) {
      const journeysToDelete = this.journeys.map((journey) => journey.fileName);
      cy.log(`Deleting imported journey(s) ${journeysToDelete} via API`).then(() => {
        cy.deleteTreesViaAPI(journeysToDelete).then(() => {
          this.generatedFiles.forEach((filePath) => cy.task('deleteFileIfExists', filePath));
          this.clear();
        });
      });
    }
  }
}

export const journeyCleanupManager = new JourneyCleanupManager();

const maxRetryCount = 5;

function createScript(id, body) {
  return putAMResource(Cypress.env('IS_FRAAS') ? '/alpha/' : '/', 'scripts', id, body);
}

function createEmailTemplate(body) {
  return putIDMResource('config', body._id, body);
}

function existTheme(themeList, themeName) {
  return themeList.some((theme) => theme.name === themeName);
}

export function createTheme(body, retry = 0) {
  if (retry > maxRetryCount) {
    throw new Error(`Max retries(${maxRetryCount}) for 'createTheme' reached!`);
  }

  const realm = Cypress.env('IS_FRAAS') ? 'alpha' : '/';

  // First need to get all Themes
  return getIDMThemes().then((response) => {
    // First we check if theme already exists in the Themes list (there is no duplicate check in place)
    if (!existTheme(response.body.realm[realm], body.name)) {
      // Now append Theme to the current Themes list
      const themes = response.body;
      themes.realm[realm].push(body);

      // Upload modified Themes list
      updateThemes(themes);

      // Make sure theme was uploaded successfully
      getIDMThemes().then((checkResponse) => {
        if (!existTheme(checkResponse.body.realm[realm], body.name)) {
          // Something went wrong, retry to add Theme
          createTheme(body, retry + 1);
        }
      });
    }
  });
}

function createJourney(id, body) {
  return putAMResource(Cypress.env('IS_FRAAS') ? '/realms/root/realms/alpha/realm-config/' : '/realms/root/realm-config/', 'authentication/authenticationtrees/trees', id, body);
}

function createNode(node) {
  if (!node._type.version) {
    // Versionless node: the v1 endpoint accepts a bare resource path.
    return putAMResource(Cypress.env('IS_FRAAS') ? '/realms/root/realms/alpha/realm-config/' : '/realms/root/realm-config/', `authentication/authenticationtrees/nodes/${node._type._id}`, node._id, node);
  }
  // Versioned node: the v3 endpoint requires the node type version.
  return putTreeNode(node._type._id, node._type.version, node._id, node);
}

function deleteAMResourceWithRetry(realm = Cypress.env('IS_FRAAS') ? '/alpha/' : '', resource = 'authentication/authenticationtrees/trees', id, retry = 0) {
  if (retry > maxRetryCount) {
    throw new Error(`Max retries(${maxRetryCount}) for 'deleteAMResource' reached!`);
  }

  return deleteAMResource(realm, resource, id).then((response) => {
    if (response.status === 200 || response.status === 404) {
      // Successfully deleted AM Resource or it was already deleted
      return response;
    }

    cy.log(`deleteAMResource retry ${retry + 1}: ${response.status} for ${resource}/${id}`);
    // Retry to create AM Social Provider Node
    return deleteAMResourceWithRetry(realm, resource, id, retry + 1);
  });
}

function deleteJourney(id) {
  return deleteAMResourceWithRetry(Cypress.env('IS_FRAAS') ? '/realms/root/realms/alpha/realm-config/' : '/realms/root/realm-config/', 'authentication/authenticationtrees/trees', id);
}

function deleteNode(nodeType, nodeVersion, nodeId) {
  if (!nodeVersion) {
    return deleteAMResourceWithRetry(Cypress.env('IS_FRAAS') ? '/realms/root/realms/alpha/realm-config/' : '/realms/root/realm-config/', `authentication/authenticationtrees/nodes/${nodeType}`, nodeId);
  }
  return deleteTreeNode(nodeType, nodeVersion, nodeId).then((response) => {
    if (response.status === 200 || response.status === 404) {
      return response;
    }
    cy.log(`deleteTreeNode retry: ${response.status} for ${nodeType}/${nodeVersion}/${nodeId}`);
    return deleteTreeNode(nodeType, nodeVersion, nodeId).then((retryResponse) => {
      if (retryResponse.status !== 200 && retryResponse.status !== 404) {
        throw new Error(`deleteTreeNode failed after retry: ${retryResponse.status} for ${nodeType}/${nodeVersion}/${nodeId}`);
      }
      return retryResponse;
    });
  });
}

function deleteTheme(id, retry = 0) {
  if (retry > maxRetryCount) {
    throw new Error(`Max retries(${maxRetryCount}) for 'deleteTheme' reached!`);
  }

  const realm = Cypress.env('IS_FRAAS') ? 'alpha' : '/';

  // First need to get all Themes
  return getIDMThemes().then((response) => {
    // Now find and delete Theme
    const themes = response.body;
    themes.realm[realm] = themes.realm[realm].filter((elem) => elem.name !== id);

    // Upload modified Themes list
    updateThemes(themes);

    // Make sure theme was deleted correctly (it's no longer in the Themes list)
    getIDMThemes().then((checkResponse) => {
      checkResponse.body.realm[realm].forEach((theme) => {
        if (theme.name.includes(id)) {
          // Something went wrong, retry to delete Theme
          deleteTheme(id, retry + 1);
        }
      });
    });
  });
}

function deleteEmailTemplate(id) {
  return deleteIDMResource('config', 'emailTemplate', id);
}

function deleteSocialProviderNode(id) {
  return deleteAMResourceWithRetry(Cypress.env('IS_FRAAS') ? '/realms/root/realms/alpha/realm-config/' : '/realms/root/realm-config/', 'services/SocialIdentityProviders/oidcConfig', id);
}

function createSocialProviderNode(id, body, retry = 0) {
  if (retry > maxRetryCount) {
    throw new Error(`Max retries(${maxRetryCount}) for 'createAMSocialProviderNode' reached!`);
  }

  return postAMResource(Cypress.env('IS_FRAAS') ? '/realms/root/realms/alpha/realm-config/' : '/realms/root/realm-config/', 'services/SocialIdentityProviders/oidcConfig', body).then((response) => {
    if (response.status === 409) {
      // Resource already exists, so we just need to delete it first
      deleteSocialProviderNode(id);
    }

    if (response.status === 201) {
      // Successfully AM Social Provider Node
      return response;
    }

    // Retry to create AM Social Provider Node
    return createSocialProviderNode(id, body, retry + 1);
  });
}

function deleteScript(id) {
  const acceptedStatuses = [200, 403, 404];
  return deleteAMResource(Cypress.env('IS_FRAAS') ? '/alpha/' : '/', 'scripts', id).then((response) => {
    if (acceptedStatuses.includes(response.status)) {
      if (response.status === 403) {
        cy.log(`deleteScript: ${id} cannot be deleted (AM default script); leaving it in place`);
      }
      return cy.wrap(response);
    }
    return deleteAMResourceWithRetry(Cypress.env('IS_FRAAS') ? '/alpha/' : '/', 'scripts', id);
  });
}

/**
 * This function goes through every fixture file parsing it and importing all Journeys and it's dependencies using the API
 * @param {Array} fixtureArray an array containing the name of test fixture files to parse and import all dependencies
 */
export function importJourneysViaAPI(fixtureArray) {
  fixtureArray.forEach((fixtureName) => {
    cy.readFixtureFile(fixtureName).then((data) => {
      const fixtureData = JSON.parse(data);
      // Import each Journey from the fixture file
      Object.entries(fixtureData.trees).forEach(([fixtureKey, fixtureObj]) => {
        // Import all Scripts
        Object.values(fixtureObj.scripts).forEach((script) => {
          const scriptContent = JSON.parse(script.script);
          script.script = btoa(scriptContent);
          createScript(script._id, script);
        });

        // Import all Social Identity Providers
        Object.values(fixtureObj.socialIdentityProviders).forEach((socialIdentityProvider) => {
          const socialIdentityProviderName = socialIdentityProvider._id.replaceAll(' ', '%20');
          createSocialProviderNode(socialIdentityProviderName, socialIdentityProvider);
        });

        // Import all Email Templates
        Object.values(fixtureObj.emailTemplates).forEach((emailTemplate) => {
          createEmailTemplate(emailTemplate);
        });

        // Import all Themes
        Object.values(fixtureObj.themes).forEach((theme) => {
          createTheme(theme);
        });

        // Import all Inner Nodes
        Object.values(fixtureObj.innerNodes).forEach((innerNode) => {
          delete innerNode._rev;
          createNode(innerNode);
        });

        // Import all Nodes
        Object.values(fixtureObj.nodes).forEach((node) => {
          delete node._rev;
          createNode(node);
        });

        // And import Journey itself
        const journeyName = fixtureKey.replaceAll(' ', '%20');
        const journey = fixtureObj.tree;
        delete journey._rev;
        createJourney(journeyName, journey);
      });
    });
  });
}

/**
 * This function goes through every fixture file parsing it and deleting all Journeys ant it's dependencies using the API
 * @param {Array} fixtureArray an array containing the name of test fixture files to parse and delete all dependencies
 */
export function deleteJourneysViaAPI(fixtureArray) {
  fixtureArray.forEach((fixtureName) => {
    cy.readFixtureFile(fixtureName).then((data) => {
      const fixtureData = JSON.parse(data);
      // Import each Journey from the fixture file
      Object.entries(fixtureData.trees).forEach(([fixtureKey, fixtureObj]) => {
        // Delete Journey itself first
        const journeyName = fixtureKey.replaceAll(' ', '%20');
        deleteJourney([journeyName]);

        // Then delete everything else in correct order
        // Delete all Nodes
        Object.values(fixtureObj.nodes).forEach((node) => {
          deleteNode(node._type._id, node._type.version, node._id);
        });

        // Delete all Inner Nodes
        Object.values(fixtureObj.innerNodes).forEach((innerNode) => {
          deleteNode(innerNode._type._id, innerNode._type.version, innerNode._id);
        });

        // Delete all Themes
        Object.values(fixtureObj.themes).forEach((theme) => {
          deleteTheme(theme.name);
        });

        // Delete all Email Templates
        Object.keys(fixtureObj.emailTemplates).forEach((emailTemplate) => {
          deleteEmailTemplate(emailTemplate);
        });

        // Delete all Social Identity Providers
        Object.keys(fixtureObj.socialIdentityProviders).forEach((socialIdentityProvider) => {
          deleteSocialProviderNode(socialIdentityProvider.replaceAll(' ', '%20'));
        });

        // Delete all Scripts
        Object.keys(fixtureObj.scripts).forEach((scriptID) => {
          deleteScript(scriptID);
        });
      });
    });
  });
}

/**
 * Prepare the Journey template to be used in the correct Environment (Cloud or ForgeOps)
 * @param {String} templateName a Journey template location
 * @param {String} loginRealm an Environment Login Realm to be replaced in Journey template file (example 'alpha' for Cloud, '/' for ForgeOps)
 * @param {String} userRealm an Environment User Realm to be replaced in Journey template file (example 'alpha_' for Cloud, '' for ForgeOps)
 */
export function prepareJourneyTemplate(templateName, replaceDict) {
  // Prepare Journey template path
  const preparedJourneyName = templateName.replace('_template', '');
  const preparedJourneyPath = `../../e2e/fixtures/${preparedJourneyName}`;

  // Read template file
  cy.readFixtureFile(templateName).then((data) => {
    let updatedTemplate = data;

    // Replace all requested key with correct testing values
    Object.entries(replaceDict).forEach(([key, value]) => {
      // console.log(`Replacing ${key} with ${value}`);
      const regex = new RegExp(key, 'g');
      const escapedValue = String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      updatedTemplate = updatedTemplate.replace(regex, escapedValue);
    });
    // console.log(`Updated Template: ${updatedTemplate}`);
    // Write moditied data back to the template file
    cy.writeFile(preparedJourneyPath, JSON.parse(updatedTemplate));
  });

  // Register generated file for cleanup after tests
  journeyCleanupManager.addGeneratedFile(preparedJourneyPath);

  return preparedJourneyName;
}
