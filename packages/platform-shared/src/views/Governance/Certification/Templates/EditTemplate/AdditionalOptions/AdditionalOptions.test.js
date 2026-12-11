/**
 * Copyright (c) 2023-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import { defineComponent } from 'vue';
import FormWizard from '@forgerock/platform-shared/src/components/FormWizard/FormWizard';
import { setupTestPinia } from '@forgerock/platform-shared/src/utils/testPiniaHelpers';
import { mockValidation } from '@forgerock/platform-shared/src/testing/utils/mockValidation';
import { findByTestId } from '@forgerock/platform-shared/src/utils/testHelpers';
import * as CommonsApi from '@forgerock/platform-shared/src/api/governance/CommonsApi';
import AdditionalOptions from './index';

jest.mock('@forgerock/platform-shared/src/api/governance/CommonsApi');

mockValidation(['required', 'min_value']);

describe('AdditionalOptions View', () => {
  let wrapper;

  CommonsApi.getResource.mockReturnValue(Promise.resolve({ data: {} }));

  describe('initializes with default values', () => {
    beforeEach(() => {
      wrapper = mount(AdditionalOptions, {
        global: {
          mocks: {
            $t: (text) => (text),
          },
        },
        props: {
          value: {
            allowBulkCertify: false,
            allowExceptions: false,
            allowPartialSignoff: false,
            allowSelfCert: false,
            closeAction: 'revoke',
            closeActionDuration: 0,
            closeActionTime: '',
            enableForward: false,
            enableReassign: false,
            enableReassignmentDelegation: false,
            escalation: false,
            escalationAction: 'notification',
            escalationEmail: '',
            escalationFrequency: 7,
            escalationOwner: '',
            escalationOwnerInfo: {},
            escalateToSelector: 'role',
            expireOption: 2,
            reassignPermissions: {
              comment: false,
              makeDecision: false,
              reassign: false,
              signoff: false,
            },
            reassignUser: '',
            reassignUserInfo: {},
            exceptionDuration: 1,
            exceptionTimespan: 'governance.timespans.weeks',
            processRemediation: true,
            remediationDuration: 10,
            remediationTime: 'governance.timespans.immediately',
            remediationTimespan: 'governance.timespans.days',
            requireJustification: {
              revoke: true,
              exceptionAllowed: true,
            },
            selfCertFilter: 'governance.editTemplate.allCertifiers',
          },
        },
      });
    });

    it('allowing self certification shows self-cert-filter component', () => {
      findByTestId(wrapper, 'allow-self-cert').setChecked(true);
      expect(findByTestId(wrapper, 'allow-self-cert').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'self-cert-filter').exists()).toBeTruthy();
    });

    it('enabling reassignment delegation shows reassign and forward options', () => {
      findByTestId(wrapper, 'enable-reassignment-delegation').setChecked(true);
      expect(findByTestId(wrapper, 'enable-reassignment-delegation').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'enable-reassign').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'enable-forward').exists()).toBeTruthy();
    });

    it('allowing exceptions shows exception duration and timespan options', () => {
      findByTestId(wrapper, 'allow-exceptions').setChecked(true);
      expect(findByTestId(wrapper, 'allow-exceptions').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'input-exception-duration').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'exception-timespan').exists()).toBeTruthy();
    });

    it('enabling process remediation shows remediation time option', async () => {
      findByTestId(wrapper, 'process-remediation').setChecked(true);
      expect(findByTestId(wrapper, 'process-remediation').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'remediation-time')).toBeTruthy();

      expect(findByTestId(wrapper, 'input-remediation-duration').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'remediation-timespan').exists()).toBeFalsy();
      findByTestId(wrapper, 'remediation-time')
        .findAll('li')[1]
        .find('span')
        .trigger('click');
      await flushPromises();
      expect(findByTestId(wrapper, 'input-remediation-duration').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'remediation-timespan').exists()).toBeTruthy();
    });
  });

  describe('initializes with non default values', () => {
    beforeEach(() => {
      wrapper = mount(AdditionalOptions, {
        global: {
          mocks: {
            $t: (text) => (text),
          },
        },
        props: {
          value: {
            allowBulkCertify: true,
            allowExceptions: true,
            allowPartialSignoff: true,
            allowSelfCert: true,
            closeAction: 'revoke',
            closeActionDuration: 0,
            closeActionTime: '',
            enableForward: true,
            enableReassign: true,
            enableReassignmentDelegation: true,
            escalation: false,
            escalationAction: 'notification',
            escalationEmail: '',
            escalationFrequency: 7,
            escalationOwner: '',
            escalationOwnerInfo: {},
            escalateToSelector: 'role',
            expireOption: 2,
            reassignPermissions: {
              comment: false,
              makeDecision: false,
              reassign: false,
              signoff: false,
            },
            reassignUser: '',
            reassignUserInfo: {},
            exceptionDuration: 1,
            exceptionTimespan: 'governance.timespans.weeks',
            processRemediation: true,
            remediationDuration: 10,
            remediationTime: 'governance.timespans.afterADuration',
            remediationTimespan: 'governance.timespans.days',
            requireJustification: {
              revoke: true,
              exceptionAllowed: true,
            },
            selfCertFilter: 'governance.editTemplate.allCertifiers',
          },
        },
      });
    });

    it('initializes form with values from value prop', async () => {
      expect(findByTestId(wrapper, 'allow-bulk-certify').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'allow-self-cert').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'self-cert-filter').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'self-cert-filter').find('span').text()).toBe('All certifiers');
      expect(findByTestId(wrapper, 'enable-reassignment-delegation').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'enable-reassign').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'enable-reassign').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'enable-forward').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'enable-forward').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'allow-exceptions').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'input-exception-duration').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'input-exception-duration').element.value).toBe('1');
      expect(findByTestId(wrapper, 'exception-timespan').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'exception-timespan').find('span').text()).toBe('week(s)');
      expect(findByTestId(wrapper, 'allow-partial-signoff').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'process-remediation').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'remediation-time').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'remediation-time').find('span').text()).toBe('after a duration');
      expect(findByTestId(wrapper, 'input-remediation-duration').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'input-remediation-duration').element.value).toBe('10');
      expect(findByTestId(wrapper, 'remediation-timespan').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'remediation-timespan').find('span').text()).toBe('day(s)');
    });
  });

  describe('escalation', () => {
    beforeEach(() => {
      wrapper = mount(AdditionalOptions, {
        global: {
          mocks: {
            $t: (text) => (text),
          },
        },
        props: {
          value: {
            allowBulkCertify: false,
            allowExceptions: false,
            allowPartialSignoff: false,
            allowSelfCert: false,
            closeAction: 'revoke',
            closeActionDuration: 0,
            closeActionTime: '',
            enableForward: false,
            enableReassign: false,
            enableReassignmentDelegation: false,
            escalation: false,
            escalationAction: 'notification',
            escalationEmail: '',
            escalationFrequency: 7,
            escalationOwner: '',
            escalationOwnerInfo: {},
            escalateToSelector: 'role',
            expireOption: 2,
            reassignPermissions: {
              comment: false,
              makeDecision: false,
              reassign: false,
              signoff: false,
            },
            reassignUser: '',
            reassignUserInfo: {},
            exceptionDuration: 1,
            exceptionTimespan: 'governance.timespans.weeks',
            processRemediation: false,
            requireJustification: { revoke: false, exceptionAllowed: false },
            selfCertFilter: 'governance.editTemplate.allCertifiers',
          },
        },
      });
    });

    it('enabling escalation shows escalation options', async () => {
      findByTestId(wrapper, 'escalation').setChecked(true);
      await flushPromises();
      expect(findByTestId(wrapper, 'escalation').attributes('value')).toBe('true');
      expect(findByTestId(wrapper, 'input-escalation-frequency').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'escalation-action').exists()).toBeTruthy();
      expect(wrapper.vm.formFields.escalationDeferralPeriodEnabled).toBe(false);
      expect(findByTestId(wrapper, 'input-escalation-deferral-period').exists()).toBeFalsy();
      expect(findByTestId(wrapper, 'escalation-deferral-period-timespan').exists()).toBeFalsy();

      await findByTestId(wrapper, 'escalation-add-deferral-period').setChecked(true);
      await flushPromises();
      expect(findByTestId(wrapper, 'input-escalation-deferral-period').exists()).toBeTruthy();
      expect(findByTestId(wrapper, 'escalation-deferral-period-timespan').exists()).toBeTruthy();

      const unitSelect = wrapper.findAllComponents({ name: 'SelectInput' })
        .find((field) => field.props('name') === 'escalationDeferralPeriodTimespan');
      expect(unitSelect.props('label')).toBe('');
      expect(unitSelect.find('label').exists()).toBeFalsy();
      const combobox = unitSelect.find('[role="combobox"]');
      const labelId = combobox.attributes('aria-labelledby');
      expect(labelId).toBe('escalation-deferral-period-unit-label');
      expect(wrapper.find(`#${labelId}`).text()).toBe('governance.editTemplate.deferralPeriod');
      expect(combobox.attributes('aria-describedby')).toBeUndefined();
      expect(findByTestId(wrapper, 'input-escalation-deferral-period').attributes('aria-describedby'))
        .toContain('escalation-deferral-period-description');
    });

    it('emits the configured escalation deferral period', async () => {
      await findByTestId(wrapper, 'escalation').setChecked(true);
      await findByTestId(wrapper, 'escalation-add-deferral-period').setChecked(true);
      await findByTestId(wrapper, 'input-escalation-deferral-period').setValue(5);
      wrapper.vm.formFields.escalationDeferralPeriodTimespan = 'week(s)';
      await flushPromises();

      expect(wrapper.vm.formFields.escalationDeferralPeriod).toBe(5);
      expect(wrapper.vm.formFields.escalationDeferralPeriodTimespan).toBe('week(s)');
      expect(wrapper.emitted('input').at(-1)[0].escalationDeferralPeriod).toBe(5);
    });

    it('keeps save enabled after clearing the optional escalation deferral period', async () => {
      setupTestPinia();
      const WizardHarness = defineComponent({
        components: { AdditionalOptions, FormWizard },
        data: () => ({
          options: {
            escalation: true,
            escalationAction: 'notification',
            escalationDeferralPeriod: 5,
            escalationDeferralPeriodTimespan: 'governance.timespans.days',
            escalationEmail: 'emailTemplate/escalation',
            escalationFrequency: 7,
            escalateToSelector: 'manager',
          },
        }),
        template: `
          <FormWizard
            title="AdditionalOptions"
            :tabs="[{ title: 'AdditionalOptions', component: 'AdditionalOptions' }]">
            <template #AdditionalOptions>
              <AdditionalOptions
                :value="options"
                :email-template-options="[{ text: 'Escalation', value: 'emailTemplate/escalation' }]" />
            </template>
          </FormWizard>
        `,
      });
      const wizardWrapper = mount(WizardHarness, {
        global: {
          mocks: {
            $t: (text) => text,
            $store: { state: { SharedStore: { uiConfig: {} } } },
          },
        },
      });
      await flushPromises();

      const saveButton = findByTestId(wizardWrapper, 'saveButton');
      expect(saveButton.attributes('disabled')).toBeUndefined();

      const optionsWrapper = wizardWrapper.findComponent(AdditionalOptions);
      expect(findByTestId(optionsWrapper, 'escalation-add-deferral-period').element.checked).toBe(true);
      const deferralInput = findByTestId(optionsWrapper, 'input-escalation-deferral-period');
      await deferralInput.setValue('');
      await deferralInput.trigger('blur');
      await flushPromises();

      expect(optionsWrapper.vm.formFields.escalationDeferralPeriod).toBeNull();
      expect(deferralInput.element.value).toBe('');
      expect(saveButton.attributes('disabled')).toBeUndefined();

      await findByTestId(optionsWrapper, 'escalation-add-deferral-period').setChecked(false);
      await flushPromises();
      expect(findByTestId(optionsWrapper, 'input-escalation-deferral-period').exists()).toBeFalsy();
      expect(findByTestId(optionsWrapper, 'escalation-deferral-period-timespan').exists()).toBeFalsy();
    });

    it('handleUserInfo updates escalationOwnerInfo', () => {
      const userInfo = {
        givenName: 'Kristy',
        profileImage: undefined,
        sn: 'sn',
        userName: 'Kristy.Crawley@autoidzoran.onmicrosoft.com',
      };
      wrapper.vm.handleUserInfo(userInfo);
      expect(wrapper.vm.formFields.escalationOwnerInfo).toStrictEqual(userInfo);
    });
  });
});
