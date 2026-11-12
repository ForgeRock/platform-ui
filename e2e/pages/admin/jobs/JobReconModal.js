/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

/**
 * Page object for the Jobs page reconciliation details modal (`#job-recon-modal`),
 * which lists the data model (Sync Data card) plus Frequency/Repeat info and offers
 * an "Edit in Application" footer button routing back into the application editor.
 */
export default class JobReconModal {
  static get modal() {
    return cy.get('#job-recon-modal', { timeout: 15000 });
  }

  /**
   * The Sync Data card's source MappingNameCard heading (h3.h5) — shows the source
   * application name for advanced sync jobs.
   */
  static get sourceNameHeading() {
    return JobReconModal.modal.find('dd .d-flex h3').first();
  }

  static get frequencyHeading() {
    // jobs.frequency
    return JobReconModal.modal.contains('dt', 'Frequency');
  }

  static get frequencyValue() {
    return JobReconModal.frequencyHeading.next('dd');
  }

  static get repeatHeading() {
    // jobs.repeat
    return JobReconModal.modal.contains('dt', 'Repeat');
  }

  static get repeatValue() {
    return JobReconModal.repeatHeading.next('dd');
  }

  static get editInApplicationButton() {
    // jobs.reconEdit: "Edit in {buttonText}" — buttonText is Application for app jobs
    return JobReconModal.modal.findByRole('button', { name: /Edit in Application/i });
  }
}
