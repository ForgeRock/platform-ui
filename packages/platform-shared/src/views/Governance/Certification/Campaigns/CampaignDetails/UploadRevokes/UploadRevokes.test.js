/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import * as CertificationApi from '@forgerock/platform-shared/src/api/governance/CertificationApi';
import { displayNotification } from '@forgerock/platform-shared/src/utils/notification';
import { runA11yTest } from '@forgerock/platform-shared/src/utils/testHelpers';
import i18n from '@/i18n';
import UploadRevokes from './index';
import RemediationImportHistory from './RemediationImportHistory';

jest.mock('@forgerock/platform-shared/src/api/governance/CertificationApi');
jest.mock('@forgerock/platform-shared/src/utils/notification', () => ({
  displayNotification: jest.fn(),
  getApiErrorMessage: (error, fallback) => error?.response?.data?.message || fallback,
  showErrorMessage: jest.fn(),
}));

const EXPORT_CSV = [
  '###Campaign Name: Q3 Access Review###',
  '###Campaign ID: campaign-1###',
  '###DO NOT MODIFY the data above this line###',
  'Task ID,Identity,Application,Account,Remediation Status,Completion Date,Remediation Comments,Evidence Reference',
  'task-1,jdoe,App A,acct-1,complete,2026-11-01,Removed via ticket,TICKET-42',
].join('\n');

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function createMockFile(content, name = 'remediation.csv') {
  const file = new File([content], name, { type: 'text/csv' });
  file.text = jest.fn().mockResolvedValue(content);
  return file;
}

function readFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

async function selectFile(wrapper, file) {
  const input = wrapper.find('input[type="file"]');
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
  await input.trigger('change');
  await flushPromises();
}

