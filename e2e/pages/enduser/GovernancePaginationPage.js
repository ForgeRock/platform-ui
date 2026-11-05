/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

/**
 * Selectors for the shared FrPagination controls
 * (packages/platform-shared/src/components/Pagination/index.vue) as rendered
 * on the enduser governance pages. No assertions.
 */
export default class GovernancePaginationPage {
  static get pageSizeDropdownButton() {
    return cy.findByRole('button', { name: 'Items per page' });
  }

  static get pageSizeMenu() {
    return cy.get('.pagination-dropdown .dropdown-menu');
  }

  static pageSizeMenuItem(size) {
    return cy.get(`.pagination-dropdown [data-testid="page_size-${size}"]`);
  }

  /**
   * Selector for a pagination navigation control. Returned as a string so
   * consumers can resolve it against the live document after BV re-renders
   * (cached cy.get subjects go stale).
   * @param {String} controlAlias next|previous
   * @returns {String} CSS selector
   */
  static pageControlSelector(controlAlias) {
    return `.pagination-navigation .fr-pagination-${controlAlias === 'next' ? 'next' : 'prev'} .page-link`;
  }
}
