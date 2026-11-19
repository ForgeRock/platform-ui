/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

export default class BrowserSteps {
  static refreshPage() {
    cy.reload();
  }

  /**
   * Reloads the SPA and waits for the shell's boot fetches to resolve, so
   * assertions afterwards see the post-reload app rather than racing the boot:
   * cy.reload() only waits for the load event, after which the Vue app still
   * fetches its config before rendering the route. Wraps the shared reloadUI
   * command (waits @getRealms always, @getRelease on cloud — ForgeOps fetches
   * realms twice, hence the second wait there).
   */
  static reloadUI() {
    cy.reloadUI();
  }

  static spyOnConsoleErrors() {
    cy.window().then((win) => {
      cy.spy(win.console, 'error').as('consoleError');
    });
  }

  static assertNoCspErrors() {
    cy.get('@consoleError').should((spy) => {
      const cspErrors = spy.getCalls()
        .map((call) => call.args[0])
        .filter((msg) => typeof msg === 'string' && (msg.includes('Content Security Policy') || msg.includes('CSP')));
      expect(cspErrors).to.have.length(0);
    });
  }
}
