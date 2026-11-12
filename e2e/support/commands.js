/**
 * Copyright 2021-2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import '@testing-library/cypress/add-commands';
import 'cypress-file-upload';
import '@neuralegion/cypress-har-generator/commands';
import 'cypress-real-events/support';
import generatePageURL from '../utils/adminUtils';
import { importJourneysViaAPI, deleteJourneysViaAPI } from '../utils/manageJourneys';
import RegistrationJourneyPage from '../pages/enduser/RegistrationJourneyPage';

function fillAndSendLoginForm() {
  const adminUserName = Cypress.env('AM_USERNAME');
  const adminPassword = Cypress.env('AM_PASSWORD');

  cy.findByLabelText(/User Name/i, { timeout: 30000 }).should('be.visible').type(adminUserName, { force: true });
  cy.findAllByLabelText(/Password/i, { timeout: 30000 }).first().should('be.visible').type(adminPassword, { force: true });
  cy.findByRole('button', { name: /Next/i, timeout: 30000 }).should('be.visible').click();

  // Skip 2FA on Cloud Tenants.
  if (Cypress.env('IS_FRAAS')) {
    cy.findByRole('button', { name: /Skip for now/i, timeout: 40000 }).should('be.visible');
    cy.findByRole('status').should('not.exist');
    // eslint-disable-next-line cypress/no-unnecessary-waiting
    cy.wait(100);
    cy.findByRole('button', { name: /Skip for now/i }).click();
  }
}

function fetchAccessToken(retries = 5, attempt = 0) {
  let retry = attempt;

  cy.wait('@getAccessToken', { timeout: 15000 }).then((interception) => {
    const { response } = interception || {};
    if (!response) {
      cy.log('ACCESS_TOKEN fetch skipped — no response captured (intercept may not have fired)');
      return;
    }
    const isFraas = Cypress.env('IS_FRAAS');
    const { id_token: idToken, scope } = response.body;
    const idTokenPayload = !isFraas && idToken ? JSON.parse(atob(idToken.split('.')[1])) : null;
    const isAdminToken = isFraas || idTokenPayload?.aud === 'idm-admin-ui';

    if (response.statusCode === 200 && scope && scope.includes('fr:idm:*') && isAdminToken) {
      // Use the access token from the admin login as the API access token for this test
      // Note that for code to use this access token it needs to be queued to execute
      // afterwards by Cypress with a then block or similar
      cy.log('ACCESS_TOKEN fetched successfully');
      Cypress.env('ACCESS_TOKEN', response.body);
    } else if (retry < retries) {
      retry += 1;
      cy.log(`Failed to fetch ACCESS_TOKEN (${response.statusCode}), retrying attempt ${retry}...`);
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(200);
      fetchAccessToken(retries, retry);
    } else {
      throw new Error(`Failed to fetch ACCESS_TOKEN after ${retries} attempts!`);
    }
  });
}

Cypress.Commands.add('clearAppAuthDatabase', () => {
  cy.window().then((win) => new Cypress.Promise((resolve) => {
    let resolved = false;
    const request = win.indexedDB.deleteDatabase('appAuth');
    const finish = (reason) => {
      if (!resolved) {
        resolved = true;
        if (reason === 'timeout') {
          Cypress.log({
            name: 'clearAppAuthDatabase',
            message: 'Fallback: IndexedDB deleteDatabase did not fire onsuccess/onerror/onblocked within 2s',
            consoleProps: () => ({ reason }),
          });
        }
        resolve();
      }
    };
    request.onsuccess = () => {
      Cypress.log({ name: 'clearAppAuthDatabase', message: 'Successfully deleted appAuth database' });
      finish('onsuccess');
    };
    request.onerror = (event) => {
      const errorMessage = event?.target?.error?.message || 'Unknown IndexedDB error';
      Cypress.log({ name: 'clearAppAuthDatabase', message: `Delete failed - ${errorMessage}` });
      finish('onerror');
    };
    request.onblocked = () => {
      Cypress.log({ name: 'clearAppAuthDatabase', message: 'Delete blocked (app may have database open)' });
      finish('onblocked');
    };
    setTimeout(() => finish('timeout'), 2000);
  }));
});

Cypress.Commands.add('clearSessionStorage', () => {
  cy.window().then((win) => {
    win.sessionStorage.clear();
  });
});

Cypress.Commands.add('logout', () => {
  cy.clearAppAuthDatabase();
  cy.clearCookies();
  cy.clearLocalStorage();
  cy.clearSessionStorage();
  Cypress.env('IDM_SESSION_COOKIE', null);
});

Cypress.Commands.add('loginAsAdmin', () => {
  const loginUrl = `${Cypress.config().baseUrl}/platform/`;

  // Clear cookies and local storage
  cy.logout();

  // Set up intercept
  cy.intercept('GET', '/openidm/info/uiconfig').as('uiconfig');
  cy.intercept('POST', '/am/oauth2/access_token').as('getAccessToken');

  // Visit Admin Login URL
  cy.visit(loginUrl);

  // Wait for the Login form to load
  cy.wait('@uiconfig', { timeout: 15000 });

  // Fill in Admin name and password and Login
  fillAndSendLoginForm();

  // Access token sometimes failes to fetch on first attempt causing unwanted failures
  fetchAccessToken();

  // Wait for Dashboard to load
  // only assert if test didn't fail (the assertion occasionally fail in after hooks)
  if (!Cypress.state('test').state || Cypress.state('test').state === 'passed') {
    cy.findAllByTestId('dashboard-welcome-title', { timeout: 30000 }).should('be.visible');
  }
});

/**
 * Helper function to validate admin session
 * @returns {void}
 */
