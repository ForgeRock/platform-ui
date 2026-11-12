/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

/**
 * Page object for the "Sync account object type" modal (`#sync-data-modal-create`)
 * and its delete sibling (`#sync-data-modal-delete`). Selects are FrField selects
 * (MultiselectBase): they open with no option highlighted — type-to-filter, then
 * Enter, never blind arrow keys.
 */
export default class SyncDataModal {
  static get modal() {
    return cy.get('#sync-data-modal-create', { timeout: 15000 });
  }

  static get title() {
    return SyncDataModal.modal.findByRole('heading', { name: 'Sync account object type' });
  }

  static get syncFromCard() {
    // 'Sync From' is the h2 heading ABOVE the card — the display card is the modal's first .card
    return SyncDataModal.modal.find('.card').first();
  }

  static get syncToCard() {
    // The Sync To select card is the second .card (radios + Application/Object Type fields)
    return SyncDataModal.modal.find('.card').eq(1);
  }

  static get flipButton() {
    return SyncDataModal.modal.findByRole('button', { name: 'Flip sync direction' });
  }

  static syncToRadio(label) {
    return SyncDataModal.modal.findByRole('radio', { name: label });
  }

  /**
   * The Sync To "Application(s)" radio — IAM-11213 renamed the option from
   * "Application" to "Applications" (build-dependent), so match either.
   */
  static get syncToApplicationRadio() {
    return SyncDataModal.modal.findByRole('radio', { name: /^Applications?$/ });
  }

  /**
   * The Application(s) combobox field — its testid derives from the label text
   * ("Application" pre-IAM-11213, "Applications" after), so accept either.
   */
  static get syncToApplicationField() {
    return SyncDataModal.syncToCard.find('[data-testid="fr-field-Application"], [data-testid="fr-field-Applications"]');
  }

  /**
   * Opens the Application combobox inside the Sync To card and picks an app by name.
   * The option list loads asynchronously (queryFilter over connectorId), so typing
   * + `{enter}` races the render — Enter on the unfiltered list accepts the first
   * alphabetically-earlier option. Wait for the exact option element and click it.
   * @param {string} appName - Application name to select
   */
  static selectApplication(appName) {
    SyncDataModal.syncToApplicationField.click();
    SyncDataModal.syncToCard
      .find('.multiselect__option')
      .contains('span', appName)
      .should('be.visible')
      .click();
  }

  /**
   * Opens the Object Type select inside the Sync To card and picks an option by text.
   * @param {string} optionText - Option text (e.g. 'Account', 'User')
   */
  static selectObjectType(optionText) {
    SyncDataModal.syncToCard.findByTestId('fr-field-Object type').click();
    SyncDataModal.syncToCard
      .find('.multiselect__option')
      .contains('span', optionText)
      .should('be.visible')
      .click();
  }

  /**
   * Opens the Object Type select shown after flipping direction and picks a managed
   * resource (options are raw resource names, e.g. 'alpha_user'). Flip swaps the two
   * cards' positions, so scope to the modal; the FrField's name prop is
   * 'managed-resource' (Field fieldName() = name || label → fr-field-managed-resource,
   * not the label text).
   * @param {string} managedResourceName - Managed resource name to select
   */
  static selectManagedResource(managedResourceName) {
    SyncDataModal.modal.findByTestId('fr-field-managed-resource').click();
    SyncDataModal.modal
      .find('.multiselect__option')
      .contains('span', managedResourceName)
      .should('be.visible')
      .click();
  }

  static get saveButton() {
    return SyncDataModal.modal.findByRole('button', { name: 'Save' });
  }

  static get deleteModal() {
    return cy.get('#sync-data-modal-delete', { timeout: 15000 });
  }

  static get deleteModalTitle() {
    return SyncDataModal.deleteModal.findByRole('heading', { name: 'Delete Sync Data?' });
  }

  static get deleteModalCancelButton() {
    return SyncDataModal.deleteModal.findByRole('button', { name: 'Cancel' });
  }

  static get deleteModalConfirmButton() {
    return SyncDataModal.deleteModal.findByRole('button', { name: 'Delete' });
  }
}
