<!-- Copyright (c) 2024-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div class="pb-1 mb-4">
    <FrGovResourceMultiselect
      :description="property.description"
      :label="property.label"
      :name="`resourceSelect_${_uid}`"
      :custom-query="queryFilter"
      :option-function="optionFunction"
      :query-param-function="queryParamFunction"
      :read-only="property.disabled"
      :preloaded-options="preloadedOptions"
      :resource="resourcePath"
      :resource-function="resourceFunction"
      :validation="property.validation"
      :value="inputValue"
      @input="updateValue" />
  </div>
</template>

<script setup>
/**
 * Form custom component used for selecting a multiple objects using an api call
 */
import { computed, ref, watch } from 'vue';
import {
  optionFunctionWithCustom,
  queryParamFunctionWithCustom,
  getResourceFunction,
  getResourcePath,
} from '@forgerock/platform-shared/src/components/FormEditor/utils/govObjectSelect';
import FrGovResourceMultiselect from '@forgerock/platform-shared/src/components/governance/GovResourceMultiselect';

const emit = defineEmits(['update:model']);

const props = defineProps({
  property: {
    type: Object,
    default: () => ({}),
  },
});

// data
const inputValue = ref([]);

// computed
const isCustom = computed(() => props.property.options.object === 'custom');
const propertyType = computed(() => (isCustom.value
  ? props.property.options.customObject
  : props.property.options.object
));
const queryParamFunction = computed(() => (queryParamFunctionWithCustom(isCustom.value, props.property.options.queryProperties)));

const queryFilter = computed(() => props.property.options.queryFilter || '');
const resourceFunction = computed(() => (getResourceFunction(propertyType.value)));
const resourcePath = computed(() => (getResourcePath(propertyType.value)));
const optionFunction = computed(() => (optionFunctionWithCustom(isCustom.value, props.property.options.displayProperty)));
const preloadedOptions = computed(() => (props.property.initialData || [])
  .map((entry) => optionFunction.value(entry, resourcePath.value))
  .filter((option) => option?.value));

/**
 * Emits update:model event with the new value.
 *
 * @param {String[]} value - The new value to be set.
 */
function updateValue(value) {
  const valuePaths = value.map((id) => {
    // entitlement ids are stored raw: the account-attribute payload and the
    // catalog id must match, and no consumer parses an entitlement/ resource
    // path (managed object types keep the managed/ ref convention)
    if (propertyType.value === 'entitlement') return id;
    return `managed/${propertyType.value}/${id}`;
  });
  emit('update:model', { path: props.property.model, value: valuePaths });
}

/**
 * Initializes the given value.
 *
 * @param {String[]} value - The value to be initialized.
 */
function initializeValue(values) {
  inputValue.value = values?.map((value) => value.split('/')?.pop()) || [];
}

watch(() => props.property.value, (newValue) => {
  initializeValue(newValue);
}, { immediate: true });
</script>
