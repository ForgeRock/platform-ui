/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { safeImageSrc } from './safeImageSrc';

/* eslint-disable no-script-url */
// The suite asserts javascript:/vbscript: URIs are rejected.

const FALLBACK = 'fallback.png';

describe('safeImageSrc', () => {
  it.each([
    'https://example.com/avatar.png',
    'http://example.com/avatar.png',
    'HTTPS://example.com/avatar.png',
    'data:image/png;base64,iVBORw0KGgo=',
    'data:image/jpeg;base64,/9j/4AAQ',
    'data:image/jpg;base64,/9j/4AAQ',
    'data:image/gif;base64,R0lGOD',
    'data:image/webp;base64,UklGR',
    'data:image/svg+xml;base64,PHN2Zz4=',
  ])('allows %s', (src) => {
    expect(safeImageSrc(src, FALLBACK)).toBe(src);
  });

  it.each([
    'javascript:alert(1)',
    'jAvAsCrIpT:alert(1)',
    'vbscript:msgbox',
    'data:text/html;base64,PGI+',
    'data:image/svg+xml,<svg onload=alert(1)>',
    'file:///etc/passwd',
    'ftp://example.com/a.png',
    '//example.com/avatar.png',
  ])('replaces %s with the fallback', (src) => {
    expect(safeImageSrc(src, FALLBACK)).toBe(FALLBACK);
  });

  it.each([
    undefined,
    null,
    '',
    '   ',
    42,
    {},
  ])('replaces %p with the fallback', (src) => {
    expect(safeImageSrc(src, FALLBACK)).toBe(FALLBACK);
  });

  it('defaults the fallback to an empty string', () => {
    expect(safeImageSrc('javascript:alert(1)')).toBe('');
  });
});
