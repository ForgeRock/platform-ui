/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

export default class ConfirmationCallbackJourneyPage {
  static get callbacksPanel() {
    return cy.get('#callbacksPanel', { timeout: 20000 });
  }

  static get usernameInput() {
    return cy.findByLabelText(/user\s*name/i, { timeout: 20000 });
  }

  static get passwordInput() {
    return cy.findByLabelText(/^password$/i, { timeout: 20000 });
  }

  static get confirmPasswordInput() {
    return cy.findByLabelText(/^confirm password$/i, { timeout: 20000 });
  }

  static get policyReadyMarker() {
    return cy.get('[data-policy-ready="true"]');
  }

  static actionButton(name) {
    return this.callbacksPanel.findByRole('button', { name });
  }

  static actionButtons() {
    return this.callbacksPanel.findAllByRole('button');
  }

  static insertText(input, value) {
    input.then(($input) => {
      const element = $input[0];
      const win = element.ownerDocument.defaultView;
      const valueSetter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set;
      element.focus();
      valueSetter.call(element, value);
      element.dispatchEvent(new win.Event('input', { bubbles: true }));
    });
  }

  static message(text) {
    return cy.findByText(text, { exact: true, timeout: 20000 });
  }

  static loginFailure() {
    return cy.get('#loginFailureAlert');
  }

  static pressEnter() {
    cy.realPress('Enter');
  }
}
