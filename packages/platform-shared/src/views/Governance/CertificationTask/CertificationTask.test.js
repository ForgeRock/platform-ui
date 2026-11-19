/**
 * Copyright (c) 2023-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import { setupTestPinia } from '@forgerock/platform-shared/src/utils/testPiniaHelpers';
import * as CertificationApi from '@forgerock/platform-shared/src/api/governance/CertificationApi';
import * as AgentApi from '@forgerock/platform-shared/src/api/governance/AgentApi';
import * as CommonsApi from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import { findByTestId, findAllByTestId, runA11yTest } from '@forgerock/platform-shared/src/utils/testHelpers';
import Notifications from '@kyvg/vue3-notification';
import { mockModal } from '@forgerock/platform-shared/src/testing/utils/mockModal';
import CertificationTask from './index';

jest.mock('@forgerock/platform-shared/src/api/governance/CertificationApi');
jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi');
const { modalHide, modalShow } = mockModal();

describe('CertificationTask', () => {
  let wrapper;

  // TaskList loads the agent config for platform labels/icons; reject so the
  // static fallbacks load (Agents suites' convention) without an un-mocked axios call
  AgentApi.getAgentConfig = jest.fn().mockRejectedValue(new Error('config unavailable'));
  CommonsApi.getGlossarySchema = jest.fn().mockImplementation(() => Promise.resolve({ data: {} }));
  CommonsApi.getFilterSchema = jest.fn().mockImplementation(() => Promise.resolve({ data: {} }));
  CommonsApi.getIgaAutoIdConfig = jest.fn().mockImplementation(() => Promise.resolve({ data: {} }));
  CommonsApi.getIgaUiConfig = jest.fn().mockImplementation(() => Promise.resolve({ data: {} }));
  CommonsApi.getResource = jest.fn().mockResolvedValue({ data: { result: [] } });
  CertificationApi.getCertificationUserFilter.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.certifyItem.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.certifyItems.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.certifyAllItems.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.exceptionItem.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.exceptionItems.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.exceptionAllItems.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.forwardItem.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.forwardItems.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.forwardAllItems.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.getEntitlementDetails.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.getUserDetails.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.getUserDetailsByType.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.reassignItem.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.resetItem.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.resetAllItems.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.revokeItems.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.revokeAllItems.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.revokeItem.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.saveComment.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.updateActors.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.getCertificationApplicationFilter.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.getCertificationCounts.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.getCertificationTasksListByCampaign.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.signOffCertificationTasks.mockImplementation(() => Promise.resolve({}));
  CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({ data: {} }));
  CertificationApi.getInProgressTasksByCampaign.mockImplementation(() => Promise.resolve({
    data: {
      result: [
        {
          id: 'a96de99c-c638-4bdd-84cb-5fb559225154',
          decision: {
            certification: {
              actors: [
                {
                  id: 'a96de99c-c638-4bdd-84cb-5fb559225153',
                  permissions: {
                    signoff: true,
                  },
                },
              ],
            },
          },
        },
        {
          id: 'a96de99c-c638-4bdd-84cb-5fb559225155',
          decision: {
            certification: {
              actors: [
                {
                  id: 'a96de99c-c638-4bdd-84cb-5fb559225153',
                  permissions: {
                    signoff: true,
                  },
                },
              ],
            },
          },
        },
        {
          id: 'a96de99c-c638-4bdd-84cb-5fb559225156',
          decision: {
            certification: {
              actors: [
                {
                  id: 'a96de99c-c638-4bdd-84cb-5fb559225157',
                  permissions: {
                    signoff: true,
                  },
                },
              ],
            },
          },
        },
      ],
    },
  }));

  function mountComponent() {
    setupTestPinia();
    return mount(CertificationTask, {
      global: {
        mocks: {
          $t: (t) => t,
          $route: {
            params: {
              campaignId: 'a96de99c-c638-4bdd-84cb-5fb559225152',
            },
            query: {
              actorId: 'a96de99c-c638-4bdd-84cb-5fb559225153',
              taskStatus: 'active',
            },
          },
          $bvModal: { show: modalShow, hide: modalHide },
          $router: { push: jest.fn() },
        },
        plugins: [Notifications],
        stubs: [
          'RouterLink',
          'D3PieChart',
          'FrCertificationTaskList',
          'BMedia',
          'BMediaBody',
          'GovResourceSelect',
        ],
      },
    });
  }

  describe('tests without data', () => {
    beforeEach(async () => {
      wrapper = mountComponent();

      await flushPromises();
    });

    it('component should load correctly', () => {
      expect(wrapper.vm.isDetailsLoading).toBe(false);
      expect(wrapper.vm.loadFailed).toBe(false);
      expect(wrapper.vm.campaignDetails).toEqual({});
      expect(wrapper.vm.actorId).toBe('a96de99c-c638-4bdd-84cb-5fb559225153');
      expect(wrapper.vm.campaignId).toBe('a96de99c-c638-4bdd-84cb-5fb559225152');
    });

    describe('checkInProgress method', () => {
      afterEach(() => {
        expect(CertificationApi.getInProgressTasksByCampaign).toHaveBeenCalledWith('a96de99c-c638-4bdd-84cb-5fb559225152', false, 'active', 'a96de99c-c638-4bdd-84cb-5fb559225153');
      });

      it('checkInProgress method, two line items with signoff permission should show sign-off button', async () => {
        wrapper.vm.checkInProgress();

        await flushPromises();

        expect(wrapper.vm.hideSignOff).toBe(false);
        const signOffButton = findByTestId(wrapper, 'signoff-button');
        expect(signOffButton.exists()).toBe(true);
      });

      it('checkInProgress method, two line items, just one with signoff permission should show sign-off button', async () => {
        CertificationApi.getInProgressTasksByCampaign.mockImplementation(() => Promise.resolve({
          data: {
            result: [
              {
                id: 'a96de99c-c638-4bdd-84cb-5fb559225154',
                decision: {
                  certification: {
                    actors: [
                      {
                        id: 'a96de99c-c638-4bdd-84cb-5fb559225153',
                        permissions: {
                          signoff: true,
                        },
                      },
                    ],
                  },
                },
              },
              {
                id: 'a96de99c-c638-4bdd-84cb-5fb559225155',
                decision: {
                  certification: {
                    actors: [
                      {
                        id: 'a96de99c-c638-4bdd-84cb-5fb559225153',
                        permissions: {
                          signoff: false,
                        },
                      },
                    ],
                  },
                },
              },
              {
                id: 'a96de99c-c638-4bdd-84cb-5fb559225156',
                decision: {
                  certification: {
                    actors: [
                      {
                        id: 'a96de99c-c638-4bdd-84cb-5fb559225157',
                        permissions: {
                          signoff: true,
                        },
                      },
                    ],
                  },
                },
              },
            ],
          },
        }));

        wrapper.vm.checkInProgress();

        await flushPromises();

        expect(wrapper.vm.hideSignOff).toBe(false);
        const signOffButton = findByTestId(wrapper, 'signoff-button');
        expect(signOffButton.exists()).toBe(true);
      });

      it('checkInProgress method, two line items without signoff permission should hide sign-off button', async () => {
        CertificationApi.getInProgressTasksByCampaign.mockImplementation(() => Promise.resolve({
          data: {
            result: [
              {
                id: 'a96de99c-c638-4bdd-84cb-5fb559225154',
                decision: {
                  certification: {
                    actors: [
                      {
                        id: 'a96de99c-c638-4bdd-84cb-5fb559225153',
                        permissions: {
                          signoff: false,
                        },
                      },
                    ],
                  },
                },
              },
              {
                id: 'a96de99c-c638-4bdd-84cb-5fb559225155',
                decision: {
                  certification: {
                    actors: [
                      {
                        id: 'a96de99c-c638-4bdd-84cb-5fb559225153',
                        permissions: {
                          signoff: false,
                        },
                      },
                    ],
                  },
                },
              },
              {
                id: 'a96de99c-c638-4bdd-84cb-5fb559225156',
                decision: {
                  certification: {
                    actors: [
                      {
                        id: 'a96de99c-c638-4bdd-84cb-5fb559225157',
                        permissions: {
                          signoff: true,
                        },
                      },
                    ],
                  },
                },
              },
            ],
          },
        }));

        wrapper.vm.checkInProgress();

        await flushPromises();

        expect(wrapper.vm.hideSignOff).toBe(true);
        const signOffButton = findByTestId(wrapper, 'signoff-button');
        expect(signOffButton.exists()).toBe(false);
      });
    });
  });

  describe('tabs accounts and entitlement validation', () => {
    it('should load accounts and entitlement tabs because there is a target filter defined for both, group by account field shown', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          targetFilter: {
            type: [
              'accountGrant',
              'entitlementGrant',
            ],
          },
        },
      }));

      wrapper = mountComponent();

      await flushPromises();

      const accountsTab = findByTestId(wrapper, 'cert-accounts-tab');
      expect(accountsTab.exists()).toBe(true);

      const entitlementsTab = findByTestId(wrapper, 'cert-entitlements-tab');
      expect(entitlementsTab.exists()).toBe(true);

      const groupByAccountField = findByTestId(wrapper, 'certification-group-by-account');
      expect(groupByAccountField.exists()).toBe(true);
    });

    it('should load only accounts tab because there is not a target filter defined for entitlements, gruop by account field not shown', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          targetFilter: {
            type: [
              'accountGrant',
            ],
          },
        },
      }));

      wrapper = mountComponent();

      await flushPromises();

      const accountsTab = findByTestId(wrapper, 'cert-accounts-tab');
      expect(accountsTab.exists()).toBe(true);

      const entitlementsTab = findByTestId(wrapper, 'cert-entitlements-tab');
      expect(entitlementsTab.exists()).toBe(false);

      const groupByAccountField = findByTestId(wrapper, 'certification-group-by-account');
      expect(groupByAccountField.exists()).toBe(false);
    });

    it('should load only entitlements tab because there is not a target filter defined for accounts, gruop by account field not shown', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          targetFilter: {
            type: [
              'entitlementGrant',
            ],
          },
        },
      }));

      wrapper = mountComponent();

      await flushPromises();

      const accountsTab = findByTestId(wrapper, 'cert-accounts-tab');
      expect(accountsTab.exists()).toBe(false);

      const entitlementsTab = findByTestId(wrapper, 'cert-entitlements-tab');
      expect(entitlementsTab.exists()).toBe(true);

      const groupByAccountField = findByTestId(wrapper, 'certification-group-by-account');
      expect(groupByAccountField.exists()).toBe(false);
    });

    it('should load only entitlement composition tab because there is a target filter defined for entitlement composition', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          targetFilter: {
            type: [
              'entitlement',
            ],
          },
        },
      }));

      wrapper = mountComponent();

      await flushPromises();

      const tabs = wrapper.findAllComponents({ name: 'BTab' });
      const entitlementCompositionTab = tabs.find((tab) => tab.props('title') === wrapper.vm.$t('governance.certificationTask.certificationTabs.entitlementComposition'));
      expect(entitlementCompositionTab).toBeTruthy();
    });

    it('should load only role composition tab because there is a target filter defined for role composition', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          targetFilter: {
            type: [
              'role',
            ],
          },
        },
      }));

      wrapper = mountComponent();

      await flushPromises();

      const tabs = wrapper.findAllComponents({ name: 'BTab' });
      const roleCompositionTab = tabs.find((tab) => tab.props('title') === wrapper.vm.$t('governance.certificationTask.certificationTabs.roleComposition'));
      expect(roleCompositionTab).toBeTruthy();
    });

    it('should show the own access review tab when the campaign does not allow self-certification and the certifier has own items', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          allowSelfCertification: false,
          targetFilter: {
            type: ['accountGrant'],
          },
        },
      }));
      CertificationApi.getCertificationTasksListByCampaign.mockImplementation(() => Promise.resolve({
        data: { totalCount: 2 },
      }));

      wrapper = mountComponent();
      await flushPromises();

      const ownAccessTab = findByTestId(wrapper, 'cert-own-access-tab');
      expect(ownAccessTab.exists()).toBe(true);
    });

    it('should not show the own access review tab when the certifier has no own items in the campaign', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          allowSelfCertification: false,
          targetFilter: {
            type: ['accountGrant'],
          },
        },
      }));
      CertificationApi.getCertificationTasksListByCampaign.mockImplementation(() => Promise.resolve({
        data: { totalCount: 0 },
      }));

      wrapper = mountComponent();
      await flushPromises();

      const ownAccessTab = findByTestId(wrapper, 'cert-own-access-tab');
      expect(ownAccessTab.exists()).toBe(false);
    });

    it('should not show the own access review tab when the campaign only covers grant types without user-owned items', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          allowSelfCertification: false,
          targetFilter: {
            type: ['entitlement'],
          },
        },
      }));

      wrapper = mountComponent();
      await flushPromises();

      const ownAccessTab = findByTestId(wrapper, 'cert-own-access-tab');
      expect(ownAccessTab.exists()).toBe(false);
    });

    it('should not show the own access review tab when the campaign allows self-certification', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          allowSelfCertification: true,
          targetFilter: {
            type: ['accountGrant'],
          },
        },
      }));

      wrapper = mountComponent();
      await flushPromises();

      const ownAccessTab = findByTestId(wrapper, 'cert-own-access-tab');
      expect(ownAccessTab.exists()).toBe(false);
    });

    it('should show one task list and no sub-tabs in own access review when the campaign covers a single grant type', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          allowSelfCertification: false,
          certificationType: 'identityProfile',
          targetFilter: {
            type: ['user'],
          },
        },
      }));
      CertificationApi.getCertificationTasksListByCampaign.mockImplementation(() => Promise.resolve({
        data: { totalCount: 1 },
      }));

      wrapper = mountComponent();
      await flushPromises();

      expect(findByTestId(wrapper, 'cert-own-access-tab').exists()).toBe(true);
      expect(findByTestId(wrapper, 'cert-own-access-subtabs').exists()).toBe(false);
    });

    it('should show a sub-tab per grant type in own access review when the campaign covers multiple grant types', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          allowSelfCertification: false,
          targetFilter: {
            type: ['accountGrant', 'entitlementGrant', 'roleMembership'],
          },
        },
      }));
      CertificationApi.getCertificationTasksListByCampaign.mockImplementation(() => Promise.resolve({
        data: { totalCount: 3 },
      }));

      wrapper = mountComponent();
      await flushPromises();

      expect(findByTestId(wrapper, 'cert-own-access-tab').exists()).toBe(true);
      // Lazy tabs render content only on activation, so assert on the computed.
      expect(findByTestId(wrapper, 'cert-own-access-subtabs').exists()).toBe(false);
      expect(wrapper.vm.ownAccessSubTabs.map((tab) => tab.key)).toEqual(['accounts', 'entitlements', 'roles']);
    });

    it('should only show own access sub-tabs for grant types that contain the certifier own items', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          allowSelfCertification: false,
          targetFilter: {
            type: ['accountGrant', 'entitlementGrant', 'roleMembership'],
          },
        },
      }));
      CertificationApi.getCertificationTasksListByCampaign
        .mockImplementationOnce(() => Promise.resolve({ data: { totalCount: 2 } }))
        .mockImplementationOnce(() => Promise.resolve({ data: { totalCount: 0 } }))
        .mockImplementationOnce(() => Promise.resolve({ data: { totalCount: 1 } }));

      wrapper = mountComponent();
      await flushPromises();

      expect(findByTestId(wrapper, 'cert-own-access-tab').exists()).toBe(true);
      expect(wrapper.vm.ownAccessSubTabs.map((tab) => tab.key)).toEqual(['accounts', 'roles']);
    });
  });

  describe('signOff', () => {
    it('should not go to back URL when cert is not complete', async () => {
      wrapper = mountComponent();
      await flushPromises();

      const goToBackUrlSpy = jest.spyOn(wrapper.vm, 'goToBackUrl');
      wrapper.vm.totals = {
        NONE: 1,
      };

      wrapper.vm.signOff();
      await flushPromises();
      expect(goToBackUrlSpy).not.toHaveBeenCalled();
    });
    it('should go to back URL when cert is complete', async () => {
      wrapper = mountComponent();
      await flushPromises();

      const goToBackUrlSpy = jest.spyOn(wrapper.vm, 'goToBackUrl');
      wrapper.vm.totals = {
        completed: 1,
      };

      wrapper.vm.signOff();

      await flushPromises();
      expect(goToBackUrlSpy).toHaveBeenCalled();
    });
  });

  describe('@a11y', () => {
    /**
     * Mounts the page with the campaign shape from the WCAG 1.3.2 finding
     * (IAM-11344): four tabs — entitlements, roles, entitlement composition,
     * role composition — with the Roles tab second of four.
     */
    async function mountWithFindingTabs() {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          targetFilter: {
            type: [
              'entitlementGrant',
              'roleMembership',
              'entitlement',
              'role',
            ],
          },
        },
      }));
      wrapper = mountComponent();
      // Attach so axe resolves aria-controls IDREFs (fails on a detached tree).
      document.body.appendChild(wrapper.element);
      await flushPromises();
      // BV reassigns generated pane ids a tick after mount.
      await wrapper.vm.$nextTick();
      return wrapper;
    }

    afterEach(() => {
      if (wrapper) {
        wrapper.unmount();
        wrapper = null;
      }
    });

    it('renders tab anchors without href or role so each tab label is announced once', async () => {
      wrapper = await mountWithFindingTabs();

      const anchors = wrapper.findAll('a.nav-link');
      expect(anchors).toHaveLength(4);
      for (let index = 0; index < anchors.length; index += 1) {
        expect(anchors.at(index).attributes('href')).toBeUndefined();
        expect(anchors.at(index).attributes('aria-hidden')).toBe('true');
      }
    });

    it('keeps the active tab in the tab order via roving tabindex on the li', async () => {
      wrapper = await mountWithFindingTabs();

      const items = wrapper.findAll('li[role="tab"]');
      expect(items).toHaveLength(4);
      expect(items.at(0).attributes('aria-selected')).toBe('true');
      expect(items.at(0).attributes('tabindex')).toBe('0');
      for (let index = 1; index < items.length; index += 1) {
        expect(items.at(index).attributes('aria-selected')).toBe('false');
        expect(items.at(index).attributes('tabindex')).toBe('-1');
      }
    });

    it('preserves the ARIA tabs structure for the finding scenario (Roles, 2 of 4)', async () => {
      wrapper = await mountWithFindingTabs();

      expect(wrapper.find('[role="tablist"]').exists()).toBe(true);

      const rolesItem = wrapper.findAll('li[role="tab"]').at(1);
      expect(rolesItem.text()).toBe(wrapper.vm.$t('common.roles'));
      expect(rolesItem.attributes('aria-posinset')).toBe('2');
      expect(rolesItem.attributes('aria-setsize')).toBe('4');

      const rolesPaneId = rolesItem.attributes('aria-controls');
      const rolesPane = wrapper.find(`[role="tabpanel"]#${rolesPaneId}`);
      expect(rolesPane.exists()).toBe(true);
      // the pane is labelled by the anchor's id, which stays on the
      // aria-hidden anchor (the li has the role; the anchor is the name host)
      const rolesAnchor = rolesItem.find('a');
      expect(rolesPane.attributes('aria-labelledby')).toBe(rolesAnchor.attributes('id'));
      expect(rolesAnchor.attributes('aria-hidden')).toBe('true');
    });

    it('has no accessibility violations in the tabs region', async () => {
      wrapper = await mountWithFindingTabs();

      // Scoped to tabs: rest of the page has pre-existing, out-of-scope findings.
      await runA11yTest(wrapper.find('[role="tablist"]').element);
    });

    it('renders own-access sub-tab anchors without href so labels announce once (not link + tab)', async () => {
      CertificationApi.getCertificationDetails.mockImplementation(() => Promise.resolve({
        data: {
          allowSelfCertification: false,
          targetFilter: {
            type: ['accountGrant', 'entitlementGrant', 'roleMembership'],
          },
        },
      }));
      CertificationApi.getCertificationTasksListByCampaign.mockImplementation(() => Promise.resolve({
        data: { totalCount: 3 },
      }));
      wrapper = mountComponent();
      document.body.appendChild(wrapper.element);
      await flushPromises();

      // Activate the own-access tab (data-testid lands on its pane, so find its
      // button by title) so its lazy BTabs — and the directive — mount.
      await wrapper.findAll('li[role="tab"]')
        .filter((item) => item.text() === 'governance.certificationTask.certificationTabs.ownAccess')[0]
        .find('a')
        .trigger('click');
      await wrapper.vm.$nextTick();

      const items = findAllByTestId(wrapper, 'cert-own-access-subtabs')[0].findAll('li[role="tab"]');
      expect(items.length).toBeGreaterThanOrEqual(2);
      for (let index = 0; index < items.length; index += 1) {
        expect(items.at(index).find('a').attributes('href')).toBeUndefined();
      }
      expect(items.at(0).attributes('tabindex')).toBe('0');
    });
  });
});
