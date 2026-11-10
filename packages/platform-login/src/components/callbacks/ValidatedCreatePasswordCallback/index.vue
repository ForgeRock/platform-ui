<!-- Copyright (c) 2020-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div :data-policy-ready="policiesReady || undefined">
    <FrField
      :value="password.value"
      @input="password.value = $event; updateCallback($event)"
      autocomplete="new-password"
      type="password"
      :errors="failuresForField"
      :label="password.label"
      :floating-label="floatingLabel"
      :describedby-id="`policy_panel_${index}`"
      :autofocus="autofocus"
      :is-required-aria="true"
      :aria-invalid="!!failuresForField.length || !!failuresForPanel.length"
      @focused="touched = true;"
      @blur="lostFocus = true;" />
    <FrPolicyPanel
      class="mt-2"
      :display-danger-style="lostFocus"
      :num-columns="1"
      :policies="policies"
      :policy-display-checkmark="policyDisplayCheckmark"
      :policy-failures="failuresForPanel"
      :value-entered="!!password.value"
      :policy-panel-id="`policy_panel_${index}`"
      :touched="touched"
    />
    <FrField
      v-if="confirmPassword"
      :value="confirmPasswordText"
      @input="confirmPasswordText = $event; checkConfirmPasswordMatch()"
      autocomplete="new-password"
      type="password"
      :errors="confirmPasswordFailures"
      :label="$t('login.password.confirmPassword')"
      :floating-label="floatingLabel"
      :is-required-aria="true" />
  </div>
</template>

<script>
import { callbackType } from '@forgerock/journey-client';
import { createJourneyStep } from '@forgerock/journey-client/_utils';
import { useJourneyClientStore } from '@forgerock/platform-shared/src/stores/journeyClient';
import FrField from '@forgerock/platform-shared/src/components/Field';
import PolicyPanel from '@forgerock/platform-shared/src/components/PolicyPanel';
import PasswordPolicyMixin from '@forgerock/platform-shared/src/mixins/PasswordPolicyMixin';
import {
  debounce,
  isEqual,
  uniqWith,
} from 'lodash';

/**
 * Handles validating a password through node without advancing the tree.
 * Allows the display of validation errors as the the user types a password.
 */
