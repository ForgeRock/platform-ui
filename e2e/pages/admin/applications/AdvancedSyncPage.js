/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

/**
 * Page object for the Advanced Sync surface: the Advanced Sync tab of an
 * application's object-type editor (sync data list) and the Advanced Sync Editor
 * the created sync data opens (7 tabs: Mapping / Correlation Query / Reconcile /
 * Schedules / Situation Rules / Event Hooks / Advanced).
 *
 * The object-type editor's left nav renders FrNavigation (`.fr-simple-nav`): groups
 * are BButtons (no implicit role) and items are bare anchors — hence text queries.
 */
export default class AdvancedSyncPage {
  // ── Advanced Sync tab (sync data list) ───────────────────────────────────────

  static get emptyStateTitle() {
    // objectTypeEditor.advancedSync.noSyncData.appTitle
    return cy.findByRole('heading', { name: 'No synchronized applications yet', timeout: 15000 });
  }

  static get syncDataButton() {
    // objectTypeEditor.advancedSync.addSyncData
    return cy.findByRole('button', { name: 'Sync Data', timeout: 15000 });
  }

  static syncDataRow(sourceAppName, targetObjectType = 'user') {
    // The row shows a MappingNameCard per side: <appName> over <object type>.
    // The subtitle is LOWERCASED by the composable (advancedSyncComposable:
    // subtitle = name.toLowerCase()), so the default matches the rendered text.
    return AdvancedSyncPage.syncDataTable.contains('tr', sourceAppName).contains('tr', targetObjectType);
  }

  static get syncDataTable() {
    return cy.findByRole('table', { timeout: 15000 });
  }

  // ── Object-type editor side navigation (shown after connect at .../Provisioning/User/Details) ──
  // MenuItem renders nav groups as BButtons with role=null (isNav), and sub-items as
  // bare anchors without href (no implicit link role) — hence text queries.

  static get objectTypeMappingNavItem() {
    return cy.get('.fr-simple-nav').contains('a, button', 'Mapping', { timeout: 15000 });
  }

  // The object-type editor's Mapping tab renders a populated map-table (the AIC
  // connector bootstraps default property mappings); MappingTable's BTable carries
  // the testid AND Mapping.vue passes it through to the wrapper, so scope to the
  // BTable inside the wrapper
  static get objectTypeMappingTable() {
    return cy.get('.fr-mapping-table table[data-testid="map-table"]', { timeout: 15000 });
  }

  // ── Advanced Sync Editor (SyncDataEditor FormWizard) ─────────────────────────

  // No page heading exists ('Advanced Sync Editor' is only document.title) —
  // assert the wizard root + tabs instead.

  static editorTab(tabTitle) {
    // The BTab's data-testid lands on the tab PANE (display:none when inactive) —
    // the nav item carries only the title text, so match it there
    return AdvancedSyncPage.editorRoot
      .find('.nav .nav-item', { timeout: 15000 })
      .contains(tabTitle);
  }

  static get editorRoot() {
    return cy.get('.wizard-tabs', { timeout: 15000 });
  }

  // ── Mapping tab ──────────────────────────────────────────────────────────────

  static get mappingHeading() {
    // Tab subtitle renders the tab title as an h4
    return cy.findByRole('heading', { name: 'Mapping', timeout: 15000 });
  }

  static get addPropertyButton() {
    // mapping.addProperty
    return cy.findByRole('button', { name: 'Add a property', timeout: 15000 });
  }

  static get showPreviewButton() {
    // common.preview — rendered only when the mapping's source is managed
    return cy.findByTestId('btn-show-preview', { timeout: 15000 });
  }

  static get previewModalTitle() {
    // mapping.previewMapping
    return cy.findByRole('heading', { name: 'Preview Mapping', timeout: 15000 });
  }

  static get previewNoData() {
    return cy.findByTestId('preview-no-data');
  }

  static get previewModalDoneButton() {
    // MappingPreviewModal is ok-only with common.done
    return cy.findByRole('button', { name: 'Done', timeout: 15000 });
  }

  // ── Property mapping wizard (#propertyMappingModal) ──────────────────────────
  // The wizard's locators live in the dedicated PropertyMappingModal POM — this
  // section previously duplicated them all and nothing consumed the copies.

  // ── Reconcile tab ────────────────────────────────────────────────────────────

  static get reconcileNowButton() {
    // reconciliation.reconNow
    return cy.findByRole('button', { name: 'Reconcile Now', timeout: 15000 });
  }

  static get lastReconciliationHeading() {
    // reconciliation.lastReconciliation
    return cy.findByRole('heading', { name: 'Last Reconciliation', timeout: 15000 });
  }

  static get reconTable() {
    return cy.findByTestId('recon-report', { timeout: 15000 });
  }

  // ── Schedules tab ────────────────────────────────────────────────────────────

  static get schedulesTable() {
    return cy.get('.fr-schedules table', { timeout: 15000 });
  }

  static scheduleRow(type) {
    // jobs.fullRecon / jobs.incrementalRecon
    const label = type === 'full' ? 'Full Reconciliation' : 'Incremental Reconciliation';
    return AdvancedSyncPage.schedulesTable.contains('tr', label);
  }

  static scheduleRowStatus(type) {
    return AdvancedSyncPage.scheduleRow(type).find('.badge');
  }

