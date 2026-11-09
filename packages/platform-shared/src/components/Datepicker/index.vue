<!-- Copyright (c) 2020-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <BFormDatepicker
    ref="datePicker"
    data-testid="datepicker"
    v-model="inputValue"
    v-calendar-grid
    v-bind="$attrs"
    v-on="$listeners"
    hide-header
    label-help=""
    menu-class="shadow-lg"
    :class="{'input-has-value': value, 'fr-field-error': errors.length > 0}"
    :label-selected="placeholder"
    :placeholder="placeholder"
    @shown="onShown"
    @hidden="deactivateFocusTrap">
    <template #button-content>
      <span class="sr-only">
        {{ $t('common.dateTimePicker.openCalendar') }}
      </span>
      <FrIcon
        name="calendar_today"
      />
    </template>
    <template #nav-prev-year>
      <FrIcon
        name="first_page"
      />
    </template>
    <template #nav-prev-month>
      <FrIcon
        name="chevron_left"
      />
    </template>
    <template #nav-this-month>
      <FrIcon
        name="calendar_today"
      />
    </template>
    <template #nav-next-month>
      <FrIcon
        name="chevron_right"
      />
    </template>
    <template #nav-next-year>
      <FrIcon
        name="last_page"
      />
    </template>
  </BFormDatepicker>
  <FrValidationError
    class="error-messages flex-grow-1"
    :aria-label="$t('common.validationErrorsLabel')"
    :validator-errors="errors" />
</template>

<script>
import {
  BFormDatepicker,
} from 'bootstrap-vue';

import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrValidationError from '@forgerock/platform-shared/src/components/ValidationErrorList';
import calendarGrid from '@forgerock/platform-shared/src/directives/calendarGrid';
import DatepickerFocusTrapMixin from '@forgerock/platform-shared/src/mixins/DatepickerFocusTrapMixin';
import { useField } from 'vee-validate';
import { toRef } from 'vue';
import { v4 as uuid } from 'uuid';

/**
 * Bootstrap datepicker with custom icons, default values set.
 */
export default {
  name: 'Datepicker',
  directives: {
    'calendar-grid': calendarGrid,
  },
  components: {
    BFormDatepicker,
    FrIcon,
    FrValidationError,
  },
  mixins: [DatepickerFocusTrapMixin],
  props: {
    /**
     * @model String representation of date. Format YYYY-MM-DD
     */
    value: {
      type: String,
      default: '',
    },
    /**
     * Text label. Floats when a value is selected.
     */
    placeholder: {
      type: String,
      default: '',
    },
    /**
     * Accessible name for the date picker dialog. Falls back to the generic
     * "Select date" when not provided — useful for distinguishing multiple
     * date pickers on one form.
     */
    dialogLabel: {
      type: String,
      default: '',
    },
    /* Vee-validate validation types to check against
    */
    validation: {
      type: [String, Object],
      default: '',
    },
    /**
     * Whether error validation should happen when this component renders
     */
    validationImmediate: {
      type: Boolean,
      default: false,
    },
    name: {
      type: String,
      required: true,
      default: () => uuid(),
    },
  },
  setup(props) {
    const {
      value: inputValue, errors,
    } = useField(() => `${props.name}-id-${uuid()}`, toRef(props, 'validation'), { validateOnMount: props.validationImmediate, initialValue: props.value });

    return {
      inputValue, errors,
    };
  },
  computed: {
    datePickerDialogLabel() {
      return this.dialogLabel || this.$t('common.dateTimePicker.selectDate');
    },
  },
  methods: {
    onShown() {
      this.fixDatePickerDialogLabel();
      this.activateFocusTrap();
    },
    removeWrapperRole() {
      // bootstrap-vue hardcodes role="group" on the wrapper div, which is unnecessary
      // and can confuse assistive technology — strip it if the library re-applies it.
      const pickerEl = this.$refs.datePicker?.$el;
      if (pickerEl?.getAttribute?.('role') === 'group') {
        pickerEl.removeAttribute('role');
      }
    },
    fixDatePickerDialogLabel() {
      this.$nextTick(() => {
        this.$nextTick(() => {
          // The template has multiple root nodes, so $el is a fragment anchor without
          // querySelector — resolve the picker element from the component reference.
          const pickerEl = this.$refs.datePicker?.$el;
          const dialog = pickerEl?.querySelector?.('.dropdown-menu');
          if (dialog) {
            dialog.removeAttribute('aria-labelledby');
            dialog.setAttribute('aria-label', this.datePickerDialogLabel);
          }
        });
      });
    },
  },
  mounted() {
    // The dialog div is rendered at mount (hidden via CSS until opened), so label it now.
    // bootstrap-vue focuses the menu *before* emitting `shown`, so fixing only on @shown
    // would let focus land on an unnamed dialog on first open.
    this.removeWrapperRole();
    this.fixDatePickerDialogLabel();
  },
  updated() {
    this.removeWrapperRole();
  },
  watch: {
    inputValue(newValue) {
      this.$emit('input', newValue);
    },
  },
};
</script>

<style lang="scss" scoped>
.fr-field-error {
  border: 1px solid $red !important;
}
// floating label support
.input-has-value {
  :deep(label) {
    padding-top: 1.25rem;
    padding-bottom: 0.25rem;
    position: relative;

    .sr-only {
      width: auto;
      height: auto;
      padding-top: 0.25rem;
      padding-bottom: 0.25rem;
      margin: 0;
      overflow: hidden;
      clip: auto;
      top: 0;
      left: 0.25rem;
      font-size: 12px;
      color: $gray-600;
    }
  }
}

// remove blue border of calendar grid
.b-form-datepicker {
  :deep(.form-control) {
    border: none;
    box-shadow: none;
    overflow: hidden;
  }

  // Toggle paints before the sibling value label, whose opaque background covers its focus ring.
  :deep(> button) {
    z-index: 1;
  }
}

:deep(.b-calendar-grid-help) {
  border-top: none !important;
}

.dropdown {
  padding: 0;
}
</style>
