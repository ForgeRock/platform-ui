/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import ConfirmationCallbackJourneyPage from '@e2e/pages/login/ConfirmationCallbackJourneyPage';

const WINDOW_MARKER = 'confirmationCallbackSubmissionWindowMarker';

function getCallback(body, type) {
  return body?.callbacks?.find((callback) => callback.type === type);
}

function getInput(callback, suffix) {
  return callback?.input?.find(({ name }) => name.endsWith(suffix));
}

function getValueInput(callback) {
  return callback?.input?.find(({ name }) => /^IDToken\d+$/.test(name));
}

function trackResponse(state, req, { discovery = false, submission = false } = {}) {
  state.inFlight += 1;
  state.maxInFlight = Math.max(state.maxInFlight, state.inFlight);
  req.on('after:response', (res) => {
    state.inFlight -= 1;
    if (discovery) state.discoveryResponses += 1;
    if (submission) state.submissionStatuses.push(res.statusCode);
  });
}

export default class ConfirmationCallbackSubmissionSteps {
  static releaseDiscovery = null;

  static enterObservation = null;

  static messageSubmissions = [];

  static passwordRequests = null;

  static reset() {
    this.releaseDiscovery = null;
    this.enterObservation = null;
    this.messageSubmissions = [];
    this.passwordRequests = null;
  }

  static releasePasswordDiscovery() {
    cy.then(() => {
      if (this.releaseDiscovery) {
        this.releaseDiscovery();
        this.releaseDiscovery = null;
      }
    });
  }

  static interceptMessageSubmission() {
    cy.intercept('POST', '**/authenticate*', (req) => {
      const callback = getCallback(req.body, 'ConfirmationCallback');
      if (callback) this.messageSubmissions.push(getValueInput(callback)?.value);
      req.continue();
    }).as('messageAuthenticate');
  }

  static interceptPasswordRequests() {
    const state = {
      discoveryPasswords: [],
      discoveryResponses: 0,
      inFlight: 0,
      maxInFlight: 0,
      submissions: [],
      submissionStatuses: [],
    };
    this.passwordRequests = state;
    let release;
    const discoveryGate = new Cypress.Promise((resolve) => { release = resolve; });
    this.releaseDiscovery = release;

    cy.intercept('POST', '**/authenticate*', (req) => {
      const callback = getCallback(req.body, 'ValidatedCreatePasswordCallback');
      if (!callback) {
        req.continue();
        return;
      }

      const validateOnly = getInput(callback, 'validateOnly')?.value;
      if (!validateOnly) {
        state.submissions.push(req.body);
        trackResponse(state, req, { submission: true });
        req.continue();
        return;
      }

      const isDiscovery = state.discoveryPasswords.length < 2;
      if (isDiscovery) {
        state.discoveryPasswords.push(getValueInput(callback)?.value);
        trackResponse(state, req, { discovery: true });
        req.continue(() => discoveryGate);
        return;
      }

      trackResponse(state, req);
      req.continue();
    }).as('passwordAuthenticate');
  }

  static assertOnlyPositiveAction() {
    ConfirmationCallbackJourneyPage.actionButtons().should('have.length', 1);
    ConfirmationCallbackJourneyPage.actionButton('Yes').should('be.visible');
    ConfirmationCallbackJourneyPage.actionButton('No').should('not.exist');
    ConfirmationCallbackJourneyPage.actionButton('Next').should('not.exist');
  }

  static fillUsername(username) {
    const input = ConfirmationCallbackJourneyPage.usernameInput;
    input.should('be.visible');
    // One input event prevents page updates truncating long generated usernames.
    ConfirmationCallbackJourneyPage.insertText(input, username);
    input.should('have.value', username);
  }

  static submitUsernameWithEnter(username) {
    this.fillUsername(username);
    ConfirmationCallbackJourneyPage.pressEnter();
  }

  static submitUsernameWithNext(username) {
    this.fillUsername(username);
    ConfirmationCallbackJourneyPage.actionButton('Next').click();
  }

  static assertMessageSubmission() {
    cy.then(() => {
      expect(this.messageSubmissions).to.deep.equal([0]);
    });
  }

  static assertMessage(text) {
    ConfirmationCallbackJourneyPage.message(text).should('be.visible');
    ConfirmationCallbackJourneyPage.loginFailure().should('not.exist');
  }

  static fillPasswords(password) {
    // One-shot input mirrors paste without per-key rerenders while discovery is in flight.
    const insert = (input) => {
      input.should('be.visible');
      ConfirmationCallbackJourneyPage.insertText(input, password);
      input.should(($element) => {
        $element.each((_, element) => {
          expect(element.value === password, 'password value retained').to.equal(true);
        });
      });
    };
    insert(ConfirmationCallbackJourneyPage.passwordInput);
    insert(ConfirmationCallbackJourneyPage.confirmPasswordInput);
  }

  static installEnterObservation() {
    cy.document().then((doc) => {
      const state = this.passwordRequests;
      const listener = (event) => {
        if (event.key !== 'Enter') return;
        this.enterObservation = {
          activeElementLabel: doc.activeElement.labels?.[0]?.textContent.trim(),
          discoveryRequests: state.discoveryPasswords.length,
          discoveryResponses: state.discoveryResponses,
          isTrusted: event.isTrusted,
          policyReady: Boolean(doc.querySelector('[data-policy-ready="true"]')),
        };
        doc.removeEventListener('keydown', listener, true);
      };
      doc.addEventListener('keydown', listener, true);
    });
    cy.window().then((win) => { win[WINDOW_MARKER] = true; });
  }

  static pressEnterDuringDiscovery() {
    ConfirmationCallbackJourneyPage.policyReadyMarker.should('not.exist');
    cy.wrap(null).should(() => {
      expect(this.passwordRequests.discoveryPasswords).to.deep.equal(['']);
      expect(this.passwordRequests.discoveryResponses).to.equal(0);
    });
    ConfirmationCallbackJourneyPage.confirmPasswordInput.focus();
    ConfirmationCallbackJourneyPage.pressEnter();
    cy.then(() => {
      expect(this.enterObservation).to.deep.equal({
        activeElementLabel: 'Confirm Password',
        discoveryRequests: 1,
        discoveryResponses: 0,
        isTrusted: true,
        policyReady: false,
      });
      expect(this.passwordRequests.submissions).to.have.length(0);
    });
    cy.window().its(WINDOW_MARKER).should('equal', true);
  }

  static assertSuccessfulPasswordSubmission() {
    cy.then(() => {
      const state = this.passwordRequests;
      expect(state.discoveryPasswords).to.deep.equal(['', 'aaa']);
      expect(state.discoveryResponses).to.equal(2);
      expect(state.submissionStatuses).to.deep.equal([200]);
      expect(state.submissions).to.have.length(1);
      expect(state.maxInFlight).to.equal(1);

      const passwordCallback = getCallback(state.submissions[0], 'ValidatedCreatePasswordCallback');
      expect(getInput(passwordCallback, 'validateOnly')?.value).to.equal(false);
      const confirmation = getCallback(state.submissions[0], 'ConfirmationCallback');
      expect(getValueInput(confirmation)?.value).to.equal(1);
    });
    cy.window().its(WINDOW_MARKER).should('equal', true);
  }
}