export default {
  name: 'ValidatedCreatePasswordCallback',
  components: {
    FrField,
    FrPolicyPanel: PolicyPanel,
  },
  mixins: [
    PasswordPolicyMixin,
  ],
  props: {
    autofocus: {
      type: Boolean,
      default: false,
    },
    /**
     * Validated password callback containing all inputs and outputs.
     */
    callback: {
      type: Object,
      required: true,
    },
    floatingLabel: {
      type: Boolean,
      default: true,
    },
    /**
     * Numerical position on tree node
     */
    index: {
      type: Number,
      default: 0,
    },
    /**
     * The current step in the auth tree. Needed to submit to tree.
     */
    step: {
      type: Object,
      required: true,
    },
    /**
     * The current realm. Needed to submit to tree for testing password validity
     */
    realm: {
      type: String,
      required: true,
    },
    /**
     * Overrides the list of policies returned by the node and instead gather policies based on failures.
     */
    overrideInitialPolicies: {
      type: Boolean,
      default: false,
    },
    /**
     * Stage info
     */
    stage: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      confirmPassword: this.stage?.confirmPassword,
      confirmPasswordFailures: [],
      confirmPasswordText: '',
      curPass: '',
      discoveryPending: false,
      debounceValidatePassword: debounce(this.validatePassword, 200),
      failuresForField: [],
      failuresForPanel: [],
      isValidating: false,
      lastPass: '',
      latestAuthId: null,
      lostFocus: false,
      password: {
        label: this.callback.getPrompt(),
        value: '',
      },
      touched: false,
      requestChain: Promise.resolve(),
      policies: [],
      policiesReady: false,
      policyDisplayCheckmark: this.stage?.policyDisplayCheckmark,
    };
  },
  mounted() {
    const supportsValidation = typeof this.callback.setValidateOnly === 'function';
    const hasPolicies = supportsValidation && (this.overrideInitialPolicies || (this.callback.getPolicies()?.policies?.length ?? 0) > 0);

    if (hasPolicies) {
      // Need to set validateOnly flag to true so that tree does not advance when validating input
      this.callback.setValidateOnly(true);
      this.$emit('next-step-callback', () => {
        this.debounceValidatePassword.flush();
        return new Promise((resolve) => {
          /**
           * We need to ensure that the password validation has finished before we
           * proceed to the next step. If we don't, the next step will be called
           * with an old authId and the allowlisting will fail. Policy discovery
           * (overrideInitialPolicies) sends the same authId chain, so it must
           * also have finished.
           */
          const checkValidation = () => {
            if (!this.isValidating && !this.discoveryPending && this.curPass === this.lastPass) {
              this.callback.setValidateOnly(false);
              /**
               * We directly mutate the step object here to ensure that the
               * next step is called with the correct authId. This is necessary
               * because the component may be unmounted before the update-auth-id
               * event is processed by the parent.
               */
              if (this.latestAuthId) {
                // eslint-disable-next-line vue/no-mutating-props
                this.step.payload.authId = this.latestAuthId;
              }
              resolve();
            } else {
              setTimeout(checkValidation, 50);
            }
          };
          checkValidation();
        });
      });

      if (this.overrideInitialPolicies) {
        // A failed submit re-renders here with real server-reported failures;
        // applyFailures=false keeps discovery's synthetic probes from wiping them.
        const existing = this.normalizePolicies(this.callback.getFailedPolicies?.() ?? []);
        if (existing.length > 0) {
          this.setFailingPolicies(existing);
        }
        this.setPoliciesFromFailures(this.step, existing.length === 0);
      } else {
        this.setPolicies(this.callback.getPolicies().policies);
        const failingPolicies = this.callback.getFailedPolicies();
        const normalizedFailures = this.normalizePolicies(failingPolicies);
        this.setFailingPolicies(normalizedFailures);
        if (this.policies.length === 0) {
          // AM only reports realm password policies via failedPolicies after a
          // probe, so run discovery to fill the panel.
          this.setPoliciesFromFailures(this.step, normalizedFailures.length === 0);
        } else {
          this.policiesReady = true;
        }
      }
    } else {
      // No policies to validate (e.g. "Validate Password" is off in AM).
      // Skip validateOnly round-trips entirely — they would fail or reload the page.
      // Resolve immediately so the tree can advance once the user clicks Next.
      this.$emit('next-step-callback', () => Promise.resolve());
      this.policiesReady = true;
      if (this.confirmPassword) {
        this.checkConfirmPasswordMatch();
      } else {
        this.$emit('disable-next-button', false);
      }
    }
  },
  methods: {
    /**
     * Returns a boolean indicating whether to show the policy in the policy panel
     * @param {Object} policy required policy object
     */
    showInPanel(policy) {
      return this.policies.some((x) => x.policyRequirement === policy.policyRequirement);
    },
    /**
     * Sends input to backend to be validated with supplied value
     * @param {Object} step current auth step
     * @param {String} value value to validate with
     */
    testInputValue(step, value) {
      const sampleStep = createJourneyStep(step.payload);
      const sampleCallback = sampleStep.getCallbackOfType(callbackType.ValidatedCreatePasswordCallback);
      sampleCallback.setInputValue(value);
      const { client } = useJourneyClientStore();
      return client.next(sampleStep);
    },
    /**
     * Sends two sample strings which combined will fail all ds policy
     * Then use the response to populate initial list of policy. Must be
     * two separate requests if allowlisting is enabled for authentication trees
     * @param {Object} step current auth step
     */
    setPoliciesFromFailures(step, applyFailures = true) {
      // should fail character set, min length
      const testString1 = '';
      // should fail dictionary and repeated characters
      const testString2 = 'aaa';

      this.discoveryPending = true;
      // Probes run as one queued task so user validation cannot interleave
      // and invalidate the chained authIds.
      this.enqueue(async () => {
        const step1 = await this.testInputValue(step, testString1);
        const failures1 = step1.getCallbackOfType(callbackType.ValidatedCreatePasswordCallback).getFailedPolicies();
        // Probe 1 consumed the original authId — capture its replacement now so
        // a probe 2 failure still leaves a usable authId for the submit.
        this.setLatestAuthId(step1);

        const step2 = await this.testInputValue(step1, testString2);
        const failures2 = step2.getCallbackOfType(callbackType.ValidatedCreatePasswordCallback).getFailedPolicies();

        const failures = uniqWith([...failures1, ...failures2], isEqual);
        this.policies = this.normalizePolicies(failures);
        if (applyFailures) {
          // Real server-reported failures win over synthetic probe failures;
          // the next user validation replaces them.
          this.setFailingPolicies(this.policies);
        }
        this.policiesReady = true;

        this.setLatestAuthId(step2);
        return true;
      }).then((discovered) => {
        // If the user typed during discovery, validatePassword never ran.
        // Validate now so Next is not stuck disabled (or wrongly enabled).
        if (discovered && this.password.value) {
          this.validatePassword(this.password.value);
        }
      }).catch(() => {}).finally(() => {
        this.discoveryPending = false;
        // On probe failure reveal the page with an empty checklist — AM still
        // enforces the policy on submit via failedPolicies.
        this.policiesReady = true;
      });
    },
    /**
     * Serializes backend round-trips (discovery probes and validateOnly checks).
     * With authId allowlisting enabled, AM rejects a second concurrent use of
     * the same authId, which fails validation and reloads the page.
     * @param {Function} task function returning the promise to run
     * @returns {Promise} settles with the outcome of the task
     */
    enqueue(task) {
      // Chain onto the tail so tasks never overlap (AM rejects concurrent use
      // of the same authId when allowlisting is enabled).
      const run = this.requestChain.then(task);
      // keep the chain alive regardless of the task's outcome
      this.requestChain = run.then(() => {}, () => {});
      return run;
    },
    /**
     * Sets required policies for PolicyPanel component
     * Policies are filtered to exclude some unnecessary policies
     * @param {Object[]} policies required policies provided in callback
     */
    setPolicies(policies) {
      this.$emit('on-policies-set', policies);

      const excluded = [
        'CANNOT_CONTAIN_OTHERS',
        'IS_NEW',
        'REQUIRED',
        'VALID_TYPE',
      ];

      this.policies = policies
        .filter((x) => !excluded.includes(x.policyRequirements[0]))
        .map((x) => ({
          policyRequirement: x.policyRequirements[0],
          params: x.params ? { ...x.params } : undefined,
        }));
    },
    /**
     * Sets failing policies for PolicyPanel component.
     * Assumes that the policies provided have already been normalized.
     * @param {Object[]} failingPolicies Normalized failing policy objects
     */
    setFailingPolicies(failingPolicies) {
      this.$emit('on-failing-policies-set', failingPolicies);

      this.failuresForField = failingPolicies
        .filter((x) => !this.showInPanel(x))
        .map((x) => this.$t(`common.policyValidationMessages.${x.policyRequirement}`, x.params));

      this.failuresForPanel = failingPolicies
        .filter((x) => this.showInPanel(x))
        .map((x) => x.policyRequirement);

      this.$emit('disable-next-button', failingPolicies.length !== 0);
      this.$emit('on-validated', this.password.value, failingPolicies.length === 0);

      if (this.confirmPassword) {
        this.checkConfirmPasswordMatch();
      }
    },
    /**
     * Triggered off of input event of field. Sets callback value and validates.
     * @param {String} value password string
     */
    updateCallback(value) {
      this.callback.setPassword(value);

      // reset to initial state when input is empty IAM-1409
      if (!value) {
        this.curPass = '';
        this.lastPass = '';
        this.setFailingPolicies(this.policies);
        return;
      }

      if (this.policies.length > 0) {
        this.debounceValidatePassword(value);
      } else if (this.confirmPassword) {
        this.checkConfirmPasswordMatch();
      } else {
        this.$emit('disable-next-button', false);
      }
    },
    /**
     * Sends input to backend to be validated and updates the failing policies.
     */
    validatePassword(password) {
      this.curPass = password;

      // prevents duplicate requests for the same password
      // while ensuring the all relevant passwords are checked
      if (!this.isValidating && this.curPass !== this.lastPass) {
        this.isValidating = true;
        this.lastPass = password;

        // Queued behind any in-flight discovery probes — concurrent use of the
        // same authId (with allowlisting) would reload the page mid-typing.
        this.enqueue(() => {
          const { client } = useJourneyClientStore();
          return client.next(this.step);
        })
          .then((step) => {
            this.applyValidationResults(step);
            this.isValidating = false;
            this.validatePassword(this.curPass);
          }).catch(() => {
            // it's possible to timeout while in the tree so have to start from beginning if that happens
            window.location.reload();
          });
      }
    },
    /**
     * Applies the failing policies from a validation response and updates the
     * latest authId in the event of authentication tree allowlisting.
     * @param {Object} step response step from the validateOnly round-trip
     */
    applyValidationResults(step) {
      const callback = step.getCallbackOfType(callbackType.ValidatedCreatePasswordCallback);
      const failingPolicies = callback.getFailedPolicies();
      const normalizedFailures = this.normalizePolicies(failingPolicies);
      this.setFailingPolicies(normalizedFailures);
      this.setLatestAuthId(step);
    },
    /**
     * Stores the chained authId from a response step so a later submit uses the
     * freshest authId AM has issued (allowlisting rejects already-spent ones).
     * Mutates the live step prop too, in case the component unmounts before the
     * update-auth-id event is processed.
     * @param {Object} step response step carrying the chained authId
     */
    setLatestAuthId(step) {
      const { authId } = step.payload;
      this.latestAuthId = authId;
      // eslint-disable-next-line vue/no-mutating-props
      this.step.payload.authId = authId;
      this.$emit('update-auth-id', authId);
    },
    checkConfirmPasswordMatch() {
      const passwordsMatch = this.password.value.length > 0
        && this.confirmPasswordText.length > 0
        && (this.password.value === this.confirmPasswordText);
      const disableNextButton = this.failuresForField.length !== 0 || this.failuresForPanel.length !== 0 || !passwordsMatch;
      this.confirmPasswordFailures = (disableNextButton && this.confirmPasswordText.length > 0 && !passwordsMatch) ? [this.$t('login.password.passwordsDoNotMatch')] : [];
      this.$emit('disable-next-button', disableNextButton, this.index);
    },
  },
};
</script>

<style lang="scss" scoped>
:deep {
  li {
    text-align: left;
  }
}
</style>
