<!-- Copyright (c) 2025-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div>
    <FrFormGenerator
      :default-value-for-integer="null"
      :schema="schema"
      :model="model"
      @search-change="onSearch"
      @update:model="updateModel" />
  </div>
</template>
<script setup>
/**
 * Displays a form for editing the object properties of an entitlement.
 */
import {
  cloneDeep, debounce,
} from 'lodash';
import {
  ref, onMounted, onBeforeUnmount, watch,
} from 'vue';
import FrFormGenerator from '@forgerock/platform-shared/src/components/FormGenerator';
import { getEntitlementList } from '@forgerock/platform-shared/src/api/governance/EntitlementApi';
import { escapeQueryFilterValue } from '@forgerock/platform-shared/src/utils/queryFilterUtils';
import { getEntitlementAccountValue } from '@forgerock/platform-shared/src/utils/governance/entitlements';

const props = defineProps({
  entitlementSchema: {
    type: Object,
    default: () => ({}),
  },
  modelValue: {
    type: Object,
    default: () => ({}),
  },
  readOnly: {
    type: Boolean,
    default: false,
  },
  /**
   * Map of attribute name → { raw value → display name }, resolved from the
   * account's governed entitlement grants. Array attributes with entries here
   * render as named multiselects; everything else keeps the tag input.
   */
  displayNames: {
    type: Object,
    default: () => ({}),
  },
  /**
   * Id of the account's application, enabling catalog search for
   * entitlement-backed fields.
   */
  applicationId: {
    type: String,
    default: '',
  },
  /**
   * Map of account attribute name → entitlement object type, identifying the
   * fields that are provisioned through entitlements. Identified fields render
   * as a multiselect (array) or select (string) whose options come from the
   * display names plus a server-side catalog search, instead of free-form entry.
   */
  entitlementAttributes: {
    type: Object,
    default: () => ({}),
  },
});

const emit = defineEmits(['update:modelValue']);

const model = ref({});
const schema = ref([]);
const searchResults = ref({});
// per-attribute query of the most recently issued search, so a slow response
// for an earlier term cannot overwrite the results of a later one
const latestSearchQueries = new Map();
// attributes whose unfiltered first page has been (or is being) fetched
const initialLoadedAttributes = new Set();
// per-attribute, values picked from the catalog whose display names are cached
// here so they survive later search-result replacement (vue-multiselect fires
// a synthetic empty search when it clears the box on selection, which would
// otherwise drop the picked option's name and relabel its tag with the raw id)
const selectedDisplayNames = ref({});
// per-attribute text last seen in the multiselect's search box, tracked on
// every search-change so a pick knows whether clearing the box will emit one
const currentSearchText = new Map();
// attributes whose pick will clear a non-empty search box: vue-multiselect
// clears its search box when an option is picked, emitting an empty
// search-change that must not trigger an unfiltered catalog reload (same quirk
// EntitlementSelect works around); without this the reload churns the results
// under the option the user just picked. Only armed when the box is non-empty
// at pick time — with an empty box no search-change fires at all, and an
// armed-but-unconsumed guard would swallow the next genuine clear
const ignoreNextEmptySearch = new Set();

/**
 * Returns the default value based on the provided type.
 * @param {any} value - The initial value to be processed.
 * @param {string} type - The type that determines the default value.
 * @returns {any} - The default value based on the type.
 */
function getDefaultValue(value, type) {
  switch (type) {
    case 'array':
      return value ?? [];
    case 'boolean':
      return value ?? false;
    case 'string':
    case 'integer':
    default:
      return value ?? null;
  }
}

function cleanup(value) {
  const booleanKeys = Object.keys(props.entitlementSchema).filter((key) => props.entitlementSchema[key].type === 'boolean');
  booleanKeys.forEach((key) => {
    value[key] = getDefaultValue(value[key], 'boolean');
  });
  return value;
}

/**
 * Retrieves the type from the given schema type.
 *
 * @param {Object} schemaType - The schema type object to extract the type from.
 * @returns {string} The extracted type from the schema type object.
 */
