/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

/**
 * Page object for the property mapping wizard (`#propertyMappingModal`): a two-step
 * modal — step 1 picks the target property, step 2 the source property plus
 * transformation / conditional-update / default-if-null settings. The Mapping.vue
 * template's `data-testid="map-property-modal"` never reaches the DOM (bootstrap-vue
 * BModal drops the fallthrough attr; the intended testConfig prop is unbound), so
 * query by the BModal id.
 */
export default class PropertyMappingModal {
  static get modal() {
    return cy.get('#propertyMappingModal', { timeout: 15000 });
  }

  static get targetSelect() {
    return PropertyMappingModal.modal.findByTestId('prop-target');
  }

  static get sourceSelect() {
    return PropertyMappingModal.modal.findByTestId('prop-source');
  }

  static get nextButton() {
    return PropertyMappingModal.modal.findByRole('button', { name: 'Next' });
  }

  static get saveButton() {
    return PropertyMappingModal.modal.findByRole('button', { name: 'Save' });
  }

  static get cancelButton() {
    return PropertyMappingModal.modal.findByRole('button', { name: 'Cancel' });
  }

  static get previousButton() {
    return PropertyMappingModal.modal.findByRole('button', { name: 'Previous' });
  }

  static get transformCheckbox() {
    return PropertyMappingModal.modal.findByRole('checkbox', { name: 'Apply transformation script' });
  }

  static get transformScript() {
    return PropertyMappingModal.modal.findByTestId('prop-transform-script', { timeout: 15000 });
  }

  static get showAdvancedButton() {
    return PropertyMappingModal.modal.findByRole('button', { name: 'Show advanced settings' });
  }

  static get hideAdvancedButton() {
    return PropertyMappingModal.modal.findByRole('button', { name: 'Hide advanced settings' });
  }

  static get conditionCheckbox() {
    return PropertyMappingModal.modal.findByRole('checkbox', { name: 'Apply conditional update' });
  }

  static get conditionTypeGroup() {
    // BFormRadioGroup buttons Filter / Script
    return PropertyMappingModal.modal.findByTestId('prop-condition-type', { timeout: 15000 });
  }

  static conditionTypeOption(label) {
    // BFormRadioGroup with `buttons` renders .btn-group-toggle labels wrapping
    // clipped radio inputs (clip:rect + pointer-events:none) — click the label
    return PropertyMappingModal.conditionTypeGroup.contains('label', label);
  }

  static get conditionScript() {
    return PropertyMappingModal.modal.findByTestId('prop-condition-script', { timeout: 15000 });
  }

  static get defaultCheckbox() {
    return PropertyMappingModal.modal.findByTestId('prop-default-enabled');
  }

  static get defaultScript() {
    return PropertyMappingModal.modal.findByTestId('prop-default-script', { timeout: 15000 });
  }

  static get defaultDescription() {
    return PropertyMappingModal.modal.contains('small', 'Default value to apply');
  }

  // FrScriptEditor renders the + Variables button only while no variable rows exist
  static get transformScriptAddVariableButton() {
    return PropertyMappingModal.transformScript.contains('button', 'Variables');
  }

  // FrScriptEditor renders the + Variables button only while no variable rows exist
  static get conditionScriptAddVariableButton() {
    return PropertyMappingModal.conditionScript.contains('button', 'Variables');
  }

  static conditionScriptVariableRow(index) {
    // Same input-anchored pattern as the transform-script rows — other .d-flex
    // rows (script title, PASSED VARIABLES label) sit above the variable rows
    return PropertyMappingModal.conditionScript
      .find(`input[name="Name-${index}"]`)
      .closest('.d-flex');
  }

  static conditionScriptVariableNameInput(index) {
    return PropertyMappingModal.conditionScript
      .find(`input[name="Name-${index}"]`);
  }

  static conditionScriptVariableRemoveButton(index) {
    // Row layout: [inputs .flex-grow-1] [buttons .d-flex: − then +]
    return PropertyMappingModal.conditionScriptVariableRow(index).find('button').eq(0);
  }

  static transformScriptVariableRow(index) {
    // The variable row is a .d-flex div, but so are the script-title row and the
    // PASSED VARIABLES label row above it — positional .eq() arithmetic is wrong.
    // Locate the row by its Name input and walk up to the row div.
    // (FrScriptEditor renders row inputs with `name` attrs:
    // `${common.name}-${index}` / `${common.value}-${index}`)
    return PropertyMappingModal.transformScript
      .find(`input[name="Name-${index}"]`)
      .closest('.d-flex');
  }

  static transformScriptVariableNameInput(index) {
    return PropertyMappingModal.transformScript
      .find(`input[name="Name-${index}"]`);
  }

  static transformScriptVariableRemoveButton(index) {
    // Row layout: [inputs .flex-grow-1] [buttons .d-flex: − then +]
    return PropertyMappingModal.transformScriptVariableRow(index).find('button').eq(0);
  }
}
