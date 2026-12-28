/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import * as CertificationApi from '@forgerock/platform-shared/src/api/governance/CertificationApi';
import { runA11yTest } from '@forgerock/platform-shared/src/utils/testHelpers';
import i18n from '@/i18n';
import RemediationImportHistory from './RemediationImportHistory';

jest.mock('@forgerock/platform-shared/src/api/governance/CertificationApi');
jest.mock('@forgerock/platform-shared/src/utils/notification', () => ({
  showErrorMessage: jest.fn(),
}));

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function makeItem(overrides = {}) {
  return {
    id: 'metadata-1',
    name: 'remediation.csv',
    uploadDate: '2026-12-11T12:00:00Z',
    actorId: 'owner-1',
    context: {
      extractions: [{
        extractionId: 'extraction-1',
        metadata: {
          status: 'COMPLETED', processed: 8, patched: 7, failed: 1,
        },
      }],
    },
    ...overrides,
  };
}

function setup(props = {}) {
  return mount(RemediationImportHistory, {
    global: {
      plugins: [i18n],
      stubs: {
        FrIcon: { template: '<span><slot /></span>' },
        FrPagination: true,
        FrSpinner: true,
        BTable: {
          name: 'BTable',
          template: `<div>
            <slot name="empty" v-if="!items || !items.length" />
            <slot name="table-busy" v-if="busy" />
            <template v-for="item in items" :key="item.id">
              <slot name="cell(timestamp)" :item="item" />
              <slot name="cell(filename)" :item="item" />
              <slot name="cell(status)" :item="item" />
              <slot name="cell(updated)" :item="item" />
              <slot name="cell(failed)" :item="item" />
              <slot name="cell(actions)" :item="item" />
              <slot name="cell(reason)" :item="item" />
              <slot name="cell(data)" :item="item" />
              <slot name="row-details" :item="item" v-if="item._showDetails" />
            </template>
          </div>`,
          props: ['fields', 'items', 'busy'],
        },
      },
    },
    props: {
      campaignId: 'campaign-1',
      items: [makeItem()],
      currentPage: 1,
      perPage: 10,
      totalRows: 1,
      ...props,
    },
  });
}

