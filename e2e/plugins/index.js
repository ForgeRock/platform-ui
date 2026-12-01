/**
 * Copyright 2025-2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

const { addCucumberPreprocessorPlugin } = require('@badeball/cypress-cucumber-preprocessor');
const { ensureBrowserFlags } = require('@neuralegion/cypress-har-generator');
const { default: got } = require('got');
const { install } = require('@neuralegion/cypress-har-generator');
const createBundler = require('@bahmutov/cypress-esbuild-preprocessor');
const { createEsbuildPlugin } = require('@badeball/cypress-cucumber-preprocessor/esbuild');
const fs = require('fs').promises;
const { createEmailAccount, getLatestEmail } = require('./email-account');
const { signCsr } = require('../util/signCsr').default;

module.exports = async (on, config) => {
  await addCucumberPreprocessorPlugin(on, config);

  on('file:preprocessor', createBundler({ plugins: [createEsbuildPlugin(config)] }));

  on('task', {
    async deleteFileIfExists(filePath) {
      try {
        await fs.unlink(filePath);
      } catch (_) { /* file doesn't exist, that's fine */ }
      return null;
    },
    waitForDownload({
      folder,
      regex,
      timeoutMs = 10000,
      intervalMs = 200,
    }) {
      const pattern = new RegExp(regex);
      const deadline = Date.now() + timeoutMs;
      const poll = () => fs.readdir(folder)
        .then((entries) => {
          const match = entries.find((e) => pattern.test(e));
          if (match) return match;
          if (Date.now() >= deadline) return null;
          return new Promise((resolve) => { setTimeout(() => resolve(poll()), intervalMs); });
        })
        .catch(() => {
          if (Date.now() >= deadline) return null;
          return new Promise((resolve) => { setTimeout(() => resolve(poll()), intervalMs); });
        });
      return poll();
    },
    async clearDownloadsFolder(folder) {
      try {
        const entries = await fs.readdir(folder);
        await Promise.all(entries.map((entry) => fs.unlink(`${folder}/${entry}`).catch(() => {})));
      } catch (_) { /* folder doesn't exist yet, that's fine */ }
      return null;
    },
  });

  on('task', {
    /**
     * Signs a CSR PEM string with the test CA and returns the chain PEM content.
     * @param {string} csrPem - PEM-encoded CSR (typically from storedCsr.request)
     * @returns {{ chainPemContent: string }}
     */
    signCsr({ csrPem }) {
      return signCsr({ csrPem });
    },
  });

  on('task', {
    async readFileWithFallback({ globalFile, projectFile, encoding = 'utf8' }) {
      try {
        const data = await fs.readFile(globalFile, encoding);
        return data.toString();
      } catch (error) {
        try {
          const data = await fs.readFile(projectFile, encoding);
          return data.toString();
        } catch (fallbackError) {
          return null;
        }
      }
    },
  });

  on('task', {
    async authenticateUser({
      domain, userName, password, isFraas,
    }) {
      const authRealm = isFraas ? 'alpha' : 'root';
      const response = await got(`https://${domain}/am/json/realms/${authRealm}/authenticate`, {
        method: 'POST',
        headers: {
          'X-OpenAM-Username': userName,
          'X-OpenAM-Password': password,
          'Accept-API-Version': 'resource=2.0, protocol=1.0',
        },
        throwHttpErrors: false,
      });

      return response.statusCode;
    },
    async authenticateAgent({
      domain, userName, password, isFraas,
    }) {
      const authRealm = isFraas ? 'alpha' : 'root';
      // Will this be needed for the Cloud or will chain changes also apply there after AM image gets promoted?
      const authMethod = isFraas ? 'authIndexType=module&authIndexValue=Application' : 'authIndexType=service&authIndexValue=Agent';
      const response = await got(`https://${domain}/am/json/realms/${authRealm}/authenticate?${authMethod}`, {
        method: 'POST',
        headers: {
          'X-OpenAM-Username': userName,
          'X-OpenAM-Password': password,
          'Accept-API-Version': 'resource=2.0, protocol=1.0',
        },
        throwHttpErrors: false,
      });

      return response.statusCode;
    },
  });

  on('task', {
    async getTestEmailAccount() {
      const account = await createEmailAccount();
      return account;
    },
    async getLatestEmail(emailAccount) {
      const email = await getLatestEmail(emailAccount);
      return email;
    },
    log(message) {
      // eslint-disable-next-line no-console
      console.log(message);
      return null;
    },
  });

  // Overrides the cucumber preprocessor's after:spec handler (last registration wins) — safe while no cucumber reports are enabled
  on('after:spec', async (spec, results) => {
    if (results?.video) {
      // Only keep videos of failures; a retried test always has a FAILED attempt, so it is kept
      const hasFailedAttempt = (results.tests || []).some(
        (test) => test.attempts.some((attempt) => attempt.state?.toLowerCase() === 'failed'),
      );
      // Keep the video for spec-level errors (e.g. browser crash) — it may be the only evidence
      if (!hasFailedAttempt && !results.error && !results.stats?.failures) {
        // Delete the passing spec's recording
        await fs.unlink(results.video).catch(() => {});
        // Delete Cypress's pre-created compressed-video placeholder too
        await fs.unlink(
          results.video.replace(/\.mp4$/, '-compressed.mp4'),
        ).catch(() => {});
      }
    }
  });

  install(on);

  on('before:browser:launch', (browser = {}, launchOptions) => {
    // Ensure necessary browser flags for HAR recording if the browser is Chrome
    if (browser.family === 'chromium' && browser.name !== 'electron') {
      // The ensureBrowserFlags function sets the required flags for HAR recording
      // This is necessary because HAR recording relies on specific browser capabilities
      ensureBrowserFlags(browser, launchOptions);

      // Disable HTTP cache to prevent cached responses from breaking Cypress intercepts
      // This is critical with session caching enabled as HTTP cache persists across tests
      // causing intercepts to miss network requests that are served from cache
      launchOptions.args.push('--disk-cache-size=0');
    }

    // Disable video recording if the browser is Firefox as currently it is not supported https://github.com/cypress-io/cypress/issues/18415
    if (browser.name === 'firefox') {
      config.video = false;
    }

    return launchOptions;
  });

  // Dynamically modify the screenshotsFolder and videosFolder based on the browser name
  const browserName = process.env.BROWSER_NAME || 'local';
  config.screenshotsFolder = `e2e/${browserName}/screenshots`;
  config.videosFolder = `e2e/${browserName}/videos`;

  return {
    ...config,
    fixturesFolder: 'e2e/fixtures',
    supportFile: 'e2e/support/index.js',
    hars_folders: 'e2e/hars',
  };
};
