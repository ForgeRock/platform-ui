<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <template
    v-for="property in schema"
    :key="property.key">
    <slot
      v-if="slots[property.key]"
      :name="property.key" />
    <FrKeyValueField
      v-else-if="property.type === 'object'"
      class="mb-4"
      is-html
      :name="property.key"
      :label="sanitizeLabel(property.title)"
      :description="sanitize(property.description)"
      :value="value[property.key]"
      :value-options="property.valueOptions"
      :can-enter-placeholders="canEnterPlaceholders"
      :validation="{
        required: !disableRequiredValidation && property.required,
        ...property.validation,
      }"
      @input="$emit('input', { ...value, [property.key]: $event })" />
    <FrField
      v-else
      class="mb-4"
      is-html
      :name="property.key"
      :value="value[property.key]"
      :type="getFieldTypeForProperty(property)"
      :label="sanitizeLabel(property.title)"
      :description="sanitize(property.description)"
      :options="getSelectFieldOptions(property)"
      :can-enter-placeholders="canEnterPlaceholders"
      :validation="{
        required: !disableRequiredValidation && property.required,
        ...property.validation,
      }"
      @input="$emit('input', { ...value, [property.key]: $event })" />
  </template>
</template>

<script setup>
import {
  useSlots,
  watch,
} from 'vue';
import { getActivePinia } from 'pinia';
import FrField from '@forgerock/platform-shared/src/components/Field';
import FrKeyValueField from '@forgerock/platform-shared/src/components/KeyValueField/KeyValueField';
import {
  getFieldTypeForProperty,
  getSelectFieldOptions,
} from '@forgerock/platform-shared/src/utils/amSchemaUtils';
import { sanitize } from '@forgerock/platform-shared/src/utils/sanitizerConfig';
import { useEsvInputStore } from '@forgerock/platform-shared/src/stores/esvInput';
import { loadEsvInputData } from '@forgerock/platform-shared/src/services/esvInputService';
import store from '@/store';

const slots = useSlots();

/**
 * Prepares an AM schema label for safe v-html rendering with correct entity display.
 * Pipeline: decode → sanitize → decode.
 * - First decode converts source entities (e.g. `&amp;`) to real characters so
 *   sanitize-html sees the actual markup and can strip dangerous tags.
 * - Sanitize removes any malicious markup (e.g. `<img onerror=…>`).
 * - Second decode converts the benign entities that sanitize-html re-introduces
 *   for text characters (e.g. `&amp;` → `&`) so they display correctly in v-html.
 *   This is safe because dangerous markup was already stripped in the previous step.
 * @param {string} label - Raw label string from AM schema
 * @returns {string} Sanitized label with entities decoded for correct display
 */
function sanitizeLabel(label) {
  if (!label) return '';
  const decode = (str) => new DOMParser().parseFromString(str, 'text/html').body.textContent;
  return decode(sanitize(decode(label)));
}

defineProps({
  // Processed AM schema array produced by createAmForm.
  schema: {
    type: Array,
    required: true,
  },
  // Current field values keyed by schema key.
  value: {
    type: Object,
    required: true,
  },
  // Suppresses required validation
  disableRequiredValidation: {
    type: Boolean,
    required: false,
    default: false,
  },
  canEnterPlaceholders: {
    type: Boolean,
    default: false,
  },
});

defineEmits(['input']);

const esvInputStore = store.state.isFraas && getActivePinia() ? useEsvInputStore() : {};

// Lazy load ESVs when placeholder input dropdown is clicked
watch(() => esvInputStore.listInUse, (listInUse, previousValue) => {
  if (listInUse && listInUse !== previousValue) {
    loadEsvInputData(esvInputStore.supportedTypes);
    esvInputStore.listInUse = false;
  }
});

</script>