function validateAdminSession() {
  // IDM intermittently 503s under load; a lone failure here invalidates the whole
  // cached session and forces a full re-login while IDM is still sick. Ride out
  // short blips before giving up (retry only on 5xx — 401/403 must invalidate).
  const probe = (attempt) => cy.request({
    method: 'POST',
    url: '/openidm/authentication?_action=login',
    failOnStatusCode: false,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-cache',
      'x-requested-with': 'XMLHttpRequest',
    },
  }).then((response) => {
    if (response.status === 200) return;
    if (response.status >= 500 && attempt < 5) {
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(5000);
      probe(attempt + 1);
      return;
    }
    throw new Error(`Session validation failed: ${response.status}`);
  });
  probe(0);
}

/**
 * Helper function to fetch OAuth token after session restore
 * Restores OAuth token state after cy.session() cache hit:
 *  - Clears IndexedDB to force fresh token fetch
 *  - Visits admin page and waits for token intercept
 *  - In Cloud (FRAAS), waits for release API call
 * @param {Object} options - Configuration options
 * @param {Object} options.visitOptions - Options passed to cy.visit()
 * @returns {void}
 */
function fetchOAuthTokenAfterSessionRestore(options = {}) {
  const { visitOptions = {} } = options;

  // Clear appAuth IndexedDB to force the app to fetch a fresh OAuth token
  cy.clearAppAuthDatabase();

  // Set up intercepts
  cy.intercept('POST', '/am/oauth2/access_token').as('getAccessToken');
  cy.intercept('GET', 'environment/release').as('getRelease');

  // Navigate to admin page
  const loginUrl = `${Cypress.config().baseUrl}/platform/`;
  cy.visit(loginUrl, visitOptions);

  // Fetch ACCESS_TOKEN after session restore (same as loginAsAdmin)
  // The app will call /am/oauth2/access_token during page load since IndexedDB was cleared
  // Use the same retry logic as loginAsAdmin for reliability
  fetchAccessToken();

  if (Cypress.env('IS_FRAAS')) {
    cy.wait('@getRelease', { timeout: 30000 });
  }

  // Wait for Dashboard to load (same as loginAsAdmin)
  // This ensures theme CSS is applied and page is fully rendered before tests proceed
  // only assert if test didn't fail (the assertion occasionally fail in after hooks)
  if (!Cypress.state('test').state || Cypress.state('test').state === 'passed') {
    cy.findAllByTestId('dashboard-welcome-title', { timeout: 30000 }).should('be.visible');
  }
}

