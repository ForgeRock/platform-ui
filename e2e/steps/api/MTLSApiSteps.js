/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import {
  createMtlsTrustedCertificate,
  deleteMtlsTrustedCertificate,
  getMtlsTrustedCertificates,
} from '@e2e/api/mtlsApi.e2e';

/**
 * API steps for the mTLS trusted-certificate endpoints. The backend accepts
 * only CA certificates (basicConstraints CA:TRUE) and rejects duplicate
 * subjects with 409 — hence one distinct CA fixture per case and the e2e
 * subject sweep in the before/afterEach hooks.
 */
export default class MTLSApiSteps {
  /**
   * Creates a trusted certificate from a package fixture file.
   * @param {String} fixtureFileName package fixture containing the PEM
   */
  static createCertificate(fixtureFileName) {
    cy.readFixtureFile(fixtureFileName).then((pem) => createMtlsTrustedCertificate(pem.trim()));
  }

  /**
   * Deletes every certificate whose subject carries the e2e prefix, sweeping
   * leftovers from crashed runs regardless of which fixture created them.
   */
  static deleteE2ECertificates(subjectPrefix) {
    return getMtlsTrustedCertificates().then(({ body }) => {
      const stale = body.result.filter((cert) => cert.subject.includes(subjectPrefix));
      if (!stale.length) return null;
      return cy.wrap(stale.map((cert) => cert.id), { log: false })
        .each((id) => deleteMtlsTrustedCertificate(id, undefined))
        .then(() => null);
    });
  }

  static getMtlsTrustedCertificates() {
    return getMtlsTrustedCertificates();
  }
}
