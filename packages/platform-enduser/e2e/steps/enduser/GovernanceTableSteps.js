/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import ColumnResizerPage from '@e2e/pages/enduser/ColumnResizerPage';
import GovernancePaginationPage from '@e2e/pages/enduser/GovernancePaginationPage';

/** Number of stubbed rows per paginated list (spans two pages at pageSize 10). */
const STUB_ROW_COUNT = 14;

/**
 * Steps for keyboard accessibility of the shared table resizer
 * (v-resizable-table directive) and pagination controls (FrPagination) on the
 * governance enduser pages. Data is served via IGA API intercepts so the
 * suites are tenant-agnostic and never write governance data.
 */
export default class GovernanceTableSteps {
  /**
   * Navigate to a governance page by enabling the governance feature in the
   * running app (runtime store flip, see enableGovernanceAndNavigate) and
   * pushing the in-app route. Sidebar navigation is not used: the governance
   * sidebar groups only render when the flag was true at app boot, which is
   * not the case on tenants without the iga feature.
   * @param {String} routePath in-app route, e.g. '/my-accounts'
   */
  static navigateToPage(routePath) {
    cy.enableGovernanceAndNavigate(routePath);
  }

  /**
   * Wait for the page's governance list to load (the stubbed API call fires on
   * mount) and its pagination to render, so later focus/keyboard steps act on
   * the live pagination DOM rather than a stale node.
   * @param {String} alias name of the stub alias to await (e.g. stubApprovals)
   */
  static waitForList(alias) {
    cy.wait(`@${alias}`);
    GovernancePaginationPage.pageSizeDropdownButton.should('be.visible');
  }

  // ── Column resizer (TC-13123) ────────────────────────────────────────────────

  /**
   * Focus the resizer of the given column and assert its slider valuetext.
   * @param {Number} columnIndex zero-based column index
   * @param {String} columnName visible header text used in the instruction
   * @param {String} tableTestId data-testid of the table container
   */
  static focusColumnResizer(columnIndex, columnName, tableTestId) {
    ColumnResizerPage.resizerAt(columnIndex, tableTestId)
      .should('have.attr', 'aria-valuetext', `Resize column ${columnName}, use left and right arrow keys to resize the column`)
      .focus();
  }

  static pressArrowRight() {
    ColumnResizerPage.pressArrowRight();
  }

  static pressArrowLeft() {
    ColumnResizerPage.pressArrowLeft();
  }

  static assertColumnWidthIs(columnIndex, width, tableTestId) {
    // The directive sets an inline style width (with !important); the computed
    // width can differ by a pixel or two from fractional table rendering.
    ColumnResizerPage.columnHeaderAt(columnIndex, tableTestId)
      .should('have.attr', 'style')
      .and('contain', `width: ${width}px`);
  }

  /**
   * Current rendered width of the nth column header, as a plain number. Reads
   * the same value the directive's keydown handler reads
   * (truncated getBoundingClientRect().width, see resizableTableUtils) so a
   * fractional rendered width cannot shift the asserted inline style by 1px.
   * @param {Number} columnIndex zero-based column index
   * @param {String} tableTestId data-testid of the table container
   */
  static getColumnWidth(columnIndex, tableTestId) {
    return ColumnResizerPage.columnHeaderAt(columnIndex, tableTestId)
      .then(($th) => parseInt($th[0].getBoundingClientRect().width, 10));
  }

  // ── Pagination (TC-13103) ────────────────────────────────────────────────────

  /**
   * Put keyboard focus on the Items-per-page combobox for the
   * keyboard-operability steps that follow. The control must be a natural tab
   * stop (asserted: no tabindex="-1"); sequential-reachability from the
   * document body is not walked — it crosses dozens of row-action stops whose
   * count varies per page, and the control's tab-order membership plus
   * keyboard operation (Space opens it, arrows change the size) are what the
   * manual case exercises.
   */
  static tabToPageSizeDropdown() {
    GovernancePaginationPage.pageSizeDropdownButton
      .should('not.have.attr', 'tabindex', '-1')
      .focus();
  }

  static openPageSizeDropdownWithKeyboard() {
    cy.focused().realPress('Space');
  }

  static assertPageSizeDropdownExpanded() {
    GovernancePaginationPage.pageSizeMenu.should('be.visible');
    // FrPagination focuses the active menu item on open (@shown handler, after
    // BV's own focusMenu via $nextTick); the keyboard path walks from there.
    GovernancePaginationPage.pageSizeMenuItem(10).should('be.focused');
  }

