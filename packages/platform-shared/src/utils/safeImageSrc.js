/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

const SAFE_IMAGE_SRC_PATTERN = /^(https?:\/\/|data:image\/(?:png|jpe?g|gif|webp|svg\+xml);base64,)/i;

/**
 * Returns src only when it is an http(s) URL or a base64 data:image URI; otherwise fallback.
 * Profile images are user-controlled strings rendered into <img :src> — this stops
 * javascript:/vbscript:/malformed URIs and non-image data URIs from reaching a render site.
 */
// eslint-disable-next-line import/prefer-default-export
export function safeImageSrc(src, fallback = '') {
  if (typeof src !== 'string') return fallback;
  return SAFE_IMAGE_SRC_PATTERN.test(src.trim()) ? src : fallback;
}
