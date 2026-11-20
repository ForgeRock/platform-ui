/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { shallowMount, flushPromises } from '@vue/test-utils';
import AccessModelingDetails from './AccessModelingDetails';

const mockPush = jest.fn();
const mockSetBreadcrumb = jest.fn();

const mockRoute = {
  params: {
    roleId: 'role-1',
    status: 'draft',
    tab: 'details',
  },
};

jest.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('@forgerock/platform-shared/src/composables/bvModal', () => ({
  __esModule: true,
  default: () => ({ bvModal: { value: { hide: jest.fn(), show: jest.fn() } } }),
}));

jest.mock('@forgerock/platform-shared/src/composables/breadcrumb', () => ({
  __esModule: true,
  default: () => ({ setBreadcrumb: mockSetBreadcrumb }),
}));

const mockGetSchema = jest.fn();
jest.mock('@forgerock/platform-shared/src/api/SchemaApi', () => ({
  getSchema: (...args) => mockGetSchema(...args),
}));

const mockGetGlossarySchema = jest.fn();
jest.mock('@forgerock/platform-shared/src/utils/governance/glossary', () => ({
  getGlossarySchema: (...args) => mockGetGlossarySchema(...args),
}));

const mockGetFilterSchema = jest.fn();
jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi', () => ({
  getFilterSchema: (...args) => mockGetFilterSchema(...args),
}));

const mockGetRoleDataById = jest.fn();
const mockGetRoleList = jest.fn();
const mockDeleteRole = jest.fn();
const mockCreateRole = jest.fn();
const mockModifyRole = jest.fn();
const mockGetMemberDistribution = jest.fn();
const mockGetRoleSimilarity = jest.fn();

jest.mock('@forgerock/platform-shared/src/api/governance/RoleApi', () => ({
  getRoleDataById: (...args) => mockGetRoleDataById(...args),
  getRoleList: (...args) => mockGetRoleList(...args),
  deleteRole: (...args) => mockDeleteRole(...args),
  createRole: (...args) => mockCreateRole(...args),
  modifyRole: (...args) => mockModifyRole(...args),
  getMemberDistribution: (...args) => mockGetMemberDistribution(...args),
  getRoleSimilarity: (...args) => mockGetRoleSimilarity(...args),
}));

const mockRequestAction = jest.fn();
jest.mock('@forgerock/platform-shared/src/api/governance/AccessRequestApi', () => ({
  requestAction: (...args) => mockRequestAction(...args),
}));

const mockDownloadFile = jest.fn();
jest.mock('@forgerock/platform-shared/src/utils/downloadFile', () => ({
  downloadFile: (...args) => mockDownloadFile(...args),
}));

const mockDisplayNotification = jest.fn();
const mockShowErrorMessage = jest.fn();
jest.mock('@forgerock/platform-shared/src/utils/notification', () => ({
  displayNotification: (...args) => mockDisplayNotification(...args),
  showErrorMessage: (...args) => mockShowErrorMessage(...args),
}));

jest.mock('@forgerock/platform-shared/src/utils/governance/accessModeling', () => ({
  getRoleStatusVariant: () => 'primary',
  getRoleDateText: () => '2025-01-01',
}));

const baseRoleResponse = {
  role: {
    id: 'role-1',
    roleId: 'role-1',
    name: 'Finance Role',
    description: 'desc',
    status: 'draft',
    metadata: { modifiedDate: '2025-01-01' },
    memberCount: 10,
    totalSystemUsers: 20,
    confidence: 0.75,
    entitlementCount: 2,
    entitlements: ['e1'],
    addedRoleMembers: ['u1'],
    candidateRoleId: '',
    justifications: [],
  },
  glossary: {
    idx: {
      '/role': { category: 'finance' },
    },
  },
};