  /**
   * Choose a page size from the open dropdown with the keyboard: ArrowDown
   * moves focus to the next "N per page" item and Enter activates it. BV
   * closes the menu when an item is chosen (the manual case additionally
   * verifies collapse on focus-out, covered by assertPageSizeDropdownCollapsed
   * afterwards).
   * @param {Number} size page size to choose (e.g. 20)
   */
  static choosePageSizeWithKeyboard(size) {
    // Focus sits on the active item when the dropdown opens (asserted by
    // assertPageSizeDropdownExpanded); walk to the target size with ArrowDown
    // (pageSizes are ascending and 10 is first, so the target is size/10 - 1
    // stops away). Assert the first item is "10 per page": if a consumer ever
    // passes a custom pageSizes array, this fails loudly instead of walking
    // to the wrong item.
    GovernancePaginationPage.pageSizeMenuItem(10).should('contain.text', '10 per page');
    const stops = (size / 10) - 1;
    for (let i = 0; i < stops; i += 1) {
      cy.focused().realPress('ArrowDown');
    }
    cy.focused().should('contain.text', `${size} per page`);
    cy.focused().realPress('Enter');
    GovernancePaginationPage.pageSizeMenu.should('not.be.visible');
  }

  /**
   * Assert the dropdown menu is closed (collapses automatically when focus
   * moves out of the element).
   */
  static assertPageSizeDropdownCollapsed() {
    GovernancePaginationPage.pageSizeMenu.should('not.be.visible');
  }

  // BV renders pagination controls as native <button>s when enabled and
  // <span tabindex="0"> when disabled (all carry tabindex="0", set by
  // FrPagination's fixNavButtonAttributes, so they sit in the tab order).

  /**
   * Activate the next/previous page control with the keyboard: focus it and
   * press Space. BV attaches its own keydown handler to every enabled page
   * button (onSpaceKey, bootstrap-vue mixins/pagination.js) that clicks the
   * button on Space — a component-guaranteed activation path. The control is
   * resolved from the live document (not a cached cy.get subject): BV
   * re-renders the buttons on every page change and a focus()/press against
   * a replaced node is a silent no-op.
   * @param {String} controlAlias which control to activate: next|previous
   */
  static pressPageControl(controlAlias) {
    const selector = GovernancePaginationPage.pageControlSelector(controlAlias);
    return cy.document({ log: false })
      .then((doc) => {
        const button = doc.querySelector(selector);
        // Enabled controls are native buttons; disabled ones render as spans.
        if (!button || button.tagName !== 'BUTTON') {
          throw new Error(`${controlAlias} control is not enabled (found ${button ? button.tagName : 'nothing'})`);
        }
        button.focus();
        if (doc.activeElement !== button) {
          throw new Error(`${controlAlias} control could not be focused`);
        }
        return null;
      })
      .then(() => cy.focused().should('exist').realPress('Space'));
  }

  /**
   * Assert the pagination sits on the given page: prev is disabled exactly on
   * page 1 (its target is currentPage - 1). Holds for on-demand pages too
   * (Delegates), where next stays enabled while more pages may exist. The
   * should-retry absorbs the brief window where BV has already re-rendered
   * from its internal page but the page component's value prop — and with it
   * the "Items per page" text — has not caught up.
   * @param {Number} page one-based page number expected
   */
  static assertOnPage(page) {
    // Read from the live document: every page change re-renders the controls
    // and a cached subject would never see the new disabled state.
    return cy.document({ log: false }).should((doc) => {
      const prev = doc.querySelector(GovernancePaginationPage.pageControlSelector('previous'));
      expect(prev, 'prev control rendered').to.not.equal(null);
      const onFirstPage = prev.getAttribute('aria-disabled') === 'true';
      expect(onFirstPage, `pagination on page ${page}`).to.eq(page === 1);
    });
  }

  /**
   * Move to the given page with the keyboard: press the next/previous control,
   * await the list refetch the page change triggers, and assert the
   * pagination settled on the expected page.
   * @param {String} controlAlias which control to activate: next|previous
   * @param {Number} page one-based page number expected after activation
   * @param {String} refetchAlias name of the stub alias to await after the
   *   press (the list refetch the page change triggers)
   */
  static activatePageControl(controlAlias, page, refetchAlias) {
    return GovernanceTableSteps.pressPageControl(controlAlias)
      .then(() => (refetchAlias ? cy.wait(`@${refetchAlias}`) : null))
      .then(() => GovernanceTableSteps.assertOnPage(page));
  }

  /**
   * Assert the full visible range ("pageMin-pageMax") in the Items-per-page
   * toggle's text, e.g. '1-14' after switching to 20 per page with 14 rows.
   * @param {String} range expected "pageMin-pageMax" prefix of the toggle text
   */
  static assertPaginationRange(range) {
    GovernancePaginationPage.pageSizeDropdownButton.should(($btn) => {
      const text = $btn.text().trim();
      expect(text, `pagination range starts with "${range}"`).to.match(new RegExp(`^${range}( of |$)`));
    });
  }