/**
 * Cached login command for admin user using cy.session()
 * Exactly replicates loginAsAdmin() behavior with session caching:
 *  - Caches authenticated session across specs (first login ~8s, subsequent ~2s)
 *  - Waits for dashboard to load
 *  - In Cloud (FRAAS), waits for @getRelease
 *  - Tests can navigate immediately after command completes
 */
Cypress.Commands.add('loginAsAdminCached', () => {
  cy.session(
    ['admin', Cypress.env('IS_FRAAS')],
    () => {
      cy.loginAsAdmin(); // Reuse existing login logic
    },
    {
      validate: validateAdminSession,
      cacheAcrossSpecs: true,
    },
  );

  return fetchOAuthTokenAfterSessionRestore();
});

/**
 * Cached login command for Cucumber/BDD tests
 * Uses separate cache ID to prevent token expiration issues when tests
 * from different groups (Cypress vs Cucumber) reuse each other's sessions
 */
Cypress.Commands.add('loginAsAdminCachedForCucumber', () => {
  cy.session(
    ['admin-cucumber', Cypress.env('IS_FRAAS')],
    () => {
      cy.loginAsAdmin(); // Reuse existing login logic
    },
    {
      validate: validateAdminSession,
      cacheAcrossSpecs: true,
    },
  );

  return fetchOAuthTokenAfterSessionRestore({
    visitOptions: { failOnStatusCode: false, timeout: 10000 },
  });
});

/**
 * Logs into the IDM-mode admin UI (`platform-admin --mode idm`) via the IDMLogin
 * form. On success IDM sets a `session-jwt` cookie, which we stash for cy.request()
 * IDM calls to reuse (see buildHeaders in idm-tests/api/authenticationConfigApi.e2e).
 *
 * Works locally. On PITF the login and dashboard render succeed (credentials are
 * fine — the cluster uses the default openidm-admin password), but getCookies()
 * only returns load-balancer routing cookies ([route, route]) — session-jwt is not
 * visible. Most likely it is scoped to a parent or different domain in the PITF
 * multi-subdomain setup. Until that is resolved the authenticated suite skips on CI
 * via the LOCAL_IDM guard.
 *
 * @param {Object} [options]
 * @param {string} [options.appPrefix='/platform'] - URL prefix the admin UI is
 *   served under. `/platform` for the deployed `idm-admin-ui` image; pass `''`
 *   when running against `yarn dev:idm` locally (which serves at root).
 */
Cypress.Commands.add('loginAsIdmAdmin', ({ appPrefix = '/platform' } = {}) => {
  const { baseUrl } = Cypress.config();
  const username = Cypress.env('IDM_USERNAME');
  const password = Cypress.env('IDM_PASSWORD');

  cy.logout();
  cy.visit(`${baseUrl}${appPrefix}/#/login`);

  cy.findByLabelText(/Username/i, { timeout: 15000 }).should('be.visible').type(username, { force: true });
  // IDMLogin renders the password field twice (input + show-password toggle); take the first
  cy.findAllByLabelText(/Password/i).first().should('be.visible').type(password, { force: true });
  cy.findAllByRole('button', { name: /Sign In/i }).first().click();

  cy.findByRole('heading', { name: 'Identity Management', timeout: 15000 }).should('be.visible');

  // cy.request() has its own cookie jar separate from the browser's, so read the
  // session-jwt cookie via cy.getCookies() (CDP-backed, includes HttpOnly) and
  // stash it for buildHeaders() to forward as an explicit Cookie header.
  cy.getCookies({ log: false }).then((cookies) => {
    const sessionCookie = cookies.find((c) => c.name === 'session-jwt');
    if (!sessionCookie) {
      const cookieNames = cookies.map((c) => c.name).join(', ') || '(none)';
      throw new Error(`[loginAsIdmAdmin] session-jwt not found after UI login. Cookies: [${cookieNames}]`);
    }
    Cypress.env('IDM_SESSION_COOKIE', `session-jwt=${sessionCookie.value}`);
  });
});