async function mountComponent(roleOverride = {}) {
  const mergedRole = {
    ...baseRoleResponse,
    ...roleOverride,
    role: {
      ...baseRoleResponse.role,
      ...(roleOverride.role || {}),
    },
    glossary: roleOverride.glossary || baseRoleResponse.glossary,
  };

  mockGetFilterSchema.mockResolvedValue({
    data: {
      user: [
        { key: 'department', displayName: 'Department' },
        { key: 'location', displayName: 'Location' },
      ],
    },
  });

  mockGetGlossarySchema.mockResolvedValue({ data: { properties: {} } });
  mockGetSchema.mockResolvedValue({ data: { properties: { name: { type: 'string' } } } });

  mockGetRoleDataById.mockImplementation((roleId, status, section, params = {}) => {
    if (section === 'entitlements') {
      return Promise.resolve({
        data: { result: [{ id: 'e1', descriptor: { idx: { '/entitlement': { displayName: 'Ent 1' } } } }], totalCount: 1 },
      });
    }
    if (section === 'members') {
      if (params._pageSize === 0) {
        return Promise.resolve({ data: { totalHits: 25, result: [] } });
      }
      return Promise.resolve({
        data: { result: [{ id: 'u1', userName: 'jdoe' }], totalHits: 1 },
      });
    }
    return Promise.resolve({ data: mergedRole });
  });

  mockGetMemberDistribution.mockResolvedValue({
    data: {
      memberProperties: ['department'],
      distribution: {
        department: [{ key: 'IT', count: 1 }],
      },
    },
  });

  mockGetRoleList.mockResolvedValue({ data: { result: [] } });
  mockDeleteRole.mockResolvedValue({});
  mockCreateRole.mockResolvedValue({ data: { role: { id: 'new-role-22' } } });
  mockModifyRole.mockResolvedValue({});
  mockRequestAction.mockResolvedValue({ data: { id: 'req-1' } });
  // The save flow holds at the review step; the similarity check finds no
  // matches by default
  mockGetRoleSimilarity.mockResolvedValue({ data: { result: [] } });

  const wrapper = shallowMount(AccessModelingDetails, {
    global: {
      stubs: {
        FrHeader: true,
        FrSpinner: true,
        FrIcon: true,
        FrSearchInput: true,
        FrEntitlementModal: true,
        FrDetailsTab: true,
        FrEntitlementsTab: true,
        FrMembersTab: true,
        FrListOrganizer: true,
        FrDeleteModal: true,
        FrRequestSubmitSuccessModal: true,
        FrRecommendations: true,
        FrField: true,
        BBadge: true,
      },
    },
  });

  await flushPromises();
  return wrapper;
}

