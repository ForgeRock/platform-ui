/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

const MTLS_CERTIFICATES_URL = `https://${Cypress.env('FQDN')}/environment/mtls/trusted-certificates`;

/**
 * Resolves the access token lazily (inside the command queue) so helpers can
 * be called in beforeEach hooks queued after loginCached() — the token is
 * only in Cypress.env once the login commands have actually run.
 */
function token(accessToken) {
  return accessToken ?? Cypress.env('ACCESS_TOKEN').access_token;
}

/**
 * Gets the current trusted certificates list
 * @param {String} accessToken optional explicit bearer token
 */
export function getMtlsTrustedCertificates(accessToken) {
  return cy.then(() => cy.request({
    method: 'GET',
    url: MTLS_CERTIFICATES_URL,
    headers: {
      authorization: `Bearer ${token(accessToken)}`,
      'accept-api-version': 'protocol=1.0,resource=1.0',
    },
  }));
}

/**
 * Creates a trusted certificate. The real backend validates the PEM: only CA
 * certificates are accepted ("the PEM certificate is not a CA certificate").
 * @param {String} pem certificate content
 * @param {String} accessToken optional explicit bearer token
 * @param {Object} options `{ failOnStatusCode }` — pass false for expected-4xx cases
 */
export function createMtlsTrustedCertificate(pem, accessToken, { failOnStatusCode = true } = {}) {
  return cy.then(() => cy.request({
    method: 'POST',
    url: MTLS_CERTIFICATES_URL,
    headers: {
      authorization: `Bearer ${token(accessToken)}`,
      'content-type': 'application/json',
      'accept-api-version': 'protocol=1.0,resource=1.0',
    },
    body: { pemCertificate: pem, type: 'ROOT' },
    failOnStatusCode,
  }));
}

/**
 * Deletes a trusted certificate by id. 404s are tolerated (a test may have
 * deleted the certificate through the UI before afterEach cleanup runs).
 * @param {String} certificateId id from the certificates list
 * @param {String} accessToken optional explicit bearer token
 */
export function deleteMtlsTrustedCertificate(certificateId, accessToken) {
  return cy.then(() => cy.request({
    method: 'DELETE',
    url: `${MTLS_CERTIFICATES_URL}/${certificateId}`,
    headers: {
      authorization: `Bearer ${token(accessToken)}`,
      'accept-api-version': 'protocol=1.0,resource=1.0',
    },
    failOnStatusCode: false,
  }));
}
