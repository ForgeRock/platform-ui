/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

/**
 * Regression guards for the ValidatedCreatePasswordCallback policy panel.
 * AM does not relay realm password policies upfront on the default
 * Registration journey, so the component probes for them on mount
 * (2 extra authenticate POSTs). Readiness is signaled via
 * data-policy-ready="true", which customer theme scripts observe.
 * If AM relays policies upfront later, the expected mount total drops to 1.
 */

import { random } from 'lodash';
import { retryableBeforeEach } from '@e2e/util';

describe('Password Policy Readiness', { tags: ['@forgeops', '@cloud'] }, () => {
  const realm = Cypress.env('IS_FRAAS') ? 'alpha' : '/';
  const locationUrl = `${Cypress.config().baseUrl}/am/XUI/?realm=${realm}&authIndexType=service&authIndexValue=Registration#/`;

  retryableBeforeEach(() => {
    // Wildcard: the journey-start POST carries query params a bare path misses.
    cy.intercept('POST', '**/authenticate*').as('authenticate');
    cy.intercept('GET', '/openidm/ui/theme/**').as('getTheme');
    cy.visit(locationUrl);
    cy.wait('@getTheme', { timeout: 10000 });
    // Readiness implies all mount-time probe traffic has settled.
    cy.get('[data-policy-ready="true"]', { timeout: 20000 }).should('exist');
  });

  it('[TC-14226] Fallback discovery runs exactly two probe POSTs on mount (metadata-only node)', () => {
    // 1 journey-start POST + 2 discovery probes.
    cy.get('@authenticate.all').should('have.length', 3);
    cy.get('li:contains("Must be at least 8 characters long")').should('exist');
  });

  it('[TC-14227] Typing triggers exactly one validateOnly round-trip per distinct password and no page reload', () => {
    const userName = `testUser${random(Number.MAX_SAFE_INTEGER)}`;

    cy.findByLabelText('Username').clear().type(userName);
    cy.findByLabelText('First Name').clear().type('newTest');
    cy.findByLabelText('Last Name').clear().type('User1');
    cy.findByLabelText('Email Address').clear().type('newTestUser1@test.com');

    // Fill security questions (journey shape differs between ForgeOps and cloud).
    cy.findAllByRole('combobox').first().click();
    cy.findAllByText('What\'s your favorite color?').first().click();
    cy.findAllByLabelText('Answer for: What\'s your favorite color?').first().clear().type('orange');

    // Mount traffic settled; typing adds exactly one debounced round-trip.
    cy.get('@authenticate.all').should('have.length', 3);

    cy.findByLabelText('Password').type('2short');

    // Debounce plus round-trip take a moment; total must settle at 4 —
    // any other count means an unexpected extra request.
    cy.get('@authenticate.all', { timeout: 15000 }).should('have.length', 4);

    // A reload would reset the DOM and fail this assertion.
    cy.findByLabelText('Password').type('longenoughtopass!');
    cy.get('li:contains("Must be at least 8 characters long")', { timeout: 15000 })
      .should(($policy) => {
        // Checkmark mode uses an accessible marker instead of the legacy CSS class.
        const fulfilled = $policy.hasClass('fr-valid') || $policy.find('[data-testid="passed-policy"]').length > 0;
        expect(fulfilled, 'minimum length policy fulfilled').to.equal(true);
      });
    cy.get('@authenticate.all', { timeout: 15000 }).should('have.length', 5);
  });
});