describe('UploadRevokes', () => {
  let wrapper;

  function setup() {
    wrapper = mount(UploadRevokes, {
      global: {
        plugins: [i18n],
        stubs: { FrRemediationImportHistory: true },
      },
      props: { campaignId: 'campaign-1' },
    });
    return wrapper;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    CertificationApi.getRemediationImportFiles.mockResolvedValue({
      data: {
        result: [], resultCount: 0, totalCount: 0, searchAfterKey: null,
      },
    });
    CertificationApi.uploadRemediationDecisions.mockResolvedValue({
      data: {
        total: 2, submitted: 2, failed: [], extractionId: 'extraction-1', fileMetadataId: 'file-1',
      },
    });
  });

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  describe('@a11y', () => {
    it('has no accessibility violations', async () => {
      setup();
      await flushPromises();
      await runA11yTest(wrapper);
    });
  });

  describe('@renders', () => {
    it('loads history once on mount with zero-based paging and newest first', async () => {
      setup();
      await flushPromises();

      expect(CertificationApi.getRemediationImportFiles).toHaveBeenCalledTimes(1);
      expect(CertificationApi.getRemediationImportFiles).toHaveBeenCalledWith('campaign-1', {
        pageNumber: 0, pageSize: 10, sortBy: 'uploadDate', sortDir: 'desc',
      });
    });

    it('disables upload until a valid CSV is selected and displays validation errors', async () => {
      setup();
      await flushPromises();
      expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(true);

      await selectFile(wrapper, createMockFile('anything', 'remediation.xlsx'));
      expect(wrapper.find('#remediation-file-error').text()).toContain('Unsupported file type');
      expect(CertificationApi.uploadRemediationDecisions).not.toHaveBeenCalled();

      await selectFile(wrapper, createMockFile(EXPORT_CSV));
      expect(wrapper.find('#remediation-file-error').exists()).toBe(false);
      expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(false);
    });
  });

  describe('@actions', () => {
    it('disables upload until the latest file validation finishes', async () => {
      setup();
      await flushPromises();
      const readFile = createDeferred();
      const file = createMockFile('invalid');
      file.text.mockReturnValue(readFile.promise);

      await selectFile(wrapper, file);
      expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(true);
      await wrapper.findComponent({ name: 'ButtonWithSpinner' }).trigger('click');
      await flushPromises();
      expect(CertificationApi.uploadRemediationDecisions).not.toHaveBeenCalled();

      readFile.resolve('Task ID,Identity\ntask-1,jdoe');
      await flushPromises();
      expect(wrapper.find('#remediation-file-error').text()).toContain('missing required columns');
      expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(true);
      expect(CertificationApi.uploadRemediationDecisions).not.toHaveBeenCalled();
    });

    it('ignores stale validation results after a rapid file change', async () => {
      setup();
      await flushPromises();
      const firstRead = createDeferred();
      const secondRead = createDeferred();
      const firstFile = createMockFile('invalid', 'first.csv');
      const secondFile = createMockFile(EXPORT_CSV, 'second.csv');
      firstFile.text.mockReturnValue(firstRead.promise);
      secondFile.text.mockReturnValue(secondRead.promise);

      await selectFile(wrapper, firstFile);
      await selectFile(wrapper, secondFile);
      secondRead.resolve(EXPORT_CSV);
      await flushPromises();
      expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(false);

      firstRead.resolve('Task ID,Identity\ntask-1,jdoe');
      await flushPromises();
      expect(wrapper.find('#remediation-file-error').exists()).toBe(false);
      expect(wrapper.findComponent({ name: 'ButtonWithSpinner' }).props('disabled')).toBe(false);
    });

    it('keeps the newest history page when responses resolve out of order', async () => {
      const requests = [];
      CertificationApi.getRemediationImportFiles.mockImplementation(() => {
        const request = createDeferred();
        requests.push(request);
        return request.promise;
      });
      setup();
      const history = wrapper.findComponent(RemediationImportHistory);
      history.vm.$emit('pageChange', 2);
      await wrapper.vm.$nextTick();
      expect(requests).toHaveLength(2);

      const latestItem = { id: 'new-page', name: 'new-page.csv' };
      requests[1].resolve({ data: { result: [latestItem], totalCount: 20 } });
      await flushPromises();
      expect(history.props('items')).toEqual([latestItem]);
      expect(history.props('currentPage')).toBe(2);

      requests[0].resolve({ data: { result: [{ id: 'old-page', name: 'old-page.csv' }], totalCount: 20 } });
      await flushPromises();
      expect(history.props('items')).toEqual([latestItem]);
      expect(history.props('currentPage')).toBe(2);
      expect(history.props('isLoading')).toBe(false);
    });

    it('reloads only when the history emits refresh, page change, or page size change', async () => {
      setup();
      await flushPromises();
      const history = wrapper.findComponent(RemediationImportHistory);

      history.vm.$emit('refresh');
      await flushPromises();
      expect(CertificationApi.getRemediationImportFiles).toHaveBeenCalledTimes(2);

      history.vm.$emit('pageChange', 2);
      await flushPromises();
      expect(CertificationApi.getRemediationImportFiles).toHaveBeenLastCalledWith('campaign-1', expect.objectContaining({ pageNumber: 1 }));

      history.vm.$emit('pageSizeChange', 25);
      await flushPromises();
      expect(CertificationApi.getRemediationImportFiles).toHaveBeenLastCalledWith('campaign-1', expect.objectContaining({ pageNumber: 0, pageSize: 25 }));
      expect(CertificationApi.getRemediationImportFiles).toHaveBeenCalledTimes(4);
    });

    it('posts the selected file, reports submitted rows, reloads page one, and refreshes the campaign', async () => {
      setup();
      await flushPromises();
      const file = createMockFile(EXPORT_CSV);
      await selectFile(wrapper, file);

      await wrapper.findComponent({ name: 'ButtonWithSpinner' }).trigger('click');
      await flushPromises();

      const [campaignId, uploadedFile] = CertificationApi.uploadRemediationDecisions.mock.calls[0];
      expect(campaignId).toBe('campaign-1');
      expect(uploadedFile.name).toBe(file.name);
      expect(await readFileText(uploadedFile)).toBe(EXPORT_CSV.split('\n').slice(3).join('\n'));
      expect(displayNotification).toHaveBeenCalledWith('success', i18n.global.t(
        'governance.certificationDetails.uploadRevocationDecisionsSubmitted',
        { submitted: 2, total: 2 },
      ));
      expect(CertificationApi.getRemediationImportFiles).toHaveBeenCalledTimes(2);
      expect(CertificationApi.getRemediationImportFiles).toHaveBeenLastCalledWith('campaign-1', expect.objectContaining({ pageNumber: 0 }));
      expect(wrapper.emitted('refreshCampaign')).toHaveLength(1);
    });

    it('shows the backend queue message without inventing row counts for asynchronous uploads', async () => {
      const message = 'Remediation upload queued for asynchronous validation and application; use extractionId and fileMetadataId to track the outcome.';
      CertificationApi.uploadRemediationDecisions.mockResolvedValue({
        data: {
          message,
          extractionId: 'extraction-1',
          fileMetadataId: 'file-1',
          metadataLinked: true,
        },
      });
      setup();
      await flushPromises();
      await selectFile(wrapper, createMockFile(EXPORT_CSV));
      await wrapper.findComponent({ name: 'ButtonWithSpinner' }).trigger('click');
      await flushPromises();

      expect(displayNotification).toHaveBeenCalledWith('success', message);
      expect(CertificationApi.getRemediationImportFiles).toHaveBeenCalledTimes(2);
    });

    it('retains the submitted contract when some rows fail acceptance', async () => {
      CertificationApi.uploadRemediationDecisions.mockResolvedValue({
        data: { total: 3, submitted: 2, failed: [{ taskId: 'task-3', reason: 'not signed off' }] },
      });
      setup();
      await flushPromises();
      await selectFile(wrapper, createMockFile(EXPORT_CSV));
      await wrapper.findComponent({ name: 'ButtonWithSpinner' }).trigger('click');
      await flushPromises();

      expect(displayNotification).toHaveBeenCalledWith('warning', i18n.global.t(
        'governance.certificationDetails.uploadRevocationDecisionsSubmittedWithFailures',
        { submitted: 2, total: 3, failed: 1 },
      ));
      expect(wrapper.emitted('refreshCampaign')).toHaveLength(1);
    });

    it('shows an upload error without refreshing history or the campaign', async () => {
      CertificationApi.uploadRemediationDecisions.mockRejectedValue({ response: { data: { message: 'Upload failed' } } });
      setup();
      await flushPromises();
      await selectFile(wrapper, createMockFile(EXPORT_CSV));
      await wrapper.findComponent({ name: 'ButtonWithSpinner' }).trigger('click');
      await flushPromises();

      expect(wrapper.find('#remediation-file-error').text()).toBe('Upload failed');
      expect(CertificationApi.getRemediationImportFiles).toHaveBeenCalledTimes(1);
      expect(wrapper.emitted('refreshCampaign')).toBeUndefined();
    });
  });
});
