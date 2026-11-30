/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

/**
 * POM for a login journey that renders social IDP choice buttons
 * (SelectIdPCallback). Buttons are rendered as plain buttons labelled
 * "Sign in with {buttonDisplayName}" via the `login.social.signInWith`
 * locale key, so they are located by accessible role/name.
 * Selectors and raw actions only — no assertions live here.
 */
export default class SocialLoginJourneyPage {
  /**
   * Social IDP button by provider display name, e.g. 'Google' or 'Facebook'
   * resolves to the "Sign in with Google" button.
   * SelectIdPCallback renders the provider buttons only once the first
   * authenticate round-trip resolves
   * @param {String} providerName display name shown on the button
   * @param {number} timeout ms to wait for the button to render
   * @returns {Cypress.Chainable} the social sign-in button
   */
  static socialButton(providerName, timeout = 20000) {
    return cy.findByRole('button', { name: new RegExp(`Sign in with ${providerName}`), timeout });
  }

  static get googleButton() {
    return this.socialButton('Google', 40000);
  }

  /**
   * Any rendered "Sign in with {provider}" button, for journeys whose buttons
   * are not in the accessibility tree so findByRole never matches them.
   * @param {String} providerName display name shown on the button
   * @returns {Cypress.Chainable} visible buttons containing the label text
   */
  static findSocialButtonByText(providerName) {
    return cy.contains('button', new RegExp(`Sign in with ${providerName}`), { timeout: 40000 });
  }

  /**
   * Clicks the button for a specific provider record (e.g. google) when a
   * journey shows several same named buttons.
   * @param {String} providerKey provider record id, e.g. 'google'
   * @returns {Cypress.Chainable} the matching button element
   */
  static clickSocialButtonForProvider(providerKey) {
    return cy.wait('@authenticate', { timeout: 20000 }).then((interception) => {
      const step = interception.response.body;
      const selectCb = (step.callbacks || []).find((c) => c.type === 'SelectIdPCallback');
      const providers = (selectCb && selectCb.output.find((o) => o.name === 'providers').value) || [];
      expect(providers, 'SelectIdPCallback providers list').to.be.an('array').that.is.not.empty; // eslint-disable-line no-unused-expressions
      const visible = providers.filter((p) => p.uiConfig);
      const visibleIndex = visible.findIndex((p) => p.provider === providerKey);
      expect(visibleIndex, `provider "${providerKey}" present in SelectIdPCallback`).to.be.at.least(0);
      // Buttons render in providers order with the fr-btn-social class
      return cy.get('button.fr-btn-social', { timeout: 40000 }).eq(visibleIndex);
    });
  }

  static get facebookButton() {
    return this.socialButton('Facebook');
  }

  /**
   * Username input on a rendered login journey page.
   * @returns {Cypress.Chainable} the username field
   */
  static get usernameField() {
    return cy.findByLabelText('User Name', { timeout: 20000 });
  }
}
