/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import BaseAdminPage from '../BaseAdminPage';

export default class GatewaysPage extends BaseAdminPage {
  static visit(path = '/configuration-sets') {
    cy.window({ log: false }).should((win) => {
      const globalProperties = win.app?.config?.globalProperties;
      expect(globalProperties, 'window.app.config.globalProperties missing: served frontend lacks the Cypress seam').to.not.equal(undefined);
    }).then((win) => {
      const { $store, $router } = win.app.config.globalProperties;
      $store.state.SharedStore.gatewayConfigServiceEnabled = true;
      Promise.resolve($router.push(path)).catch(() => {});
    });
  }

  static get pageHeading() {
    return cy.findByRole('heading', { name: 'Gateway Config Sets', level: 1 });
  }

  static get table() {
    return cy.findByTestId('config-sets-table');
  }

  static configSetRow(id) {
    return cy.findByTestId(`config-set-row-${id}`);
  }

  static configSetName(id) {
    return cy.findByTestId(`config-set-name-${id}`);
  }

  static configSetUrl(id) {
    return cy.findByTestId(`config-set-url-${id}`);
  }

  static configSetRouteCount(id) {
    return cy.findByTestId(`config-set-routes-${id}`);
  }

  static configSetLastChanged(id) {
    return cy.findByTestId(`config-set-last-changed-${id}`);
  }

  static configSetStatus(id) {
    return GatewaysPage.configSetRow(id).find('.badge');
  }

  static openDeleteModal(id, name) {
    GatewaysPage.configSetRow(id).findByRole('button', { name: `Actions for ${name}` }).click();
    cy.findByTestId(`config-set-action-delete-${id}`).click();
  }

  static successNotification(message) {
    return cy.get('.vue-notification-wrapper').contains(message);
  }

  static dismissNotification(message) {
    cy.document({ log: false }).then((doc) => {
      const notification = [...doc.querySelectorAll('.vue-notification-wrapper')]
        .find((element) => element.textContent.includes(message));
      if (notification) {
        cy.wrap(notification).findByRole('button', { name: /close/i }).click();
      }
    });
  }
}
