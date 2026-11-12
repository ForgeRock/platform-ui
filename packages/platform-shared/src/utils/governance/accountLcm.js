/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import { getObjectTypeFromAccountId } from '@forgerock/platform-shared/src/utils/governance/entitlements';
import i18n from '@/i18n';

/**
 * Builds the payload for an account LCM custom request (modifyAccount, createAccount):
 * the account-identity fields from the grant row plus the admin auto-approval context
 * and the LCM justification. Callers spread their type-specific fields over the account
 * object (e.g. userId for owner assignment, object for attribute edits).
 * @param {Object} options
 * @param {Object} options.currentItem Grant row; keys.accountId, application.id and
 *   application.isDisconnected supply the account identity
 * @param {Object} [options.common] Extra common fields, overriding the defaults
 * @param {Object} [options.account] Extra account fields, overriding the derived identity
 * @returns {Object} Payload shaped for submitCustomRequest
 */
export function buildAccountRequestPayload({ currentItem, common = {}, account = {} }) {
  const userStore = useUserStore();
  return {
    common: {
      // admin context marks the request for auto-approval by the backend workflow
      ...(userStore.adminUser ? { context: { type: 'admin' } } : {}),
      justification: i18n.global.t('governance.lcm.justification.modifyAccount'),
      ...common,
    },
    custom: {},
    account: {
      accountId: currentItem?.keys?.accountId,
      applicationId: currentItem?.application?.id,
      objectType: getObjectTypeFromAccountId(currentItem?.item, currentItem?.keys, currentItem?.application?.isDisconnected),
      ...account,
    },
  };
}
