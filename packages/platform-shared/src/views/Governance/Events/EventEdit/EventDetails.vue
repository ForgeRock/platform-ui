<!-- Copyright (c) 2024-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div
    class="p-4 flex-grow-1 overflow-auto h-100"
    data-testid="event-details">
    <BContainer
      fluid
      class="mt-4">
      <h2 class="h4 mb-4">
        {{ $t('governance.events.edit.eventDetails') }}
      </h2>
      <div class="border rounded px-4 py-3 mb-4 d-flex justify-content-start align-items-center">
        <BMedia
          no-body
          class="py-1">
          <div
            :class="['rounded-circle', 'd-flex', 'align-items-center', 'justify-content-center', 'mr-3', entityMeta.iconClasses]"
            style="width: 34px; height: 34px;">
            <FrIcon :name="entityMeta.icon" />
          </div>
          <BMediaBody>
            <small class="text-muted">
              {{ $t('governance.events.newEventModal.eventTrigger') }}
            </small>
            <h3
              class="h5 text-dark mb-0"
              data-testid="eventTriggerName">
              {{ eventTriggerName }}
            </h3>
          </BMediaBody>
        </BMedia>
      </div>
      <FrField
        v-model="formFields.eventName"
        class="mb-4"
        data-testid="eventName"
        :label="$t('governance.events.edit.eventName')"
        name="eventName"
        validation="required" />
      <FrField
        v-model="formFields.eventDescription"
        class="mb-4"
        data-testid="eventDescription"
        :label="$t('common.optionalFieldTitle', { fieldTitle: $t('governance.events.edit.eventDescription') })"
        name="eventDescription"
        type="textarea" />
      <FrResourceSelect
        v-model="formFields.eventOwners"
        class="mb-4"
        :fields="['givenName', 'sn', 'userName', 'profileImage']"
        :label="$t('governance.events.edit.eventOwners')"
        resource-path="alpha_user"
        type="multiselect"
        validation="required">
        <template #option="{ option }">
          <BMedia
            no-body
            class="py-1">
            <BImg
              :src="safeImageSrc(option.value.profileImage, require('@forgerock/platform-shared/src/assets/images/avatar.png'))"
              alt=""
              aria-hidden="true"
              class="mr-2 align-self-center rounded rounded-circle"
              width="24" />
            <BMediaBody>
              <div class="mb-1 text-dark">
                {{ $t('common.userFullName', { givenName: option.value.givenName, sn: option.value.sn }) }}
              </div>
              <small class="text-muted">
                {{ option.value.userName }}
              </small>
            </BMediaBody>
          </BMedia>
        </template>
        <template #tag="{ option, remove }">
          <span
            class="multiselect__tag"
            tabindex="-1">
            <BMedia
              no-body
              class="py-1">
              <BImg
                :src="safeImageSrc(option.value.profileImage, require('@forgerock/platform-shared/src/assets/images/avatar.png'))"
                alt=""
                aria-hidden="true"
                class="mr-2 align-self-center rounded rounded-circle"
                width="24" />
              <BMediaBody>
                <div class="mb-1 text-dark">
                  {{ $t('common.userFullName', { givenName: option.value.givenName, sn: option.value.sn }) }}
                </div>
                <div>
                  <small class="fr-tag-secondary-text">
                    {{ option.value.userName }}
                  </small>
                </div>
              </BMediaBody>
            </BMedia>
            <span
              role="button"
              class="multiselect__tag-icon"
              tabindex="-1"
              :aria-label="$t('common.remove')"
              @click.prevent.stop="remove(option)" />
          </span>
        </template>
      </FrResourceSelect>
      <BFormGroup v-if="!filterRequired">
        <label>
          {{ $t('governance.events.edit.triggerFor') }}
        </label>
        <BFormRadioGroup v-model="userFilterSelection">
          <BFormRadio
            :value="0"
            @change="formFields.filter = {}">
            {{ $t('governance.events.edit.allEntityTypes', { entityTypes: entityMeta.plural }) }}
          </BFormRadio>
          <BFormRadio
            :value="1">
            {{ $t('governance.events.edit.subsetEntityTypes', { entityTypes: entityMeta.plural }) }}
          </BFormRadio>
        </BFormRadioGroup>
      </BFormGroup>
      <BCollapse :visible="filterRequired || userFilterSelection === 1">
        <BFormGroup
          v-if="filterRequired || userFilterSelection === 1"
          class="bg-light p-4 rounded mb-0">
          <FrGovernanceFilterBuilder
            class="bg-light shadow-none border-none"
            hide-group
            :prefix-group-text="$t('governance.events.edit.filterTriggerPrefix')"
            :properties="filterProperties"
            :filter-value="formFields.filter"
            :resource-name="resolvedSchemaResource"
            :show-temporal-value-field="showTemporalValueField"
            @filter-update="formFields.filter = $event"
            @toggle-valid="builderValid = $event" />
        </BFormGroup>
      </BCollapse>
    </BContainer>
  </div>
