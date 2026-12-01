/**
 * Copyright (c) 2024-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mockNotification } from '@forgerock/platform-shared/src/testing/utils/mockNotification';
import * as ManagedResourceApi from '@forgerock/platform-shared/src/api/ManagedResourceApi';
import * as CatalogApi from '@forgerock/platform-shared/src/api/governance/CatalogApi';
import * as AccessRequestApi from '@forgerock/platform-shared/src/api/governance/AccessRequestApi';
import { flushPromises } from '@vue/test-utils';
import {
  assignResourcesToIDM,
  assignResourcesToIGA,
  getEntitlements,
  getGovernanceGrants,
  getManagedResourceWithIGADetails,
  getResourceDisplayData,
  getResourceOwnerReferences,
  resolveResourceOwnerNames,
  resolveResourceOwnerUser,
  revokeResourcesFromIDM,
  revokeResourcesFromIGA,
} from './resource';
import * as CommonsApi from '@/api/governance/CommonsApi';

const notification = mockNotification();

describe('getResourceOwnerReferences', () => {
  it('combines owner fields, handles a single reference, and de-duplicates user prefixes', () => {
    expect(getResourceOwnerReferences({
      owner: 'managed/user/alyson',
      actors: ['alyson', 'managed/user/binni'],
      team: ['managed/user/binni'],
    })).toEqual(['managed/user/alyson', 'managed/user/binni']);
  });

  it('resolves resource owner references through IGA without using application owners', async () => {
    CommonsApi.getUserById = jest.fn().mockResolvedValue({
      data: { result: [{ givenName: 'Alyson', sn: 'Skelly', userName: 'alyson@example.com' }] },
    });

    await expect(resolveResourceOwnerNames({ actors: ['managed/user/5de'], owner: 'Team Alpha' }))
      .resolves.toEqual(['Team Alpha', 'Alyson Skelly (alyson@example.com)']);
    expect(CommonsApi.getUserById).toHaveBeenCalledWith('5de');
  });

  it('resolves a complete owner record for the entitlement-style avatar group', async () => {
    const owner = await resolveResourceOwnerUser('managed/user/user-123', {
      'managed/user/user-123': { givenName: 'Aalyson', sn: 'Skelly', userName: 'aalyson@example.com' },
    });

    expect(owner).toEqual({
      id: 'user-123', _id: 'user-123', givenName: 'Aalyson', sn: 'Skelly', userName: 'aalyson@example.com',
    });
  });

  it('returns an empty list when no owners are assigned', () => {
    expect(getResourceOwnerReferences()).toEqual([]);
  });
});

describe('getGovernanceGrants', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('assigns resources as relationships to IDM-resource', async () => {
    const patchSpy = jest.spyOn(ManagedResourceApi, 'patchManagedResource').mockReturnValue({ data: { errors: [] } });

    const response = await assignResourcesToIDM('parentResourceName', 'parentResourceId', ['resourceIds'], 'managedResourceRev');

    expect(response.status).toEqual('success');
    expect(patchSpy).toHaveBeenCalledWith('parentResourceName', 'parentResourceId', [
      { operation: 'add', field: '/assignments/-', value: { _ref: 'resourceIds' } },
    ], { headers: { 'if-match': 'managedResourceRev' } });
  });

  it('sets _refProperties on each relationship edge when refProperties is passed', async () => {
    const patchSpy = jest.spyOn(ManagedResourceApi, 'patchManagedResource').mockReturnValue({ data: { errors: [] } });

    await assignResourcesToIDM('parentResourceName', 'parentResourceId', ['resourceId1', 'resourceId2'], 'managedResourceRev', { _accountType: 'default' });

    expect(patchSpy).toHaveBeenCalledWith('parentResourceName', 'parentResourceId', [
      { operation: 'add', field: '/assignments/-', value: { _ref: 'resourceId1', _refProperties: { _accountType: 'default' } } },
      { operation: 'add', field: '/assignments/-', value: { _ref: 'resourceId2', _refProperties: { _accountType: 'default' } } },
    ], { headers: { 'if-match': 'managedResourceRev' } });
  });

  it('Displays error if patchManagedResource fails', async () => {
    jest.spyOn(ManagedResourceApi, 'patchManagedResource').mockRejectedValue('test');
    const errorSpy = jest.spyOn(notification, 'showErrorMessage');

    await assignResourcesToIDM('parentResourceName', 'parentResourceId', ['resourceIds'], 'managedResourceRev');

    expect(errorSpy).toHaveBeenCalled();
  });

  it('assigns resources as relationships to IGA-resource, and returns success if errors are less than number of responses', async () => {
    const requestActionSpy = jest.spyOn(AccessRequestApi, 'requestAction').mockResolvedValue({ data: { errors: [] } });
    const errorSpy = jest.spyOn(notification, 'showErrorMessage');

    const response = await assignResourcesToIGA('parentResourceId', [{ assignmentId: 'resourceId' }], 'grantType');

    expect(response).toEqual('success');
    expect(errorSpy).not.toHaveBeenCalled();
    expect(requestActionSpy).toHaveBeenCalledWith('entitlementGrant', 'publish', null, {
      common: {
        context: { type: 'admin' },
        entitlementId: 'resourceId',
        justification: 'Admin submitted',
        userId: 'parentResourceId',
      },
    });
  });

  it('assigns resources as relationships to IGA-resource, shows errors if returned, and returns error if all responses are errors', async () => {
    jest.spyOn(AccessRequestApi, 'requestAction').mockResolvedValue({ data: { errors: [{ message: 'errorMessage' }] } });
    const errorSpy = jest.spyOn(notification, 'showErrorMessage');

    const response = await assignResourcesToIGA('parentResourceId', [{ assignmentId: 'resourceId' }], 'grantType');

    expect(response).toEqual('error');
    expect(errorSpy).toHaveBeenCalled();
  });

  it('Displays error if saveNewRequest fails', async () => {
    jest.spyOn(AccessRequestApi, 'requestAction').mockRejectedValue('test');
    const errorSpy = jest.spyOn(notification, 'showErrorMessage');

    await assignResourcesToIGA('parentResourceId', [{ assignmentId: 'resourceId' }], 'grantType');

    expect(errorSpy).toHaveBeenCalled();
  });

  it('Builds and sends request to get user-related entitlements', async () => {
    const mockResult = [{
      id: 'testId',
      descriptor: { idx: { '/entitlement': { displayName: 'descriptorDisplayName' } } },
      entitlement: { id: 'entitlementId', displayName: 'displayName' },
      assignment: { id: 'assignmentId' },
    }];
    jest.spyOn(CatalogApi, 'searchCatalog').mockReturnValue({ data: { result: mockResult } });

    const response = await getEntitlements(true);

    // value must be the assignment id — the identifier published to the IGA backend — and
    // unique per option, so multiselect selection resolution does not collapse rows
    expect(response).toStrictEqual([{ value: 'assignmentId', text: 'descriptorDisplayName', assignmentId: 'assignmentId' }]);
  });

  it('calls searchCatalog with isAdmin=true when resourceIsUser=true and isEndUser=false', async () => {
    const searchCatalogSpy = jest.spyOn(CatalogApi, 'searchCatalog').mockReturnValue({ data: { result: [] } });

    await getEntitlements(true, 'search', 'app-1', 'managed/alpha_assignment', false);

    expect(searchCatalogSpy).toHaveBeenCalledWith(expect.any(Object), expect.any(Object), true);
  });

  it('calls searchCatalog with isAdmin=false when resourceIsUser=true and isEndUser=true', async () => {
    const searchCatalogSpy = jest.spyOn(CatalogApi, 'searchCatalog').mockReturnValue({ data: { result: [] } });

    await getEntitlements(true, 'search', 'app-1', 'managed/alpha_assignment', true);

    expect(searchCatalogSpy).toHaveBeenCalledWith(expect.any(Object), expect.any(Object), false);
  });

  it('Displays error if API fails', async () => {
    jest.spyOn(CatalogApi, 'searchCatalog').mockRejectedValue('test');
    const errorSpy = jest.spyOn(notification, 'showErrorMessage');

    await getEntitlements(true);

    expect(errorSpy).toHaveBeenCalled();
  });

  it('Builds and sends request to get non-user-related entitlements', async () => {
    jest.spyOn(CommonsApi, 'searchGovernanceResource').mockReturnValue({ data: { result: [{ id: 'testId', descriptor: { idx: { '/entitlement': { displayName: 'descriptorDisplayName' } } }, entitlement: { displayName: 'displayName' } }] } });

    const response = await getEntitlements(false, 'searchValue', 'selectedApplication', 'managedResource/path');
    await flushPromises();

    expect(response).toStrictEqual([{ value: 'managedResource/path/testId', text: 'descriptorDisplayName' }]);
  });

  it('displays an error notifcation if API fails', async () => {
    jest.spyOn(CommonsApi, 'getUserGrants').mockRejectedValue('test');
    jest.spyOn(CommonsApi, 'getGrantById').mockResolvedValue({ data: {} });
    const errorSpy = jest.spyOn(notification, 'showErrorMessage');

    getGovernanceGrants('account', 'testId', {});
    await flushPromises();

    expect(errorSpy).toHaveBeenCalled();
  });

  it('gets my access that match a query string', async () => {
    const getMyAccess = jest.spyOn(CommonsApi, 'getUserGrants').mockResolvedValue({ data: { result: [], totalCount: 0 } });
    const params = {
      pageNumber: 0, pageSize: 10, sortBy: 'application.name', sortDir: 'asc', queryString: 'test',
    };
    getGovernanceGrants('account', 'testId', params);
    expect(getMyAccess).toBeCalledWith('testId', params);
  });

  it('gets my access based on page number', () => {
    const getMyAccess = jest.spyOn(CommonsApi, 'getUserGrants').mockResolvedValue({ data: { result: [], totalCount: 0 } });
    const params = {
      pageNumber: 1, pageSize: 10, sortBy: 'application.name', sortDir: 'asc',
    };
    getGovernanceGrants('account', 'testId', params);
    expect(getMyAccess).toBeCalledWith('testId', params);
  });

  it('gets my access based on page size', async () => {
    const getMyAccess = jest.spyOn(CommonsApi, 'getUserGrants').mockResolvedValue({ data: { result: [], totalCount: 0 } });
    const params = {
      pageNumber: 0, pageSize: 20, sortBy: 'application.name', sortDir: 'asc',
    };
    getGovernanceGrants('account', 'testId', params);
    expect(getMyAccess).toBeCalledWith('testId', params);
  });

  it('returns grants from the API without eagerly fetching _displayData', async () => {
    const getGrantByIdSpy = jest.spyOn(CommonsApi, 'getGrantById');
    jest.spyOn(CommonsApi, 'getUserGrants').mockResolvedValue({
      data: {
        result: [
          { id: 'grant-1', application: { name: 'App A' } },
          { id: 'grant-2', application: { name: 'App B' } },
        ],
        totalCount: 2,
      },
    });

    const result = await getGovernanceGrants('account', 'testId', {});
    await flushPromises();

    expect(getGrantByIdSpy).not.toHaveBeenCalled();
    expect(result.items).toEqual([
      { id: 'grant-1', application: { name: 'App A' } },
      { id: 'grant-2', application: { name: 'App B' } },
    ]);
    expect(result.totalCount).toBe(2);
  });

  it('queries resource', async () => {
    const getManagedRelationshipList = jest.spyOn(ManagedResourceApi, 'getManagedRelationshipList').mockReturnValue({ data: { result: [{ _refResourceId: '_refResourceId' }] } });
    getManagedResourceWithIGADetails('alpha_role', '123', 'assignments', {
      queryString: 'test',
      sortBy: 'name',
      pagedResultsCookie: 'abc',
    });
    expect(getManagedRelationshipList).toBeCalledWith('alpha_role', '123', 'assignments', {
      fields: 'name',
      pagedResultsCookie: 'abc',
      pageSize: 10,
      queryFilter: 'name sw "test" and (/type eq "__ENTITLEMENT__")',
      sortKeys: 'name',
      totalPagedResultsPolicy: 'ESTIMATE',
    });
  });

  it('queries resource when no params are passed', async () => {
    const getManagedRelationshipList = jest.spyOn(ManagedResourceApi, 'getManagedRelationshipList').mockReturnValue({ data: { result: [{ _refResourceId: '_refResourceId' }] } });
    getManagedResourceWithIGADetails('alpha_role', '123', 'assignments', {
      queryString: '',
    });
    expect(getManagedRelationshipList).toBeCalledWith('alpha_role', '123', 'assignments', {
      fields: 'name',
      pageSize: 10,
      queryFilter: '(/type eq "__ENTITLEMENT__")',
      totalPagedResultsPolicy: 'ESTIMATE',
    });
  });

  it('revokes relationships to IDM-resource', async () => {
    jest.spyOn(ManagedResourceApi, 'patchManagedResource').mockReturnValue({ data: { errors: [] } });

    const response = await revokeResourcesFromIDM('parentResourceName', 'parentResourceId', ['resourceToRevoke'], 'managedResourceRev');

    expect(response.status).toEqual('resourcesRevoked');
  });

  it('Displays error in revokeResourcesFromIDM if patchManagedResource fails', async () => {
    jest.spyOn(ManagedResourceApi, 'patchManagedResource').mockRejectedValue('test');
    const errorSpy = jest.spyOn(notification, 'showErrorMessage');

    await revokeResourcesFromIDM('parentResourceName', 'parentResourceId', ['resourceToRevoke'], 'managedResourceRev');

    expect(errorSpy).toHaveBeenCalled();
  });

  describe('revoke actions', () => {
    const makePayload = (itemType) => ({
      expiryDate: '',
      justification: '',
      priority: 'low',
      itemsToRevoke: [{ item: { type: itemType }, assignmentId: 'assign-1' }],
    });

    it('revokes relationships to IGA-resource', async () => {
      jest.spyOn(AccessRequestApi, 'requestAction').mockResolvedValue({ data: { errors: [] } });

      const response = await revokeResourcesFromIGA(makePayload('entitlementGrant'), 'parentResourceId', 'adminAccess');

      expect(response.status).toEqual('requestsRevoked');
    });

    it('uses entitlementRemove for entitlementGrant items', async () => {
      const requestActionSpy = jest.spyOn(AccessRequestApi, 'requestAction').mockResolvedValue({ data: { errors: [] } });

      await revokeResourcesFromIGA(makePayload('entitlementGrant'), 'userId', false);

      expect(requestActionSpy).toHaveBeenCalledWith('entitlementRemove', 'publish', null, expect.any(Object));
    });

    it('uses applicationRemove for accountGrant items, with applicationId and accountId', async () => {
      const requestActionSpy = jest.spyOn(AccessRequestApi, 'requestAction').mockResolvedValue({ data: { errors: [] } });
      // Real account grants carry no assignment id — application and account ids identify the grant
      const payload = makePayload('accountGrant');
      delete payload.itemsToRevoke[0].assignmentId;
      payload.itemsToRevoke[0].application = { id: 'app-1' };
      payload.itemsToRevoke[0].keys = { accountId: 'account-1' };

      await revokeResourcesFromIGA(payload, 'userId', false);

      expect(requestActionSpy).toHaveBeenCalledWith('applicationRemove', 'publish', null, {
        common: {
          context: { type: 'request' },
          userId: 'userId',
          applicationId: 'app-1',
          accountId: 'account-1',
          priority: 'low',
        },
      });
    });

    it('uses roleRemove for roleMembership items, with roleId', async () => {
      const requestActionSpy = jest.spyOn(AccessRequestApi, 'requestAction').mockResolvedValue({ data: { errors: [] } });
      // Real role grants carry no assignment id — the role id identifies the grant
      const payload = makePayload('roleMembership');
      delete payload.itemsToRevoke[0].assignmentId;
      payload.itemsToRevoke[0].role = { id: 'role-1' };

      await revokeResourcesFromIGA(payload, 'userId', false);

      expect(requestActionSpy).toHaveBeenCalledWith('roleRemove', 'publish', null, {
        common: {
          context: { type: 'request' },
          userId: 'userId',
          roleId: 'role-1',
          priority: 'low',
        },
      });
    });

    it('returns error if any requests have errors', async () => {
      jest.spyOn(AccessRequestApi, 'requestAction').mockResolvedValue({ data: { errors: [{ message: 'errorMessage' }] } });

      const response = await revokeResourcesFromIGA(makePayload('entitlementGrant'), 'parentResourceId', 'adminAccess');

      expect(response.status).toEqual('error');
    });

    it('displays error if requestAction throws', async () => {
      jest.spyOn(AccessRequestApi, 'requestAction').mockRejectedValue('test');
      const errorSpy = jest.spyOn(notification, 'showErrorMessage');

      await revokeResourcesFromIGA(makePayload('entitlementGrant'), 'parentResourceId', 'adminAccess');

      expect(errorSpy).toHaveBeenCalled();
    });
  });

  describe('getResourceDisplayData', () => {
    it('should return the display name of a resource', async () => {
      ManagedResourceApi.getManagedResourceList = jest.fn().mockResolvedValue({
        data: {
          result: [
            {
              givenName: 'John',
              sn: 'Doe',
            },
          ],
        },
      });
      const resourceDisplayData = await getResourceDisplayData('user', 'user/123');
      expect(resourceDisplayData).toBe('John Doe');
    });

    it('should return the ID if the resource is not found', async () => {
      ManagedResourceApi.getManagedResourceList = jest.fn().mockResolvedValue({
        data: {
          result: [],
        },
      });
      const resourceDisplayData = await getResourceDisplayData('user', 'user/123');
      expect(resourceDisplayData).toBe('user/123');
    });

    it('should return the ID if the resource fetch fails', async () => {
      ManagedResourceApi.getManagedResourceList = jest.fn().mockRejectedValue();
      const resourceDisplayData = await getResourceDisplayData('user', 'user/123');
      expect(resourceDisplayData).toBe('user/123');
    });
  });
});
