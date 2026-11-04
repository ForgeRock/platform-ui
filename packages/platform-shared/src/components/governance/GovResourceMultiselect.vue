<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div v-if="initialValuesLoad && optionsLoad">
    <FrField
      @input="handleInput"
      @search-change="debouncedSearch"
      open-direction="bottom"
      :type="singleSelect ? 'select' : 'multiselect'"
      :description="description"
      :disabled="readOnly"
      :internal-search="false"
      :label="label"
      :name="name"
      :options="selectOptions"
      :validation="validation"
      :validation-immediate="validationImmediate"
      :value="singleSelect ? selectValue[0] || '' : selectValue">
      <template #noResult>
        <slot name="noResult">
          {{ $t('common.noResultsFound') }}
        </slot>
      </template>
    </FrField>
  </div>
</template>

<script setup>
import {
  computed,
  ref,
  watch,
} from 'vue';
import {
  debounce,
  isEqual,
} from 'lodash';
import { getResource } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import FrField from '@forgerock/platform-shared/src/components/Field';
import { getOption, getQueryParams } from '@forgerock/platform-shared/src/utils/governance/select';

const emit = defineEmits(['input']);

const props = defineProps({
  customQuery: {
    type: String,
    default: '',
  },
  description: {
    type: String,
    default: '',
  },
  label: {
    type: String,
    default: '',
  },
  name: {
    type: String,
    required: true,
  },
  readOnly: {
    type: Boolean,
    default: false,
  },
  /**
   * Renders a single-value select instead of a multiselect. Emits the chosen id
   * (not an array); clears emit an empty string.
   */
  singleSelect: {
    type: Boolean,
    default: false,
  },
  resource: {
    type: String,
    default: 'application',
  },
  validation: {
    type: [Object, String],
    default: '',
  },
  validationImmediate: {
    type: Boolean,
    default: false,
  },
  value: {
    type: Array,
    default: () => [],
  },
  /**
   * Function to containing api call to retrieve resource data
   */
  resourceFunction: {
    type: Function,
    default: getResource,
  },
  /**
   * Function to format resource data into options
   */
  optionFunction: {
    type: Function,
    default: getOption,
  },
  /**
   * Function to format query params used for resourceFunction
   */
  queryParamFunction: {
    type: Function,
    default: getQueryParams,
  },
  /**
   * Pre-resolved options from _displayData sidecar. When non-empty, skips
   * per-ID API calls in getInitialValues. Falls back to existing behaviour
   * when empty or absent.
   */
  preloadedOptions: {
    type: Array,
    default: () => [],
  },
});

// data
const initialValues = ref([]);
const initialValuesLoad = ref(false);
const options = ref([]);
const optionsLoad = ref(false);
const selectValue = ref([...props.value]);

// computed
// Selected users are filtered from the fetched list inside getResourceList;
// dedupe here so an option that is both an initial value and a fetched
// result does not render twice.
const selectOptions = computed(() => {
  const merged = [...initialValues.value, ...options.value];
  return merged.filter((option, index) => merged.findIndex((other) => other.value === option.value) === index);
});

/**
 * Retrieves the initial values for the application picker based on the provided resourceIds.
 * @param {Array} resourceIds - An array of application IDs.
 */
async function getInitialValues(resourceIds) {
  try {
    const initialPromises = resourceIds
      .map((value) => props.resourceFunction(
        props.resource,
        props.queryParamFunction(value, props.resource, true, props.customQuery),
      ));
    const initialData = await Promise.all(initialPromises);
    initialValues.value = initialData.map((resourcePromise) => {
      const resource = resourcePromise.data.result[0];
      return props.optionFunction(resource, props.resource);
    }) || [];
  } catch {
    initialValues.value = resourceIds.map((value) => props.optionFunction({ id: value, name: value }, null));
  } finally {
    initialValuesLoad.value = true;
    selectValue.value = [...resourceIds];
  }
}

/**
 * Retrieves a list of resources based on the provided query string.
 * If the initial load has not occurred and there are existing values, it attempts to get the initial values.
 * Then, it retrieves the resource data for applications and maps it to options with text and value properties.
 *
 * @param {String} queryString - The query string to filter the resource list.
 */
async function getResourceList(queryString, setValue) {
  if (props.singleSelect) {
    initialValuesLoad.value = true;
    const incoming = Array.isArray(props.value) ? props.value : [props.value].filter((id) => id !== '' && id !== null && id !== undefined);
    selectValue.value = [...incoming];
  } else if (!initialValuesLoad.value && props.preloadedOptions.length && props.preloadedOptions.length === props.value.length) {
    initialValues.value = props.preloadedOptions;
    initialValuesLoad.value = true;
    selectValue.value = [...props.value];
  } else if ((setValue && !isEqual(props.value, selectValue.value)) || (!optionsLoad.value && props.value.length)) {
    getInitialValues(Array.isArray(props.value) ? props.value : [props.value].filter((id) => id !== ''));
  } else {
    initialValuesLoad.value = true;
  }
  try {
    const { data } = await props.resourceFunction(
      props.resource,
      props.queryParamFunction(queryString, props.resource, false, props.customQuery),
    );
    options.value = data.result
      ?.map((resource) => props.optionFunction(resource, props.resource))
      ?.filter((option) => props.singleSelect || (!selectValue.value.includes(option.value)
        && !initialValues.value.some((initial) => initial.value === option.value)))
      || [];
  } catch {
    options.value = [];
  } finally {
    optionsLoad.value = true;
  }
}

/**
 * Handles the input event.
 * @param {Array|String|Object} event - id array (multiselect), id string, or the
 * selected option object (single-select fields emit the whole option).
 */
function handleInput(event) {
  const ids = Array.isArray(event)
    ? event
    : [event?.value !== undefined && event?.text !== undefined ? event.value : event]
      .filter((id) => id !== '' && id !== null && id !== undefined);
  selectValue.value = ids;
  emit('input', props.singleSelect ? (ids[0] || '') : ids);
}

/**
 * Performs a search for a resource list based on the provided query.
 * @param {String} query - The search query.
 */
function search(query) {
  getResourceList(query);
}
const debouncedSearch = debounce(search, 500);

watch([() => props.customQuery, () => props.value], () => {
  const incoming = Array.isArray(props.value) ? [...props.value] : [props.value].filter((id) => id !== '' && id !== null && id !== undefined);
  if (!incoming.length) selectValue.value = [];
  getResourceList(null, true);
});

getResourceList();
</script>