</template>

<script setup>
import {
  BCollapse,
  BContainer,
  BFormGroup,
  BFormRadio,
  BFormRadioGroup,
  BImg,
  BMedia,
  BMediaBody,
} from 'bootstrap-vue';
import { isEqual } from 'lodash';
import {
  computed,
  reactive,
  ref,
  watch,
} from 'vue';
import FrField from '@forgerock/platform-shared/src/components/Field';
import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrGovernanceFilterBuilder from '@forgerock/platform-shared/src/components/filterBuilder/GovernanceFilterBuilder';
import FrResourceSelect from '@forgerock/platform-shared/src/components/Field/ResourceSelect';
import { getEventEntityMeta } from '@forgerock/platform-shared/src/views/Governance/utils/events';
import { safeImageSrc } from '@forgerock/platform-shared/src/utils/safeImageSrc';

const emit = defineEmits(['input', 'toggle-valid']);

// data
const formFields = reactive({
  eventDescription: '',
  eventName: '',
  eventOwners: [],
  filter: {},
});
const userFilterSelection = ref(0);
// last toggle-valid from the filter builder; reset on value-prop hydration so
// a stale verdict from a previously mounted builder never leaks into save
const builderValid = ref(true);

// props
const props = defineProps({
  eventTriggerName: {
    type: String,
    default: '',
  },
  filterProperties: {
    type: Array,
    default: () => [],
  },
  value: {
    type: Object,
    default: () => ({}),
  },
  entityType: {
    type: String,
    default: 'user',
  },
  mutationType: {
    type: String,
    default: '',
  },
  /**
   * Resource prefix of the condition schema (`account` for agent events).
   * Empty keeps the entity-type-as-resource default.
   */
  schemaResource: {
    type: String,
    default: '',
  },
});

// computed
// Empty entity falls back to 'user' so the panel never renders degenerate wording.
const resolvedEntityType = computed(() => props.entityType || 'user');

/**
 * Whether a rule operand holds a real value: complete field paths never end in
 * a trailing dot, so a dangling `${resource}.${temporal}.` path is the
 * builder's not-yet-chosen-field state, not a constraint.
 * @param {String|Object|Boolean|Number} operand operand of an IGA rule
 * @returns {Boolean} whether the operand carries content
 */
function operandHasContent(operand) {
  if (typeof operand === 'string') return operand !== '' && !operand.endsWith('.');
  if (typeof operand === 'boolean' || typeof operand === 'number') return true;
  if (operand && typeof operand === 'object') {
    return Object.values(operand).some((value) => {
      if (typeof value === 'boolean' || typeof value === 'number') return true;
      if (typeof value === 'string') return value !== '' && !value.endsWith('.');
      if (value && typeof value === 'object') return operandHasContent(value);
      return false;
    });
  }
  return false;
}

/**
 * Whether any rule in an operator's rule array constrains anything; nested
 * groups recurse — in IGA format a nested group's operand under its `and`/`or`
 * key is the next rule array.
 * @param {Array} rules rule array of an IGA operator key
 * @returns {Boolean} whether any rule (at any depth) has content
 */
function rulesHaveContent(rules) {
  return Array.isArray(rules) && rules.some(
    (rule) => Object.entries(rule).some(
      ([key, operand]) => (key === 'and' || key === 'or'
        ? rulesHaveContent(operand)
        : operandHasContent(operand)),
    ),
  );
}

