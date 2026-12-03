<!-- Copyright (c) 2025-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div>
    <div class="px-4 pb-4">
      <FrFormBuilder
        v-if="form && !isLoadingForm"
        v-model:model-value="formValue"
        :display-data="displayData"
        :form="form.form"
        :read-only="readOnly"
        @is-valid="isValidForm = $event" />
      <FrResourceOwners
        v-if="showOwnerChanges"
        :actors="requestedResourceActors"
        :display-data="displayData"
        :read-only="readOnly"
        @input="requestedResourceActors = $event" />
      <FrDefaultFormManager
        v-if="showDefaultForm"
        :display-data="displayData"
        :read-only="readOnly"
        :request-type="requestType"
        :options="defaultFormOptions"
        @input="defaultFormValues = $event" />
      <BCard
        v-if="!form && !showDefaultForm && request?.request?.custom && !isLoadingForm">
        <h3 class="h5 mb-4">
          {{ $t('governance.requestModal.requestDetailsLink') }}
        </h3>
        <BRow
          v-for="(detail, name) in request.request.custom"
          :key="name">
          <BCol
            sm="4"
            class="weight-600">
            {{ name }}
          </BCol>
          <BCol
            sm="8"
            class="mb-3">
            {{ detail || String(detail) }}
          </BCol>
        </BRow>
      </BCard>
    </div>
    <div
      v-if="showSaveButton"
      class="border-top p-4 d-flex justify-content-end">
      <FrButtonWithSpinner
        @click="handleSave()"
        :disabled="savingRequest || !isValidForm"
        :show-spinner="savingRequest"
        variant="primary" />
    </div>
  </div>
</template>

<script setup>
import {
  computed,
  onMounted,
  ref,
} from 'vue';
import { cloneDeep, pickBy } from 'lodash';
import { isSupportedRequestType, requestTypes } from '@forgerock/platform-shared/src/utils/governance/AccessRequestUtils';
import { getApplicationResources } from '@forgerock/platform-shared/src/api/governance/ApplicationsApi';
import { getModifyEntitlementObjectType } from '@forgerock/platform-shared/src/utils/governance/entitlements';
import { getResourceOwnerReferences } from '@forgerock/platform-shared/src/utils/governance/resource';
import { convertRelationshipPropertiesToFormBuilder, convertRelationshipPropertiesToRef } from '@forgerock/platform-shared/src/components/FormEditor/utils/formGeneratorSchemaTransformer';
import { findChanges } from '@forgerock/platform-shared/src/utils/object';
import { useGovernanceStore } from '@forgerock/platform-shared/src/stores/governance';
import useForm from '@forgerock/platform-shared/src/composables/governance/forms';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner/';
import FrDefaultFormManager from '@forgerock/platform-shared/src/components/governance/DefaultLCMForms/DefaultFormManager';
import FrFormBuilder from '@forgerock/platform-shared/src/components/FormEditor/FormBuilder';
import FrResourceOwners from '@forgerock/platform-shared/src/components/governance/RequestDetails/ResourceOwners';
import { BCard, BCol, BRow } from 'bootstrap-vue';

const { schema, setSchema } = useGovernanceStore();
const emit = defineEmits(['save', 'formResolved']);

// account LCM requests resolve their form through the application/object-type
// assignment (application/{id}/{objectType}/{operation}) rather than the
// request-type assignment used by other custom request types.
const accountLcmRequestTypes = ['createAccount', 'modifyAccount'];

const props = defineProps({
  isApproval: {
    type: Boolean,
    default: false,
  },
  readOnly: {
    type: Boolean,
    default: false,
  },
  request: {
    type: Object,
    required: true,
  },
  savingRequest: {
    type: Boolean,
    default: false,
  },
});

const {
  isLoadingForm,
  isValidForm,
  form,
  formTypes,
  formValue,
  getFormDefinitionByType,
} = useForm();

// data
const propertySchema = ref({});

// default form data
const defaultFormOptions = ref({});
const defaultFormValues = ref({});
const requestedResourceActors = ref([]);
const showDefaultForm = ref(false);

