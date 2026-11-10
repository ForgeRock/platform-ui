/**
 * Copyright (c) 2024-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { flushPromises, mount } from '@vue/test-utils';
import ValidatedCreatePasswordCallback from './index';

const mockNext = jest.fn();

// Module-scope store instance — tests can set .client = null to simulate bootstrap failure.
const mockStoreInstance = {
  client: { next: mockNext },
};

jest.mock('@forgerock/platform-shared/src/stores/journeyClient', () => ({
  useJourneyClientStore: jest.fn(() => mockStoreInstance),
}));

jest.mock('@forgerock/journey-client', () => ({
  callbackType: { ValidatedCreatePasswordCallback: 'ValidatedCreatePasswordCallback' },
}));

describe('ValidatedCreatePasswordCallback', () => {
  let wrapper;

  function mountComponent(props) {
    return mount(ValidatedCreatePasswordCallback, {
      global: {
        mocks: {
          $t: (t) => t,
        },
      },
      props,
    });
  }

  /**
   * Returns a step prop with a real AM-shaped payload so that testInputValue can
   * call createJourneyStep(step.payload) without error. The payload structure
   * mirrors what AM sends for a ValidatedCreatePasswordCallback node.
   */
  function buildStepProp() {
    return {
      payload: {
        authId: 'test-auth-id',
        callbacks: [
          {
            type: 'ValidatedCreatePasswordCallback',
            input: [
              { name: 'IDToken1', value: '' },
              { name: 'IDToken1validateOnly', value: true },
            ],
            output: [
              { name: 'echoOn', value: false },
              { name: 'policies', value: {} },
              { name: 'failedPolicies', value: [] },
              { name: 'prompt', value: 'Password' },
              { name: 'required', value: true },
            ],
          },
        ],
      },
    };
  }

  /**
   * Returns a mock client.next() response with both a getCallbackOfType mock (for
   * getPoliciesFromFailures to read getFailedPolicies from) AND a real-shaped payload
   * (for the chained testInputValue probe to call createJourneyStep on).
   */
  function buildProbeResponse(getFailedPoliciesFn) {
    return {
      ...buildStepProp(),
      getCallbackOfType: () => ({
        getFailedPolicies: getFailedPoliciesFn,
        setInputValue: () => {},
      }),
    };
  }

  afterEach(() => {
    jest.clearAllMocks();
    // Restore client in case a test nulled it for the null-guard path.
    mockStoreInstance.client = { next: mockNext };
  });

  it('aria-invalid undefined if there is errors and the password field is not touched', async () => {
    const failedPolicies = [
      '{ "policyRequirement": "LENGTH_BASED", "params": { "max-password-length": 0, "min-password-length": 8 } }',
      '{ "policyRequirement": "CHARACTER_SET", "params": { "allow-unclassified-characters": true, "character-set-ranges": [], "character-sets": ["1:0123456789"], "min-character-sets": 0 } }',
    ];
    mockNext.mockImplementation(() => Promise.resolve(buildProbeResponse(() => failedPolicies)));
    wrapper = mountComponent({
      callback: {
        getPrompt: () => 'Password',
        setValidateOnly: (value) => value,
        getPolicies: () => ({ policies: [{ policyRequirements: ['MIN_LENGTH'] }] }),
      },
      step: buildStepProp(),
      overrideInitialPolicies: true,
    });

    const input = wrapper.find('input[name="Password"]');

    expect(input.attributes('aria-invalid')).toBeUndefined();
  });

  it('aria-invalid true if there is errors and the password field is touched', async () => {
    const failedPolicies = [
      '{ "policyRequirement": "LENGTH_BASED", "params": { "max-password-length": 0, "min-password-length": 8 } }',
      '{ "policyRequirement": "CHARACTER_SET", "params": { "allow-unclassified-characters": true, "character-set-ranges": [], "character-sets": ["1:0123456789"], "min-character-sets": 0 } }',
    ];
    mockNext.mockImplementation(() => Promise.resolve(buildProbeResponse(() => failedPolicies)));
    wrapper = mountComponent({
      callback: {
        getPrompt: () => 'Password',
        setValidateOnly: (value) => value,
        getPolicies: () => ({ policies: [{ policyRequirements: ['MIN_LENGTH'] }] }),
      },
      step: buildStepProp(),
      overrideInitialPolicies: true,
    });

    const input = wrapper.find('input[name="Password"]');
    await input.trigger('blur');
    await flushPromises();

    expect(input.attributes('aria-invalid')).toBe('true');
  });

  it('aria-invalid false if there is no errors and the password field is touched', async () => {
    // Checking for initial validation error by returning a failed policy and
    // ensuring the aria-invalid attribute is set correctly.
    const failedPolicies = [
      '{ "policyRequirement": "LENGTH_BASED", "params": { "max-password-length": 0, "min-password-length": 8 } }',
      '{ "policyRequirement": "CHARACTER_SET", "params": { "allow-unclassified-characters": true, "character-set-ranges": [], "character-sets": ["1:0123456789"], "min-character-sets": 0 } }',
    ];
    mockNext.mockImplementation(() => Promise.resolve(buildProbeResponse(() => failedPolicies)));
    wrapper = mountComponent({
      callback: {
        getPrompt: () => 'Password',
        setValidateOnly: (value) => value,
        setPassword: (value) => value,
        getPolicies: () => ({ policies: [{ policyRequirements: ['MIN_LENGTH'] }] }),
      },
      step: buildStepProp(),
      overrideInitialPolicies: true,
    });

    const input = wrapper.find('input[name="Password"]');
    await input.trigger('blur');
    await flushPromises();

    expect(input.attributes('aria-invalid')).toBe('true');

    // Checking that the validation has been cleared by returning an empty array of failed policies
    // and setting a value on the password field.
    mockNext.mockImplementation(() => Promise.resolve({
      getCallbackOfType: () => ({
        getFailedPolicies: () => ([]),
        setInputValue: () => {},
      }),
      payload: {
        authId: '1',
      },
    }));

    wrapper.vm.debounceValidatePassword = wrapper.vm.validatePassword;
    await input.setValue('P4$$worD123456');
    await input.trigger('blur');

    expect(input.attributes('aria-invalid')).toBe('false');

    // Clears the password field and returns the same failed policies and
    // ensures that the aria-invalid attribute is set to true.
    mockNext.mockImplementation(() => Promise.resolve({
      getCallbackOfType: () => ({
        getFailedPolicies: () => ([
          '{ "policyRequirement": "LENGTH_BASED", "params": { "max-password-length": 0, "min-password-length": 8 } }',
          "{ \"policyRequirement\": \"CHARACTER_SET\", \"params\": { \"allow-unclassified-characters\": true, \"character-set-ranges\": [  ], \"character-sets\": [ \"1:0123456789\", \"1:ABCDEFGHIJKLMNOPQRSTUVWXYZ\", \"1:abcdefghijklmnopqrstuvwxyz\", \"1:~!@#$%^&*()-_=+[]{}|;:,.<>/?\\\"'\\\\`\" ], \"min-character-sets\": 0 } }",
        ]),
        setInputValue: () => {},
      }),
    }));
    await input.setValue('');
    await input.trigger('blur');

    expect(input.attributes('aria-invalid')).toBe('true');

    // We want to check that when setting the password value to the same previous value,
    // that the validation runs again and sets the aria-invalid attribute back to false.
    mockNext.mockImplementation(() => Promise.resolve({
      getCallbackOfType: () => ({
        getFailedPolicies: () => ([]),
        setInputValue: () => {},
      }),
      payload: {
        authId: '1',
      },
    }));

    await input.setValue('P4$$worD123456');
    await input.trigger('blur');
    expect(input.attributes('aria-invalid')).toBe('false');
  });

  it('aria-invalid false for confirm password field if it is not touched', async () => {
    const failedPolicies = [
      '{ "policyRequirement": "LENGTH_BASED", "params": { "max-password-length": 0, "min-password-length": 8 } }',
      '{ "policyRequirement": "CHARACTER_SET", "params": { "allow-unclassified-characters": true, "character-set-ranges": [], "character-sets": ["1:0123456789"], "min-character-sets": 0 } }',
    ];
    mockNext.mockImplementation(() => Promise.resolve(buildProbeResponse(() => failedPolicies)));
    wrapper = mountComponent({
      callback: {
        getPrompt: () => 'Password',
        setValidateOnly: (value) => value,
        setPassword: (value) => value,
        getPolicies: () => ({ policies: [{ policyRequirements: ['MIN_LENGTH'] }] }),
      },
      step: buildStepProp(),
      overrideInitialPolicies: true,
      stage: {
        confirmPassword: true,
      },
    });

    const confirmInput = wrapper.find('input[name="login.password.confirmPassword"]');

    expect(confirmInput.attributes('aria-invalid')).toBeUndefined();
  });

  it('aria-invalid true for confirm password field if it is touched and the validation fails', async () => {
    const failedPolicies = [
      '{ "policyRequirement": "LENGTH_BASED", "params": { "max-password-length": 0, "min-password-length": 8 } }',
      '{ "policyRequirement": "CHARACTER_SET", "params": { "allow-unclassified-characters": true, "character-set-ranges": [], "character-sets": ["1:0123456789"], "min-character-sets": 0 } }',
    ];
    mockNext.mockImplementation(() => Promise.resolve(buildProbeResponse(() => failedPolicies)));
    wrapper = mountComponent({
      callback: {
        getPrompt: () => 'Password',
        setValidateOnly: (value) => value,
        setPassword: (value) => value,
        getPolicies: () => ({ policies: [{ policyRequirements: ['MIN_LENGTH'] }] }),
      },
      step: buildStepProp(),
      overrideInitialPolicies: true,
      stage: {
        confirmPassword: true,
      },
    });

    mockNext.mockImplementation(() => Promise.resolve({
      getCallbackOfType: () => ({
        getFailedPolicies: () => ([]),
        setInputValue: () => {},
      }),
      payload: {
        authId: '1',
      },
    }));

    wrapper.vm.debounceValidatePassword = wrapper.vm.validatePassword;
    const input = wrapper.find('input[name="Password"]');
    await input.setValue('P4$$worD123456');
    await input.trigger('blur');

    const confirmInput = wrapper.find('input[name="login.password.confirmPassword"]');
    await confirmInput.setValue('error');
    await confirmInput.trigger('blur');

    expect(confirmInput.attributes('aria-invalid')).toBe('true');
  });

  it('aria-invalid false for confirm password field if it is touched and value is correct', async () => {
    const failedPolicies = [
      '{ "policyRequirement": "LENGTH_BASED", "params": { "max-password-length": 0, "min-password-length": 8 } }',
      '{ "policyRequirement": "CHARACTER_SET", "params": { "allow-unclassified-characters": true, "character-set-ranges": [], "character-sets": ["1:0123456789"], "min-character-sets": 0 } }',
    ];
    mockNext.mockImplementation(() => Promise.resolve(buildProbeResponse(() => failedPolicies)));
    wrapper = mountComponent({
      callback: {
        getPrompt: () => 'Password',
        setValidateOnly: (value) => value,
        setPassword: (value) => value,
        getPolicies: () => ({ policies: [{ policyRequirements: ['MIN_LENGTH'] }] }),
      },
      step: buildStepProp(),
      overrideInitialPolicies: true,
      stage: {
        confirmPassword: true,
      },
    });

    mockNext.mockImplementation(() => Promise.resolve({
      getCallbackOfType: () => ({
        getFailedPolicies: () => ([]),
        setInputValue: () => {},
      }),
      payload: {
        authId: '1',
      },
    }));

    wrapper.vm.debounceValidatePassword = wrapper.vm.validatePassword;
    const input = wrapper.find('input[name="Password"]');
    await input.setValue('P4$$worD123456');
    await input.trigger('blur');

    const confirmInput = wrapper.find('input[name="login.password.confirmPassword"]');
    await confirmInput.setValue('P4$$worD123456');
    await confirmInput.trigger('blur');

    expect(confirmInput.attributes('aria-invalid')).toBe('false');
  });

  describe('confirm password without validate password (no policies)', () => {
    function mountNoPolicy(extraProps = {}) {
      return mountComponent({
        callback: {
          getPrompt: () => 'Password',
          setValidateOnly: jest.fn(),
          setPassword: jest.fn(),
          getPolicies: () => ({ policies: [] }),
          getFailedPolicies: () => [],
        },
        step: {
          getCallbackOfType: () => ({ setInputValue: () => {} }),
          payload: { authId: 'auth-id' },
        },
        realm: 'alpha',
        ...extraProps,
      });
    }

    it('renders the confirm password field when confirmPassword is true and there are no policies', () => {
      const w = mountNoPolicy({ stage: { confirmPassword: true } });
      expect(w.find('input[name="login.password.confirmPassword"]').exists()).toBe(true);
    });

    it('does not render the confirm password field when confirmPassword is false and there are no policies', () => {
      const w = mountNoPolicy();
      expect(w.find('input[name="login.password.confirmPassword"]').exists()).toBe(false);
    });

    it('does not call setValidateOnly when there are no policies', () => {
      const setValidateOnly = jest.fn();
      mountComponent({
        callback: {
          getPrompt: () => 'Password',
          setValidateOnly,
          setPassword: jest.fn(),
          getPolicies: () => ({ policies: [] }),
          getFailedPolicies: () => [],
        },
        step: {
          getCallbackOfType: () => ({ setInputValue: () => {} }),
          payload: { authId: 'auth-id' },
        },
        realm: 'alpha',
      });
      expect(setValidateOnly).not.toHaveBeenCalled();
    });

    it('does not make backend round-trips when typing a password with no policies', async () => {
      const w = mountNoPolicy({ stage: { confirmPassword: true } });
      const input = w.find('input[name="Password"]');
      await input.setValue('anyPassword');
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('disables next button until passwords match when confirmPassword is true and no policies', async () => {
      const w = mountNoPolicy({ stage: { confirmPassword: true } });

      const input = w.find('input[name="Password"]');
      await input.setValue('MyPassword1');

      const confirmInput = w.find('input[name="login.password.confirmPassword"]');
      await confirmInput.setValue('different');

      const disableEvents = w.emitted('disable-next-button');
      const lastEvent = disableEvents[disableEvents.length - 1];
      expect(lastEvent[0]).toBe(true);
    });

    it('enables next button when passwords match and there are no policies', async () => {
      const w = mountNoPolicy({ stage: { confirmPassword: true } });

      const input = w.find('input[name="Password"]');
      await input.setValue('MyPassword1');

      const confirmInput = w.find('input[name="login.password.confirmPassword"]');
      await confirmInput.setValue('MyPassword1');

      const disableEvents = w.emitted('disable-next-button');
      const lastEvent = disableEvents[disableEvents.length - 1];
      expect(lastEvent[0]).toBe(false);
    });

    it('next-step-callback resolves immediately when there are no policies', async () => {
      const w = mountNoPolicy();
      const nextStepEvent = w.emitted('next-step-callback');
      expect(nextStepEvent).toBeTruthy();
      const callback = nextStepEvent[0][0];
      await expect(callback()).resolves.toBeUndefined();
    });
  });

  describe('type-promoted PasswordCallback (setValidateOnly absent)', () => {
    function mountPromotedCallback(extraProps = {}) {
      // Simulates Login/index.vue promoting PasswordCallback → ValidatedCreatePasswordCallback
      // when "Validate Password" is off in AM. The callback is a PasswordCallback SDK instance
      // with no setValidateOnly method. Before the fix this crashed with TypeError.
      return mountComponent({
        callback: {
          getPrompt: () => 'Password',
          setPassword: jest.fn(),
          getPolicies: () => ({ policies: [] }),
          getFailedPolicies: () => [],
          // no setValidateOnly — mirrors PasswordCallback SDK instance
        },
        step: {
          getCallbackOfType: () => ({ setInputValue: () => {} }),
          payload: { authId: 'auth-id' },
        },
        realm: 'alpha',
        overrideInitialPolicies: true,
        ...extraProps,
      });
    }

    it('does not throw and resolves next-step-callback immediately', async () => {
      const w = mountPromotedCallback();

      expect(w.emitted('disable-next-button')?.[0]?.[0]).toBe(false);
      const nextStepEvent = w.emitted('next-step-callback');
      expect(nextStepEvent).toBeTruthy();
      await expect(nextStepEvent[0][0]()).resolves.toBeUndefined();
    });

    it('renders the confirm field, disables Next on mount, and re-enables when passwords match', async () => {
      const w = mountPromotedCallback({ stage: { confirmPassword: true } });

      expect(w.find('input[name="login.password.confirmPassword"]').exists()).toBe(true);

      const disableEvents = w.emitted('disable-next-button');
      expect(disableEvents[disableEvents.length - 1][0]).toBe(true);

      await w.find('input[name="Password"]').setValue('MyPassword1');
      await w.find('input[name="login.password.confirmPassword"]').setValue('MyPassword1');

      const latestDisable = w.emitted('disable-next-button');
      expect(latestDisable[latestDisable.length - 1][0]).toBe(false);
    });
  });

  describe('testInputValue', () => {
    /**
     * Build a real journey-client step from a raw AM payload so the closure
     * behaviour of createJourneyStep is in play — this is what exposes the
     * cloneDeep-closure bug.  The callback payload shape mirrors what AM sends.
     */
    function buildRealStep(passwordValue = '') {
      const { createJourneyStep } = jest.requireActual('@forgerock/journey-client/_utils');
      return createJourneyStep({
        authId: 'test-auth-id',
        callbacks: [
          {
            type: 'ValidatedCreatePasswordCallback',
            input: [
              { name: 'IDToken1', value: passwordValue },
              { name: 'IDToken1validateOnly', value: true },
            ],
            output: [
              { name: 'echoOn', value: false },
              { name: 'policies', value: {} },
              { name: 'failedPolicies', value: [] },
              { name: 'prompt', value: 'Password' },
              { name: 'required', value: true },
            ],
          },
        ],
      });
    }

    it('sends the test value to AM — clone payload carries the value, live step is not mutated', async () => {
      mockNext.mockResolvedValueOnce({
        getCallbackOfType: () => ({ getFailedPolicies: () => [], setInputValue: () => {} }),
        payload: { authId: 'new-auth-id' },
      });

      wrapper = mountComponent({
        callback: {
          getPrompt: () => 'Password',
          setValidateOnly: () => {},
          getPolicies: () => ({ policies: [] }),
          getFailedPolicies: () => [],
        },
        step: {
          getCallbackOfType: () => ({ setInputValue: () => {} }),
        },
      });

      const liveStep = buildRealStep('');

      await wrapper.vm.testInputValue(liveStep, 'aaa');

      // The step passed to client.next must carry the test value in the payload
      const stepSentToAm = mockNext.mock.calls[0][0];
      expect(stepSentToAm.payload.callbacks[0].input[0].value).toBe('aaa');

      // The live step must be untouched — setInputValue must not have mutated it
      expect(liveStep.payload.callbacks[0].input[0].value).toBe('');
    });

    it('calls client.next when client is available', async () => {
      mockNext.mockResolvedValueOnce({
        getCallbackOfType: () => ({ getFailedPolicies: () => [], setInputValue: () => {} }),
        payload: { authId: 'new-auth-id' },
      });

      wrapper = mountComponent({
        callback: {
          getPrompt: () => 'Password',
          setValidateOnly: () => {},
          getPolicies: () => ({ policies: [] }),
          getFailedPolicies: () => [],
        },
        step: {
          getCallbackOfType: () => ({ setInputValue: () => {} }),
        },
      });

      const { createJourneyStep } = jest.requireActual('@forgerock/journey-client/_utils');
      const probeStep = createJourneyStep(buildStepProp().payload);

      await wrapper.vm.testInputValue(probeStep, 'whatever');

      expect(mockNext).toHaveBeenCalled();
    });
  });

  it('next-step-callback promise should resolve only after validation is fully complete with updated authId', async () => {
    jest.useFakeTimers();
    try {
      let resolveNext;
      const nextPromise = new Promise((resolve) => {
        resolveNext = resolve;
      });

      const step = {
        payload: {
          authId: 'old-auth-id',
        },
        getCallbackOfType: () => ({
          getFailedPolicies: () => ([]),
          setInputValue: () => ({}),
          getPolicies: () => ({ policies: [] }),
        }),
      };

      // Mock the SDK with our controlled promise
      mockNext.mockImplementation(() => nextPromise.then(() => ({
        getCallbackOfType: () => ({
          getFailedPolicies: () => ([]),
          setInputValue: () => ({}),
          getPolicies: () => ({ policies: [] }),
        }),
        payload: {
          authId: 'new-auth-id',
        },
      })));

      wrapper = mountComponent({
        callback: {
          getPrompt: () => 'Password',
          setValidateOnly: jest.fn(),
          setPassword: jest.fn(),
          getPolicies: () => ({ policies: [{ policyRequirements: ['MIN_LENGTH'] }] }),
          getFailedPolicies: () => [],
        },
        step,
        realm: 'alpha',
      });

      // Trigger a password validation; the SDK call stays pending.
      wrapper.vm.updateCallback('newPassword123');
      wrapper.vm.debounceValidatePassword.flush();
      expect(wrapper.vm.isValidating).toBe(true);

      // Capture the gatekeeper callback Login/index.vue calls on Next.
      const nextStepEvent = wrapper.emitted('next-step-callback');
      const nextStepCallback = nextStepEvent[0][0];

      let resolved = false;
      nextStepCallback().then(() => {
        resolved = true;
      });

      // Validation still in flight — must not resolve.
      jest.advanceTimersByTime(100);
      await Promise.resolve(); // flush microtasks
      expect(resolved).toBe(false);
      expect(step.payload.authId).toBe('old-auth-id');

      resolveNext();

      await jest.runAllTimersAsync();

      expect(resolved).toBe(true);
      expect(step.payload.authId).toBe('new-auth-id');
    } finally {
      jest.useRealTimers();
    }
  });
  describe('node-supplied policies (prop default: trust node output)', () => {
    function mountWithNodePolicies(policies) {
      return mountComponent({
        callback: {
          getPrompt: () => 'Password',
          setValidateOnly: jest.fn(),
          setPassword: jest.fn(),
          getPolicies: () => ({ policies }),
          getFailedPolicies: () => [],
        },
        step: buildStepProp(),
        realm: 'alpha',
      });
    }

    it('renders policies without probing AM and flags the panel as ready', async () => {
      const w = mountWithNodePolicies([{ policyRequirements: ['MIN_LENGTH'], params: { minLength: 8 } }]);
      await w.vm.$nextTick();

      expect(mockNext).not.toHaveBeenCalled();
      expect(w.vm.policies).toHaveLength(1);
      expect(w.attributes('data-policy-ready')).toBe('true');
    });

    it('probes once (two POSTs) when the node declares only metadata policies (default Registration shape)', async () => {
      jest.useFakeTimers();
      try {
        mockNext.mockImplementation(() => Promise.resolve(buildProbeResponse(() => [
          '{ "policyRequirement": "MIN_LENGTH", "params": { "minLength": 8 } }',
        ])));
        const w = mountComponent({
          callback: {
            getPrompt: () => 'Password',
            setValidateOnly: jest.fn(),
            setPassword: jest.fn(),
            // Default Registration journeys declare only metadata the panel cannot render.
            getPolicies: () => ({ policies: [{ policyRequirements: ['VALID_TYPE'] }] }),
            getFailedPolicies: () => [],
          },
          step: buildStepProp(),
          realm: 'alpha',
        });
        await w.vm.$nextTick();

        // Empty-after-filter panel triggers the discovery fallback.
        await jest.runAllTimersAsync();
        expect(mockNext).toHaveBeenCalledTimes(2);
        expect(w.vm.policies).toHaveLength(1);
        expect(w.attributes('data-policy-ready')).toBe('true');
      } finally {
        jest.useRealTimers();
      }
    });

    it('next-step-callback still resolves when every node policy is filtered out of the panel', async () => {
      mockNext.mockResolvedValue({
        getCallbackOfType: () => ({ getFailedPolicies: () => [], setInputValue: () => {} }),
        payload: { authId: 'new-auth-id' },
      });
      const w = mountWithNodePolicies([{ policyRequirements: ['REQUIRED'] }]);
      const nextStepCallback = w.emitted('next-step-callback')[0][0];

      await expect(nextStepCallback()).resolves.toBeUndefined();
    });

    it('preserves server-reported failures on a failed-submit re-render and flags the panel as ready', async () => {
      const w = mountComponent({
        callback: {
          getPrompt: () => 'Password',
          setValidateOnly: jest.fn(),
          setPassword: jest.fn(),
          getPolicies: () => ({ policies: [{ policyRequirements: ['MIN_LENGTH'], params: { minLength: 8 } }] }),
          getFailedPolicies: () => [{ policyRequirement: 'HISTORY', params: { 'history-count': 5 } }],
        },
        step: buildStepProp(),
        realm: 'alpha',
      });
      await w.vm.$nextTick();

      expect(mockNext).not.toHaveBeenCalled();
      expect(w.vm.failuresForField).toContain('common.policyValidationMessages.HISTORY');
      expect(w.attributes('data-policy-ready')).toBe('true');
    });
  });

  describe('probe-driven policy discovery (production path)', () => {
    it('holds next-step-callback until both probes have finished', async () => {
      jest.useFakeTimers();
      try {
        let resolveFirstProbe;
        mockNext
          .mockImplementationOnce(() => new Promise((resolve) => { resolveFirstProbe = resolve; }))
          .mockImplementation(() => Promise.resolve(buildProbeResponse(() => [])));

        wrapper = mountComponent({
          callback: {
            getPrompt: () => 'Password',
            setValidateOnly: jest.fn(),
            setPassword: jest.fn(),
            getPolicies: () => ({ policies: [] }),
            getFailedPolicies: () => [],
          },
          overrideInitialPolicies: true,
          step: buildStepProp(),
          realm: 'alpha',
        });
        expect(wrapper.attributes('data-policy-ready')).toBeUndefined();

        let resolved = false;
        wrapper.emitted('next-step-callback')[0][0]().then(() => { resolved = true; });
        await jest.advanceTimersByTimeAsync(200);
        expect(resolved).toBe(false);

        resolveFirstProbe(buildProbeResponse(() => []));
        await jest.runAllTimersAsync();
        expect(resolved).toBe(true);
        expect(wrapper.attributes('data-policy-ready')).toBe('true');
      } finally {
        jest.useRealTimers();
      }
    });

    it('releases next-step-callback when a probe fails', async () => {
      jest.useFakeTimers();
      try {
        mockNext.mockImplementation(() => Promise.reject(new Error('network')));

        wrapper = mountComponent({
          callback: {
            getPrompt: () => 'Password',
            setValidateOnly: jest.fn(),
            setPassword: jest.fn(),
            getPolicies: () => ({ policies: [] }),
            getFailedPolicies: () => [],
          },
          overrideInitialPolicies: true,
          step: buildStepProp(),
          realm: 'alpha',
        });

        let resolved = false;
        wrapper.emitted('next-step-callback')[0][0]().then(() => { resolved = true; });
        await jest.runAllTimersAsync();
        expect(resolved).toBe(true);
        // Probe failure degrades to an empty checklist but still reveals the page.
        expect(wrapper.attributes('data-policy-ready')).toBe('true');
      } finally {
        jest.useRealTimers();
      }
    });

    it('keeps the probe 1 chained authId when probe 2 fails, so the submit is not stale', async () => {
      const step = buildStepProp();
      mockNext
        .mockResolvedValueOnce({
          getCallbackOfType: () => ({ getFailedPolicies: () => [], setInputValue: () => {} }),
          payload: { authId: 'chained-auth-id-1' },
        })
        .mockRejectedValueOnce(new Error('probe 2 failed'));

      wrapper = mountComponent({
        callback: {
          getPrompt: () => 'Password',
          setValidateOnly: jest.fn(),
          setPassword: jest.fn(),
          getPolicies: () => ({ policies: [] }),
          getFailedPolicies: () => [],
        },
        overrideInitialPolicies: true,
        step,
        realm: 'alpha',
      });
      await flushPromises();
      await flushPromises();

      // The spent authId must be replaced by the chained one issued by probe 1.
      expect(step.payload.authId).toBe('chained-auth-id-1');
      const updateEvents = wrapper.emitted('update-auth-id');
      expect(updateEvents[updateEvents.length - 1][0]).toBe('chained-auth-id-1');
      // Page is still revealed despite the probe 2 failure.
      expect(wrapper.attributes('data-policy-ready')).toBe('true');
    });

    it('preserves server-reported failures on a failed-submit re-render with overrideInitialPolicies', async () => {
      jest.useFakeTimers();
      try {
        mockNext.mockImplementation(() => Promise.resolve(buildProbeResponse(() => [
          '{ "policyRequirement": "MIN_LENGTH", "params": { "minLength": 8 } }',
        ])));

        wrapper = mountComponent({
          callback: {
            getPrompt: () => 'Password',
            setValidateOnly: jest.fn(),
            setPassword: jest.fn(),
            getPolicies: () => ({ policies: [] }),
            getFailedPolicies: () => [{ policyRequirement: 'HISTORY', params: { 'history-count': 5 } }],
          },
          overrideInitialPolicies: true,
          step: buildStepProp(),
          realm: 'alpha',
        });
        await jest.runAllTimersAsync();

        // Real HISTORY failure must survive; synthetic probe failure must not replace it.
        expect(mockNext).toHaveBeenCalled();
        expect(wrapper.vm.failuresForField).toContain('common.policyValidationMessages.HISTORY');
        expect(wrapper.vm.failuresForField).not.toContain('common.policyValidationMessages.MIN_LENGTH');
        expect(wrapper.attributes('data-policy-ready')).toBe('true');
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