  static scheduleRowNextRun(type) {
    // jobs.nextRun ("Next run: <date>") — v-html'd into a <small> under the row's
    // name cell; rendered only for enabled schedules
    return AdvancedSyncPage.scheduleRow(type).contains(/next run:/i);
  }

  static scheduleRowAction(type) {
    return AdvancedSyncPage.scheduleRow(type).findByRole('button', { name: /set up|edit/i });
  }

  static get scheduleEditorModal() {
    return cy.get('#scheduleEditorModal', { timeout: 15000 });
  }

  static scheduleEditorModalTitle(type) {
    // jobs.modalTitle: "Schedule {Full|Incremental} Reconciliation Job"
    const title = type === 'full' ? 'Schedule Full Reconciliation Job' : 'Schedule Incremental Reconciliation Job';
    return AdvancedSyncPage.scheduleEditorModal.findByRole('heading', { name: title });
  }

  static get scheduleRunEveryInput() {
    return AdvancedSyncPage.scheduleEditorModal.get('[data-testid="fr-field-runInterval"] input');
  }

  static get scheduleTimeIntervalSelect() {
    // FrField name="timeIntervalSelect"; formData.timeInterval defaults to DAY
    return AdvancedSyncPage.scheduleEditorModal.findByTestId('fr-field-timeIntervalSelect');
  }

  static get scheduleRepeatCountInput() {
    return AdvancedSyncPage.scheduleEditorModal.get('[data-testid="fr-field-repeatCount"] input');
  }

  static get scheduleSaveButton() {
    return AdvancedSyncPage.scheduleEditorModal.findByRole('button', { name: 'Save' });
  }

  static get scheduleDeactivateButton() {
    // common.deactivate — rendered by FrButtonWithSpinner (mr-auto footer button)
    return AdvancedSyncPage.scheduleEditorModal.findByRole('button', { name: 'Deactivate' });
  }

  static get scheduleSuccessAlert() {
    // jobs.scheduleSuccess — FrAlert toasts auto-dismiss after ~4s
    return cy.get('[data-testid="FrAlert"]', { timeout: 10000 }).contains('Scheduled job set successfully');
  }

  // ── Event Hooks tab ──────────────────────────────────────────────────────────

  static get eventHooksTable() {
    return cy.findByTestId('tbl-event-hooks', { timeout: 15000 });
  }

  static eventHookRow(eventName) {
    return AdvancedSyncPage.eventHooksTable.contains('tr', eventName);
  }

  static eventHookStatusBadge(eventName) {
    return AdvancedSyncPage.eventHookRow(eventName).find('[data-testid^="bdg-script-status-"]');
  }

  static get addEventHookModal() {
    return cy.get('#event-hook-modal', { timeout: 15000 });
  }

  static get addEventHookModalTitle() {
    // settings.eventHooks.modal.addEventHook
    return AdvancedSyncPage.addEventHookModal.findByRole('heading', { name: 'Add Event Hook' });
  }

  static get eventHookSaveAndCloseButton() {
    return AdvancedSyncPage.addEventHookModal.findByTestId('btn-save-and-close');
  }

  // FrScriptEditor's + Variables button — renders only while no variable rows exist
  static get eventHookAddVariableButton() {
    return AdvancedSyncPage.addEventHookModal
      .find('.fr-script-editor-vars')
      .contains('button', 'Variables');
  }

  static get eventHookVariablesBlock() {
    return AdvancedSyncPage.addEventHookModal.find('.fr-script-editor-vars');
  }

  static eventHookVariableNameInput(index) {
    return AdvancedSyncPage.eventHookVariablesBlock.find(`input[name="Name-${index}"]`);
  }

  static eventHookVariableRemoveButton(index) {
    // Walk up from the row's Name input to the row div (same layout as the
    // property-wizard variable rows: [inputs] [buttons .d-flex: − then +])
    return AdvancedSyncPage.eventHookVariablesBlock
      .find(`input[name="Name-${index}"]`)
      .closest('.d-flex')
      .find('button')
      .eq(0);
  }

  static get eventHookDeleteModal() {
    return cy.get('#event-hook-delete-modal', { timeout: 15000 });
  }

  static get eventHookDeleteConfirmButton() {
    return AdvancedSyncPage.eventHookDeleteModal.findByRole('button', { name: 'Delete' });
  }

  // ── Advanced tab ─────────────────────────────────────────────────────────────

  static get persistAssociationsCheckbox() {
    // settings.advancedSettings.persistAssociations
    return cy.findByRole('checkbox', { name: 'Persist Associations', timeout: 15000 });
  }

  static get editorSaveButton() {
    // SyncDataEditor footer FrButtonWithSpinner (common.save)
    return AdvancedSyncPage.editorRoot.find('.card-footer').findByRole('button', { name: 'Save' });
  }

  static get settingsSavedAlert() {
    // settings.saveMessage via the editor's updateMapping notification
    return cy.get('[data-testid="FrAlert"]', { timeout: 10000 }).contains('Settings saved');
  }

  // ── Sync data deleted toast ──────────────────────────────────────────────────

  static get syncDataDeletedAlert() {
    // objectTypeEditor.advancedSync.deleteModal.deleteSuccess
    return cy.get('[data-testid="FrAlert"]', { timeout: 10000 }).contains('Advanced sync data deleted successfully');
  }

  static get propertyMappingAddedAlert() {
    // mapping.propertyMappingAdded
    return cy.get('[data-testid="FrAlert"]', { timeout: 10000 }).contains('Property mapping added');
  }
}
