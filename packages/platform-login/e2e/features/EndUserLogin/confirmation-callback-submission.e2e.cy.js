/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { retryableBeforeEach } from '@e2e/util';
import apiSteps from '@e2e/steps/apiSteps';
import { JOURNEYS } from '@e2e/support/constants';
import enduser from '../../persona/enduserSteps';

describe('Confirmation callback submission', { tags: ['@cloud', '@forgeops'] }, () => {
  let testUser;

  before(() => {
    cy.loginAsAdminCached().then(() => {
      apiSteps.user.createEndUser().then((user) => { testUser = user; });
      apiSteps.journey.importJourney({ name: JOURNEYS.MESSAGE_NODE_ONLY_POSITIVE.name });
      apiSteps.journey.importJourney({ name: JOURNEYS.CUSTOMER_SCRIPTED_PASSWORD.name });
    });
  });

  retryableBeforeEach(() => {
    enduser.login.logout();
    enduser.confirmationCallbackSubmission.reset();
  });

  afterEach(() => {
    enduser.confirmationCallbackSubmission.releasePasswordDiscovery();
  });

  after(() => {
    cy.loginAsAdminCached().then(() => {
      apiSteps.user.deleteCreatedUsers();
      apiSteps.journey.deleteImportedJourneys();
    });
  });

  it('[TC-14234] Form submission via Enter follows the True outcome for a Message node with Only Positive Answer enabled', () => {
    enduser.confirmationCallbackSubmission.interceptMessageSubmission();
    enduser.commonLogin.navigateToJourney(JOURNEYS.MESSAGE_NODE_ONLY_POSITIVE.name);

    enduser.confirmationCallbackSubmission.assertOnlyPositiveAction();
    enduser.confirmationCallbackSubmission.submitUsernameWithEnter(testUser.username);

    enduser.confirmationCallbackSubmission.assertMessage('Positive Answer (Outcome - True)');
    enduser.confirmationCallbackSubmission.assertMessageSubmission();
  });

  it('[TC-14393] Pressing Enter while password policies load continues to Next without restarting', () => {
    enduser.confirmationCallbackSubmission.interceptPasswordRequests();
    enduser.commonLogin.navigateToJourney(JOURNEYS.CUSTOMER_SCRIPTED_PASSWORD.name);
    enduser.confirmationCallbackSubmission.submitUsernameWithNext(testUser.username);

    enduser.confirmationCallbackSubmission.fillPasswords(testUser.password);
    enduser.confirmationCallbackSubmission.installEnterObservation();
    enduser.confirmationCallbackSubmission.pressEnterDuringDiscovery();
    enduser.confirmationCallbackSubmission.releasePasswordDiscovery();

    enduser.confirmationCallbackSubmission.assertMessage('Next outcome');
    enduser.confirmationCallbackSubmission.assertSuccessfulPasswordSubmission();
  });
});
