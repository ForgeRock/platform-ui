/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

/**
 * Selectors and raw interactions for the column resizer handles created by
 * the v-resizable-table directive
 * (packages/platform-shared/src/directives/ResizableTable/ResizableTable.js).
 * Each resizable <th> contains a span[role="slider"] with an
 * aria-valuetext instruction. No assertions.
 */
export default class ColumnResizerPage {
  /**
   * All resizer sliders in the table under the given testid (default the
   * GovResourceTable used by the My Access pages).
   * @param {String} tableTestId data-testid of the table container
   */
  static resizers(tableTestId = 'gov-resource-table') {
    return cy.get(`[data-testid="${tableTestId}"] thead th span[role="slider"]`);
  }

  /**
   * The resizer slider of the nth column (0-based) in the given table.
   * @param {Number} columnIndex zero-based column index
   * @param {String} tableTestId data-testid of the table container
   */
  static resizerAt(columnIndex, tableTestId = 'gov-resource-table') {
    return ColumnResizerPage.resizers(tableTestId).eq(columnIndex);
  }

  /**
   * The <th> element that owns the nth resizer (the resizer's parent).
   * @param {Number} columnIndex zero-based column index
   * @param {String} tableTestId data-testid of the table container
   */
  static columnHeaderAt(columnIndex, tableTestId = 'gov-resource-table') {
    return ColumnResizerPage.resizers(tableTestId).eq(columnIndex).parent('th');
  }

  static pressArrowRight() {
    return cy.realPress('ArrowRight');
  }

  static pressArrowLeft() {
    return cy.realPress('ArrowLeft');
  }
}
