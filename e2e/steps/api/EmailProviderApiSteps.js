/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import {
  deleteProviderConfig,
  getDefaultProviderConfig,
  getProviderConfig,
  putEmailProviderConfig,
  sendEmail,
} from '@e2e/api/emailApi.e2e';

export default class EmailProviderApiSteps {
  static savedDefaultConfig = null;

  // Snapshot of the current config for non-destructive restore; existed=false
  // means no external.email config was present before the tests ran.
  static savedCurrentConfig = null;

  static currentConfigExisted = false;

  static backupAndResetToDefault() {
    return getDefaultProviderConfig().then((config) => {
      EmailProviderApiSteps.savedDefaultConfig = config.body;
      return putEmailProviderConfig(config.body);
    });
  }

  static restoreDefault() {
    if (!EmailProviderApiSteps.savedDefaultConfig) return;
    putEmailProviderConfig(EmailProviderApiSteps.savedDefaultConfig);
  }

  /**
   * Saves the current external.email config (or its absence) so the exact
   * pre-test state can be restored later.
   */
  static backupCurrent() {
    return getProviderConfig().then((response) => {
      EmailProviderApiSteps.currentConfigExisted = response.status === 200;
      EmailProviderApiSteps.savedCurrentConfig = response.status === 200 ? response.body : null;
    });
  }

  /**
   * Restores the exact pre-test state: re-PUTs the saved config, or deletes
   * the config if none existed before (e.g. ForgeOps).
   */
  static restoreCurrent() {
    if (EmailProviderApiSteps.currentConfigExisted && EmailProviderApiSteps.savedCurrentConfig) {
      return putEmailProviderConfig(EmailProviderApiSteps.savedCurrentConfig);
    }
    return deleteProviderConfig();
  }

  /**
   * Removes the current provider config regardless of the pre-test state, to
   * reach the no-provider empty state. Safe to call when no config exists.
   */
  static clearProvider() {
    return deleteProviderConfig();
  }

  static setProvider(config) {
    return putEmailProviderConfig(config).then((result) => {
      // 201 when the config is created (no external.email existed), 200 when overwritten
      expect(result.status).to.be.oneOf([200, 201]);
    });
  }

  static interceptSendEmail() {
    cy.intercept('POST', '/openidm/external/email/?_action=send').as('sendEmail');
  }

  static getSavedProviderConfig() {
    return getProviderConfig();
  }

  static sendEmail(params) {
    return sendEmail(params);
  }
}
