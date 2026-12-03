<!-- Copyright (c) 2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <section class="mb-4">
    <FrGovResourceMultiselect
      :label="$t('common.owners')"
      name="resource-request-owners"
      :option-function="optionFunction"
      :preloaded-options="preloadedOptions"
      :query-param-function="queryParamFunction"
      :read-only="readOnly"
      resource="user"
      :resource-function="getIgaUsers"
      :value="ownerIds"
      @input="updateOwners" />
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { getUsers } from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import FrGovResourceMultiselect from '@forgerock/platform-shared/src/components/governance/GovResourceMultiselect';
import { getDefaultGovOption } from '@forgerock/platform-shared/src/utils/governance/select';

const emit = defineEmits(['input']);
const props = defineProps({
  actors: {
    type: [Array, String],
    default: () => [],
  },
  displayData: {
    type: Object,
    default: () => ({}),
  },
  readOnly: {
    type: Boolean,
    default: false,
  },
});

const actorIds = computed(() => (Array.isArray(props.actors) ? props.actors : [props.actors].filter(Boolean)));
const ownerIds = computed(() => actorIds.value.map((id) => id.split('/').pop()));
const optionFunction = (user) => getDefaultGovOption(user, 'user');
function getIgaUsers(_resource, params) {
  return getUsers(params);
}
const preloadedOptions = computed(() => actorIds.value
  .filter((id) => props.displayData[id])
  .map((id) => getDefaultGovOption({ ...props.displayData[id], id: id.split('/').pop() }, 'user')));

function queryParamFunction(queryString, _resource, isInitialValueQuery) {
  const params = { pageSize: 10, sortBy: 'userName', sortDir: 'asc' };
  if (isInitialValueQuery) {
    return { _queryFilter: `id eq '${queryString.split('/').pop().replace(/'/g, "\\'")}'`, pageSize: 1 };
  }
  if (queryString) {
    const escapedQuery = queryString.replace(/"/g, '\\"');
    params._queryFilter = ['givenName', 'sn', 'userName', 'mail']
      .map((field) => `${field} co "${escapedQuery}"`)
      .join(' or ');
  }
  return params;
}

function updateOwners(ids) {
  emit('input', ids.map((id) => `managed/user/${id}`));
}
</script>
