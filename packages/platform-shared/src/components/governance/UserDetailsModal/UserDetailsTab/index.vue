<!-- Copyright (c) 2023-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div class="p-4">
    <dl
      class="row"
      v-for="name in propertiesToDisplay"
      :key="name"
      :data-testid="name">
      <dt class="col-lg-4">
        {{ getLabelForProperty(name) }}
      </dt>
      <dd class="col-lg-8 mb-4">
        <template v-if="name === 'manager' && !isEmpty(manager)">
          <BMedia>
            <template #aside>
              <BImg
                class="mt-2"
                height="24"
                width="24"
                :alt="$t('common.avatar')"
                aria-hidden
                :src="safeImageSrc(manager.profileImage, require('@forgerock/platform-shared/src/assets/images/avatar.png'))" />
            </template>
            <div
              class="media-body">
              <h5
                class="mb-0 text-dark text-truncate">
                {{ $t('common.userFullName', { givenName: manager.givenName, sn: manager.sn }) }}
              </h5>
              <small class="text-truncate d-block">
                {{ manager.userName }}
              </small>
              <small class="text-truncate d-block">
                {{ manager.mail }}
              </small>
            </div>
          </BMedia>
        </template>
        <template v-else>
          {{ user[name] || blankValueIndicator }}
        </template>
      </dd>
    </dl>
  </div>
</template>

<script>
import { isEmpty, uniq } from 'lodash';
import { BImg, BMedia } from 'bootstrap-vue';
import { blankValueIndicator } from '@forgerock/platform-shared/src/utils/governance/constants';
import { safeImageSrc } from '@forgerock/platform-shared/src/utils/safeImageSrc';

export default {
  name: 'UserDetailsTab',
  components: {
    BImg,
    BMedia,
  },
  props: {
    displayProperties: {
      type: Array,
      default: () => [],
    },
    manager: {
      type: Object,
      default: () => ({}),
    },
    user: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      blankValueIndicator,
    };
  },
  computed: {
    propertiesToDisplay() {
      if (this.displayProperties.length) {
        return this.displayProperties;
      }
      return uniq(Object.keys(this.user));
    },
  },
  methods: {
    safeImageSrc,
    isEmpty,
    getLabelForProperty(property) {
      let label = this.$t(`common.user.${property}`);
      if (label === `common.user.${property}`) {
        label = property;
      }
      return label;
    },
  },
};
</script>