// computed
const phaseId = computed(() => props.request.phases?.[0]?.name);
const requestType = computed(() => props.request.requestType || '');
const isAccountLcmRequest = computed(() => accountLcmRequestTypes.includes(requestType.value));
const displayData = computed(() => props.request._displayData || {});
const isCustomRequestType = computed(() => !isSupportedRequestType(requestType.value));
const showOwnerChanges = computed(() => requestType.value === requestTypes.MODIFY_RESOURCE.value
  && ['actors', 'owner', 'team'].some((key) => props.request.request?.resource?.glossary?.[key] != null));
const showSaveButton = computed(() => (
  (form?.value?.form?.fields
    || requestType.value === requestTypes.MODIFY_ENTITLEMENT.value
    || requestType.value === requestTypes.CREATE_ENTITLEMENT.value
    || requestType.value === requestTypes.CREATE_USER.value
    || requestType.value === requestTypes.MODIFY_USER.value
    || requestType.value === requestTypes.MODIFY_RESOURCE.value
  ) && !props.readOnly));

/**
 * Gets and sets the form definition for a given request.
 * If in approvals, attempt to show workflow form if available.
 * If not, fall back to the default form based on request type.
 *
 * @param {Object} request - The request object containing details about the request.
 */
async function setFormDefinition(request) {
  // workflow form
  if (props.isApproval && request.workflow?.id) {
    await getFormDefinitionByType(formTypes.WORKFLOW, { workflowId: request.workflow?.id, phaseId: phaseId.value });
    if (form.value) return;
  }

  // account LCM requests use the application's assigned form, keyed by the
  // object type and operation carried in the request's account block
  if (isAccountLcmRequest.value) {
    const { applicationId, objectType } = request.request?.account || {};
    if (applicationId && objectType) {
      await getFormDefinitionByType(formTypes.APPLICATION, {
        applicationId,
        objectType,
        operation: requestType.value === 'createAccount' ? 'create' : 'update',
      });
    }
    return;
  }

  switch (requestType.value) {
    case requestTypes.CREATE_USER.value:
      await getFormDefinitionByType(formTypes.LCM, { lcmType: 'user', operation: 'create' });
      return;
    case requestTypes.MODIFY_USER.value:
      await getFormDefinitionByType(formTypes.LCM, { lcmType: 'user', operation: 'update' });
      return;
    case requestTypes.DELETE_USER.value:
      await getFormDefinitionByType(formTypes.LCM, { lcmType: 'user', operation: 'delete' });
      return;
    case requestTypes.ACCOUNT_GRANT.value:
      await getFormDefinitionByType(formTypes.APPLICATION, { application: request.application, applicationId: request.application.id });
      break;
    default:
      // custom request
      if (!props.isApproval && isCustomRequestType.value) {
        await getFormDefinitionByType(formTypes.CUSTOM, { requestTypeId: requestType.value });
      }
      break;
  }
}

/**
 * Sets the form values based on the request type
 *
 * @param {Object} request - The request object containing details about the request.
 */
