<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <VeeForm
    v-slot="{ meta: { valid } }"
    as="span">
    <BModal
      id="editAccountModal"
      size="lg"
      no-close-on-backdrop
      title-class="h5"
      title-tag="h2"
      :static="isTesting"
      :title="$t('governance.accounts.editAccount.title')"
      @show="onModalShow"
      @hidden="resetModal">
      <FrSpinner
        v-if="isLoading"
        class="py-5" />
      <template v-else>
        <template v-if="form">
          <FrFormBuilder
            v-model:model-value="formValue"
            :form="scopedForm.form"
            :read-only="false"
            @is-valid="isValidForm = $event" />
        </template>
        <template v-else>
          <BCard
            v-if="Object.keys(accountSchema).length"
            class="mb-4 form-section">
            <h3 class="h5 mb-4">
              {{ $t('governance.accounts.editAccount.accountAttributes') }}
            </h3>
            <FrEntitlementEditForm
              :entitlement-schema="accountSchema"
              :model-value="accountValues"
              :display-names="entitlementDisplayNames"
              :application-id="applicationId"
              :entitlement-attributes="entitlementAccountAttributes"
              @update:modelValue="accountValues = $event" />
          </BCard>
          <BCard
            v-if="glossarySchema.length"
            class="mb-4 form-section">
            <h3 class="h5 mb-4">
              {{ $t('governance.entitlements.glossaryAttributes') }}
            </h3>
            <FrGlossaryEditForm
              :glossary-schema="glossarySchema.filter((attribute) => attribute.name !== 'accountType')"
              :model-value="glossaryValues"
              :read-only="false"
              @update:modelValue="glossaryValues = $event" />
          </BCard>
          <p
            v-if="!Object.keys(accountSchema).length && !glossarySchema.length"
            class="text-center text-muted"
            data-testid="edit-account-no-properties">
            {{ $t('governance.accounts.editAccount.noPropertiesAvailable') }}
          </p>
        </template>
      </template>
      <template #modal-footer="{ cancel }">
        <BButton
          variant="link"
          :disabled="isSaving"
          @click="cancel()">
          {{ $t('common.cancel') }}
        </BButton>
        <FrButtonWithSpinner
          :button-text="$t('common.save')"
          :disabled="isLoading || isSaving || !valid || (form && !isValidForm)"
          :show-spinner="isSaving"
          :spinner-text="$t('common.saving')"
          @click="saveAccountEdits" />
      </template>
    </BModal>
    <FrRequestSubmitSuccessModal
      :request-id="requestId"
      :success-text="$t('governance.accounts.editAccount.success')"
      :is-testing="isTesting" />
  </VeeForm>
</template>

<script setup>
import { computed, ref, nextTick } from 'vue';
import { Form as VeeForm } from 'vee-validate';
import {
  intersection, invert, omit, pickBy,
} from 'lodash';
import {
  BButton,
  BCard,
  BModal,
} from 'bootstrap-vue';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner';
import FrEntitlementEditForm from '@forgerock/platform-shared/src/components/governance/EntitlementEditForm';
import FrFormBuilder from '@forgerock/platform-shared/src/components/FormEditor/FormBuilder';
import FrGlossaryEditForm from '@forgerock/platform-shared/src/components/governance/GlossaryEditForm';
import FrRequestSubmitSuccessModal from '@forgerock/platform-shared/src/components/governance/LCM/RequestSubmitSuccessModal';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import useBvModal from '@forgerock/platform-shared/src/composables/bvModal';
import useForm from '@forgerock/platform-shared/src/composables/governance/forms';
import { getAccountById, getAccountEntitlements } from '@forgerock/platform-shared/src/api/governance/AccountApi';
import { getApplication, getObjectTypeSchema } from '@forgerock/platform-shared/src/api/governance/ApplicationsApi';
import { submitCustomRequest } from '@forgerock/platform-shared/src/api/governance/AccessRequestApi';
import {
  getEntitlementAccountAttributes,
  getEntitlementAccountValue,
  getEntitlementAttributesFromSchema,
  getEntitlementScopeClauses,
  getObjectTypeFromAccountId,
  getAccountAttribute,
} from '@forgerock/platform-shared/src/utils/governance/entitlements';
import { getGlossarySchema } from '@forgerock/platform-shared/src/utils/governance/glossary';
import { showErrorMessage } from '@forgerock/platform-shared/src/utils/notification';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import i18n from '@/i18n';

