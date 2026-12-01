/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

export default class DeleteConfigSetModal {
  static get modal() {
    return cy.findByRole('dialog', { name: 'Delete config set?' });
  }

  static get body() {
    return cy.findByTestId('delete-config-set-modal-body');
  }

  static get runningGatewaysMessage() {
    return DeleteConfigSetModal.modal.contains('p', 'Gateways already running keep serving their last applied routes until you stop them.');
  }

  static get cancelButton() {
    return DeleteConfigSetModal.modal.findByTestId('delete-config-set-modal-cancel');
  }

  static get confirmButton() {
    return DeleteConfigSetModal.modal.findByTestId('delete-config-set-modal-confirm');
  }
}