Cypress.Commands.add(
  'loginAsEnduser',
  (
    userName,
    password = 'Rg_GRg9k&e',
    sucessLogin = true,
    loginUrl = Cypress.env('IS_FRAAS') ? `${Cypress.config().baseUrl}/am/XUI/?realm=/alpha&authIndexType=service&authIndexValue=Login#/` : `${Cypress.config().baseUrl}/am/XUI/?realm=/&authIndexType=service&authIndexValue=Login#/`,
    givenName = 'First',
    handleSecurityQuestions = false,
  ) => {
    // Clear cookies and local storage
    cy.logout();

    // Set up intercept
    cy.intercept('GET', '/openidm/ui/theme/**').as('getTheme');

    // Visit enduser URL
    cy.visit(loginUrl);

    // Wait for a Journey page to fully load
    cy.wait('@getTheme', { timeout: 10000 });

    // Fill in Enduser name and password
    cy.findByLabelText(/User Name/i, { timeout: 10000 }).should('be.visible').type(userName, { force: true });
    cy.findAllByLabelText(/Password/i).first().should('be.visible').type(password, { force: true });

    // Handle security questions if enabled
    if (handleSecurityQuestions) {
      // Select first security question from dropdown
      cy.findAllByRole('combobox', { name: 'Select a security question' }).first().click({ force: true });
      cy.get('.multiselect__content').first().find('.multiselect__element').first()
        .click();

      // Enter answer for the security question
      cy.findByLabelText("Answer for: What's your favorite color?").should('be.visible').type('Test Answer', { force: true });

      if (!Cypress.env('IS_FRAAS')) {
        // Enter the second security question
        cy.findAllByRole('combobox', { name: 'Select a security question' }).eq(1).click({ force: true });
        cy.get('.multiselect__content').eq(1).find('.multiselect__element').first()
          .click();

        // Enter answer for the second security question
        cy.findByLabelText('Answer for: Who was your first employer?').should('be.visible').type('Test Answer', { force: true });
      }
    }

    cy.findByRole('button', { name: /Next/i }).click();

    // Wait for the spinner div to disappear
    cy.findByRole('status', { timeout: 10000 }).should('not.exist');

    // Every third Login user is asked about preferences on the default Login
    // Journey. The screen renders only after the step's XHR lands and Vue
    // re-renders — later than the spinner clear — so a one-shot body check
    // races it, finds nothing, and the caller's next cy.visit aborts the
    // journey mid-flight (no session; the app's silent OAuth then bounces to
    // a fresh login form). Poll until the interstitial shows (then confirm
    // it) or the journey redirects out of the login app.
    const handlePreferencesInterstitial = (retries = 20) => {
      cy.url({ log: false }).then((url) => {
        if (!url.includes('/am/XUI')) return;
        cy.get('body', { log: false }).then(($body) => {
          if ($body.find('h1:contains("Please select your preferences")').length > 0) {
            // Confirm the preferences, then keep polling until the journey's
            // final authenticate roundtrip redirects out of the login app —
            // the caller's next cy.visit would otherwise abort it mid-flight
            cy.findByRole('button', { name: /Next/i }).click();
            if (retries > 0) {
              // eslint-disable-next-line cypress/no-unnecessary-waiting
              cy.wait(500, { log: false }).then(() => handlePreferencesInterstitial(retries - 1));
            }
          } else if (retries > 0) {
            // eslint-disable-next-line cypress/no-unnecessary-waiting
            cy.wait(500, { log: false }).then(() => handlePreferencesInterstitial(retries - 1));
          }
        });
      });
    };
    handlePreferencesInterstitial();

    if (sucessLogin) {
      // Lighthouse CI: Relaxed validation (any heading), Regular E2E: Strict validation (greeting text)
      const lighthouseEnv = Cypress.env('LIGHTHOUSE_ENABLED');
      const isLighthouseAudit = lighthouseEnv === 'true' || lighthouseEnv === true;

      if (!isLighthouseAudit) {
        cy.findAllByRole('heading', { timeout: 20000 }).contains(givenName).should('be.visible');
      } else {
        cy.findAllByRole('heading', { timeout: 20000 }).should('exist');
        cy.log('✓ Authenticated session established (on profile page)');
      }
    }
  },
);

