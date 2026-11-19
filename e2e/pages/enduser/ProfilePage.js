/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import BaseEnduserPage from './BaseEnduserPage';

export default class ProfilePage extends BaseEnduserPage {
  static visit() {
    const realm = Cypress.env('IS_FRAAS') ? 'alpha' : 'root';
    cy.visit(`${Cypress.config().baseUrl}/enduser/?realm=${realm}#/profile`);
    ProfilePage.editPersonalInfoButton.should('be.visible');
  }

  /**
   * Visit the profile page without asserting the "Edit Personal Info" button
   * label — for localization tests where the button renders in the language
   * resolved by the browser-preference fallback chain, not English. Waits for
   * the sidebar (only present in the logged-in SPA) and retries the visit
   * once if the first boot stalls.
   */
  static visitUnasserted() {
    const realm = Cypress.env('IS_FRAAS') ? 'alpha' : 'root';
    const url = `${Cypress.config().baseUrl}/enduser/?realm=${realm}#/profile`;
    cy.visit(url);
    cy.get('body').then(($body) => {
      if ($body.find('[data-testid="fr-sidebar-nav"]').length) return;
      // First boot stalled (or bounced) — reload and wait out the full boot.
      cy.visit(url);
      cy.get('[data-testid="fr-sidebar-nav"]', { timeout: 45000 }).should('be.visible');
    });
  }

  /**
   * The "Edit Personal Info" button rendered with the given label text —
   * the language-fallback tests assert the seeded translation sentinel.
   * @param {string} label - Expected visible label
   */
  static editPersonalInfoButtonWithLabel(label) {
    return cy.findByRole('button', { name: label }, { timeout: 20000 });
  }

  // ── Profile card ──────────────────────────────────────────────────────────────

  static get editPersonalInfoButton() {
    return cy.findByRole('button', { name: /edit personal info/i });
  }

  static get displayName() {
    return cy.findByRole('heading', { level: 1 });
  }

  // ── Sign-in & Security section ────────────────────────────────────────────────

  static get usernameDisplay() {
    return cy.findByRole('heading', { name: /^username$/i }).next();
  }
}
