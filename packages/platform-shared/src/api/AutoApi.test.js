/**
 * Copyright (c) 2025-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import * as BaseApi from '@forgerock/platform-shared/src/api/BaseApi';
import {
  fetchDownload,
  runAnalyticsTemplate,
  getReportFieldOptions,
  importAnalyticsReport,
} from '@forgerock/platform-shared/src/api/AutoApi';
import appStore from '@forgerock/platform-shared/src/store';
import { getToken } from '@forgerock/platform-shared/src/utils/appAuthToken';

jest.mock('@forgerock/platform-shared/src/utils/appAuthToken', () => ({
  getToken: jest.fn(),
}));

const get = jest.fn();
BaseApi.generateAutoAccessReports = jest.fn(() => ({ get }));

jest.mock('@forgerock/platform-shared/src/store', () => {
  const store = {
    state: {
      realm: 'alpha',
    },
  };

  return {
    __esModule: true,
    setRealm(newRealm) {
      store.state.realm = newRealm;
    },
    default: store,
  };
});

describe('AutoApi', () => {
  let mockPost;

  beforeEach(() => {
    mockPost = jest.fn();
    BaseApi.generateAutoAccessReports.mockReturnValue({
      post: mockPost,
    });
  });

  it('runAnalyticsTemplate should call the API with correct parameters indicating the current realm', async () => {
    const template = 'test-template';
    const state = 'published';
    const payload = { key: 'value' };
    const mockResponse = {
      data: {
        jobId: '12345',
        status: 'success',
        statusMessage: 'Report generated successfully.',
      },
    };
    mockPost.mockResolvedValue(mockResponse);

    const result = await runAnalyticsTemplate(template, state, payload);

    expect(BaseApi.generateAutoAccessReports).toHaveBeenCalled();
    expect(mockPost).toHaveBeenCalledWith(
      `templates/${template}?_action=run&templateType=${state}`,
      {
        parameters: JSON.stringify(payload),
        context: [
          {
            type: 'global',
            data: [{
              key: 'realm',
              value: 'alpha',
            },
            ],
          },
        ],
      },
    );

    expect(result).toEqual(mockResponse.data);
  });

  it('getReportFieldOptions should call the API with correct parameters indicating the current realm and return the response', async () => {
    const payload = { field: 'value' };
    const versionedPayload = { version: 'v2' };

    const mockResponse = {
      data: {
        options: ['option1', 'option2'],
      },
    };

    mockPost.mockResolvedValue(mockResponse);

    const result = await getReportFieldOptions(payload);

    expect(BaseApi.generateAutoAccessReports).toHaveBeenCalled();
    expect(mockPost).toHaveBeenCalledWith(
      'fieldoptions',
      {
        query: JSON.stringify({ ...versionedPayload, ...payload }),
        context: [{
          type: 'global',
          data: [{
            key: 'realm',
            value: 'alpha',
          },
          ],
        },
        ],
      },
    );

    expect(result).toEqual(mockResponse);
  });

  it('imports analytics report using FormData with file payload', async () => {
    const testFile = new File(['{}'], 'test.json', { type: 'application/json' });
    const mockResponse = {
      data: {
        name: 'imported-report',
        displayName: 'Imported Report',
      },
    };

    mockPost.mockResolvedValue(mockResponse);

    const result = await importAnalyticsReport(testFile);

    expect(BaseApi.generateAutoAccessReports).toHaveBeenCalled();
    expect(mockPost).toHaveBeenCalledWith(
      'templates/import',
      expect.any(FormData),
    );

    // Verify FormData contains the file
    const formDataArg = mockPost.mock.calls[0][1];
    expect(formDataArg.get('file')).toBe(testFile);

    expect(result).toEqual(mockResponse);
  });

  it('uses appAuthToken for the authenticated native fetch download', async () => {
    getToken.mockResolvedValue('token-from-indexeddb');
    appStore.state.SharedStore = { autoAccessReportsUrl: 'https://reports.example.com' };
    const fetchResponse = { status: 200 };
    global.fetch = jest.fn().mockResolvedValue(fetchResponse);

    await expect(fetchDownload('run-1', { format: 'json' })).resolves.toBe(fetchResponse);

    expect(getToken).toHaveBeenCalledWith('https://reports.example.com');
    expect(global.fetch).toHaveBeenCalledWith('https://reports.example.com/runs/run-1?format=json', {
      method: 'POST',
      headers: {
        'Accept-API-Version': 'resource=1.0',
        Authorization: 'Bearer token-from-indexeddb',
      },
    });
  });

  it('does not start the native fetch download when missing-token handling rejects', async () => {
    const error = new Error('Authentication token not found');
    getToken.mockRejectedValueOnce(error);
    appStore.state.SharedStore = { autoAccessReportsUrl: 'https://reports.example.com' };
    global.fetch = jest.fn();

    await expect(fetchDownload('run-1', { format: 'json' })).rejects.toBe(error);

    expect(global.fetch).not.toHaveBeenCalled();
  });
});