Cypress.Commands.add('readFixtureFile', (fileName) => {
  const globalFile = `../../e2e/fixtures/${fileName}`;
  const projectFile = `e2e/fixtures/${fileName}`;
  return cy.task('readFileWithFallback', { globalFile, projectFile })
    .then((data) => {
      if (!data) throw new Error(`File not found in: ${globalFile} or ${projectFile}`);
      return data;
    });
});

/**
* navigateToPage command navigates to a page indicating the page name or the URL of the page based on the ADMIN_PAGES constants file
* @param {page} page This can be either the page name or the page URL
* @param {isUrl} isUrl Indicates if the value of the page param is an URL or the name of the page. By default it uses the page name.
*/
Cypress.Commands.add('navigateToPage', (page, isUrl = false) => {
  cy.visit(generatePageURL(page, isUrl));
});

Cypress.Commands.add('visitJourneyUrl', (journeyUrl) => {
  cy.intercept('GET', '/openidm/ui/theme/**').as('getTheme');
  cy.visit(journeyUrl);
  cy.wait('@getTheme', { timeout: 10000 });
});

/**
 * !!! BEWARE !!! Use this ONLY on fixtures that do not replace any base values, scripts, Journeys, etc
 * This function overrides EVERY imported Journey including ALL dependencies using the API parsing fixtures in the passed array
 * @param {Array} fixtureArray an array containing the name of test fixture files to parse and import all dependencies
 * @param {Boolean} login a boolean to tell if tests should authenticate (in case admin is not already logged in)
 */
Cypress.Commands.add('importTreesViaAPI', (fixtureArray) => {
  cy.loginAsAdminCachedForCucumber();
  importJourneysViaAPI(fixtureArray);
});

/**
 * !!! BEWARE !!! Use this ONLY on fixtures that do not replace any base values, scripts, Journeys, etc
 * This function deletes EVERY imported Journey including ALL dependencies using the API parsing fixtures in the passed array
 * @param {Array} fixtureArray an array containing the name of test fixture files to parse and remove all dependencies
 * @param {Boolean} login a boolean to tell if tests should authenticate (in case admin is not already logged in)
 */
Cypress.Commands.add('deleteTreesViaAPI', (fixtureArray) => {
  // Login as admin first
  cy.loginAsAdminCachedForCucumber();

  // Use API to delete all Journeys & required data
  deleteJourneysViaAPI(fixtureArray);
});

Cypress.Commands.add('reloadUI', () => {
  // Set up intercepts
  cy.intercept('GET', 'am/json/global-config/realms/?_queryFilter=true').as('getRealms');
  cy.intercept('GET', 'environment/release').as('getRelease');

  // Reload the UI
  cy.reload();

  // Wait for the Realms to be fetched
  cy.wait('@getRealms', { timeout: 10000 });

  if (Cypress.env('IS_FRAAS')) {
    // Wait for the Cloud to properly load
    cy.wait('@getRelease', { timeout: 10000 });
  } else {
    // For some reason ForgeOps fetches the Realms twice
    cy.wait('@getRealms', { timeout: 10000 });
  }
});

Cypress.Commands.add('openApplicationListPage', () => {
  const realm = Cypress.env('IS_FRAAS') ? 'alpha' : 'root';
  cy.visit(`${Cypress.config().baseUrl}/platform/?realm=${realm}#/applications`);
  cy.findByTestId('spinner-is-loading-application').should('not.exist');
  cy.findByRole('button', { name: 'Browse App Catalog', timeout: 10000 }).should('be.visible');
});

