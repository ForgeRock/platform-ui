/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { retryableBeforeEach } from '@e2e/util';
import { JOURNEYS } from '@e2e/support/constants';
import apiSteps from '@e2e/steps/apiSteps';
import SocialLoginJourneyPage from '@e2e/pages/login/SocialLoginJourneyPage';
import enduser from '../../persona/enduserSteps';

const SOCIAL_IDP_TREES = [
  JOURNEYS.SOCIAL_IDP_TWO_PROVIDERS,
  JOURNEYS.SOCIAL_IDP_ONE_PROVIDER,
  JOURNEYS.SOCIAL_IDP_SELECT_IDP_CALLBACK,
];

describe('Social IDP login', { tags: ['@cloud', '@forgeops'] }, () => {
  before(() => {
    SOCIAL_IDP_TREES.forEach((journey) => apiSteps.journeys.importJourney(journey));
    cy.logout();
  });

  after(() => apiSteps.journeys.deleteImportedJourneys());

  it('[TC-12181] Should return to the login UI following a social IDP redirect from a tree with two IDP options without being directed back to the IDP', () => {
    // navigateToJourney (not visitSocialJourney) — the latter unconditionally waits
    // for the Google button, but this test selects Facebook.
    enduser.commonLogin.navigateToJourney('IAM-3089');

    SocialLoginJourneyPage.facebookButton.should('exist');
    SocialLoginJourneyPage.googleButton.should('exist');

    enduser.socialLogin.startSocialLoginWith('Facebook');
    cy.url().should('contain', 'facebook.com');

    enduser.commonLogin.navigateToJourney('Login');
    SocialLoginJourneyPage.usernameField.should('exist');
  });

  it('[TC-12182] Should return to the login UI following a social IDP redirect from a tree with one IDP option and no local auth', () => {
    // The single-IDP journey auto-redirects to Facebook as soon as the first
    // authenticate round-trip resolves, so asserting the journey URL would
    // race the redirect. Wait on the round-trip instead, then assert the outcome.
    enduser.socialLogin.interceptAuthenticate();
    enduser.commonLogin.navigateToJourney('IAM-3939');
    enduser.socialLogin.waitAuthenticateReturn();
    cy.url().should('contain', 'facebook.com');

    enduser.commonLogin.navigateToJourney('Login');
    SocialLoginJourneyPage.usernameField.should('exist');
  });

  it('[C4615] Redirects to a different journey from a social login journey and interrupts the social flow', () => {
    enduser.socialLogin.visitSocialJourney('IAM-12291', 'Google');

    enduser.socialLogin.startSocialLoginWith('Google');
    // Google's error page blocks top-level cy.url() reads, so verify via cy.origin.
    cy.origin('https://accounts.google.com', () => {
      cy.location('href').should('contain', 'google.com');
    });

    enduser.commonLogin.navigateToJourney('Login');
    SocialLoginJourneyPage.usernameField.should('exist');
  });

  describe('Back navigation from the social login screen', () => {
    retryableBeforeEach(() => {
      enduser.socialLogin.visitSocialJourney('IAM-12291', 'Google');
    });

    it('[TC-13682] Navigates back from the Facebook social login screen to the login UI', () => {
      // The login app persists interrupted-journey state (localStorage
      // treeResumeData + reentry cookie) and uses it to resume the Facebook
      // journey when the user comes back. This test's manual case expects a
      // fresh login UI instead, so scrub that state on the next page load.
      // Test-only reset of app persistence — the app behaviour itself is untouched.
      enduser.socialLogin.scrubResumptionState();

      enduser.socialLogin.startSocialLoginWith('Facebook');
      cy.url().should('contain', 'facebook.com');

      // Facebook's error page has its own redirect chain, so one Back can land back
      // on facebook.com; keep going back until the browser has left it.
      cy.url().then((url) => {
        const goBackUntilLeftFacebook = (attemptsLeft) => {
          if (!url.includes('facebook.com') || attemptsLeft <= 0) return;
          cy.go('back');
          cy.url().then((nextUrl) => {
            goBackUntilLeftFacebook(
              nextUrl.includes('facebook.com') ? attemptsLeft - 1 : 0,
            );
          });
        };
        goBackUntilLeftFacebook(5);
      });

      SocialLoginJourneyPage.googleButton.should('exist');
    });
  });

  if (/(^|\+)@nightly/.test(Cypress.env('grepTags') || '')) {
    describe('Google IDP back navigation (nightly)', () => {
      before(() => {
      // The Google provider is long-lived tenant config, set up once in the AM
      // admin UI. The fixture only ships the journey: this check refuses to run on a tenant where the
      // provider is missing or still holds placeholder credentials.
        const realm = Cypress.env('IS_FRAAS') ? 'alpha' : 'root';
        const realmPath = realm === 'alpha' ? 'realms/root/realms/alpha' : 'realms/root';
        const PROVIDER_URL = `/am/json/${realmPath}/realm-config/services/SocialIdentityProviders/oidcConfig/google`;
        cy.loginAsAdmin();
        cy.fixture('QA-Google_IDP_journey_Cloud.json').then((data) => cy.request({
          method: 'GET',
          url: PROVIDER_URL,
          headers: { 'Accept-API-Version': 'resource=2.0, protocol=1.0' },
          failOnStatusCode: false,
        }).then((providerResponse) => ({ data, providerResponse }))).then(({ data, providerResponse }) => {
          expect(providerResponse.status === 200
          && providerResponse.body.clientId !== 'CHANGE ME', `Google provider usable on tenant: GET ${PROVIDER_URL} -> status=${providerResponse.status} clientId=${providerResponse.body && providerResponse.body.clientId}. Configure it in the AM admin UI (${realm} realm) before running this test.`).to.eq(true);

          // Import the journey only
          const generatedPath = 'e2e/fixtures/QA-Google_IDP_journey_Cloud.prepared.json';
          cy.writeFile(generatedPath, data);
          cy.importTreesViaAPI(['QA-Google_IDP_journey_Cloud.prepared.json']);

          // poll until the journey is runnable and the Google provider shows real credentials
          const pollUntil = (requestOptions, isReady, description, attemptsLeft = 20) => cy
            .request(requestOptions).then((response) => {
              if (isReady(response)) return response;
              expect(attemptsLeft, `${description} (replication lag)`).to.be.above(0);
              // eslint-disable-next-line cypress/no-unnecessary-waiting
              cy.wait(3000);
              return pollUntil(requestOptions, isReady, description, attemptsLeft - 1);
            });
          pollUntil({
            method: 'POST',
            url: `/am/json/${realmPath}/authenticate?authIndexType=service&authIndexValue=${encodeURIComponent('QA - Google IDP journey')}`,
            headers: { 'Accept-API-Version': 'protocol=1.0, resource=2.1' },
            failOnStatusCode: false,
          }, (response) => response.status === 200, 'journey ready after import');
        });
        cy.logout();
      });

      after(() => {
        cy.deleteTreesViaAPI(['QA-Google_IDP_journey_Cloud.prepared.json']).then(() => {
          cy.task('deleteFileIfExists', 'e2e/fixtures/QA-Google_IDP_journey_Cloud.prepared.json');
        });
      });

      retryableBeforeEach(() => {
        enduser.socialLogin.interceptAuthenticate();
        enduser.socialLogin.visitGoogleJourney();
      });

      it('[C4580] Navigates back from the Google social login screen to the login UI', { tags: ['@cloud', '@nightly'] }, () => {
        cy.intercept('POST', '**/authenticate*').as('googleSelectionAuthenticate');
        SocialLoginJourneyPage.clickSocialButtonForProvider('google').click();
        cy.wait('@googleSelectionAuthenticate', { timeout: 20000 });

        // Register after consuming the selection response so this alias can only
        // match an authenticate request triggered by the subsequent Back navigation.
        cy.intercept('POST', '**/authenticate*').as('googleReturnAuthenticate');
        cy.origin('https://accounts.google.com', () => {
          cy.location('hostname').should('eq', 'accounts.google.com');
          cy.location('href').then((href) => cy.task('log', `GOOGLE ARRIVAL URL: ${href}`));
          // Keep the entire loop in this JavaScript execution context. Queuing another
          // Cypress command after Back is unsafe because it may already be on the tenant.
          cy.window().then({ timeout: 55000 }, (win) => new Cypress.Promise((resolve, reject) => {
            let traversalTimer;
            const finish = () => {
              clearTimeout(traversalTimer);
              resolve();
            };
            const fail = (message) => {
              clearTimeout(traversalTimer);
              reject(new Error(message));
            };
            const goBackUntilLeftGoogle = (attemptsLeft) => {
              let currentHref;
              try {
                currentHref = String(win.location.href);
              } catch (error) {
                finish();
                return;
              }

              if (!currentHref.includes('accounts.google.com')) {
                finish();
                return;
              }
              if (attemptsLeft <= 0) {
                fail('Browser Back did not leave Google after five traversals');
                return;
              }

              win.history.back();

              // Poll for the traversal rather than guessing redirect timing, with
              // an explicit deadline so a stalled history entry cannot hang forever.
              const deadline = Date.now() + 10000;
              const continueAfterTraversal = () => {
                let nextHref;
                try {
                  nextHref = String(win.location.href);
                } catch (error) {
                  finish();
                  return;
                }
                if (nextHref !== currentHref) {
                  goBackUntilLeftGoogle(attemptsLeft - 1);
                  return;
                }
                if (Date.now() >= deadline) {
                  fail('Browser Back did not change location within 10000ms');
                  return;
                }
                traversalTimer = setTimeout(continueAfterTraversal, 50);
              };
              continueAfterTraversal();
            };
            goBackUntilLeftGoogle(5);
          }));
        });
        cy.wait('@googleReturnAuthenticate', { timeout: 20000 });
        SocialLoginJourneyPage.findSocialButtonByText('Google').should('be.visible');
      });
    });
  }
});
