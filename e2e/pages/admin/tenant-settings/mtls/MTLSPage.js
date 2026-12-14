/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

export default class MTLSPage {
  /**
   * "MTLS Configuration" tab — BTabs renders tab roles for each entry
   * (labels from networkSecurity.mtls.mtlsConfigTabName /
   * mtlsTrustedCaCertsTabName).
   */
  static get mtlsConfigurationTab() {
    return cy.findByRole('tab', { name: 'MTLS Configuration' });
  }

  static get trustedCaCertificatesTab() {
    return cy.findByRole('tab', { name: 'Trusted CA Certificates' });
  }

  static get certificateTable() {
    return cy.get('table');
  }

  /**
   * Certificates table row, read back from the GET response's subject field
   * (rendered monospace in the table's subject cell).
   */
  static certificateRow(subject) {
    return MTLSPage.certificateTable.contains('tr', subject);
  }

  static get nextCertificatePageButton() {
    return cy.get('#pagination .fr-pagination-next:not(.disabled) .page-link');
  }

  static get createTrustedCertificateModal() {
    // BModal mounts into the DOM lazily on first show, and the first open of
    // the session can lag on dev builds — give the lookup a longer timeout
    return cy.get('#createTrustedCertificateModal', { timeout: 10000 });
  }

  static get certificateFileInput() {
    return MTLSPage.createTrustedCertificateModal.find('input[type="file"]');
  }

  static get certificateTextarea() {
    return MTLSPage.createTrustedCertificateModal.find('textarea');
  }

  static get addCertificateButton() {
    return cy.get('#addCertificateButton');
  }

  static get deleteModal() {
    return cy.findByRole('dialog', { name: /delete trusted certificate/i });
  }

  static get deleteModalConfirmButton() {
    return MTLSPage.deleteModal.findByRole('button', { name: 'Delete' });
  }
}