const props = defineProps({
  currentItem: {
    type: Object,
    default: null,
  },
  isTesting: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['account-saved']);

const { bvModal } = useBvModal();
const {
  form,
  formTypes,
  formValue,
  isValidForm,
  getFormDefinitionByType,
  setDefaultFormValues,
} = useForm();

const account = ref(null);
const accountSchema = ref({});
const accountValues = ref({});
const accountOwnerValues = ref({});
const entitlementDisplayNames = ref({});
const grantEntitlementAttributes = ref({});
const applicationEntitlementAttributes = ref({});
// entitlement attributes the object-type schema itself identifies through
// isEntitlement plus reference.objectType (e.g. an 'Entitlements' array
// referencing 'Entitlement') or the connector's nonAccountObject name
const schemaEntitlementAttributes = ref({});
// raw grants held until the application lookup resolves, so display-name
// mapping can use the application's accountAttribute ↔ object type mapping
const grantsForMapping = ref([]);
const applicationId = ref('');
const objectType = ref('');
const glossarySchema = ref([]);
const glossaryValues = ref({});
const requestId = ref('');
const isLoading = ref(false);
const isSaving = ref(false);
const userStore = useUserStore();
// matches the delete flows: only an admin submission is marked for auto-approval
const isAdmin = computed(() => userStore.adminUser);

// Identification of entitlement-backed fields merges three sources: the
// application's object types (authoritative but only when the lookup succeeds),
// the account's own grants (smaller coverage, but no extra request), and the
// schema's isEntitlement/reference properties. Any one is enough to turn on
// catalog search for the fields it identifies.
const entitlementAccountAttributes = computed(() => ({
  ...grantEntitlementAttributes.value,
  ...applicationEntitlementAttributes.value,
  // the schema flag cannot override a mapped object type, but it fills the
  // fields no mapping or grant names
  ...Object.fromEntries(Object.entries(schemaEntitlementAttributes.value)
    .filter(([attribute]) => !grantEntitlementAttributes.value[attribute]
      && !applicationEntitlementAttributes.value[attribute])),
}));

/**
 * The form's fields with catalog scoping enforced on every entitlement-typed
 * field: the form author's queryFilter may be empty or unscoped, so the
 * account's application clause is always ANDed in, with the field's entitlement
 * object type added when the attribute is identified — searches must only
 * return entitlements tied to this account's application (mirroring the
 * fallback path's always-scoped queries). A plain (enumerated) multiselect
 * bound to an identified attribute is promoted to a catalog picker: without
 * promotion its enumerated options render a dropdown that never queries the
 * catalog.
 */
const scopedForm = computed(() => {
  if (!form.value?.form?.fields) return form.value;
  const objectTypesByField = {};
  Object.entries(entitlementAccountAttributes.value).forEach(([attribute, entitlementObjectType]) => {
    // form models nest attribute fields under object.<attribute>
    objectTypesByField[`object.${attribute}`] = entitlementObjectType;
  });
  const fields = form.value.form.fields.map((row) => {
    if (!row.fields?.length) return row;
    const scopedRow = { ...row, fields: [...row.fields] };
    scopedRow.fields.forEach((field, index) => {
      const isPickerType = field.type === 'multiselect' || field.type === 'select';
      const identified = field.options?.object === 'entitlement' || objectTypesByField[field.model];
      if (!isPickerType || !identified) return;
      const clauses = getEntitlementScopeClauses(applicationId.value, objectTypesByField[field.model]);
      if (!clauses.length) return;
      // promoting an enumerated multiselect replaces its array of static
      // options with the object form the catalog picker reads
      const base = Array.isArray(field.options) ? {} : (field.options || {});
      scopedRow.fields[index] = {
        ...field,
        options: {
          ...base,
          object: 'entitlement',
          queryFilter: base.queryFilter
            ? `(${base.queryFilter}) and ${clauses.join(' and ')}`
            : clauses.join(' and '),
        },
      };
    });
    return scopedRow;
  });
  return { ...form.value, form: { ...form.value.form, fields } };
});

function resetModal() {
  account.value = null;
  accountSchema.value = {};
  accountValues.value = {};
  accountOwnerValues.value = {};
  entitlementDisplayNames.value = {};
  grantEntitlementAttributes.value = {};
  applicationEntitlementAttributes.value = {};
  schemaEntitlementAttributes.value = {};
  grantsForMapping.value = [];
  applicationId.value = '';
  objectType.value = '';
  glossarySchema.value = [];
  glossaryValues.value = {};
  isSaving.value = false;
  // requestId survives the reset: the success modal is shown after this modal
  // hides and still needs it — it is cleared when the edit modal next opens
  setDefaultFormValues();
}

/**
 * Finds the schema-flagged entitlement attribute whose stored values contain
 * the given entitlement id: the schema's isEntitlement flag marks the field
 * and the field stores entitlement ids, so a grant whose id appears among the
 * stored values belongs to that field. Matching compares final segments, so
 * accounts carrying legacy path-shaped values (an entitlement/ or managed/
 * prefix, or the composite catalog id) still match the grant's bare id. Used
 * when no object-type mapping can resolve a grant's attribute.
 * @param {string} rawValue - The grant's account-property entitlement id.
 * @param {string} grantObjectType - The grant's entitlement object type.
 * @returns {string|null} The account attribute name, or null when none matches.
 */
function findFlaggedAttributeForValue(rawValue, grantObjectType) {
  if (!rawValue) return null;
  const rawSegment = rawValue.includes('/') ? rawValue.split('/').pop() : rawValue;
  return Object.keys(accountSchema.value).find((key) => accountSchema.value[key]?.isEntitlement
    && (!entitlementAccountAttributes.value[key]
      || entitlementAccountAttributes.value[key] === grantObjectType)
    && [].concat(accountValues.value[key] || []).some((stored) => {
      if (!stored) return false;
      const storedSegment = stored.includes('/') ? stored.split('/').pop() : stored;
      return storedSegment === rawSegment;
    })) || null;
}

/**
 * Maps the fetched grants into display names and grant-proven attributes: the
 * API does not return item.accountAttribute on grants, so the attribute is
 * derived from the grant's item.objectType via the application's accountAttribute
 * mapping (fetched app first, then the application embedded in the grant).
 * Names are keyed by the account-property id derived from keys.entitlementId.
 * Grants no mapping
 * resolves are attributed by matching their entitlement id against the stored
 * values of schema-flagged (isEntitlement) fields. Safe to run from either
 * fetch's completion — the second call sees both inputs.
 */
function mapGrantDisplayNames() {
  const attributes = applicationEntitlementAttributes.value;
  // attribute name → object type, inverted, to resolve a grant's attribute
  const attributeByObjectType = invert(attributes);
  const displayNames = {};
  const grantAttributes = {};
  grantsForMapping.value.forEach((grant) => {
    const grantObjectType = grant.item?.objectType;
    const rawValue = getEntitlementAccountValue(
      grant,
      Object.values(accountSchema.value).find((property) => property.isEntitlement)?.referencedObjectField,
    );
    const displayName = grant.descriptor?.idx?.['/entitlement']?.displayName
      || grant.entitlement?.displayName;
    if (!grantObjectType || !rawValue) return;
    // the account attribute this grant populates, or null when its object type
    // is not an entitlement-mapped type — such grants are not editable here.
    // Last resort: the schema's isEntitlement-flagged fields match by stored
    // value, since the account stores entitlement ids
    const attribute = grant.item?.accountAttribute
      || attributeByObjectType[grantObjectType]
      || getAccountAttribute(grant)
      || findFlaggedAttributeForValue(rawValue, grantObjectType)
      || null;
    if (!attribute) return;
    grantAttributes[attribute] = grantObjectType;
    displayNames[attribute] = { ...displayNames[attribute], [rawValue]: displayName || rawValue };
  });
  entitlementDisplayNames.value = displayNames;
  grantEntitlementAttributes.value = grantAttributes;
}

/**
 * Loads the account's editable object-type schema, marking non-updateable
 * properties as read-only while keeping them visible.
 */
async function loadAccountSchema() {
  try {
    const { data } = await getObjectTypeSchema(applicationId.value, objectType.value);
    accountSchema.value = pickBy(data?.properties, (value, key) => {
      const flags = value.flags || [];
      value.displayName = value.displayName || key;
      value.readOnly = intersection(flags, ['NOT_UPDATEABLE']).length > 0;
      return true;
    });
    // schema-flagged entitlement fields identify their own catalog scope
    // (reference.objectType or the connector's nonAccountObject name) —
    // harvested here so flagged fields that no app mapping or grant names
    // still get catalog search
    schemaEntitlementAttributes.value = getEntitlementAttributesFromSchema(data?.properties);
    // grants may have mapped before the schema arrived; rerun so isEntitlement-
    // flagged fields can claim their grants via stored-value matching
    mapGrantDisplayNames();
  } catch {
    // schema is optional — fall back to no base editable properties
    accountSchema.value = {};
  }
}

/**
 * Loads the account glossary attribute schema, so defined glossary fields can
 * be edited alongside the account's base properties.
 */
async function loadGlossarySchema() {
  try {
    glossarySchema.value = await getGlossarySchema('account');
  } catch {
    // glossary attributes are optional — show only the base properties
    glossarySchema.value = [];
  }
}

/**
 * Checks for an assigned "update" form for this application/object type and,
 * if found, seeds it with the account's current property and glossary values.
 */
async function loadAssignedForm() {
  await getFormDefinitionByType(formTypes.APPLICATION, {
    application: account.value.application,
    applicationId: applicationId.value,
    objectType: objectType.value,
    operation: 'update',
    setInitialModel: true,
  });
  if (form.value) {
    // Seed the form's blank initial model with the account's stored values. The
    // initial model must be the base of the merge — applying it after would let
    // its empty per-field defaults clobber the account data (owner keys sit at
    // the top level, attributes under object, glossary nested, mirroring the
    // submitted account block shape).
    formValue.value = {
      ...formValue.value,
      ...accountOwnerValues.value,
      object: {
        ...formValue.value.object,
        ...account.value.account,
      },
      glossary: {
        ...formValue.value.glossary,
        ...glossaryValues.value,
      },
    };
  }
}

/**
 * Loads the account's governed entitlement grants and maps each attribute's raw
 * values to their display names, so multi-value fields (e.g. groups) show names
 * instead of target-system ids. Also records which account attributes the grants
 * prove are provisioned through entitlements — a fallback identifier when the
 * application lookup cannot provide the mapping. Grants are optional —
 * attributes keep rendering raw values when the request fails.
 */
async function loadEntitlementDisplayNames(accountId) {
  const fields = { _fields: 'id,application,item,entitlement,descriptor,keys' };
  const entitlementCount = Object.entries(accountValues.value).reduce((count, [attribute, values]) => (
    count + (accountSchema.value[attribute]?.isEntitlement && Array.isArray(values) ? values.length : 0)
  ), 0);
  try {
    const { data } = await getAccountEntitlements(accountId, { pageSize: entitlementCount || 100, ...fields });
    let grants = data.result || [];
    // second fetch for the remainder, mirroring the glossary schema pagination
    if (data.resultCount < data.totalCount) {
      const { data: rest } = await getAccountEntitlements(accountId, {
        pageSize: data.totalCount - data.resultCount,
        pagedResultsOffset: data.resultCount,
        ...fields,
      });
      grants = grants.concat(rest.result || []);
    }
    grantsForMapping.value = grants;
    // the application lookup may already have resolved — map now; if it has
    // not, mapGrantDisplayNames runs again when loadEntitlementAccountAttributes
    // finishes (grants map to attributes only through the application's types)
    mapGrantDisplayNames();
  } catch {
    grantsForMapping.value = [];
    mapGrantDisplayNames();
  }
}

/**
 * Loads the application's object types and maps the account attributes that are
 * provisioned through entitlements to their entitlement object type, so those
 * fields render named options and support catalog search. Optional — the
 * account's grants carry the same mapping when this lookup fails or the payload
 * omits object types.
 */
async function loadEntitlementAccountAttributes() {
  // the plain lookup 404s for disconnected applications, so fall back to the
  // flagged lookup (same convention as the request-details app lookup)
  try {
    const { data } = await getApplication(applicationId.value);
    applicationEntitlementAttributes.value = getEntitlementAccountAttributes(data);
  } catch {
    try {
      const { data } = await getApplication(applicationId.value, { disconnected: true });
      applicationEntitlementAttributes.value = getEntitlementAccountAttributes(data);
    } catch {
      applicationEntitlementAttributes.value = {};
    }
  }
  // the fetched object types are the mapping the grants' display names resolve
  // through, so the grant mapping runs once they are in (grants may still be
  // loading — mapGrantDisplayNames runs again when they arrive)
  mapGrantDisplayNames();
}

/**
 * Loads the full account record and initializes the base schema, glossary
 * attributes, and any assigned update form.
 */
async function initializeModal(item) {
  if (!item) return;
  // the previous submission's request id is stale — clear it before the new load
  requestId.value = '';
  isLoading.value = true;
  try {
    const { data } = await getAccountById(item.id);
    account.value = data;
    applicationId.value = data.application?.id;
    objectType.value = getObjectTypeFromAccountId(data.item, data.keys, data.application?.isDisconnected);
    accountValues.value = data.account || {};
    glossaryValues.value = data.glossary?.idx?.['/account'] || {};
    // owner/type are not shown in the edit modal, but are still seeded — the
    // owner from the account's user, the type from its glossary entry — so the
    // submitted payload round-trips their stored values
    accountOwnerValues.value = {
      ...(data.user?.id ? { userId: data.user.id } : {}),
      ...(glossaryValues.value.accountType ? { accountType: glossaryValues.value.accountType } : {}),
    };
    // the schema identifies which account properties contain entitlement ids,
    // so it must load before sizing the grants query from their stored values
    await loadAccountSchema();
    await Promise.all([
      loadGlossarySchema(),
      loadAssignedForm(),
      loadEntitlementDisplayNames(data.id),
      loadEntitlementAccountAttributes(),
    ]);
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.accounts.failedToLoad'));
  } finally {
    isLoading.value = false;
  }
}

/**
 * Opens the modal: waits one tick so a parent that sets `currentItem` and
 * calls bvModal.show() in the same handler (e.g. Accounts.vue) has its prop
 * update flushed before it is read.
 */
async function onModalShow() {
  await nextTick();
  initializeModal(props.currentItem);
}

/**
 * Submits a request to modify the account. When an assigned form exists it is
 * the sole source of field values (its glossary.* fields land in the model's
 * glossary object); otherwise the stored owner/type values, base properties,
 * and standalone glossary editor are used. On success the confirmation modal
 * links to the created request, mirroring the createAccount flow.
 */
async function saveAccountEdits() {
  isSaving.value = true;
  try {
    // admin context marks the request for auto-approval by the backend workflow
    const common = {
      ...(isAdmin.value ? { context: { type: 'admin' } } : {}),
    };
    if (!form.value) {
      common.justification = i18n.global.t('governance.lcm.justification.modifyAccount');
    }
    // nulls are unset values, not submittable data — a stored null (or a
    // form field left empty) must not round-trip into the request payload
    const glossary = pickBy(
      form.value ? formValue.value.glossary : glossaryValues.value,
      (value) => value !== null,
    );
    const { data } = await submitCustomRequest('modifyAccount', {
      common,
      custom: {},
      account: {
        accountId: props.currentItem?.keys?.accountId,
        applicationId: applicationId.value,
        objectType: objectType.value,
        ...(form.value ? omit(formValue.value, ['glossary']) : {
          ...accountOwnerValues.value,
          object: accountValues.value,
        }),
        ...(Object.keys(glossary || {}).length ? { glossary } : {}),
      },
    });
    requestId.value = data.id;
    emit('account-saved');
    bvModal.value.hide('editAccountModal');
    bvModal.value.show('successful-submit');
  } catch (error) {
    showErrorMessage(error, i18n.global.t('governance.request.requestError'));
  } finally {
    isSaving.value = false;
  }
}

</script>
