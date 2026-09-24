/**
 * Copyright 2021-2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

class DOMRect {
  constructor(x, y, width, height) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.top = y;
    this.left = x;
    this.right = x + width;
    this.bottom = y + height;
  }
}

window.DOMRect = DOMRect;

// jsdom implements Range but not its geometry methods; CodeMirror measures text through
// Range.getClientRects() when it renders. An empty rect list is a valid answer for layout code.
if (window.Range && typeof window.Range.prototype.getClientRects !== 'function') {
  window.Range.prototype.getClientRects = function getClientRects() { return []; };
  window.Range.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return new DOMRect(0, 0, 0, 0);
  };
}
