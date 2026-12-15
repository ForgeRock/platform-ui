/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import BaseAdminPage from '../BaseAdminPage';
import GatewaysPage from './GatewaysPage';

export default class ConfigSetDetailPage extends BaseAdminPage {
  static visit(gatewayId, tab) {
    const tabPath = tab ? `/${tab}` : '';
    GatewaysPage.visit(`/configuration-sets/${encodeURIComponent(gatewayId)}${tabPath}`);
  }

  static pageHeading(name) {
    return cy.findByRole('heading', { name, level: 1 });
  }

  static get configurationTab() {
    return cy.findByRole('tab', { name: 'Configuration' });
  }

  static get routesTab() {
    return cy.findByRole('tab', { name: 'Routes' });
  }

  static get routesTable() {
    return cy.get('#routes-table');
  }

  static routeRow(id) {
    return cy.findByTestId(`config-set-route-${id}`);
  }

  static get dependenciesTab() {
    return cy.findByRole('tab', { name: 'Dependencies' });
  }

  static get dependenciesTable() {
    return cy.findByTestId('config-set-detail-dependencies-table');
  }

  static dependencyRow(id) {
    return ConfigSetDetailPage.dependenciesTable.findByText(id).closest('tr');
  }

  static get dependenciesLoading() {
    return cy.findByTestId('config-set-detail-dependencies-loading');
  }

  static get dependenciesRoutesError() {
    return cy.findByTestId('config-set-detail-dependencies-routes-error');
  }

  static get retryDependencyRoutesButton() {
    return cy.findByTestId('config-set-detail-dependencies-retry');
  }
}