function getType(schemaType) {
  switch (schemaType) {
    case 'string':
    case 'boolean':
    case 'array':
      return schemaType;
    case 'number':
      return 'integer';
    default:
      return 'string';
  }
}

/**
 * Whether the attribute is provisioned through entitlements: it is named by an
 * application object type's accountAttribute and catalog search is enabled.
 *
 * @param {string} key - The account attribute name.
 * @returns {boolean} Whether the field is entitlement-backed.
 */
function isEntitlementBacked(key) {
  return Boolean(props.applicationId)
    && Object.prototype.hasOwnProperty.call(props.entitlementAttributes, key);
}

/**
 * Resolves the display name of a stored value, accepting legacy path-shaped
 * forms (entitlement/<id>, managed/<type>/<id>, or a composite catalog id):
 * the name maps are keyed by bare identities, so a path-shaped value resolves
 * through its final segment. Returns undefined when nothing names the value.
 * @param {Object} names - Map of raw value → display name for the attribute.
 * @param {String} value - The stored value to name.
 * @returns {String|undefined} The display name, or undefined when unnamed.
 */
function lookupDisplayName(names, value) {
  if (!value) return undefined;
  if (names[value]) return names[value];
  const segment = value.includes('/') ? value.split('/').pop() : '';
  return (segment && names[segment]) || undefined;
}

/**
 * Builds select options for an entitlement-backed field: display names for
 * known values, plus the raw value as its own label for stored values with no
 * known name, so nothing the account already has can disappear from the picker.
 * Stored values in a legacy path-shaped form keep their value (they round-trip
 * as stored until re-picked) but render under the resolved display name.
 *
 * @param {Object} names - Map of raw value → display name for the attribute.
 * @param {Array|String|null} storedValues - The account's currently stored value(s).
 * @returns {Array} Options of { value, text } for the select.
 */
function buildEntitlementOptions(names, storedValues) {
  const entries = names || {};
  const options = Object.entries(entries).map(([value, text]) => ({ value, text }));
  const named = new Set(Object.keys(entries));
  let stored = [];
  if (Array.isArray(storedValues)) {
    stored = storedValues;
  } else if (storedValues !== null && storedValues !== undefined) {
    stored = [storedValues];
  }
  stored.forEach((value) => {
    if (value && !named.has(value)) options.push({ value, text: lookupDisplayName(entries, value) || value });
  });
  return options;
}

/**
 * Merges the display names of a field's selected values into the cache. The
 * cache is additive — once a selected value has a known name it is kept, so
 * labels survive later search-result replacement regardless of ordering
 * (e.g. a rebuild after the sources have already moved on).
 * @param {string} attribute - The attribute whose value changed.
 * @param {Array|String} value - The field's current value(s).
 */
function cacheSelectedNames(attribute, value) {
  const knownNames = { ...props.displayNames[attribute], ...searchResults.value[attribute] };
  const cached = { ...selectedDisplayNames.value[attribute] };
  [].concat(value || []).forEach((selected) => {
    // legacy path-shaped stored values resolve through their final segment;
    // the cache stays keyed by the stored form so the tag keeps matching
    const name = lookupDisplayName(knownNames, selected);
    if (selected && name) cached[selected] = name;
  });
  selectedDisplayNames.value = { ...selectedDisplayNames.value, [attribute]: cached };
}

/**
 * Refreshes every identified field's name cache from the current model and
 * name sources. Runs on each schema rebuild so a selected value's label is
 * re-derived whenever new name information lands (e.g. a search response that
 * arrives after the pick): a selected raw id becomes named the moment its
 * catalog entry is known, without waiting for another user edit.
 */
function refreshSelectedNameCaches() {
  Object.keys(props.entitlementSchema).forEach((key) => {
    if (isEntitlementBacked(key)) {
      cacheSelectedNames(key, model.value[key]);
    }
  });
}