/**
 * A filter counts as present only when some operator key carries a usable
 * operand: the builder seeds a degenerate rule on mount (`starts_with` with an
 * empty prefix over a dangling `resource.after.` path) and an emptied builder
 * can emit a bare `{ or: [] }` shell — both must read as "no filter".
 * @param {Object} filter IGA filter (operator keys with rule arrays)
 * @returns {Boolean} whether any rule constrains anything
 */
function filterHasContent(filter) {
  return Object.values(filter ?? {}).some((rules) => rulesHaveContent(rules));
}

/**
 * Collects every `literal` value in a rule's operator payload — the value side
 * of a rule wraps its editable value as `{ literal: ... }` one level under the
 * operator's value key (`prefix`, `right`, `search_string`, …), while field
 * paths (`value`, `left`, `in_string_array`) stay plain strings. Unary rules
 * and field-to-field comparisons carry no literal at all.
 * @param {Object} payload operand of an IGA rule under an operator key
 * @param {Array} found accumulator of literal values
 * @returns {Array} the literal values found
 */
function collectLiterals(payload, found = []) {
  if (!payload || typeof payload !== 'object') return found;
  Object.values(payload).forEach((value) => {
    if (value && typeof value === 'object') {
      if (Object.prototype.hasOwnProperty.call(value, 'literal')) found.push(value.literal);
      else collectLiterals(value, found);
    }
  });
  return found;
}

/**
 * Whether every value-bearing rule in an IGA filter carries a non-empty value:
 * a blank literal (value left blank in the builder) matches every object of
 * the type, so it must not count as a constraint. Group keys (`and`/`or`)
 * recurse into their rule arrays; unary rules (is_null/is_not_null) and
 * field-to-field comparisons carry no literal and are always complete.
 * @param {Object} filter IGA filter (operator keys with rule arrays)
 * @returns {Boolean} whether all value-bearing rules have values
 */
function filterHasValues(filter) {
  if (!filter || typeof filter !== 'object') return true;
  return Object.entries(filter).every(([key, value]) => {
    if (key === 'and' || key === 'or') {
      return Array.isArray(value) && value.every((rule) => filterHasValues(rule));
    }
    return collectLiterals(value).every((literal) => literal !== '' && literal !== undefined && literal !== null);
  });
}

// Account/agent events fire over the whole population when unfiltered, so a
// subset filter is mandatory there (IGA-5159); user events keep the radio.
const filterRequired = computed(() => ['account', 'agent'].includes(resolvedEntityType.value));

// Save stays disabled until the filter exists AND the builder reports valid;
// for optional-filter entities the builder alone drives validity (unchanged).
// Value completeness is checked too: a blank value matches every object of the
// type, and hydration resets builderValid without the builder re-validating.
const filterValid = computed(() => (!filterRequired.value
  || (filterHasContent(formFields.filter) && filterHasValues(formFields.filter))) && builderValid.value);

/**
 * Filter-builder prefix (`${prefix}.${before|after}.${field}`) — see
 * EventEditManager's schemaResource. Falls back to the entity type.
 */
const resolvedSchemaResource = computed(() => props.schemaResource || resolvedEntityType.value);

/** Entity UI metadata; defaults preserve the pre-genericization user rendering. */
const entityMeta = computed(() => getEventEntityMeta(resolvedEntityType.value, props.mutationType));

// Temporal filters are only meaningful for update mutations of any entity.
const showTemporalValueField = computed(() => props.mutationType === 'update');

// watchers
watch(
  () => props.value,
  (val, oldVal) => {
    if (isEqual(val, oldVal)) return;
    Object.keys(val).forEach((field) => {
      formFields[field] = val[field];
    });
    userFilterSelection.value = Object.keys(formFields.filter).length;
    // an externally supplied value (edit-flow hydration) supersedes any stale
    // builder verdict; normal builder interaction round-trips same-ref and
    // never reaches this watcher
    builderValid.value = true;
  },
  { immediate: true, deep: true },
);

// Re-emit validity whenever its inputs change; the filter builder itself only
// emits on user interaction, so without this an initially-empty required filter
// would never disable save.
watch(filterValid, (valid) => emit('toggle-valid', valid), { immediate: true });

watch(
  () => formFields,
  (val) => emit('input', val),
  { deep: true },
);
</script>