Cypress.Commands.add('openJobListPage', () => {
  const realm = Cypress.env('IS_FRAAS') ? 'alpha' : 'root';
  cy.visit(`${Cypress.config().baseUrl}/platform/?realm=${realm}#/jobs`);
  cy.findByTestId('spinner-is-loading-jobs').should('not.exist');
  cy.findByRole('button', { name: 'Schedule a Job', timeout: 10000 }).should('be.visible');
});

/**
 * Custom command to set the state of a toggleable element (checkbox or switch).
 * It checks the current state and only clicks if it doesn't match the desired state.
 *
 * @example
 * // Basic usage
 * cy.findByRole('checkbox', { name: 'My Check' }).setToggleState(true);
 *
 * // Usage with click options (like forcing)
 * cy.findByRole('switch', { name: 'My Switch' }).setToggleState(false, { force: true });
 */
Cypress.Commands.add(
  'setToggleState',
  { prevSubject: 'element' },
  (subject, desiredState, clickOptions = {}) => cy.wrap(subject).scrollIntoView().then(($toggle) => {
    const currentState = $toggle.attr('aria-checked') === 'true' || $toggle.is(':checked');
    if (currentState !== desiredState) {
      cy.wrap($toggle).click(clickOptions);
    }
  }),
);

/**
 * Custom command to verify the state of a toggleable element.
 * Compatible with both native checkboxes and ARIA switches.
 *
 * @example
 * cy.findByRole('checkbox', { name: 'Subscribe' }).verifyToggleState(true);
 */
Cypress.Commands.add(
  'verifyToggleState',
  { prevSubject: 'element' },
  (subject, expectedState) => {
    cy.wrap(subject).scrollIntoView().should(($el) => {
      // 1. Check for ARIA attribute (common in switches/custom UI components)
      const ariaChecked = $el.attr('aria-checked');
      // 2. Check for native property (standard checkboxes)
      const nativeChecked = $el.is(':checked');
      // logic: If aria-checked exists, priority is usually given to it for accessibility,
      // otherwise fallback to native checked property.
      const actualState = ariaChecked !== undefined
        ? ariaChecked === 'true'
        : nativeChecked;
      // Create a clear error message for the report
      const stateLabel = expectedState ? 'checked/on' : 'unchecked/off';
      expect(actualState).to.equal(expectedState, `Expected element to be ${stateLabel}`);
    });
  },
);

Cypress.Commands.add('getIframeBody', (iframeSelector) => cy.get(iframeSelector).its('0.contentDocument.body').should('not.be.empty').then(cy.wrap));

/**
 * Custom command to click a button within a dialog/modal by its name.
 * It searches for a dialog role and then finds the button with the specified name within that dialog.
 *
 * @param {string} buttonName - The name of the button to click (case-insensitive regex match).
 */
Cypress.Commands.add('clickButtonInDialog', (buttonName) => {
  cy.findByRole('dialog').findByRole('button', { name: new RegExp(buttonName, 'i') }).click();
});

/**
 * Registers a new user by navigating to a journey URL and filling in the registration form.
 *
 * @param {string} journeyUrl - The URL of the registration journey to visit.
 * @param {object} user - The user data to fill into the registration form.
 * @param {string} user.username - The username for the new account.
 * @param {string} user.firstName - The user's first name.
 * @param {string} user.lastName - The user's last name.
 * @param {string} user.emailAddress - The user's email address.
 * @param {string} user.password - The user's password.
 */
Cypress.Commands.add('registerViaJourney', (journeyUrl, user) => {
  cy.logout();

  cy.intercept('POST', '**/authenticate*').as('authenticateVisitingRegisterJourney');
  cy.visitJourneyUrl(journeyUrl);
  cy.wait('@authenticateVisitingRegisterJourney', { timeout: 10_000 });

  RegistrationJourneyPage.fill(user);
  RegistrationJourneyPage.submit();
});