/**
 * Builds a schema for the form generator based on the provided entitlement schema and model value.
 *
 * @param {Object} entitlementSchema - The schema defining the structure and rules for the entitlement form.
 * @param {Object} modelValue - The current values of the form model.
 * @returns {Object} - The schema formatted for use with the form generator.
 */
function buildSchemaForFormGenerator(entitlementSchema, modelValue) {
  refreshSelectedNameCaches();
  schema.value = Object.keys(entitlementSchema).map((key) => {
    const propertySchema = entitlementSchema[key];
    const type = getType(propertySchema.type);
    const field = {
      label: propertySchema.displayName,
      model: key,
      type,
      value: getDefaultValue(modelValue[key], type),
      disabled: props.readOnly || propertySchema.readOnly,
    };
    if (isEntitlementBacked(key) && (type === 'array' || type === 'string')) {
      // entitlement-backed fields pick from the catalog: a named multiselect for
      // multi-value attributes, a select for single-value ones. Not taggable —
      // the field accepts only values already stored on the account or picked
      // from the catalog dropdown; free-form input would create values that are
      // not entitlements. Selected names are cached so a picked option keeps its
      // label after search results are replaced.
      field.internalSearch = false;
      field.options = buildEntitlementOptions(
        { ...selectedDisplayNames.value[key], ...props.displayNames[key], ...searchResults.value[key] },
        field.value,
      );
      if (type === 'array') {
        field.type = 'multiselect';
      } else {
        field.type = 'select';
        field.allowEmpty = true;
      }
    } else {
      // known named options support a closed picker. Without catalog context
      // or names, flagged arrays retain the tag input so pending and generic
      // editors can still add values
      const names = props.displayNames[key];
      const hasNames = Boolean(names && Object.keys(names).length);
      const isFlagged = Boolean(propertySchema.isEntitlement);
      if (type === 'array' && hasNames) {
        field.type = 'multiselect';
        field.options = buildEntitlementOptions(names, field.value);
      } else if (type === 'string' && isFlagged && hasNames) {
        field.type = 'select';
        field.allowEmpty = true;
        field.options = buildEntitlementOptions(names, field.value);
      }
    }
    return [field];
  }).sort((a, b) => (entitlementSchema[a[0].model].order - entitlementSchema[b[0].model].order));
}

/**
 * Applies a field edit to the model and re-renders. The schema must be rebuilt
 * from the new model so each field's value snapshot tracks it — otherwise
 * FormGenerator keeps handing the stale snapshot back down and the picker
 * reverts on every selection and removal. Array values are deduped: picking a
 * catalog entry for a value the field already holds as a raw id must replace
 * that entry, not duplicate it.
 *
 * @param {Object} edit - The relayed edit: { path, value }.
 */
function updateModel({ path, value }) {
  let updateValue = cloneDeep(model.value);
  updateValue[path] = Array.isArray(value) ? [...new Set(value)] : value;
  updateValue = cleanup(updateValue);
  model.value = updateValue;

  if (isEntitlementBacked(path)) {
    cacheSelectedNames(path, updateValue[path]);
    // a pick clears the multiselect's search box, which emits an empty
    // search-change — arm the guard so it is not treated as a query, but only
    // when the box has text to clear (an empty box emits no search-change)
    if (currentSearchText.get(path)) {
      ignoreNextEmptySearch.add(path);
      currentSearchText.set(path, '');
    }
  }

  buildSchemaForFormGenerator(props.entitlementSchema, updateValue);

  emit('update:modelValue', model.value);
}

/**
 * Queries the entitlement catalog for the attribute's object type, filtered by
 * display name, and merges the matches into the field's options.
 *
 * @param {string} attribute - The account attribute name to search for.
 * @param {string} query - The search term; empty loads the unfiltered first page.
 */