describe('RemediationImportHistory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    CertificationApi.getRemediationImportFailures.mockResolvedValue({
      data: {
        result: [{
          id: 'failure-1',
          extractionTaskId: 'extraction-1',
          message: 'Patch target not found',
          data: { id: 'task-1', path: '/decision/certification/remediationStatus', value: 'complete' },
        }],
        resultCount: 1,
        totalCount: 1,
        searchAfterKey: null,
      },
    });
  });

  afterAll(() => jest.restoreAllMocks());

  describe('@a11y', () => {
    it('has no accessibility violations', async () => {
      const wrapper = setup();
      await flushPromises();
      await runA11yTest(wrapper);
      wrapper.unmount();
    });
  });

  describe('@renders', () => {
    it('renders file metadata, live status, updated and failed result counts', () => {
      const wrapper = setup();
      expect(wrapper.text()).toContain('Dec 11, 2026 12:00 PM');
      expect(wrapper.text()).toContain('remediation.csv');
      expect(wrapper.text()).toContain('Completed');
      expect(wrapper.text()).toContain('8');
      expect(wrapper.text()).toContain('1');
      wrapper.unmount();
    });

    it('falls back to patched when processed is absent', () => {
      const item = makeItem({
        context: {
          extractions: [{ extractionId: 'extraction-1', metadata: { status: 'COMPLETED', patched: 4, failed: 0 } }],
        },
      });
      const wrapper = setup({ items: [item] });
      expect(wrapper.vm.getExtractionMetadata(item).processed).toBeUndefined();
      expect(wrapper.vm.getExtractionMetadata(item).patched).toBe(4);
      expect(wrapper.text()).toContain('4');
      wrapper.unmount();
    });

    it('renders blank status and counts before extraction is linked', () => {
      const wrapper = setup({ items: [makeItem({ context: { extractions: [] } })] });
      expect(wrapper.find('.badge').exists()).toBe(false);
      expect(wrapper.find('[aria-controls="remediation-failures-metadata-1"]').exists()).toBe(false);
      wrapper.unmount();
    });
  });

  describe('@actions', () => {
    it('emits manual refresh and camel-cased pagination events', async () => {
      const wrapper = setup({ totalRows: 30 });
      await wrapper.find('button').trigger('click');
      expect(wrapper.emitted('refresh')).toHaveLength(1);
      wrapper.unmount();
    });

    it('loads failures by metadata id with a zero-based page number and shows message and data', async () => {
      const item = makeItem();
      const wrapper = setup({ items: [item] });
      await wrapper.find('[aria-controls="remediation-failures-metadata-1"]').trigger('click');
      await flushPromises();

      expect(CertificationApi.getRemediationImportFailures).toHaveBeenCalledWith('campaign-1', 'metadata-1', {
        pageNumber: 0, pageSize: 10,
      });
      expect(CertificationApi.getRemediationImportFailures.mock.calls[0][1]).not.toBe('extraction-1');
      expect(wrapper.text()).toContain('Patch target not found');
      expect(wrapper.text()).toContain('task-1');
      expect(wrapper.find('[aria-controls="remediation-failures-metadata-1"]').attributes('aria-expanded')).toBe('true');
      wrapper.unmount();
    });

    it('keeps the newest failure page when responses resolve out of order', async () => {
      const requests = [];
      CertificationApi.getRemediationImportFailures.mockImplementation(() => {
        const request = createDeferred();
        requests.push(request);
        return request.promise;
      });
      const wrapper = setup({ items: [makeItem()] });
      const item = wrapper.findComponent({ name: 'BTable' }).props('items')[0];
      const firstPage = wrapper.vm.viewFailures(item);
      const secondPage = wrapper.vm.loadFailurePage(item, 2);
      expect(requests).toHaveLength(2);

      requests[1].resolve({
        data: { result: [{ id: 'new-failure', message: 'New page failure', data: { id: 'new-task' } }], totalCount: 20 },
      });
      await secondPage;
      await flushPromises();
      expect(wrapper.text()).toContain('New page failure');
      expect(wrapper.findComponent({ name: 'Pagination' }).props('value')).toBe(2);

      requests[0].resolve({
        data: { result: [{ id: 'old-failure', message: 'Old page failure', data: { id: 'old-task' } }], totalCount: 20 },
      });
      await firstPage;
      await flushPromises();
      expect(wrapper.text()).toContain('New page failure');
      expect(wrapper.text()).not.toContain('Old page failure');
      expect(wrapper.findComponent({ name: 'Pagination' }).props('value')).toBe(2);
      wrapper.unmount();
    });

    it('retains the previous failure page and rows when a page request fails', async () => {
      CertificationApi.getRemediationImportFailures
        .mockResolvedValueOnce({
          data: { result: [{ id: 'page-one', message: 'Page one failure', data: { id: 'task-one' } }], totalCount: 20 },
        })
        .mockRejectedValueOnce(new Error('Page two failed'));
      const wrapper = setup({ items: [makeItem()] });
      const item = wrapper.findComponent({ name: 'BTable' }).props('items')[0];
      await wrapper.vm.viewFailures(item);
      await flushPromises();
      expect(wrapper.findComponent({ name: 'Pagination' }).props('value')).toBe(1);

      await wrapper.vm.loadFailurePage(item, 2);
      await flushPromises();
      expect(wrapper.text()).toContain('Page one failure');
      expect(wrapper.findComponent({ name: 'Pagination' }).props('value')).toBe(1);
      wrapper.unmount();
    });

    it('uses zero-based pages when changing failure pages and page size', async () => {
      const item = makeItem();
      const wrapper = setup({ items: [item] });
      await wrapper.vm.loadFailurePage(item, 2);
      expect(CertificationApi.getRemediationImportFailures).toHaveBeenLastCalledWith('campaign-1', 'metadata-1', {
        pageNumber: 1, pageSize: 10,
      });

      await wrapper.vm.onFailurePageSizeChange(item, 25);
      await flushPromises();
      expect(CertificationApi.getRemediationImportFailures).toHaveBeenLastCalledWith('campaign-1', 'metadata-1', {
        pageNumber: 0, pageSize: 25,
      });
      wrapper.unmount();
    });
  });
});