/**
 * Clicks an option from the "More Actions" dropdown menu for a given table row or card.
 *
 * @param {string} item - The row/card identifier used to locate the target element.
 * @param {string} option - The menu item label to click (case-insensitive regex match).
 * @param {object} [options]
 * @param {function} [options.afterClick] - Optional callback for additional assertions after the click.
 *
 * @example
 * cy.clickMoreActionsOption('My Certificate', 'Delete');
 */
Cypress.Commands.add('clickMoreActionsOption', (item, option, { afterClick } = {}) => {
  cy.contains('tr, .card-header', item)
    .within(() => {
      cy.get('button[aria-label="More Actions"], .dropdown-toggle')
        .should('exist')
        .click();
    });

  cy.get('ul[role="menu"], .dropdown-menu')
    .filter(':visible')
    .should('be.visible')
    .within(() => {
      cy.contains('[role="menuitem"], .dropdown-item', new RegExp(option, 'i'))
        .click({ force: true });
    });

  if (afterClick) {
    afterClick();
  }
});

/**
 * Enables the UI Localization feature flag in the running app and navigates to
 * an in-app route via the router — WITHOUT a page reload.
 *
 * The /languages routes are gated on store.state.SharedStore.uiLocalizationEnabled
 * (see routes.platform.js beforeEnter). That flag comes from the
 * VUE_APP_ENABLE_UI_LOCALIZATION build-time env var, which is false on default
 * PR-pipeline tenants, so it has to be flipped at runtime.
 *
 * @param {string} routePath - In-app hash route, e.g. '/languages' or '/languages/fr'
 */
Cypress.Commands.add('enableUiLocalizationAndNavigate', (routePath) => {
  // cy.window().should() retries until window.app exists — required right
  // after cy.reload()/cy.visit(), where the fresh app has not mounted yet and
  // window.app (set at the end of main.js) is briefly missing.
  cy.window({ log: false }).should((win) => {
    expect(win.app, 'window.app is mounted').to.not.equal(undefined);
  }).then((win) => {
    win.app.config.globalProperties.$store.state.SharedStore.uiLocalizationEnabled = true;
    const pushResult = win.app.config.globalProperties.$router.push(routePath);
    // A guard redirect (e.g. NotFound) surfaces as a rejected/duplicated nav —
    // ignore it here; page-object assertions catch the wrong destination.
    Promise.resolve(pushResult).catch(() => { /* duplicated nav is fine */ });
  });
});

/**
 * Enables the governance feature in the running enduser app and navigates to
 * an in-app route via the router — WITHOUT a page reload. Same mechanics as
 * enableUiLocalizationAndNavigate: the flag is a build-time env var, so it is
 * flipped at runtime (route guards and page components read it at navigation/
 * render time). Tests using this must not navigate via the sidebar — its
 * governance groups only render when the flag was true at app boot — and must
 * stub the governance API endpoints the page reads: the igaApiUrl fallback
 * set here is deliberately absent from the app's boot-time resourceServers, so
 * an unstubbed governance call 404s against the app host (and may fail
 * audience-scoped token acquisition) rather than reaching a real IGA.
 *
 * @param {string} routePath - In-app hash route, e.g. '/my-accounts'
 */
Cypress.Commands.add('enableGovernanceAndNavigate', (routePath) => {
  cy.window({ log: false }).should((win) => {
    // Without the build's Cypress seam, window.app is the <div id=app> DOM node.
    const gp = win.app?.config?.globalProperties;
    expect(gp, 'window.app.config.globalProperties missing: served frontend lacks the Cypress seam. '
      + 'Run against a build that exposes it (proxy_run.sh or pui, or a tenant image that includes it).').to.not.equal(undefined);
  }).then((win) => {
    const { $store, $router } = win.app.config.globalProperties;
    $store.state.SharedStore.governanceEnabled = true;
    $store.state.SharedStore.igaApiUrl = $store.state.SharedStore.igaApiUrl || `https://${window.location.host}/iga`;
    const pushResult = $router.push(routePath);
    // A guard redirect surfaces as a rejected/duplicated nav — ignore it here.
    Promise.resolve(pushResult).catch(() => {});
  });
});
