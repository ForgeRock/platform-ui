/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { generateIdmApi } from './BaseApi';
import { getTranslationOverrideByLocale } from './UilocaleApi';

jest.mock('./BaseApi', () => ({
  generateIdmApi: jest.fn(),
}));

const ANONYMOUS_HEADERS = {
  headers: {
    'X-OpenIDM-NoSession': true,
    'X-OpenIDM-Username': 'anonymous',
    'X-OpenIDM-Password': 'anonymous',
  },
};

describe('UilocaleApi', () => {
  let get;

  beforeEach(() => {
    get = jest.fn().mockResolvedValue({ data: {} });
    generateIdmApi.mockReturnValue({ get });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('gets translation overrides for a locale with default shared package', () => {
    getTranslationOverrideByLocale('fr');

    expect(generateIdmApi).toHaveBeenCalledWith(null, false);
    expect(get).toHaveBeenCalledWith('/config/uilocale/fr?_fields=shared');
  });

  it('sends authenticated request by default', () => {
    getTranslationOverrideByLocale('fr', 'admin,shared');

    expect(generateIdmApi).toHaveBeenCalledWith(null, false);
    expect(get).toHaveBeenCalledWith('/config/uilocale/fr?_fields=admin,shared');
  });

  it('sends anonymous headers when useAnonymousHeaders is true', () => {
    getTranslationOverrideByLocale('fr', 'admin,shared', true);

    expect(generateIdmApi).toHaveBeenCalledWith(ANONYMOUS_HEADERS, false);
  });
});