async function setFormValues(request) {
  let userValues;
  // account LCM requests: the assigned form's model mirrors the submitted account
  // block (owner keys at the top level, attributes under object, glossary nested)
  if (isAccountLcmRequest.value) {
    if (form.value) {
      const {
        applicationId,
        objectType,
        accountId,
        ...modelSource
      } = request.request?.account || {};
      formValue.value = modelSource;
    }
    return;
  }
  switch (requestType.value) {
    case requestTypes.ACCOUNT_GRANT.value:
      formValue.value = request.request?.common?.blob?.form || {};
      return;
    case requestTypes.CREATE_USER.value:
    case requestTypes.MODIFY_USER.value:
      await setSchema('managed/alpha_user');
      propertySchema.value = schema['managed/alpha_user'].properties;
      userValues = requestType.value === requestTypes.CREATE_USER.value
        ? request.request?.user?.object
        : {
          ...request.user,
          ...request.request?.user?.object,
        };
      if (form.value) {
        formValue.value = {
          common: request.request?.common || {},
          custom: request.request?.custom || {},
          user: convertRelationshipPropertiesToFormBuilder(userValues || {}, propertySchema.value),
        };
      } else {
        defaultFormOptions.value = {
          userValues: userValues || {},
        };
        if (requestType.value === requestTypes.MODIFY_USER.value) {
          defaultFormOptions.value.userId = request.request.user?.userId;
        }
        showDefaultForm.value = true;
      }
      return;
    case requestTypes.DELETE_USER.value:
      if (form.value) formValue.value = request.request || {};
      return;
    case requestTypes.MODIFY_ENTITLEMENT.value:
    case requestTypes.CREATE_ENTITLEMENT.value:
      defaultFormOptions.value = {
        entitlement: {
          entitlement: { ...request.request?.entitlement?.object || {} },
          glossary: { idx: { '/entitlement': request.request?.entitlement?.glossary || {} } },
        },
        applicationId: request.application.id,
        objectType: requestType.value === requestTypes.CREATE_ENTITLEMENT.value
          ? request.request?.entitlement?.objectType
          : getModifyEntitlementObjectType(request),
      };
      showDefaultForm.value = true;
      break;
    case requestTypes.MODIFY_RESOURCE.value: {
      requestedResourceActors.value = getResourceOwnerReferences(request.request?.resource?.glossary);
      defaultFormOptions.value = {
        resource: request.request?.resource?.object || {},
        glossary: request.request?.resource?.glossary || {},
        applicationId: request.resource?.applicationId,
        objectType: request.resource?.objectType,
      };
      showDefaultForm.value = true;
      break;
    }
    case requestTypes.DELETE_RESOURCE.value: {
      await getFormDefinitionByType(formTypes.CUSTOM, { requestTypeId: requestType.value });
      if (form.value) break;

      const resourcePayload = request.request?.resource || {};
      let applicationId = request.resource?.applicationId || resourcePayload.applicationId;
      let objectType = request.resource?.objectType || resourcePayload.objectType;
      let resourceObject = resourcePayload.object;
      const resourceId = request.resource?.resourceId || resourcePayload.resourceId;

      if ((!applicationId || !objectType || !resourceObject) && resourceId) {
        const idParts = resourceId.split('/');
        if (idParts.length >= 3) {
          applicationId = applicationId || idParts[0];
          objectType = objectType || idParts[1];
        }
        if (!resourceObject && applicationId && objectType) {
          try {
            const { data } = await getApplicationResources(applicationId, {
              // escape queryFilter string-literal characters in the stored id
              queryFilter: `id eq "${resourceId.replace(/(["\\])/g, '\\$1')}"`,
              pageSize: 1,
            });
            const record = data?.result?.[0];
            resourceObject = record?.sourceObject || (record?.id ? record : null);
          } catch (error) {
            resourceObject = null;
          }
        }
      }

      if (applicationId && objectType && resourceObject) {
        defaultFormOptions.value = {
          resource: resourceObject,
          applicationId,
          objectType,
        };
        showDefaultForm.value = true;
      }
      break;
    }
    default:
      // custom request form
      if (isCustomRequestType.value) {
        formValue.value = request.request || {};
      }
      break;
  }
}

/**
 * Retrieves the form for the specified item.
 *
 * @param {Object} item - The item for which to retrieve the form.
 */
async function getForm(request) {
  const clonedRequest = cloneDeep(request);

  try {
    await setFormDefinition(clonedRequest);
    await setFormValues(clonedRequest);
  } finally {
    isLoadingForm.value = false;
    // tells the parent whether an assigned form was found so it can drop its OOTB form
    emit('formResolved', Boolean(form.value || showDefaultForm.value));
  }
}

function getUserRequestPayload(originalRequest, updatedRequest) {
  const clonedRequest = cloneDeep(originalRequest);
  const userObject = { ...updatedRequest.user };
  const commonObject = { ...updatedRequest.common };
  const customObject = { ...updatedRequest.custom };

  // merges updated request values into the cloned request
  clonedRequest.request = {
    common: {
      ...clonedRequest.request.common,
      ...commonObject,
    },
    custom: {
      ...clonedRequest.request.custom,
      ...customObject,
    },
    user: {
      ...clonedRequest.request.user,
    },
  };

  // user object values should only contain changes that differ from the original request
  if (requestType.value === requestTypes.MODIFY_USER.value || requestType.value === requestTypes.CREATE_USER.value) {
    const userComparison = pickBy(clonedRequest.user, (value, key) => Object.keys(userObject).includes(key));
    const changedValues = findChanges(userObject, userComparison);
    const userPayload = {};
    changedValues.forEach((change) => {
      userPayload[change.name] = change.value;
    });

    clonedRequest.request.user.object = {
      ...clonedRequest.request.user.object,
      ...convertRelationshipPropertiesToRef(userPayload, propertySchema.value),
    };
  }

  return clonedRequest.request;
}

