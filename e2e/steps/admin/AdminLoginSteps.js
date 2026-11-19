/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

export default class LoginSteps {
  static login() {
    const userName = Cypress.env('adminUserName');
    const password = Cypress.env('adminPassword');
    cy.loginAsAdmin(userName, password);
  }

  static loginCached() {
    cy.loginAsAdminCached();
  }

  /**
   * Restore the admin session after an enduser phase that set the
   * browser-preference override (Cypress.env('LOCALESLIST')). The override
   * must be cleared BEFORE the cached login: with it still active the admin
   * app boots in the fallback locale (inactive preferences → tenant default)
   * and English-text assertions fail.
   */
  static loginCachedInDefaultLocale() {
    cy.then(() => {
      Cypress.env('LOCALESLIST', undefined);
    });
    cy.loginAsAdminCached();
  }
}
