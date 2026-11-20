/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { ref } from 'vue';
import { getApiErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import { getRoleSimilarity } from '@forgerock/platform-shared/src/api/governance/RoleApi';
import i18n from '@/i18n';

/**
 * Shared save flow for roles: on a save/publish/create click, run the role
 * similarity check first and hold at a review step in RoleRequestProgressModal
 * before performing the actual save. Shared by the LCM role details view and
 * the Access Modeling role details views (Save/Publish/Draft Role, and the
 * population role mining Create Draft Role).
 *
 * The parent decides what a "save" means — an access request submitted while
 * the modal stays open (`submitAction`, the modal's 'request' mode), or a
 * direct API call performed after the modal closes (`saveAction`, the modal's
 * 'save' mode). The composable owns the shared machinery: similarity-check
 * execution, the modal state machine, the threshold slider, retry/cancel and
 * the "no entitlements to compare" skip.
 *
 * @param {Object} options
 * @param {Function} options.getEntitlementIds - Returns the IDs of the
 *   entitlements to compare at check time (called fresh on each check so
 *   re-checks and retries see the current form state).
 * @param {Function} options.getExcludeRoleId - Returns the role ID to exclude
 *   from results, or a falsy value. For updates this is the role being edited
 *   (so it can't match itself); for create-from-candidate flows the candidate.
 *   Called fresh on each check.
 * @param {Function} options.openModal - Shows the progress modal (e.g.
 *   `bvModal.value.show('role-request-progress-modal')`).
 * @param {Function} options.closeModal - Hides the progress modal (e.g.
 *   `bvModal.value.hide('role-request-progress-modal')`).
 * @param {Function} options.saveAction - Performs the direct save once the
 *   user confirms; runs after the modal has closed and handles its own
 *   error/success notifications. Receives the argument passed to
 *   `startSaveFlow`.
 * @param {Function} [options.submitAction] - For request flows: performs the
 *   submission while the modal is open; its return value is shown as the done
 *   step's note. Receives the argument passed to `startSaveFlow`.
 * @param {Function} [options.onSuccess] - Called after a successful submission
 *   in a request flow (e.g. to swap the progress modal for the success modal).
 * @param {Function} [options.onCancel] - Called when the modal is dismissed
 *   without saving.
 * @param {Object} [options.isSavingRef] - Existing busy ref to drive instead
 *   of the composable's own, when the view shares one `isSaving` ref across
 *   the save flow and its other loading states.
 * @returns {Object} Flow state and handlers to wire into the view and modal.
 */
export default function useRoleSimilaritySaveFlow({
  getEntitlementIds,
  getExcludeRoleId,
  openModal,
  closeModal,
  saveAction,
  submitAction,
  onSuccess,
  onCancel,
  isSavingRef,
}) {
  // The modal can be dismissed mid-check (Esc/backdrop/Cancel while nothing is
  // in flight); this stops the in-flight step's continuation from saving for a
  // canceled save
  let saveFlowActive = false;

  const isSaving = isSavingRef || ref(false);
  const similarRoles = ref([]);
  const isSimilarityChecking = ref(false);
  const isSubmittingRequest = ref(false);
  const canReviewSimilarRoles = ref(false);
  const progressOutcome = ref('');
  const pendingSaveAction = ref(null);
  // 'request' keeps the modal open through the submission step (submitAction);
  // 'save' closes it at confirm time and runs saveAction afterwards. Set per
  // save click, since one view can mix both (Access Modeling's Publish vs Save)
  const modalMode = ref('request');
  // Similarity threshold percentage for the check; 50 is the backend's default
  const DEFAULT_SIMILARITY_THRESHOLD = 50;
  const similarityThreshold = ref(DEFAULT_SIMILARITY_THRESHOLD);
  const progressSteps = ref({
    similarity: { state: 'pending', note: '' },
    submit: { state: 'pending', note: '' },
  });

  function resetProgressSteps() {
    progressSteps.value = {
      similarity: { state: 'pending', note: '' },
      submit: { state: 'pending', note: '' },
    };
  }

  /**
   * Whether the similarity check should run: the backend rejects the call with
   * "Entitlements must be provided for this endpoint." when the role has no
   * entitlements to compare, so a role without them skips the check entirely.
   */
  function roleHasEntitlementsToCompare() {
    return getEntitlementIds().length > 0;
  }

  /**
   * Run the similarity check step at the current threshold (50% on a fresh
   * save flow; adjustable via the modal's slider before a re-check). Both
   * create and update compare the working entitlement list, excluding the role
   * ID returned by getExcludeRoleId. The flow always holds at the review step
   * once the check completes, matches or not; the user confirms via Submit.
   */
  async function runSimilarityStep() {
    isSimilarityChecking.value = true;
    progressSteps.value.similarity = { state: 'active', note: '' };
    try {
      let similarRolesResult = [];
      if (roleHasEntitlementsToCompare()) {
        const payload = {
          entitlements: getEntitlementIds(),
          threshold: similarityThreshold.value,
          limit: 10,
        };
        const excludeRoleId = getExcludeRoleId();
        // Exclude the role being edited / the candidate a draft came from so
        // it can't match its own entitlements
        if (excludeRoleId) {
          payload.excludeRoleId = excludeRoleId;
        }
        similarRolesResult = (await getRoleSimilarity(payload)).data?.result || [];
      }
      if (!saveFlowActive) return;
      similarRoles.value = similarRolesResult;
      progressSteps.value.similarity = {
        state: 'done',
        note: similarRolesResult.length
          ? i18n.global.t('governance.administer.roles.requestProgress.noteSimilarFound', { count: similarRolesResult.length })
          : i18n.global.t('governance.administer.roles.requestProgress.noteNoSimilar'),
      };
      canReviewSimilarRoles.value = true;
    } catch (error) {
      if (!saveFlowActive) return;
      // If the backend still rejects the check because the role has no
      // entitlements to compare, treat the check as passed rather than failed.
      // Matches the backend message verbatim — a wording change flips this into
      // a check failure (pinned by the no-entitlements-error test in each view).
      if (getApiErrorMessage(error, '').includes('Entitlements must be provided')) {
        similarRoles.value = [];
        progressSteps.value.similarity = {
          state: 'done',
          note: i18n.global.t('governance.administer.roles.requestProgress.noteNoSimilar'),
        };
        canReviewSimilarRoles.value = true;
        return;
      }
      progressSteps.value.similarity = {
        state: 'error',
        note: i18n.global.t('governance.administer.roles.requestProgress.noteCheckFailed'),
      };
      progressOutcome.value = 'error';
    } finally {
      isSimilarityChecking.value = false;
    }
  }

  /**
   * The submission step for request flows: run submitAction and report its
   * outcome in the modal.
   */
  async function submitRoleRequest() {
    isSubmittingRequest.value = true;
    progressSteps.value.submit = { state: 'active', note: '' };
    try {
      const note = await submitAction(pendingSaveAction.value);
      if (!saveFlowActive) return;
      progressSteps.value.submit = { state: 'done', note: note || '' };
      progressOutcome.value = 'success';
      // Swap the progress modal for the parent's success modal (the @hidden
      // close event then resets the flow state, which is harmless after success)
      closeModal();
      if (onSuccess) onSuccess();
    } catch (error) {
      if (!saveFlowActive) return;
      progressSteps.value.submit = {
        state: 'error',
        note: i18n.global.t('governance.administer.roles.requestProgress.noteSubmitFailed'),
      };
      progressOutcome.value = 'error';
    } finally {
      isSubmittingRequest.value = false;
      isSaving.value = false;
    }
  }

  /**
   * The direct-save path: the modal closes first, then saveAction runs.
   */
  async function performDirectSave() {
    isSaving.value = true;
    try {
      await saveAction(pendingSaveAction.value);
    } finally {
      isSaving.value = false;
    }
  }

  /**
   * Handle a save/publish/create click: reset the flow, open the progress
   * modal and run the similarity check step.
   * @param {*} saveActionArg - Optional value passed through to saveAction /
   *   submitAction when the user confirms (e.g. which button was clicked).
   * @param {Object} [options]
   * @param {Boolean} [options.isRequestFlow] - Whether the save is submitted
   *   as an access request while the modal stays open. Defaults to a request
   *   flow; direct saves pass false.
   */
  async function startSaveFlow(saveActionArg, { isRequestFlow = true } = {}) {
    isSaving.value = true;
    saveFlowActive = true;
    modalMode.value = isRequestFlow ? 'request' : 'save';
    pendingSaveAction.value = saveActionArg;
    similarRoles.value = [];
    canReviewSimilarRoles.value = false;
    progressOutcome.value = '';
    similarityThreshold.value = DEFAULT_SIMILARITY_THRESHOLD;
    resetProgressSteps();
    openModal();
    await runSimilarityStep();
  }

  /**
   * Retry from the progress modal: re-run only the failed step, reusing
   * results from steps that already completed.
   */
  async function retryProgressStep() {
    progressOutcome.value = '';
    if (progressSteps.value.similarity.state === 'error') {
      await runSimilarityStep();
    } else if (progressSteps.value.submit.state === 'error') {
      await submitRoleRequest();
    }
  }

  /**
   * The user confirmed the review. Request flows submit while the modal stays
   * open; direct saves close the modal first, then save.
   */
  async function confirmSave() {
    if (modalMode.value === 'request') {
      await submitRoleRequest();
    } else {
      // End the flow before closing so the @hidden-triggered close event
      // can't cancel the save that is about to run
      saveFlowActive = false;
      closeModal();
      await performDirectSave();
    }
  }

  /**
   * Close the progress modal from Cancel/Done without saving, and reset the
   * flow so the header save buttons are re-enabled for another attempt.
   */
  function closeProgressModal() {
    // The confirm path ends the flow itself; a close event arriving after that
    // (the programmatic hide on success/direct-save) is not a cancellation
    if (!saveFlowActive) return;
    saveFlowActive = false;
    closeModal();
    isSaving.value = false;
    canReviewSimilarRoles.value = false;
    progressOutcome.value = '';
    resetProgressSteps();
    if (onCancel) onCancel();
  }

  return {
    similarRoles,
    isSimilarityChecking,
    isSubmittingRequest,
    isSaving,
    canReviewSimilarRoles,
    progressOutcome,
    similarityThreshold,
    progressSteps,
    modalMode,
    startSaveFlow,
    runSimilarityStep,
    retryProgressStep,
    confirmSave,
    closeProgressModal,
  };
}
