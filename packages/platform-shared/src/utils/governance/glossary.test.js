/**
 * Copyright (c) 2025-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { getGlossaryAttributes } from '@forgerock/platform-shared/src/api/governance/GlossaryApi';
import { getGlossarySchema } from './glossary';

jest.mock('@forgerock/platform-shared/src/api/governance/GlossaryApi');

describe('getGlossarySchema', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('requests resource glossary schema from IGA Commons', async () => {
    const mockAttributes = {
      data: {
        result: [{ name: 'confidenceScore', type: 'float' }],
        resultCount: 1,
        totalCount: 1,
      },
    };
    getGlossaryAttributes.mockResolvedValueOnce(mockAttributes);

    const result = await getGlossarySchema('resource');

    expect(getGlossaryAttributes).toHaveBeenCalledWith({
      objectType: '/iga/governance/resource',
      pageNumber: 0,
      pageSize: 100,
      sortBy: 'name',
      sortDir: 'asc',
    });
    expect(result).toEqual([{ name: 'confidenceScore', type: 'float' }]);
  });

  it('should fetch remaining glossary attributes if more than the first call', async () => {
    const mockFirstCall = {
      data: {
        result: [{ name: 'attribute1' }],
        resultCount: 1,
        totalCount: 2,
      },
    };
    const mockSecondCall = {
      data: {
        result: [{ name: 'attribute2' }],
      },
    };
    getGlossaryAttributes.mockResolvedValueOnce(mockFirstCall);
    getGlossaryAttributes.mockResolvedValueOnce(mockSecondCall);

    const result = await getGlossarySchema('role');

    expect(getGlossaryAttributes).toHaveBeenCalledWith({
      objectType: '/openidm/managed/role',
      pageNumber: 1,
      pageSize: 1,
      sortBy: 'name',
      sortDir: 'asc',
    });
    expect(result).toEqual([{ name: 'attribute1' }, { name: 'attribute2' }]);
  });

  it('should reject with an error if the API call fails', async () => {
    const mockError = new Error('API call failed');
    getGlossaryAttributes.mockRejectedValueOnce(mockError);

    await expect(getGlossarySchema('role')).rejects.toThrow('API call failed');
  });
});