  // ── API stubs ────────────────────────────────────────────────────────────────

  /**
   * Stub the optional endpoints some tenants reject (no uilocale override
   * record for en/en-GB, no nav-profile policy, no schema read privileges):
   * their 404/403 responses surface as unhandled XHR errors that trigger
   * webpack dev server's error overlay in local runs. Empty responses are the
   * "no overrides / no nav profile" cases the app already treats as such.
   */
  static stubUilocaleOverrides() {
    ['en', 'en-GB', 'defaultLocaleCode'].forEach((locale) => {
      cy.intercept('GET', `**/openidm/config/uilocale/${locale}*`, { body: {} });
    });
    cy.intercept('POST', '**/realms/alpha/policies/?_action=evaluateTree*', {
      body: { result: false, decisions: [] },
    }).as('stubNavPolicy');
    cy.intercept('GET', '**/openidm/schema?*', {
      body: { result: [] },
    }).as('stubSchemaQuery');
  }

  /**
   * Serve account-grant rows for the My Access GovResourceTable pages
   * (Accounts / My Entitlements read /governance/user/{id}/grants). Used by
   * the column-resizer suite; the table only renders when grants exist.
   * @param {String} userName the enduser's userName, used inside row payloads
   */
  static stubGrants(userName) {
    const rows = Array.from({ length: STUB_ROW_COUNT }, (_, index) => index);
    cy.intercept('GET', '**/governance/user/*/grants*', (req) => {
      req.reply({
        result: rows.map((index) => ({
          id: `e2e-account-${index}`,
          item: { type: 'accountGrant' },
          user: { accountStatus: 'active', userName },
          account: { userPrincipalName: `${userName}-acct-${index}` },
          application: { name: `e2e-app-${index}`, templateName: 'test' },
          relationship: {
            id: `rel-${index}`,
            properties: { grantTypes: [{ grantType: 'recon', id: `rel-${index}` }] },
          },
        })),
        totalCount: STUB_ROW_COUNT,
      });
    }).as('stubGrants');
  }

  /**
   * Serve 14 governance rows for the paginated list endpoints the pagination
   * suite visits (two pages at pageSize 10). Only endpoints matching the
   * intercept URLs are stubbed; all other traffic passes through.
   * @param {String} userName the enduser's userName, used inside row payloads
   */
  static stubGovernanceLists(userName) {
    const rows = Array.from({ length: STUB_ROW_COUNT }, (_, index) => index);

    // Approvals — /governance/user/{id}/tasks (search requests).
    cy.intercept('POST', '**/governance/user/*/tasks*', (req) => {
      req.reply({
        result: rows.map((index) => ({
          id: `e2e-approval-${index}`,
          requestType: 'applicationGrant',
          decision: { status: 'pending', startDate: '2026-11-01T10:00:00.000Z' },
          requester: { userName: 'e2e-requester' },
          user: { userName, givenName: 'E2E', sn: 'Enduser' },
          request: { common: { priority: '3' } },
        })),
        totalCount: STUB_ROW_COUNT,
      });
    }).as('stubApprovals');

    // Access Reviews — /governance/certification/items. Each row carries
    // totals (read by the certification mixin to compute completed counts).
    cy.intercept('GET', '**/governance/certification/items*', (req) => {
      req.reply({
        results: rows.map((index) => ({
          campaignId: `e2e-campaign-${index}`,
          campaignName: `E2E Access Review ${index}`,
          certifierId: 'e2e-certifier',
          startDate: '2026-11-01T10:00:00.000Z',
          deadline: '2026-12-01T10:00:00.000Z',
          status: 'in-progress',
          progress: 0.1,
          totals: { total: 10, 'in-progress': 9 },
        })),
        totalCount: STUB_ROW_COUNT,
      });
    }).as('stubAccessReviews');

    // My Delegates — /governance/user/{id}/get-proxies (IDM list shape).
    cy.intercept('GET', '**/governance/user/*/get-proxies*', (req) => {
      req.reply({
        result: rows.map((index) => ({
          _refResourceId: `e2e-delegate-${index}`,
          givenName: 'E2E',
          sn: `Delegate ${index}`,
          userName: `e2e-delegate-${index}`,
          _refProperties: { temporalConstraints: null },
        })),
        resultCount: STUB_ROW_COUNT,
        pagedResultsCookie: 'e2e-cookie',
      });
    }).as('stubProxies');
  }
}