async function searchEntitlements(attribute, query) {
  const objectType = props.entitlementAttributes[attribute];
  if (!objectType) return;
  const clauses = [
    `application.id eq '${escapeQueryFilterValue(props.applicationId)}'`,
    `item.objectType eq '${escapeQueryFilterValue(objectType)}'`,
  ];
  if (query) {
    clauses.push(`descriptor.idx./entitlement.displayName co '${escapeQueryFilterValue(query)}'`);
  }
  try {
    const { data } = await getEntitlementList(null, {
      pageSize: 10,
      sortKeys: 'descriptor.idx./entitlement.displayName',
      // whole-object projection, mirroring the catalog queries elsewhere in the
      // app — leaf-path projections are not honored uniformly across app types,
      // and a dropped displayName must not empty the dropdown
      _fields: 'id,keys,entitlement,descriptor',
      queryFilter: clauses.join(' and '),
    });
    // the map entry defaults to '' so the unfiltered initial load passes the guard
    if ((latestSearchQueries.get(attribute) ?? '') !== query) return;
    searchResults.value = {
      ...searchResults.value,
      [attribute]: data.result.reduce((map, item) => {
        const rawValue = getEntitlementAccountValue(
          item,
          props.entitlementSchema[attribute]?.referencedObjectField,
        );
        if (!rawValue) return map;
        // a row with no readable name still lists under its raw id — an id beats
        // an empty dropdown
        const displayName = item.descriptor?.idx?.['/entitlement']?.displayName
          || item.entitlement?.displayName
          || rawValue;
        map[rawValue] = displayName;
        return map;
      }, {}),
    };
    buildSchemaForFormGenerator(props.entitlementSchema, props.modelValue);
  } catch {
    // search is best-effort — the field keeps its current options
  }
}

const debouncedSearch = debounce(searchEntitlements, 500);

/**
 * Handles a type-to-search event relayed by the form generator for one of the
 * form's fields. Non-entitlement fields keep client-side filtering, so their
 * search events are ignored.
 *
 * @param {Object} search - The relayed event: { path, value }.
 */
function onSearch({ path, value }) {
  if (!isEntitlementBacked(path)) return;
  // the empty search right after a pick is the box being cleared, not a query —
  // consume it so the results under the just-picked option are not reloaded
  if (value === '' && ignoreNextEmptySearch.has(path)) {
    ignoreNextEmptySearch.delete(path);
    currentSearchText.set(path, '');
    return;
  }
  currentSearchText.set(path, value);
  latestSearchQueries.set(path, value);
  debouncedSearch(path, value);
}

/**
 * Loads the unfiltered first page once per identified field that has no known
 * display names, so its dropdown is populated before the user types (the
 * account has no grants for it yet, e.g. in the create-account flow).
 */
function loadInitialOptions() {
  Object.keys(props.entitlementSchema).forEach((key) => {
    const type = getType(props.entitlementSchema[key].type);
    if ((type === 'array' || type === 'string')
      && isEntitlementBacked(key)
      && !initialLoadedAttributes.has(key)
      && !(props.displayNames[key] && Object.keys(props.displayNames[key]).length)) {
      initialLoadedAttributes.add(key);
      searchEntitlements(key, '');
    }
  });
}

onMounted(() => {
  buildSchemaForFormGenerator(props.entitlementSchema, props.modelValue);
  model.value = cleanup(props.modelValue);
  emit('update:modelValue', model.value);
  loadInitialOptions();
});

onBeforeUnmount(() => {
  debouncedSearch.cancel();
});

watch(() => props.displayNames, () => {
  buildSchemaForFormGenerator(props.entitlementSchema, props.modelValue);
});

watch([() => props.applicationId, () => props.entitlementAttributes, () => props.entitlementSchema], () => {
  searchResults.value = {};
  selectedDisplayNames.value = {};
  ignoreNextEmptySearch.clear();
  currentSearchText.clear();
  initialLoadedAttributes.clear();
  // stale per-attribute queries would fail the freshness guard of the fresh
  // unfiltered initial load (dropping its response and leaving the dropdown
  // empty), and a pending typed search predates the new field identity
  latestSearchQueries.clear();
  debouncedSearch.cancel();
  buildSchemaForFormGenerator(props.entitlementSchema, props.modelValue);
  loadInitialOptions();
});
</script>
