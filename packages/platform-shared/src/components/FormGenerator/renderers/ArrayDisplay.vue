<!-- Copyright (c) 2021-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <FrField
    class="pb-1 mb-4"
    :description="uiSchema.description"
    :disabled="uiSchema.disabled || uiSchema.readonly"
    :is-html="uiSchema.isHtml"
    :label="uiSchema.label"
    :name="nameProp ? uiSchema[nameProp] : uiSchema.label || uiSchema.id"
    :options="arrayOptions"
    :taggable="uiSchema.taggable"
    :type="arrayType"
    :allow-empty="uiSchema.allowEmpty"
    :internal-search="uiSchema.internalSearch"
    :validation="uiSchema.validation"
    :value="uiSchema.value"
    @search-change="onSearchChange"
    @input="updateValue">
    <template
      v-for="(key, slotName) in $slots"
      #[slotName]="slotData">
      <slot
        :name="slotName"
        v-bind="slotData" />
    </template>
  </FrField>
</template>
<script>
import FrField from '@forgerock/platform-shared/src/components/Field';

export default {
  name: 'ArrayDisplay',
  components: {
    FrField,
  },
  // declared so the parent's search-change listener is consumed here rather
  // than also falling through to the root FrField as a second binding
  emits: ['update:model', 'search-change'],
  props: {
    /**
     * Schema for field
     */
    uiSchema: {
      type: Object,
      default: () => ({}),
    },
    /**
     * Path to property in model
     */
    path: {
      type: String,
      default: '',
    },
    /**
     * Name property to use for the field
     * If not provided, it will default to uiSchema.label or uiSchema.id
     */
    nameProp: {
      type: String,
      default: '',
    },
  },
  computed: {
    arrayType() {
      if (this.uiSchema.type === 'array') {
        return 'tag';
      }
      if (this.uiSchema.type === 'select') {
        return 'select';
      }
      return 'multiselect';
    },
    arrayOptions() {
      const { options } = this.uiSchema;
      if (!options) {
        return [];
      }
      return options;
    },
  },
  methods: {
    updateValue(value) {
      this.$emit('update:model', {
        path: this.path,
        value,
      });
    },
    // undefined internalSearch keeps FrField's default (client-side search);
    // callers opt into server search by setting internalSearch: false on the field
    onSearchChange(value) {
      if (this.uiSchema.internalSearch === false) {
        this.$emit('search-change', { path: this.path, value });
      }
    },
  },
};
</script>
