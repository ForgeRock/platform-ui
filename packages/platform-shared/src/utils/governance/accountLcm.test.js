/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { setupTestPinia } from '@forgerock/platform-shared/src/utils/testPiniaHelpers';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import { buildAccountRequestPayload } from './accountLcm';

const grantRow = {
  item: { objectType: 'User' },
  keys: { accountId: 'account-id-0' },
  application: { id: 'application-id-0' },
};

describe('buildAccountRequestPayload', () => {
  it('derives the account identity from the grant row and adds admin context and justification', () => {
    setupTestPinia();
    useUserStore().idmRoles = ['openidm-admin'];
    useUserStore().idmUIAdminRoles = ['openidm-admin'];

    expect(buildAccountRequestPayload({ currentItem: grantRow })).toEqual({
      common: {
        context: { type: 'admin' },
        justification: 'LCM: Modify account',
      },
      custom: {},
      account: {
        accountId: 'account-id-0',
        applicationId: 'application-id-0',
        objectType: 'User',
      },
    });
  });

  it('omits the admin context for non-admin users', () => {
    setupTestPinia();

    const { common } = buildAccountRequestPayload({ currentItem: grantRow });
    expect(common.context).toBeUndefined();
  });

  it('parses objectType from the accountId path when the item has none (connected app)', () => {
    setupTestPinia();

    const payload = buildAccountRequestPayload({
      currentItem: { keys: { accountId: 'system/Ldap/__ACCOUNT__/abc' }, application: { id: 'app-1' } },
    });
    expect(payload.account.objectType).toBe('__ACCOUNT__');
  });

  it('lets callers override common and account fields (e.g. userId for owner changes)', () => {
    setupTestPinia();

    const payload = buildAccountRequestPayload({
      currentItem: grantRow,
      common: { justification: 'custom reason' },
      account: { userId: 'user-1' },
    });
    expect(payload.common.justification).toBe('custom reason');
    expect(payload.account.userId).toBe('user-1');
    // derived identity fields are preserved alongside the override
    expect(payload.account.accountId).toBe('account-id-0');
  });
});
