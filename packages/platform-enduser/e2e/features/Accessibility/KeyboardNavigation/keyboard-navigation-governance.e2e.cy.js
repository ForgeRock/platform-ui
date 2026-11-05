/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { retryableBeforeEach } from '@e2e/util';
import apiSteps from '@e2e/steps/apiSteps';
import enduser from '../../../persona/enduserSteps';

describe('Enduser navigates to governance keyboard controls', { tags: ['@cloud'] }, () => {
  retryableBeforeEach(() => {
    // Create the enduser via API and stub every governance list the specs read
    // before the app issues its first page load — both specs share the stubs.
    cy.loginAsAdminCached()
      .then(() => enduser.governanceTables.stubUilocaleOverrides())
      .then(() => enduser.governanceTables.stubGrants('irrelevant-before-login'))
      .then(() => enduser.governanceTables.stubGovernanceLists('irrelevant-before-login'))
      .then(() => apiSteps.endUser.createEndUser())
      .then(() => {
        // Re-install row-carrying stubs now that the username is known.
        enduser.governanceTables.stubGrants(apiSteps.endUser.registeredUser.username);
        enduser.governanceTables.stubGovernanceLists(apiSteps.endUser.registeredUser.username);
      })
      .then(() => cy.logout())
      .then(() => apiSteps.endUser.loginAsEndUser());
  });

  afterEach(() => {
    apiSteps.endUser.logoutAndDeleteRegisteredUser();
  });

  it('[TC-13123] Enduser navigates to Column Resizer via keyboard', () => {
    // My Accounts renders 4 resizer sliders (Actions column is fr-no-resize).
    enduser.governanceTables.navigateToPage('/my-accounts');
    enduser.governanceTables.waitForList('stubGrants');
    enduser.governanceTables.focusColumnResizer(0, 'Name');

    enduser.governanceTables.getColumnWidth(0).then((initialWidth) => {
      enduser.governanceTables.focusColumnResizer(0, 'Name');
      enduser.governanceTables.pressArrowRight();
      enduser.governanceTables.assertColumnWidthIs(0, initialWidth + 10);

      enduser.governanceTables.getColumnWidth(0).then((afterRightWidth) => {
        enduser.governanceTables.focusColumnResizer(0, 'Name');
        enduser.governanceTables.pressArrowLeft();
        enduser.governanceTables.assertColumnWidthIs(0, afterRightWidth - 10);
      });
    });

    // My Entitlements behaves the same way.
    enduser.governanceTables.navigateToPage('/my-entitlements');
    enduser.governanceTables.waitForList('stubGrants');
    enduser.governanceTables.focusColumnResizer(1, 'Name');
    enduser.governanceTables.getColumnWidth(1).then((initialWidth) => {
      enduser.governanceTables.focusColumnResizer(1, 'Name');
      enduser.governanceTables.pressArrowRight();
      enduser.governanceTables.assertColumnWidthIs(1, initialWidth + 10);
    });
  });

  it('[TC-13103] Enduser navigates to pagination interactive controls via keyboard', () => {
    // Approvals — page-size combobox focus, Space opens, ArrowDown + Enter
    // choose. Sequential Tab reachability is not walked. See JSDoc on
    // `tabToPageSizeDropdown` for the rationale and current coverage note.
    enduser.governanceTables.navigateToPage('/approvals');
    enduser.governanceTables.waitForList('stubApprovals');
    enduser.governanceTables.tabToPageSizeDropdown();
    enduser.governanceTables.openPageSizeDropdownWithKeyboard();
    enduser.governanceTables.assertPageSizeDropdownExpanded();
    enduser.governanceTables.choosePageSizeWithKeyboard(20);
    enduser.governanceTables.assertPageSizeDropdownCollapsed();
    // 14 rows at 20 per page fit one page => range reads "1-14 of 14".
    enduser.governanceTables.assertPaginationRange('1-14');

    // Access Reviews — next↔prev cycle exercises both directions plus the
    // re-render staleness handling `pressPageControl` does via live-document
    // reads. First button is hidden by default (FrPagination.hideGoToFirstPageButton).
    enduser.governanceTables.navigateToPage('/access-reviews');
    enduser.governanceTables.waitForList('stubAccessReviews');
    enduser.governanceTables.activatePageControl('next', 2, 'stubAccessReviews');
    enduser.governanceTables.activatePageControl('previous', 1, 'stubAccessReviews');

    // My Directory -> Delegates — on-demand pagination variant
    // (pagedResultsCookie-driven next; no first-page button).
    enduser.governanceTables.navigateToPage('/my-delegates');
    enduser.governanceTables.waitForList('stubProxies');
    enduser.governanceTables.activatePageControl('next', 2, 'stubProxies');
    enduser.governanceTables.activatePageControl('previous', 1, 'stubProxies');
  });
});