/**
 * Generates the entitlement request payload.
 *
 * @param {Object} requestPayload - The initial request payload object.
 * @param {Object} glossary - A glossary object containing relevant terms and definitions.
 * @param {Object} object - An object containing additional data required for the request.
 * @returns {Object} - The modified request payload with entitlement details.
 */
function getEntitlementRequestPayload(requestPayload, glossary, object) {
  requestPayload.request.entitlement = {
    ...requestPayload.request.entitlement,
    object: {
      ...requestPayload.request.entitlement.object,
      ...object,
    },
    glossary: {
      ...requestPayload.request.entitlement.glossary,
      ...glossary,
    },
  };
  return requestPayload.request;
}

/**
 * Merges edited resource values into the request payload.
 *
 * @param {Object} requestPayload - The cloned original request.
 * @param {Object} object - The edited resource object.
 * @param {String[]} actors - The requested owner references, when editing owners.
 * @param {Object} glossary - Edited non-owner glossary values.
 * @returns {Object} - The modified request payload with resource details.
 */
function getResourceRequestPayload(requestPayload, object = {}, actors, glossary) {
  requestPayload.request.resource = {
    ...requestPayload.request.resource,
    object: {
      ...requestPayload.request.resource?.object,
      ...object,
    },
  };
  if (glossary) {
    requestPayload.request.resource.glossary = {
      ...requestPayload.request.resource.glossary,
      ...glossary,
    };
  }
  if (actors) {
    requestPayload.request.resource.glossary = {
      ...requestPayload.request.resource.glossary,
      actors,
    };
  }
  return requestPayload.request;
}

/**
 * Emits the save event with the current form values.
 * Builds the request payload based on the request type and form values.
 */
async function handleSave() {
  const clonedRequest = cloneDeep(props.request);
  let requestPayload = {};

  // account LCM requests: merge the form's model back into the submitted account
  // block (modelSource keys at the top level, glossary nested) and emit the whole
  // request, matching the payload shape the request was submitted with
  if (isAccountLcmRequest.value) {
    const {
      applicationId,
      objectType,
      accountId,
      ...modelSource
    } = clonedRequest.request?.account || {};
    requestPayload = {
      ...clonedRequest.request,
      account: {
        applicationId,
        objectType,
        ...(accountId ? { accountId } : {}),
        ...modelSource,
        ...formValue.value,
      },
    };
    emit('save', requestPayload);
    return;
  }

  if (isCustomRequestType.value) {
    requestPayload = formValue.value;
    emit('save', requestPayload);
    return;
  }

  // OOTB request types
  switch (requestType.value) {
    case requestTypes.CREATE_USER.value:
    case requestTypes.MODIFY_USER.value:
    case requestTypes.DELETE_USER.value:
      requestPayload = form.value
        ? getUserRequestPayload(clonedRequest, formValue.value)
        : getUserRequestPayload(clonedRequest, { user: defaultFormValues.value });
      break;
    case requestTypes.CREATE_ENTITLEMENT.value:
    case requestTypes.MODIFY_ENTITLEMENT.value:
      requestPayload = getEntitlementRequestPayload(clonedRequest, defaultFormValues.value.glossary, defaultFormValues.value.entitlement);
      break;
    case requestTypes.ACCOUNT_GRANT.value:
      requestPayload = cloneDeep(props.request.request);
      if (!requestPayload.common.blob) requestPayload.common.blob = {};
      requestPayload.common.blob.form = {
        ...requestPayload.common.blob.form,
        ...formValue.value,
      };
      break;
    case requestTypes.MODIFY_RESOURCE.value:
      requestPayload = getResourceRequestPayload(
        clonedRequest,
        defaultFormValues.value.resource,
        showOwnerChanges.value ? requestedResourceActors.value : undefined,
        defaultFormValues.value.glossary,
      );
      break;
    default:
      requestPayload = cloneDeep(props.request.request);
      break;
  }
  emit('save', requestPayload);
}

onMounted(() => {
  getForm(props.request);
});
</script>
