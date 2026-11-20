/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises } from '@vue/test-utils';
import * as RoleApi from '@forgerock/platform-shared/src/api/governance/RoleApi';
import useRoleSimilaritySaveFlow from './roleSimilaritySaveFlow';

jest.mock('@forgerock/platform-shared/src/api/governance/RoleApi');

/**
 * Mount the composable inside a component so its refs are reactive, and return
 * the flow plus a log array recording the order of callback invocations.
 */
function setup(overrides = {}) {
  const calls = [];
  const flow = useRoleSimilaritySaveFlow({
    getEntitlementIds: () => ['ent1', 'ent2'],
    getExcludeRoleId: () => 'role-1',
    openModal: () => calls.push('openModal'),
    closeModal: () => calls.push('closeModal'),
    saveAction: jest.fn(async () => { calls.push('saveAction'); }),
    submitAction: jest.fn(async () => {
      calls.push('submitAction');
      return 'Request req-1 created';
    }),
    onSuccess: () => calls.push('onSuccess'),
    onCancel: () => calls.push('onCancel'),
    ...overrides,
  });
  return { flow, calls };
}

describe('roleSimilaritySaveFlow', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('request flow (submitAction)', () => {
    it('opens the modal, runs the check and holds at the review without submitting', async () => {
      RoleApi.getRoleSimilarity.mockResolvedValueOnce({ data: { result: [{ id: 'similar1' }] } });
      const { flow, calls } = setup();
      await flow.startSaveFlow('publish');
      await flushPromises();

      expect(calls).toEqual(['openModal']);
      expect(RoleApi.getRoleSimilarity).toHaveBeenCalledWith({
        entitlements: ['ent1', 'ent2'],
        threshold: 50,
        limit: 10,
        excludeRoleId: 'role-1',
      });
      expect(flow.similarRoles.value).toHaveLength(1);
      expect(flow.canReviewSimilarRoles.value).toBe(true);
      expect(flow.modalMode.value).toBe('request');
      expect(flow.progressSteps.value.submit.state).toBe('pending');
    });

    it('submits only after confirm and swaps the modal for the success path', async () => {
      RoleApi.getRoleSimilarity.mockResolvedValueOnce({ data: { result: [] } });
      const { flow, calls } = setup();
      await flow.startSaveFlow('publish');
      await flushPromises();

      await flow.confirmSave();
      await flushPromises();

      expect(calls).toEqual(['openModal', 'submitAction', 'closeModal', 'onSuccess']);
      expect(flow.progressSteps.value.submit).toEqual(expect.objectContaining({ state: 'done', note: 'Request req-1 created' }));
      expect(flow.progressOutcome.value).toBe('success');
    });

    it('marks the submit step failed and offers retry when the submission rejects', async () => {
      RoleApi.getRoleSimilarity.mockResolvedValueOnce({ data: { result: [] } });
      const { flow } = setup({
        submitAction: jest.fn()
          .mockRejectedValueOnce(new Error('submit failed'))
          .mockResolvedValueOnce('Request req-2 created'),
      });
      await flow.startSaveFlow('publish');
      await flushPromises();
      await flow.confirmSave();
      await flushPromises();

      expect(flow.progressOutcome.value).toBe('error');
      expect(flow.progressSteps.value.submit.state).toBe('error');

      // Retry re-runs only the failed submission step, not the check
      RoleApi.getRoleSimilarity.mockClear();
      await flow.retryProgressStep();
      await flushPromises();
      expect(RoleApi.getRoleSimilarity).not.toHaveBeenCalled();
      expect(flow.progressSteps.value.submit.note).toBe('Request req-2 created');
      expect(flow.progressOutcome.value).toBe('success');
    });

    it('ignores a check resolving after the modal was canceled', async () => {
      let resolveCheck;
      RoleApi.getRoleSimilarity.mockImplementationOnce(() => new Promise((resolve) => { resolveCheck = resolve; }));
      const { flow, calls } = setup();
      const startPromise = flow.startSaveFlow('publish');
      flow.closeProgressModal();
      resolveCheck({ data: { result: [] } });
      await startPromise;
      await flushPromises();

      expect(calls).toEqual(['openModal', 'closeModal', 'onCancel']);
      expect(flow.canReviewSimilarRoles.value).toBe(false);
      expect(flow.isSaving.value).toBe(false);
    });
  });

  describe('direct save flow (saveAction)', () => {
    it('closes the modal before running saveAction on confirm', async () => {
      RoleApi.getRoleSimilarity.mockResolvedValueOnce({ data: { result: [] } });
      const { flow, calls } = setup({ saveAction: jest.fn(async () => { calls.push('saveAction'); }) });
      await flow.startSaveFlow('save', { isRequestFlow: false });
      await flushPromises();

      expect(flow.modalMode.value).toBe('save');
      await flow.confirmSave();
      await flushPromises();

      expect(calls).toEqual(['openModal', 'closeModal', 'saveAction']);
      expect(flow.isSaving.value).toBe(false);
    });

    it('ignores the @hidden-triggered close after a confirmed direct save', async () => {
      RoleApi.getRoleSimilarity.mockResolvedValueOnce({ data: { result: [] } });
      const { flow, calls } = setup({ saveAction: jest.fn(async () => { calls.push('saveAction'); }) });
      await flow.startSaveFlow('save', { isRequestFlow: false });
      await flushPromises();
      await flow.confirmSave();
      // The programmatic hide emits the modal's @hidden close event
      flow.closeProgressModal();
      await flushPromises();

      expect(calls).toEqual(['openModal', 'closeModal', 'saveAction']);
    });
  });

  describe('similarity check edge cases', () => {
    it('skips the check entirely when the role has no entitlements', async () => {
      const { flow } = setup({ getEntitlementIds: () => [] });
      await flow.startSaveFlow('publish');
      await flushPromises();

      expect(RoleApi.getRoleSimilarity).not.toHaveBeenCalled();
      expect(flow.canReviewSimilarRoles.value).toBe(true);
      expect(flow.progressSteps.value.similarity.note).toContain('No similar roles detected');
    });

    it('treats the no-entitlements backend error as a passed check', async () => {
      const error = new Error('Entitlements must be provided for this endpoint.');
      error.response = { data: { message: 'Entitlements must be provided for this endpoint.' } };
      RoleApi.getRoleSimilarity.mockRejectedValueOnce(error);
      const { flow } = setup();
      await flow.startSaveFlow('publish');
      await flushPromises();

      expect(flow.progressSteps.value.similarity.state).toBe('done');
      expect(flow.canReviewSimilarRoles.value).toBe(true);
    });

    it('marks the check failed for any other error', async () => {
      RoleApi.getRoleSimilarity.mockRejectedValueOnce(new Error('network down'));
      const { flow } = setup();
      await flow.startSaveFlow('publish');
      await flushPromises();

      expect(flow.progressSteps.value.similarity.state).toBe('error');
      expect(flow.progressOutcome.value).toBe('error');
      expect(flow.canReviewSimilarRoles.value).toBe(false);
    });

    it('re-runs the check at the adjusted threshold on recheck', async () => {
      RoleApi.getRoleSimilarity.mockResolvedValue({ data: { result: [] } });
      const { flow } = setup();
      await flow.startSaveFlow('publish');
      await flushPromises();

      flow.similarityThreshold.value = 75;
      await flow.runSimilarityStep();
      await flushPromises();

      expect(RoleApi.getRoleSimilarity).toHaveBeenLastCalledWith(expect.objectContaining({ threshold: 75 }));
    });
  });

  it('drives a provided isSavingRef instead of creating its own', async () => {
    const external = { value: false };
    const { flow } = setup({ isSavingRef: external });
    await flow.startSaveFlow('publish');
    expect(external.value).toBe(true);
    flow.closeProgressModal();
    expect(external.value).toBe(false);
  });
});