describe('AccessModelingDetails.vue', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRoute.params = { roleId: 'role-1', status: 'draft', tab: 'details' };
  });

  it('loads required data on mount', async () => {
    await mountComponent();

    expect(mockGetFilterSchema).toHaveBeenCalledTimes(1);
    expect(mockGetGlossarySchema).toHaveBeenCalledWith('role');
    expect(mockGetGlossarySchema).toHaveBeenCalledWith('assignment');
    expect(mockGetSchema).toHaveBeenCalledWith('managed/alpha_role');
    expect(mockGetRoleDataById).toHaveBeenCalledWith('role-1', 'draft');
    expect(mockGetMemberDistribution).toHaveBeenCalledWith('role-1', 'draft');
  });

  it('shows the members-tab attribute distribution card by default', async () => {
    const wrapper = await mountComponent();
    expect(wrapper.vm.showAttributeDistribution).toBe(true);
    expect(mockGetMemberDistribution).toHaveBeenCalledWith('role-1', 'draft');
  });

  it('hides the attribute distribution card and skips its API call for pop-mining drafts', async () => {
    // PopulationRoleMiningRoleDetails.moveToDraft hands this flag over via router state
    window.history.replaceState({ hideAttributeDistribution: true }, '');
    try {
      const wrapper = await mountComponent();
      expect(wrapper.vm.showAttributeDistribution).toBe(false);
      expect(mockGetMemberDistribution).not.toHaveBeenCalled();
    } finally {
      window.history.replaceState({}, '');
    }
  });

  it('exports role json with expected file metadata', async () => {
    const wrapper = await mountComponent();

    wrapper.vm.downloadRole();

    expect(mockDownloadFile).toHaveBeenCalledTimes(1);
    const [content, mime, filename] = mockDownloadFile.mock.calls[0];
    expect(mime).toBe('application/json');
    expect(filename).toBe('role-Finance Role.json');
    expect(content).toContain('"name": "Finance Role"');
  });

  it('saves role updates through modifyRole after the similarity check confirms', async () => {
    const wrapper = await mountComponent();

    await wrapper.vm.saveRoleWithCheck();
    await flushPromises();
    // The check runs against the role's working entitlement list, excluding the
    // role itself, and holds at the review step before saving
    expect(mockGetRoleSimilarity).toHaveBeenCalledWith({
      entitlements: ['e1'],
      threshold: 50,
      limit: 10,
      excludeRoleId: 'role-1',
    });
    expect(mockModifyRole).not.toHaveBeenCalled();

    await wrapper.vm.confirmSave();
    await flushPromises();

    expect(mockModifyRole).toHaveBeenCalledTimes(1);
    expect(mockModifyRole).toHaveBeenCalledWith(
      'role-1',
      'draft',
      expect.objectContaining({
        role: expect.objectContaining({
          id: 'role-1',
          name: 'Finance Role',
          entitlements: ['e1'],
        }),
        glossary: expect.any(Object),
      }),
    );
    expect(mockDisplayNotification).toHaveBeenCalled();
  });

  it('does not save when the modal is canceled at the review step', async () => {
    const wrapper = await mountComponent();

    await wrapper.vm.saveRoleWithCheck();
    await flushPromises();
    await wrapper.vm.closeProgressModal();
    await flushPromises();

    expect(mockGetRoleSimilarity).toHaveBeenCalled();
    expect(mockModifyRole).not.toHaveBeenCalled();
  });

  it('holds at the review when the check finds similar roles and saves on confirm', async () => {
    const wrapper = await mountComponent();
    // Set after mount: mountComponent installs the default no-matches mock
    mockGetRoleSimilarity.mockResolvedValue({
      data: {
        result: [{
          id: 'similar-1',
          name: 'Existing Role',
          status: 'active',
          jaccard: 0.65,
          totalShared: 2,
        }],
      },
    });

    await wrapper.vm.saveRoleWithCheck();
    await flushPromises();

    expect(wrapper.vm.similarRoles).toHaveLength(1);
    expect(wrapper.vm.canReviewSimilarRoles).toBe(true);
    expect(mockModifyRole).not.toHaveBeenCalled();

    await wrapper.vm.confirmSave();
    await flushPromises();
    expect(mockModifyRole).toHaveBeenCalledTimes(1);
  });

  it('publishes role through requestAction after the similarity check confirms', async () => {
    const wrapper = await mountComponent();

    await wrapper.vm.publishRoleWithCheck();
    await flushPromises();
    expect(mockRequestAction).not.toHaveBeenCalled();

    await wrapper.vm.confirmSave();
    await flushPromises();

    expect(mockRequestAction).toHaveBeenCalledWith(
      'publishRole',
      'publish',
      null,
      expect.objectContaining({
        role: expect.objectContaining({
          roleId: 'role-1',
          status: 'draft',
        }),
      }),
    );
  });

  it('creates draft role through the similarity check and redirects to the new role', async () => {
    const wrapper = await mountComponent({
      role: { status: 'candidate' },
    });

    await wrapper.vm.createDraftRoleWithCheck();
    await flushPromises();
    expect(mockGetRoleSimilarity).toHaveBeenCalledWith({
      entitlements: ['e1'],
      threshold: 50,
      limit: 10,
      excludeRoleId: 'role-1',
    });
    expect(mockCreateRole).not.toHaveBeenCalled();

    await wrapper.vm.confirmSave();
    await flushPromises();

    expect(mockCreateRole).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({
      name: 'AccessModelingDetails',
      params: {
        status: 'draft',
        roleId: 'new-role-22',
        tab: 'details',
      },
    });
  });

  it('keeps implicit relationship saves going straight through the check', async () => {
    const wrapper = await mountComponent();

    // Auto-save on entitlement change: no modal flow, no similarity call
    await wrapper.vm.updateRoleRelationships('entitlements', 'add', [{ id: 'e1' }, { id: 'e2' }]);
    await flushPromises();

    expect(mockGetRoleSimilarity).not.toHaveBeenCalled();
    expect(mockModifyRole).toHaveBeenCalled();
    const payload = mockModifyRole.mock.calls[0][2];
    expect(payload.role.entitlements.sort()).toEqual(['e1', 'e2']);
  });

  it('skips the similarity check and saves directly when the role has no entitlements', async () => {
    const wrapper = await mountComponent({
      role: { entitlements: [] },
    });

    await wrapper.vm.saveRoleWithCheck();
    await flushPromises();
    expect(mockGetRoleSimilarity).not.toHaveBeenCalled();

    await wrapper.vm.confirmSave();
    await flushPromises();
    expect(mockModifyRole).toHaveBeenCalledTimes(1);
  });

  it('deletes role and routes to AccessModeling list', async () => {
    const wrapper = await mountComponent();

    await wrapper.vm.deleteItem();
    await flushPromises();

    expect(mockDeleteRole).toHaveBeenCalledWith('role-1', 'draft');
    expect(mockPush).toHaveBeenCalledWith({ name: 'AccessModeling' });
  });

  it('updates entitlement relationships and persists deduplicated entitlements', async () => {
    const wrapper = await mountComponent();

    await wrapper.vm.updateRoleRelationships('entitlements', 'add', [{ id: 'e1' }, { id: 'e2' }]);
    await flushPromises();

    expect(mockModifyRole).toHaveBeenCalled();
    const payload = mockModifyRole.mock.calls[0][2];
    expect(payload.role.entitlements.sort()).toEqual(['e1', 'e2']);
  });

  it('updates member relationships and persists added members', async () => {
    const wrapper = await mountComponent();

    await wrapper.vm.updateRoleRelationships('members', 'add', [{ id: 'u1' }, { id: 'u2' }]);
    await flushPromises();

    expect(mockModifyRole).toHaveBeenCalled();
    const payload = mockModifyRole.mock.calls[0][2];
    expect(payload.role.addedRoleMembers.sort()).toEqual(['u1', 'u2']);
  });
});
