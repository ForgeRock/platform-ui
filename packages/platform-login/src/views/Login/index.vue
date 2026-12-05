<!-- Copyright (c) 2020-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div
    class="min-vh-100 d-flex flex-column fr-fullscreen-mobile"
    ref="container"
    tabindex="-1">
    <div
      tabindex="-1"
      ref="callbackAppHeaderContainer"
      v-if="journeyHeaderEnabled && journeyHeader && (journeyLayout === 'card' || !journeyTheaterMode)">
      <FrLoginHeader
        :custom-html="sanitizedHeader"
        :is-accessible="journeyHeaderSkipLinkEnabled"
        main-content-id="mainContent"
        v-bind="screenReaderHeaderRole" />
    </div>
    <main
      ref="main"
      id="mainContent"
      tabindex="-1"
      v-if="!journeyLayout || journeyLayout === 'card' || !journeyTheaterMode"
      class="px-0 flex-grow-1 d-flex container focus-ring-none">
      <BContainer class="flex-grow-1 d-flex">
        <BRow :class="[{'flex-row-reverse': journeyLayout === 'justified-right'}, 'align-items-center m-0 flex-grow-1']">
          <BCol :lg="journeyLayout !== 'card' ? 6 : 12">
            <section>
              <FrCenterCard
                :logo-alt-text="logoAltText"
                :logo-enabled="logoEnabled && !themeLoading"
                :logo-height="logoHeight"
                :logo-path="logoPath"
                :header-classes="['login-header']">
                <template #center-card-header>
                  <div
                    aria-live="polite"
                    :class="{ 'mh-100px': loading || themeLoading }">
                    <template v-if="!loading && !themeLoading">
                      <h1
                        v-if="header"
                        class="h2">
                        {{ header }}
                      </h1>
                      <h1
                        v-if="journeyA11yAddFallbackErrorHeading && !header && loginFailure && errorMessage !== ''"
                        class="h2">
                        {{ $t('login.errorHeading') }}
                      </h1>
                      <p
                        v-if="description"
                        v-html="description" />
                      <div
                        v-if="screenReaderMessageType !== 'ERROR'"
                        class="sr-only"
                        v-html="screenReaderMessage" />
                    </template>
                  </div>
                </template>
                <template #center-card-body>
                  <BCardBody
                    aria-live="assertive"
                    tabindex="-1"
                    v-if="!loading && !themeLoading"
                    id="callbacksPanel"
                    data-testid="callbacks_panel">
                    <!-- Intentional duplicate id: only one layout variant is rendered at a time;
                       loginFailureAlert is the stable aria-describedby target for the first input. -->
                    <FrAlert
                      id="loginFailureAlert"
                      :show="loginFailure && errorMessage !== ''"
                      :dismissible="false"
                      variant="error"
                      class="p-3 text-left">
                      {{ getTranslation(errorMessage) }}
                    </FrAlert>
                    <FrAlert
                      :show="screenReaderMessageType === 'ERROR'"
                      :dismissible="false"
                      variant="error"
                      class="p-3 text-left">
                      <div
                        class="white-space-pre-line"
                        v-html="screenReaderMessage" />
                    </FrAlert>
                    <div v-if="loginFailure && linkToTreeStart">
                      <a :href="linkToTreeStart">
                        {{ $t('login.sessionTimeoutLink') }}
                      </a>
                    </div>
                    <div
                      id="body-append-el"
                      tabindex="-1">
                      <!-- for backend scripts -->
                      <form
                        @submit.prevent="nextStep"
                        id="wrapper">
                        <!-- needed for GetAuthenticationApp, RecoveryCodeDisplay-->
                        <template v-if="showScriptElms">
                          <div>
                            <fieldset />
                          </div>
                          <div id="callback_0" />
                        </template>
                        <!-- IDP logins are grouped within their own fieldset to logically separate them from the standard login flow. This is an accessibility change to more logically structure the page.  -->
                        <template v-if="idpComponent">
                          <fieldset>
                            <legend
                              class="legend-hidden"
                              id="idp-legend">
                              {{ $t('login.social.legend') }}
                            </legend>
                            <FrSelectIdPCallback
                              class="callback-component"
                              :callback="idpComponent.callback"
                              :index="idpComponent.index"
                              :key="idpComponent.key"
                              :floating-label="journeyFloatingLabels"
                              aria-describedby="idp-legend"
                              v-bind="{...idpComponent.callbackSpecificProps}"
                              v-on="idpComponent.listeners" />
                          </fieldset>
                        </template>
                        <Component
                          v-for="(component) in componentList"
                          class="callback-component"
                          :callback="component.callback"
                          :index="component.index"
                          :is="component.type"
                          :key="component.key"
                          :step="step"
                          :floating-label="journeyFloatingLabels"
                          :is-required-aria="component.isRequired"
                          :position-button="journeySignInButtonPosition"
                          :aria-label="component?.callbackSpecificProps?.name || undefined"
                          :button-disabled="nextButtonDisabled || !isFormValid"
                          v-bind="buildCallbackDisplayProps(component)"
                          v-on="component.listeners" />
                        <div
                          v-if="nextButtonVisible"
                          :class="['d-flex mt-3', journeySignInButtonPosition]">
                          <BButton
                            type="submit"
                            variant="primary"
                            :disabled="nextButtonDisabled || !isFormValid">
                            {{ buttonTextLocalized }}
                          </BButton>
                        </div>
                        <div
                          v-if="rememberMeVisible && $store.state.SharedStore.webStorageAvailable"
                          class="mt-3">
                          <FrField
                            name="rememberMe"
                            :label="journeyRememberMeLabel || getTranslation($t('login.rememberMe'))"
                            v-model="rememberMeValue"
                            type="checkbox" />
                        </div>
                        <Component
                          v-for="(component) in webAuthnComponentGroup"
                          class="callback-component"
                          :callback="component.callback"
                          :index="component.index"
                          :is="component.type"
                          :key="component.key"
                          :step="step"
                          :floating-label="journeyFloatingLabels"
                          :is-required-aria="component.isRequired"
                          :position-button="journeySignInButtonPosition"
                          v-bind="{...buildCallbackDisplayProps(component), hasDivider: componentList.length > 0}"
                          v-on="component.listeners" />
                        <input
                          v-if="showScriptElms"
                          :aria-label="$t('login.displayElementsByScripts')"
                          id="loginButton_0"
                          role="button"
                          type="submit"
                          @click.prevent="backendScriptsHandler"
                          hidden>
                      </form>
                    </div>
                  </BCardBody>
                  <BCardBody
                    aria-live="polite"
                    v-else>
                    <div class="h-100 d-flex">
                      <div class="fr-center-card">
                        <FrSpinner class="mb-4" />
                      </div>
                    </div>
                  </BCardBody>
                  <div
                    class="w-100 d-flex p-2 d-lg-none"
                    v-if="journeyJustifiedContentEnabled && journeyJustifiedContentMobileViewEnabled">
                    <div
                      v-html="journeyJustifiedContent"
                      class="d-flex h-100 w-100 justify-content-center align-self-center" />
                  </div>
                  <BCardFooter
                    v-if="pageNodeFooterLocalized"
                    :footer-html="pageNodeFooterLocalized" />
                </template>
              </FrCenterCard>
            </section>
          </BCol>
          <BCol
            v-if="journeyLayout !== 'card' && journeyJustifiedContentEnabled"
            class="d-none d-lg-block p-0"
            lg="6">
            <section
              v-html="sanitizedContent"
              class="d-flex justify-content-center" />
          </BCol>
        </BRow>
      </BContainer>
    </main>
    <main
      v-else
      id="callbacksPanel"
      tabindex="-1"
      :class="[{'flex-row-reverse': journeyLayout === 'justified-right'}, 'd-flex w-100 flex-grow-1 focus-ring-none']">
      <div class="journey-card w-md-50 w-100 d-flex align-items-start flex-column">
        <div class="login-header w-100 d-flex flex-column flex-grow-1 justify-content-between">
          <div
            class="pb-4 px-4 px-md-5 w-100"
            data-testid="in-situ-logo-preview">
            <div class="d-flex">
              <img
                v-if="logoEnabled"
                class="fr-company-logo mt-4"
                :alt="logoAltText"
                :style="{ height: `${logoHeight}px` }"
                :src="logoPath">
              <div
                v-if="journeyHeaderEnabled"
                tabindex="-1"
                ref="callbackAppHeaderContainer"
                class="flex-grow-1"
                id="appHeader">
                <FrLoginHeader
                  :custom-html="sanitizedHeader"
                  :is-accessible="journeyHeaderSkipLinkEnabled"
                  main-content-id="body-append-el"
                  v-bind="screenReaderHeaderRole" />
              </div>
            </div>
          </div>
          <div
            class="px-4 px-md-5 focus-ring-none"
            aria-live="polite"
            ref="callbackMain"
            tabindex="-1">
            <BRow class="m-0">
              <BCol xl="9">
                <h1
                  v-if="header"
                  class="display-4 mb-5 h2">
                  {{ header }}
                </h1>
                <h1
                  v-if="journeyA11yAddFallbackErrorHeading && !header && loginFailure && errorMessage !== ''"
                  class="h2">
                  {{ $t('login.errorHeading') }}
                </h1>
                <p
                  v-if="description"
                  v-html="description" />
              </BCol>
            </BRow>
            <div
              v-if="screenReaderMessageType !== 'ERROR'"
              class="sr-only"
              v-html="screenReaderMessage" />
          </div>
        </div>
        <div class="mt-1 px-4 px-md-5 d-flex w-100 flex-grow-1">
          <div
            class="w-100 max-width-600">
            <BRow
              v-if="!loading && !themeLoading"
              class="m-0">
              <BCol xl="9">
                <!-- Intentional duplicate id: only one layout variant is rendered at a time;
                   loginFailureAlert is the stable aria-describedby target for the first input. -->
                <FrAlert
                  id="loginFailureAlert"
                  :show="loginFailure && errorMessage !== ''"
                  :dismissible="false"
                  variant="error"
                  class="p-3 text-left">
                  {{ getTranslation(errorMessage) }}
                </FrAlert>
                <FrAlert
                  :show="screenReaderMessageType === 'ERROR'"
                  :dismissible="false"
                  variant="error"
                  class="p-3 text-left">
                  <div
                    class="white-space-pre-line"
                    v-html="screenReaderMessage" />
                </FrAlert>
                <div v-if="loginFailure && linkToTreeStart">
                  <a :href="linkToTreeStart">
                    {{ $t('login.sessionTimeoutLink') }}
                  </a>
                </div>
                <div
                  id="body-append-el"
                  tabindex="-1">
                  <!-- for backend scripts -->
                  <form
                    @submit.prevent="nextStep"
                    id="wrapper">
                    <!-- needed for GetAuthenticationApp, RecoveryCodeDisplay-->
                    <template v-if="showScriptElms">
                      <div>
                        <fieldset />
                      </div>
                      <div id="callback_0" />
                    </template>
                    <!-- IDP logins are grouped within their own fieldset to logically separate them from the standard login flow. This is an accessibility change to more logically structure the page.  -->
                    <template v-if="idpComponent">
                      <fieldset>
                        <legend
                          class="legend-hidden"
                          id="idp-legend">
                          {{ $t('login.social.legend') }}
                        </legend>
                        <FrSelectIdPCallback
                          class="callback-component"
                          :callback="idpComponent.callback"
                          :index="idpComponent.index"
                          :key="idpComponent.key"
                          :floating-label="journeyFloatingLabels"
                          aria-describedby="idp-legend"
                          v-bind="{...idpComponent.callbackSpecificProps}"
                          v-on="idpComponent.listeners" />
                      </fieldset>
                    </template>
                    <Component
                      v-for="(component) in componentList"
                      class="callback-component"
                      :callback="component.callback"
                      :index="component.index"
                      :is="component.type"
                      :key="component.key"
                      :step="step"
                      :floating-label="journeyFloatingLabels"
                      :is-required-aria="component.isRequired"
                      :position-button="journeySignInButtonPosition"
                      :aria-label="component?.callbackSpecificProps?.name || undefined"
                      :button-disabled="nextButtonDisabled || !isFormValid"
                      v-bind="buildCallbackDisplayProps(component)"
                      v-on="component.listeners" />
                    <div
                      v-if="nextButtonVisible"
                      :class="['d-flex mt-3', journeySignInButtonPosition]">
                      <BButton
                        type="submit"
                        variant="primary"
                        :disabled="nextButtonDisabled || !isFormValid">
                        {{ buttonTextLocalized }}
                      </BButton>
                    </div>
                    <div
                      v-if="rememberMeVisible && $store.state.SharedStore.webStorageAvailable"
                      class="mt-3">
                      <FrField
                        :label="journeyRememberMeLabel || getTranslation($t('login.rememberMe'))"
                        v-model="rememberMeValue"
                        type="checkbox" />
                    </div>
                    <Component
                      v-for="(component) in webAuthnComponentGroup"
                      class="callback-component"
                      :callback="component.callback"
                      :index="component.index"
                      :is="component.type"
                      :key="component.key"
                      :step="step"
                      :floating-label="journeyFloatingLabels"
                      :is-required-aria="component.isRequired"
                      :position-button="journeySignInButtonPosition"
                      v-bind="{...buildCallbackDisplayProps(component), hasDivider: componentList.length > 0}"
                      v-on="component.listeners" />
                    <input
                      v-if="showScriptElms"
                      :aria-label="$t('login.displayElementsByScripts')"
                      id="loginButton_0"
                      role="button"
                      type="submit"
                      @click.prevent="backendScriptsHandler"
                      hidden>
                    <div
                      v-if="pageNodeFooterLocalized"
                      class="page-footer"
                      v-html="pageNodeFooterLocalized" />
                  </form>
                </div>
              </BCol>
            </BRow>
            <BRow
              v-else
              class="justify-content-center"
              aria-live="polite">
              <div class="fr-center-card">
                <FrSpinner class="mb-4" />
              </div>
            </BRow>
          </div>
        </div>
        <div
          v-if="journeyJustifiedContentEnabled && journeyJustifiedContentMobileViewEnabled"
          class="overflow-hidden w-100 d-md-none">
          <div
            v-html="journeyJustifiedContent"
            class="d-flex h-100 w-100 justify-content-center align-self-center" />
        </div>
        <div
          v-if="journeyFooterEnabled && journeyFooter"
          class="w-100"
          id="appFooter">
          <footer v-html="sanitizedFooter" />
        </div>
      </div>
      <div class="overflow-hidden w-md-50 d-none d-md-flex">
        <div
          v-if="journeyJustifiedContentEnabled"
          v-html="journeyJustifiedContent"
          class="d-flex h-100 w-100 justify-content-center align-self-center" />
      </div>
    </main>
    <footer
      v-if="journeyFooterEnabled && journeyFooter && (journeyLayout === 'card' || !journeyTheaterMode)"
      v-html="sanitizedFooter"
      id="appFooter" />
  </div>
</template>
<script>
import {
  cloneDeep,
  each,
  find,
  has,
  isEqual,
  isString,
} from 'lodash';
import { defineAsyncComponent } from 'vue';
import {
  BButton,
  BCardBody,
  BCardFooter,
  BCol,
  BContainer,
  BRow,
} from 'bootstrap-vue';
import { WebAuthn, WebAuthnStepType } from '@forgerock/journey-client/webauthn';
import { RecoveryCodes } from '@forgerock/journey-client/recovery-codes';
import { useJourneyClientStore } from '@forgerock/platform-shared/src/stores/journeyClient';
import FrCenterCard from '@forgerock/platform-shared/src/components/CenterCard';
import FrSpinner from '@forgerock/platform-shared/src/components/Spinner';
import FrAlert from '@forgerock/platform-shared/src/components/Alert';
import NotificationMixin from '@forgerock/platform-shared/src/mixins/NotificationMixin';
import LoginMixin, { getComponentPropsAndEvents as sharedGetComponentPropsAndEvents } from '@forgerock/platform-shared/src/mixins/LoginMixin';
import RestMixin from '@forgerock/platform-shared/src/mixins/RestMixin';
import TranslationMixin from '@forgerock/platform-shared/src/mixins/TranslationMixin';
import { getThemeIdFromStageString } from '@forgerock/platform-shared/src/utils/stage';
import { svgShapesSanitizerConfig } from '@forgerock/platform-shared/src/utils/sanitizerConfig';
import { useForm } from 'vee-validate';
import useTheme from '@forgerock/platform-shared/src/composables/theme';
import { createJourneyStep } from '@forgerock/journey-client/_utils';
import i18n from '@/i18n';
import {
  resumingTreeFollowingRedirect,
  resumingSuspendedTree,
  addTreeResumeDataToStorage,
  getResumeDataFromStorageAndClear,
} from '../../utils/authResumptionUtil';
import {
  decodeJwt,
  getAlternateFieldType,
  getAutocompleteValue,
  getFieldValidation,
  getLinkToAuthIndexStart,
  getLinkToRealmRoot,
  getLinkToTreeStart,
  isSessionTimedOut,
} from '../../utils/loginUtils';
import { getCurrentQueryString, parseParameters, replaceUrlParams } from '../../utils/urlUtil';
import doNewNodesContainRecaptchaV2 from '../../utils/recaptchaUtil';
import { authenticateWithAsScript, registerWithAsScript } from '../../components/display/WebAuthn/asScriptParser';

let componentKeySequence = 0;

/**
 * Clone for comparison, excluding callback IDs and unused Attribute Collector output.
 * Skip the primary input only for a confirmed in-flight edit; leave the payload intact.
 */
const callbackPayloadForComparison = (callback, ignoreInputValue = false) => {
  const payload = callback.payload ?? callback;
  if (!payload || typeof payload !== 'object') return payload;
  const comparable = cloneDeep(payload);
  delete comparable._id;
  if (comparable.type === 'StringAttributeInputCallback') {
    const valueOutput = comparable.output?.find((entry) => entry.name === 'value');
    if (valueOutput) delete valueOutput.value;
    if (ignoreInputValue && comparable.input?.[0]) delete comparable.input[0].value;
  }
  return comparable;
};

/**
 * Find String Attribute edits made after a request when the response still contains
 * the submitted value, distinguishing later local edits from server-driven changes.
 */
const locallyEditedStringAttributeIndices = (previousStep, nextStep, submittedValues = []) => {
  if (previousStep.callbacks.length !== nextStep.callbacks.length) return [];

  return previousStep.callbacks.reduce((indices, callback, i) => {
    const nextCallback = nextStep.callbacks[i];
    if (
      callback.getType() === 'StringAttributeInputCallback'
      && nextCallback.getType() === 'StringAttributeInputCallback'
      && submittedValues[i] !== undefined
      && !isEqual(callback.getInputValue(), submittedValues[i])
      && isEqual(nextCallback.getInputValue(), submittedValues[i])
    ) {
      indices.push(i);
    }
    return indices;
  }, []);
};

/**
 * Whether callback identity is preserved aside from IDs and tracked local edits.
 * Any other difference must remount so components rerun mount-time initialization.
 */
const stepCallbacksUnchanged = (previousStep, nextStep, locallyEditedCallbackIndices = []) => {
  if (
    previousStep.getStage() !== nextStep.getStage()
    || previousStep.callbacks.length !== nextStep.callbacks.length
  ) {
    return false;
  }

  return previousStep.callbacks.every((previousCallback, i) => {
    const nextCallback = nextStep.callbacks[i];
    const ignoreInputValue = locallyEditedCallbackIndices.includes(i);
    return previousCallback.getType() === nextCallback.getType()
      && isEqual(
        callbackPayloadForComparison(previousCallback, ignoreInputValue),
        callbackPayloadForComparison(nextCallback, ignoreInputValue),
      );
  });
};

export default {
  name: 'Login',
  components: {
    BButton,
    BCardBody,
    BCardFooter,
    BCol,
    BContainer,
    BRow,
    FrAlert,
    FrCenterCard,
    FrSpinner,
    FrBooleanAttributeInputCallback: defineAsyncComponent(() => import('@/components/callbacks/BooleanAttributeInputCallback')),
    FrChoiceCallback: defineAsyncComponent(() => import('@/components/callbacks/ChoiceCallback')),
    FrConfirmationCallback: defineAsyncComponent(() => import('@/components/callbacks/ConfirmationCallback')),
    FrConsentMappingCallback: defineAsyncComponent(() => import('@/components/callbacks/ConsentMappingCallback')),
    FrDeviceProfileCallback: defineAsyncComponent(() => import('@/components/callbacks/DeviceProfileCallback')),
    FrField: defineAsyncComponent(() => import('@forgerock/platform-shared/src/components/Field')),
    FrHiddenValueCallback: defineAsyncComponent(() => import('@/components/callbacks/HiddenValueCallback')),
    FrKbaCreateCallback: defineAsyncComponent(() => import('@/components/callbacks/KbaCreateCallback')),
    FrLoginHeader: defineAsyncComponent(() => import('@/components/display/LoginHeader')),
    FrPasswordCallback: defineAsyncComponent(() => import('@/components/callbacks/PasswordCallback')),
    FrPollingWaitCallback: defineAsyncComponent(() => import('@/components/callbacks/PollingWaitCallback')),
    FrPingOneProtectCallback: defineAsyncComponent(() => import('@/components/callbacks/PingOneProtectCallback/PingOneProtectCallback')),
    FrPingOneRecognizeCallback: defineAsyncComponent(() => import('@/components/display/PingOneRecognize')),
    FrPushChallengeNumber: defineAsyncComponent(() => import('@/components/display/PushChallengeNumber')),
    FrReCaptchaCallback: defineAsyncComponent(() => import('@/components/callbacks/ReCaptchaCallback')),
    FrReCaptchaEnterpriseCallback: defineAsyncComponent(() => import('@/components/callbacks/ReCaptchaEnterpriseCallback/ReCaptchaEnterprise')),
    FrRecoveryCodesComponent: defineAsyncComponent(() => import('@/components/display/RecoveryCodes')),
    FrSelectIdPCallback: defineAsyncComponent(() => import('@/components/callbacks/SelectIdPCallback')),
    FrSameDeviceVerificationCallback: defineAsyncComponent(() => import('@/components/callbacks/SameDeviceVerificationCallback')),
    FrSuspendedTextOutputCallback: defineAsyncComponent(() => import('@/components/callbacks/SuspendedTextOutputCallback')),
    FrTermsAndConditionsCallback: defineAsyncComponent(() => import('@/components/callbacks/TermsAndConditionsCallback')),
    FrTextOutputCallback: defineAsyncComponent(() => import('@/components/callbacks/TextOutputCallback')),
    FrValidatedCreatePasswordCallback: defineAsyncComponent(() => import('@/components/callbacks/ValidatedCreatePasswordCallback')),
    FrWebAuthnComponent: defineAsyncComponent(() => import('@/components/display/WebAuthn')),
  },
  props: {
    buttonText: {
      type: String,
      default: '',
    },
    journeyA11yAddFallbackErrorHeading: {
      type: Boolean,
      default: true,
    },
    journeyFloatingLabels: {
      type: Boolean,
      default: true,
    },
    journeyFocusElement: {
      type: String,
      default: '',
    },
    journeyFocusFirstFocusableItemEnabled: {
      type: Boolean,
      default: false,
    },
    journeyFooter: {
      type: String,
      default: '',
    },
    journeyFooterEnabled: {
      type: Boolean,
      default: false,
    },
    journeyHeader: {
      type: String,
      default: '',
    },
    journeyHeaderEnabled: {
      type: Boolean,
      default: false,
    },
    journeyHeaderSkipLinkEnabled: {
      type: Boolean,
      default: false,
    },
    journeyShowAsteriskForRequiredFields: {
      type: Boolean,
      default: false,
    },
    journeyTheaterMode: {
      type: Boolean,
      default: false,
    },
    journeyJustifiedContent: {
      type: String,
      default: '',
    },
    journeyJustifiedContentEnabled: {
      type: Boolean,
      default: false,
    },
    journeyJustifiedContentMobileViewEnabled: {
      type: Boolean,
      default: false,
    },
    journeyLayout: {
      type: String,
      default: 'card',
    },
    journeyRememberMeEnabled: {
      type: Boolean,
      default: false,
    },
    journeyRememberMeLabel: {
      type: String,
      default: '',
    },
    journeySignInButtonPosition: {
      type: String,
      default: 'flex-column',
    },
    logoAltText: {
      type: String,
      default: '',
    },
    logoEnabled: {
      type: Boolean,
      default: true,
    },
    logoHeight: {
      type: String,
      default: '72',
    },
    logoPath: {
      type: String,
      default: '',
    },
    themeLoading: {
      type: Boolean,
      default: false,
    },
  },
  mixins: [
    NotificationMixin,
    RestMixin,
    LoginMixin,
    TranslationMixin,
  ],
  data() {
    return {
      autoFocusCleanup: null,
      componentList: [],
      description: '',
      errorMessage: '',
      header: '',
      isFirstStep: true,
      hiddenValueCallbacksRefs: [],
      linkToTreeStart: '',
      loading: true,
      loginFailure: false,
      submitting: false,
      mutationObserver: undefined,
      nextButtonDisabledArray: [],
      nextButtonVisible: false,
      nextStepCallbacks: [],
      nodeThemeId: undefined,
      pageNodeFooterLocalized: null,
      realm: '/',
      retry: undefined,
      showScriptElms: false,
      step: undefined,
      suspendedId: undefined,
      rememberMeVisible: false,
      rememberMeValue: false,
      treeResumptionParameters: undefined,
      treeId: undefined,
      // Captures authIndexType/authIndexValue for non-`service` types (module, level,
      // user, resource, composite_advice). `service` is tracked via treeId.
      authIndex: undefined,
      // Recovery-only: original authIndex from the suspended-resume URL. Used solely to
      // reconstruct a journey-specific Start Over link when the suspend session expires.
      // Never forwarded to the SDK — getStepParams() does not read this field.
      suspendedStartContext: undefined,
      svgShapesSanitizerConfig,
      screenReaderMessageType: '',
      screenReaderMessage: '',
      idpComponent: undefined,
      webAuthnComponentGroup: [],
    };
  },
  setup() {
    const { setThemeLoading } = useTheme();
    const { meta } = useForm();
    return { meta, setThemeLoading };
  },
  computed: {
    /**
     * IAM-7752 JAWS initial automatic reading says page has no links even when content is present
     * This approach will notify SR to read header content immediately on page load.
     */
    screenReaderHeaderRole() {
      return this.isFirstStep ? {
        role: 'alert',
      } : undefined;
    },
    buttonTextLocalized() {
      let submitButtonTextOverride = null;
      try {
        submitButtonTextOverride = this.getLocalizedString(this.stage.submitButtonText, i18n.global.locale, i18n.global.fallbackLocale);
      } catch (e) {
        return this.buttonText || this.$t('login.next');
      }

      return submitButtonTextOverride || this.buttonText || this.$t('login.next');
    },
    nextButtonDisabled() {
      // checks if there are any true bool values in array
      return this.nextButtonDisabledArray.some((bool) => bool);
    },
    sanitizedContent() {
      return this.$sanitize(this.journeyJustifiedContent);
    },
    sanitizedFooter() {
      return this.$sanitize(this.journeyFooter, svgShapesSanitizerConfig);
    },
    sanitizedHeader() {
      return this.$sanitize(this.journeyHeader, svgShapesSanitizerConfig);
    },
    stage() {
      try {
        return JSON.parse(this.step.getStage());
      } catch (e) {
        if (this.step?.getStage() !== undefined) {
          return this.step.getStage();
        }
        return '';
      }
    },
    isRootRealm() {
      return this.realm === 'root' || this.realm === '/root' || this.realm === '/';
    },
    isFormValid() {
      return this.meta.valid;
    },
  },
  mounted() {
    const urlParams = new URLSearchParams(window.location.search);
    this.$emit('component-ready');
    this.realm = urlParams.get('realm') || '/';

    // Check if web storage exists before trying to use it - see IAM-1873
    if (this.$store.state.SharedStore.webStorageAvailable) {
      if (localStorage.getItem('originalLoginRealm')) {
        localStorage.removeItem('originalLoginRealm');
      }
    }

    this.getConfigurationInfo(this.realm)
      .then((config) => {
        this.setRealm(config);
        this.redirectIfInactive();
      })
      .then(() => {
        // If journey-client bootstrap failed in main.js the store never gets a client.
        const { client } = useJourneyClientStore();
        if (!client) {
          this.$emit('component-ready', 'error');
          this.errorMessage = this.$t('login.issueConnecting');
          this.loginFailure = true;
          this.redirectToFailure(this.step);
          this.loading = false;
          return undefined;
        }
        return this.checkNewSession().then(() => {
          this.evaluateUrlParams();
          this.nextStep();
        });
      })
      .catch(() => {
        if (!this.loginFailure) {
          this.errorMessage = this.$t('login.invalidRealm');
          this.redirectToFailure(this.step);
          this.loading = false;
        }
      });
  },
  beforeUnmount() {
    clearTimeout(this._focusTimer);
  },
  watch: {
    themeLoading(isLoading, wasLoading) {
      // $nextTick defers handleFocus() until after Vue re-renders with the new theme props,
      // so $refs point to the correct DOM elements (e.g. callbackMain in Theater Mode).
      if (wasLoading && !isLoading) {
        this.$nextTick(() => {
          this.handleFocus();
          this.setRememberedUsername();
        });
      }
    },
  },
  methods: {
    /**
     * Overrides LoginMixin's getComponentPropsAndEvents to inject an asScript-aware
     * webAuthnPromiseFunction for WebAuthnComponent steps.
     *
     * For asScript steps (TextOutputCallback with 'webAuthnOutcome' message but no
     * MetadataCallback), the webAuthnPromiseFunction is injected directly instead of
     * delegating to WebAuthn.authenticate()/register() via the SDK: registerWithAsScript()
     * for registration steps (script contains pubKeyCredParams), authenticateWithAsScript()
     * for every other asScript step type.
     *
     * All other component types are delegated faithfully to the shared implementation.
     *
     * @param {string} componentType - the callback component type
     * @param {number} callBackIndex - index of the callback in the step
     * @param {Array} componentList - current list of rendered components
     * @param {Object} currentStage - cloned stage object for this step
     * @param {Object} currentStep - the current SDK step
     * @param {string} realm - the current realm
     * @returns {{ callbackSpecificProps?: Object, listeners?: Array }}
     */
    getComponentPropsAndEvents(componentType, callBackIndex, componentList, currentStage, currentStep, realm) {
      const result = sharedGetComponentPropsAndEvents(componentType, callBackIndex, componentList, currentStage, currentStep, realm);

      if (componentType === this.FrCallbackType.WebAuthnComponent) {
        const textCallbacks = currentStep.getCallbacksOfType(this.FrCallbackType.TextOutputCallback);
        const metadataCallbacks = currentStep.getCallbacksOfType(this.FrCallbackType.MetadataCallback);

        const isAsScript = textCallbacks.some((cb) => {
          const msg = cb.getOutputValue?.('message') || cb.getMessage?.() || '';
          return msg.includes('webAuthnOutcome');
        }) && metadataCallbacks.length === 0;

        if (isAsScript) {
          // Route the asScript ceremony by step type: only a registration
          // script (contains `pubKeyCredParams`) runs navigator.credentials.create();
          // every other type (Authentication, None, anything else) keeps the
          // pre-existing authentication injection.
          const stepType = WebAuthn.getWebAuthnStepType(currentStep);
          const asScriptWebAuthnPromiseFunction = stepType === WebAuthnStepType.Registration
            ? () => registerWithAsScript(currentStep)
            : () => authenticateWithAsScript(currentStep);
          return {
            ...result,
            callbackSpecificProps: {
              ...result.callbackSpecificProps,
              webAuthnPromiseFunction: asScriptWebAuthnPromiseFunction,
            },
          };
        }
      }

      return result;
    },
    /**
     * Sets focus after the current journey step renders.
     *
     * Focus priority:
     * - If server-returned inline field errors are present, focus the first invalid field.
     * - If a global login failure is present, focus the first visible form input and associate it with the failure alert.
     * - Otherwise, focus the configured journey target: main content, header, or container.
     *
     * This keeps error focus from competing with the default header/content focus behavior,
     * especially when theme loading temporarily hides and re-renders the form.
     */
    async handleFocus() {
      // Cancel any pending normal-path focus timer so a subsequent error-path
      // call (e.g. loginFailure) is never stomped by an earlier watcher-triggered
      // setTimeout that hasn't fired yet.
      clearTimeout(this._focusTimer);

      // Route error states through handleFocus so error focus takes
      // precedence over the default header/content focus after theme loading.
      const hasInlineErrors = this.componentList.some(
        (c) => (c.callbackSpecificProps?.errors?.length || 0) > 0,
      );

      /**
       * Applies focus to the resolved element, attaching the auto-focused CSS class and
       * a blur listener to clean it up.
       */
      const applyFocus = (focusElement) => {
        if (typeof focusElement?.focus === 'function') {
          const AUTO_FOCUSED_CLASS = 'auto-focused';
          if (this.autoFocusCleanup?.element && this.autoFocusCleanup?.handler) {
            this.autoFocusCleanup.element.removeEventListener('blur', this.autoFocusCleanup.handler);
            this.autoFocusCleanup.element.classList.remove(AUTO_FOCUSED_CLASS);
          }

          const removeAutoFocusedClass = () => {
            focusElement.classList.remove(AUTO_FOCUSED_CLASS);
            this.autoFocusCleanup = null;
          };

          focusElement.classList.add(AUTO_FOCUSED_CLASS);
          focusElement.addEventListener('blur', removeAutoFocusedClass, { once: true });
          this.autoFocusCleanup = { element: focusElement, handler: removeAutoFocusedClass };

          // Apply focus to ensure keyboard users and screen readers notice the content area
          focusElement.focus();
        }
      };

      if (hasInlineErrors) {
        const errorFocusElement = await this.focusFirstInvalidField();
        if (typeof errorFocusElement?.focus === 'function') {
          applyFocus(errorFocusElement);
          return;
        }
      }

      if (this.loginFailure && this.errorMessage !== '') {
        const failureFocusElement = await this.focusFirstInputAfterLoginFailure();
        if (typeof failureFocusElement?.focus === 'function') {
          applyFocus(failureFocusElement);
          return;
        }
      }

      // Defer the normal (non-error) focus path by 200ms so that DOM refs
      // ($refs.callbackMain, $refs.main, $refs.callbackAppHeaderContainer,
      // $refs.container) are fully populated — especially on the first step
      // where themeLoading fires before refs are available. This restores the
      // deferral that was present before IAM-10143 removed it (see IAM-11065).
      // Also serves as the fallback when an error helper returns null (e.g.,
      // the invalid-field selector finds no matching DOM node) — matching the
      // original pre-IAM-10143 behavior where a falsy focusElement fell through
      // to the normal-path ref resolution.
      const { isFirstStep, journeyFocusElement, journeyFocusFirstFocusableItemEnabled } = this;
      this._focusTimer = setTimeout(() => {
        let focusElement;
        if (journeyFocusElement === 'content' || (journeyFocusElement === 'headerFirstStep' && !isFirstStep) || (journeyFocusFirstFocusableItemEnabled && !isFirstStep)) {
          focusElement = this.$refs.callbackMain || this.$refs.main;
        } else {
          focusElement = this.$refs.callbackAppHeaderContainer || this.$refs.container;
        }
        applyFocus(focusElement);
      }, 200);
    },
    /**
     * After a global login failure (server returns LoginFailure), sets aria-describedby on the
     * first field component to associate it with the loginFailureAlert banner, then returns the
     * corresponding DOM input so handleFocus can apply focus and the 50ms re-focus guard.
     * Satisfies WCAG 2.4.3 (Focus Order).
     *
     * Order matters: describedbyId must be set on the component BEFORE the DOM is queried
     * so that aria-describedby is already in the DOM when the screen reader announces the field.
     */
    async focusFirstInputAfterLoginFailure() {
      const firstFieldComponent = this.componentList.find(
        (c) => c.type === 'FrField' || c.type === 'FrPasswordCallback',
      );
      if (firstFieldComponent) {
        firstFieldComponent.callbackSpecificProps = {
          ...firstFieldComponent.callbackSpecificProps,
          describedbyId: 'loginFailureAlert',
        };
      }
      await this.$nextTick();
      const fieldName = firstFieldComponent?.callbackSpecificProps?.name;
      return (fieldName && this.$el.querySelector(`[name="${fieldName}"]`))
        || this.$el.querySelector('#wrapper input:not([type="hidden"]):not([hidden]):not([disabled]):not([readonly])');
    },
    /**
     * Resolves the first invalid field DOM input after server-returned inline errors (WCAG 2.4.3)
     * and returns it so handleFocus can apply focus and the 50ms re-focus guard.
     * FrField wires aria-describedby to its inline error internally, so focusing is sufficient.
     */
    async focusFirstInvalidField() {
      const firstErrorComponent = this.componentList.find(
        (c) => (c.callbackSpecificProps?.errors?.length || 0) > 0,
      );
      if (!firstErrorComponent) return null;
      await this.$nextTick();
      const errorName = firstErrorComponent.callbackSpecificProps?.name;
      const escapedName = errorName && window.CSS?.escape
        ? CSS.escape(errorName)
        : errorName;

      return (escapedName && this.$el.querySelector(`[name="${escapedName}"]`))
        || this.$el.querySelector('#wrapper input[aria-invalid="true"]:not([type="hidden"]):not([disabled]):not([readonly])');
    },
    /**
     * Redirects user to forbidden if non-root realm & journey pages have been inactivated for hosted pages
     */
    redirectIfInactive() {
      if (!this.isRootRealm && this.$store.state.hostedJourneyPages === false) {
        window.location.href = `${this.$store.state.SharedStore.amBaseURL}/XUI/#/forbidden`;
      }
    },
    /**
     * @description handler for scripts clicking on loginButton_0
     * if a script clicks on loginButton_0 we want to make sure that the
     * the hiddenValue elements values are added to the callback data structure since
     * that is what will be sent with the request
     * this function iterates through the hiddenValue dom refs to accomplish that
     * resolve named refs by index against the current step, falling back to the
     * callback captured at mount for refs without names.
     */
    backendScriptsHandler(event) {
      this.hiddenValueCallbacksRefs.forEach(({ ref, callback }) => {
        const index = Number(ref.name?.replace('callback_', '')) - 1;
        const activeCallback = ref.name ? this.step?.callbacks?.[index] : callback;
        if (activeCallback?.getType?.() !== this.FrCallbackType.HiddenValueCallback) return;
        activeCallback.setInputValue(ref.value);
      });
      if (event?.isTrusted) {
        this.step.getCallbacksOfType(this.FrCallbackType.ConfirmationCallback).forEach((callback) => {
          const defaultOption = typeof callback.getDefaultOption === 'function' ? callback.getDefaultOption() : undefined;
          const options = typeof callback.getOptions === 'function' ? callback.getOptions() : [];
          // Native implicit Enter honors the declared default; scripted activation preserves the initial selection.
          if (Number.isInteger(defaultOption) && defaultOption >= 0 && defaultOption < options.length) {
            callback.setInputValue(defaultOption);
          }
        });
      }
      this.nextStep();
    },
    /**
     * @param {Array|null} reusableKeys prior keys by callback index; keeps matching
     * components mounted, or null for a fresh render.
     */
    buildTreeForm(reusableKeys = null) {
      this.header = this.step.getHeader() || '';
      this.pageNodeFooterLocalized = this.getPageNodeFooter();
      this.description = this.$sanitize(this.step.getDescription() || '');
      this.nextButtonVisible = true;
      this.nextButtonDisabledArray = [false];
      // Retained callbacks do not re-emit mount-time screen-reader announcements.
      if (!reusableKeys) {
        // Fresh mounts register hidden refs for the current SDK callbacks.
        this.hiddenValueCallbacksRefs = [];
        this.screenReaderMessage = '';
        this.screenReaderMessageType = '';
      }

      this.checkNodeForThemeOverride(this.stage);
      // Some callbacks don't need to render anything so forEach is used instead of map
      const componentList = [];
      // IAM-5893 this.stage needs to be cloned here because it was being passed in by ref to this.getComponentPropsAndEvents() (from login mixin)
      // which caused ValidatedCreatePasswordCallback, ChoiceCallback, and ConfirmationCallback to function improperly
      const clonedStage = cloneDeep(this.stage);
      this.step.callbacks.forEach((callback, i) => {
        // index 0 is reserved for callback_0 used in backend scripts
        const index = i + 1;
        const existsInComponentList = (type) => find(componentList, (component) => component.type === `Fr${type}`);
        let type = callback.getType();

        const callbackRequired = this.isCallbackRequired(callback);
        const isRequired = callbackRequired
          || type === this.FrCallbackType.NameCallback
          || type === this.FrCallbackType.PasswordCallback;
        // Selects only emit `input` when their value changes, so a required callback that already holds a value must not block Next.
        this.nextButtonDisabledArray.push(callbackRequired && !callback.getInputValue());

        if (type === this.FrCallbackType.PingOneProtectInitializeCallback || type === this.FrCallbackType.PingOneProtectEvaluationCallback) {
          type = 'PingOneProtectCallback';
        }

        if (type === this.FrCallbackType.RedirectCallback) {
          this.nextButtonVisible = false;
          this.handleRedirectCallback(callback);
          return;
        }

        // Use SDK to handle backend scripts that SDK can parse
        // Reassign type to use specific component
        if (type === this.FrCallbackType.TextOutputCallback || type === this.FrCallbackType.MetadataCallback) {
          const isWebAuthnStep = WebAuthn.getWebAuthnStepType(this.step) !== WebAuthnStepType.None;
          const isRecoveryCodeStep = RecoveryCodes.isDisplayStep(this.step);
          if (isWebAuthnStep) {
            // dont call the sdk twice on the same webAuthn step
            const onlyOneWebAuthn = !existsInComponentList(this.FrCallbackType.WebAuthnComponent);
            if (onlyOneWebAuthn) {
              type = this.FrCallbackType.WebAuthnComponent;
            } else {
              return;
            }
          } else if (isRecoveryCodeStep) {
            type = this.FrCallbackType.RecoveryCodesComponent;
          }
        }

        // Check HiddenValueCallback input value is pushChallengeNumber for PushChallengeNumber display
        if (type === this.FrCallbackType.HiddenValueCallback && callback.getInputValue() === 'pushChallengeNumber') {
          type = this.FrCallbackType.PushChallengeNumber;
        }

        // When "Validate Password" is off in AM, the server returns PasswordCallback instead of
        // ValidatedCreatePasswordCallback. Promote it so that stage config (e.g. confirmPassword)
        // is honoured — ValidatedCreatePasswordCallback handles the no-policies path safely.
        if (type === this.FrCallbackType.PasswordCallback && clonedStage?.ValidatedCreatePasswordCallback?.[0]?.confirmPassword) {
          type = this.FrCallbackType.ValidatedCreatePasswordCallback;
        }

        // IAM-2936 MetadataCallback is not a callback that is displayed
        if (type === this.FrCallbackType.MetadataCallback) return;

        // Only components that need extra props or events
        const { callbackSpecificProps = {}, listeners = [] } = this.getComponentPropsAndEvents(type, index, componentList, clonedStage, this.step, this.realm);
        const component = {
          callback,
          callbackSpecificProps,
          index,
          isRequired,
          key: reusableKeys?.[i] ?? (componentKeySequence += 1),
          listeners: this.getListeners({ callback, index }, listeners),
          type: this.$options.components[`Fr${type}`]
            ? `Fr${type}`
            : 'FrField',
        };

        if (component.type === 'FrField' || component.type === 'FrPasswordCallback') {
          const { policyRequirements = [], policies = [] } = { ...callback.getOutputByName('policies') };
          const {
            defaultText, fieldType, label, name, callbackPrompt, value,
          } = this.getField(callback, index);
          const fieldDataType = getAlternateFieldType(policyRequirements, policies) || fieldType;
          const errors = this.getTranslatedPolicyFailures(callback);
          const validation = getFieldValidation(policyRequirements);
          const autocompleteValues = callback.getOutputByName('autocompleteValues');
          // AM signals an OTP field (e.g. from OATH nodes) with autocompleteValues: ['one-time-code'].
          // Render it as a text input so iOS Safari doesn't treat it as a password and offer
          // to autofill a strong password (IAM-10896). 'string' (not 'text') because Field/index.vue
          // aliases 'text' back to 'string'; 'string' renders <input type="text"> in BasicInput.
          const isOtp = Array.isArray(autocompleteValues) && autocompleteValues.includes('one-time-code');
          component.callbackSpecificProps = {
            errors,
            label,
            name,
            type: isOtp ? 'string' : fieldDataType,
            value: value || defaultText,
            // Autocomplete must match on the pre-resolution (English) prompt:
            // getAutocompleteValue's lookup table keys are English label text.
            autocomplete: (Array.isArray(autocompleteValues) && autocompleteValues?.length) ? autocompleteValues.join(' ') : getAutocompleteValue(callbackPrompt),
            validationImmediate: !!errors.length,
            ...(validation && { validation }),
            ...(isOtp && { inputmode: 'numeric' }),
          };
          if (policyRequirements.includes('VALID_ENUM_VALUE')) {
            const policyDetails = callback.getOutputByName('policies')?.policies?.find((policy) => policy.policyId === 'valid-enum-value');
            component.callbackSpecificProps.options = policyDetails?.params.enum || [];
          }
          component.listeners = this.getListeners({ callback, index }, ['input']);
        }

        const hideNextButtonCallbacks = [
          this.FrCallbackType.ConfirmationCallback,
          this.FrCallbackType.DeviceProfileCallback,
          this.FrCallbackType.PollingWaitCallback,
          'PingOneProtectCallback',
          this.FrCallbackType.PingOneRecognizeCallback,
          this.FrCallbackType.RecoveryCodesComponent,
          this.FrCallbackType.SuspendedTextOutputCallback,
          this.FrCallbackType.WebAuthnComponent,
          this.FrCallbackType.SameDeviceVerificationCallback,
        ];

        const isConditionalWebAuthn = type === this.FrCallbackType.WebAuthnComponent
            && callback.getOutputByName('data')?.mediation === 'conditional';

        const isRecoveryCodeCallback = type === this.FrCallbackType.ConfirmationCallback
            && callback.getOutputByName('name') === 'webAuthnRecoveryCode';

        // Refer: IAM-9388
        // MessageNode pattern: TextOutputCallback followed by ConfirmationCallback.
        // Use the text output message as the confirmation action group's aria-labelledby.
        if (component.type === `Fr${this.FrCallbackType.ConfirmationCallback}`) {
          const previousComponent = componentList[componentList.length - 1];
          const previousCallback = this.step.callbacks[i - 1];
          const isPreviousCallbackTextOutput = previousComponent?.type === `Fr${this.FrCallbackType.TextOutputCallback}`
            && previousCallback?.getType?.() === this.FrCallbackType.TextOutputCallback;
          // MessageNode always uses INFORMATION type ('0') for its prompt.
          const isInformationMessage = previousCallback?.getMessageType?.() === '0';

          if (isPreviousCallbackTextOutput && isInformationMessage) {
            // Confirmation action group will be labelled by the preceding text output message when available.
            component.callbackSpecificProps.ariaLabelledbyId = `message-${previousComponent.index}`;
            // Override the text output message visibility through `hideTextOutput` only in case when next Callback is ConfirmationCallback.
            previousComponent.callbackSpecificProps.hideTextOutput = false;
          }
        }

        this.nextButtonVisible = !isConditionalWebAuthn && !isRecoveryCodeCallback
            && hideNextButtonCallbacks.indexOf(type) > -1 ? false : this.nextButtonVisible;

        componentList.push(component);
      });

      const idpComponentIndex = componentList.findIndex((component) => component.callback.getType() === this.FrCallbackType.SelectIdPCallback);
      // Note: if there is an idp component in the componentList
      if (idpComponentIndex !== -1) {
        this.handleIdpComponent(componentList, idpComponentIndex);
      } else {
        this.idpComponent = undefined;
      }

      this.webAuthnComponentGroup = this.extractWebAuthnComponents(componentList);

      this.componentList = componentList;

      // In scenarios where we have extracted all components from the list, we no longer want to render a login button (e.g. Select IdP + WebAuthn Nodes)
      if (componentList.length === 0) {
        this.nextButtonVisible = false;
      }
    },
    buildCallbackDisplayProps(component) {
      const callbackSpecificProps = component.callbackSpecificProps || {};
      const isInputField = component.type === 'FrField' || component.type === 'FrPasswordCallback';

      // The label stays plain text so validation messages and aria-labels built from it
      // never contain markup (IAM-11863); InputLayout renders the asterisk element itself.
      return {
        ...callbackSpecificProps,
        showRequiredIndicator: isInputField
          && this.journeyShowAsteriskForRequiredFields
          && component.isRequired,
      };
    },
    handleIdpComponent(componentList, idpComponentIndex) {
      if (!Array.isArray(componentList)) return;

      this.idpComponent = componentList[idpComponentIndex]; // Note: this is to be rendered in its own fieldset
      componentList.splice(idpComponentIndex, 1); // Note: we first remove the idp from the component list so the rest of the login components can be rendered on their own
    },
    extractWebAuthnComponents(componentList) {
      if (!Array.isArray(componentList)) return [];

      const webAuthnComponentGroup = [];
      const webAuthnComponentIndex = componentList.findIndex((component) => component.type === 'FrWebAuthnComponent');
      if (webAuthnComponentIndex !== -1) {
        webAuthnComponentGroup.push(this.extractComponent(componentList, webAuthnComponentIndex));
        const webAuthnOutcomeComponentIndex = componentList.findIndex(
          (component) => component.callback.getType() === this.FrCallbackType.HiddenValueCallback && component.callback.getOutputByName('id') === 'webAuthnOutcome',
        );
        if (webAuthnOutcomeComponentIndex !== -1) {
          webAuthnComponentGroup.push(this.extractComponent(componentList, webAuthnOutcomeComponentIndex));
        }
        const recoveryCodeComponentIndex = componentList.findIndex(
          (component) => component.callback.getType() === this.FrCallbackType.ConfirmationCallback && component.callback.getOutputByName('name') === 'webAuthnRecoveryCode',
        );
        if (recoveryCodeComponentIndex !== -1) {
          webAuthnComponentGroup.push(this.extractComponent(componentList, recoveryCodeComponentIndex));
        }
      }
      return webAuthnComponentGroup;
    },
    extractComponent(componentList, componentIndex) {
      const component = componentList[componentIndex];
      componentList.splice(componentIndex, 1);
      return component;
    },
    // needs to happen before other query params are processed
    checkNewSession() {
      return new Promise((resolve) => {
        // need to logout if query param is present and equal to newsession
        if (new URLSearchParams(getCurrentQueryString()).get('arg') !== 'newsession') {
          resolve();
          return;
        }
        const { client } = useJourneyClientStore();
        client.terminate().then(() => {}, () => {}).finally(() => resolve());
      });
    },
    checkNodeForThemeOverride(stage) {
      if (isString(stage)) {
        this.nodeThemeId = getThemeIdFromStageString(stage);
      } else if (stage?.themeId) {
        this.nodeThemeId = stage.themeId;
      }
    },
    /**
     * Reads query parameters to determine if a tree is being resumed from a suspend or redirect and acts appropriately.
     * Also sets the page title from the URL and clears up and transforms query parameters.
     * The presence of the "suspendedId" query parameter indicates we're restarting a tree that has been suspended.
     * Presence of a reentry cookie (and some known query params) indicates we're resuming after a redirect.
     */
    evaluateUrlParams() {
      const paramString = getCurrentQueryString();
      const params = new URLSearchParams(paramString);
      const urlRealm = params.get('realm');
      const realm = urlRealm || '/';

      this.setPageTitle(window.location.hash, params);

      if (params.has('realm')) params.delete('realm');
      // arg query parameter handled in checkNewSession method
      if (params.get('arg') === 'newsession') params.delete('arg');
      if (resumingSuspendedTree(this.$route.name, params)) {
        // populate treeId from the URL's authIndexValue (service-type only) so the
        // theme resolver in App.vue can look up the journey-linked "Override theme". The SDK
        // payload is protected by the isSuspendedResume guard inside getStepParams(), which
        // forces tree:undefined and skips authIndex injection — treeId here never reaches client.next().
        const recoveryType = params.get('authIndexType');
        const recoveryValue = params.get('authIndexValue');
        this.treeId = recoveryType === 'service' ? recoveryValue : undefined;
        // Preserve original auth-index as recovery-only context so that if the suspended
        // session expires, Start Over can reconstruct the original journey URL.
        // Never read by getStepParams().
        if (recoveryType && recoveryValue) {
          this.suspendedStartContext = { type: recoveryType, value: recoveryValue };
        }
        params.delete('authIndexValue');
        params.delete('authIndexType');
        this.suspendedId = params.get('suspendedId');
        params.delete('suspendedId');
      } else if (resumingTreeFollowingRedirect(params, urlRealm)) {
        // LEGACY path: step was stored in localStorage by addTreeResumeDataToStorage()
        // only set treeId if the authIndexType is 'service'
        this.treeId = params.get('authIndexType') === 'service' ? params.get('authIndexValue') : undefined;

        // Load tree data to resume the journey, clearing down resumption data
        const { realmAtRedirect, step } = getResumeDataFromStorageAndClear();

        this.step = createJourneyStep(step.payload);
        this.realm = realmAtRedirect || realm; // IAM-4533 - use the realm from before the redirect
        // Tree resumption parameters should generally only be supplied once, so we remove them from the query string after storing them in memory (see IAM-492)
        this.treeResumptionParameters = {
          state: params.has('state') ? params.get('state') : undefined,
          code: params.has('code') ? params.get('code') : undefined,
          scope: params.has('scope') ? params.get('scope') : undefined,
          form_post_entry: params.has('form_post_entry') ? params.get('form_post_entry') : undefined,
          responsekey: params.has('responsekey') ? params.get('responsekey') : undefined,
        };
        params.delete('state');
        params.delete('code');
        params.delete('scope');
        params.delete('form_post_entry');
        params.delete('responsekey');
      } else {
        const resourceUrlParam = params.get('resourceURL');
        if (resourceUrlParam) params.delete('resourceURL');
        // Rest does not accept the params listed in the array below as is
        // they must be transformed into the "authIndexType" and "authIndexValue" params
        // there should only be one authIndexType/Value per request
        each(['authlevel', 'module', 'service', 'user', 'resource'], (param) => {
          if (params.get(param)) {
            const resourceDefinedWithoutUrl = param === 'resource' && !resourceUrlParam;
            if (resourceDefinedWithoutUrl) {
              return;
            }

            const indexValue = param === 'resource' ? resourceUrlParam : params.get(param);

            params.delete(param);
            params.set('authIndexType', param === 'authlevel' ? 'level' : param);
            params.set('authIndexValue', indexValue);
          }
        });

        if (this.$route.params.tree) {
          this.treeId = this.$route.params.tree;
        } else if (params.get('authIndexValue') && params.get('authIndexType') === 'service') {
          this.treeId = params.get('authIndexValue');
        } else if (params.get('authIndexValue') && params.get('authIndexType')) {
          // Non-service types (module/level/user/resource/composite_advice) — kept out of treeId
          // so the theme resolver falls through to the tenant default.
          // treeId must also be cleared: a stale service-journey treeId would otherwise cause
          // getStepParams() to inject authIndexType=service, overwriting the correct non-service
          // type (IAM-7834 regression).
          this.treeId = undefined;
          this.authIndex = { type: params.get('authIndexType'), value: params.get('authIndexValue') };
        }
      }

      // Once the URL params and state have been updated, update the URL to have just the parameters we want going forwards
      replaceUrlParams(this.realm, params);
    },
    /**
     * @description Used to get listeners for callback components
     * @param {Object} properties object of any properties needed to have listeners context
     * @param {Array} listenerArray array of string names to populate component listeners
     * @returns {Object} returns object populated with specified listener functions
     */
    getListeners({ callback, index }, listenerArray = []) {
      const listeners = {
        'next-step': (event, preventClear) => {
          this.nextStep(event, preventClear);
        },
        'did-consent': (consent) => {
          this.step.callbacks.forEach((callbackItem) => { callbackItem.setInputValue(consent); });
        },
        'disable-next-button': (bool) => {
          this.nextButtonDisabledArray.splice(index, 1, bool);
        },
        'has-scripts': (appendScript) => {
          this.showScriptElms = true;
          // listen on body.appendchild and append to #body-append-el instead
          this.mutationObserver = new MutationObserver((records) => {
            const nodeList = records[records.length - 1].addedNodes || [];

            // Don't alter the position where any recaptcha nodes are added to the UI
            if (!doNewNodesContainRecaptchaV2(nodeList)) {
              Array.prototype.forEach.call(nodeList, (node) => {
                document.getElementById('body-append-el').appendChild(node);
              });
              this.mutationObserver.disconnect();
            }
          });
          this.mutationObserver.observe(document.body, { childList: true });
          // only hide next button if we know it should be hidden (webAuthn, deviceId)
          if (this.backendScriptsIdsContains('clientScriptOutputData', this.step)) {
            this.nextButtonVisible = false;
          }
          setTimeout(() => {
            this.$nextTick(appendScript);
          }, 20);
        },
        'hide-next-button': (bool) => {
          this.nextButtonVisible = !bool;
        },
        'hidden-value-callback-ref': (payload) => {
          this.hiddenValueCallbacksRefs.push(payload);
        },
        'next-step-callback': (cb) => {
          this.nextStepCallbacks.push(cb);
        },
        'update-auth-id': (authId) => {
          this.step.payload.authId = authId;
        },
        'update-screen-reader-message': (messageType, message) => {
          this.screenReaderMessageType = messageType;
          this.screenReaderMessage = message;
        },
        // event emitted from FrField
        input: (value) => {
          if (callback && callback.setInputValue) {
            callback.setInputValue(value);
            if (value) {
              this.nextButtonDisabledArray.splice(index, 1, false);
            } else if (this.isCallbackRequired(callback)) {
              this.nextButtonDisabledArray.splice(index, 1, true);
            }
          }
        },
      };
      return listenerArray.reduce((acc, listener) => ({ ...acc, [listener]: listeners[listener] }), {});
    },
    getPageNodeFooter() {
      try {
        return this.stage && this.$sanitize(this.getLocalizedString(this.stage.pageFooter, i18n.global.locale, i18n.global.fallbackLocale));
      } catch (e) {
        return null;
      }
    },
    getStepParams() {
      // Managed keys are rebuilt from component state; everything else on the
      // URL passes through as an opaque escape hatch for AM-honoured params this
      // component does not own (e.g. sunamcompositeadvice, ForceAuth, noSession).
      // URLSearchParams.get() is used so pass-through values are decoded strings —
      // stringify() in journey-client then encodes them exactly once on the wire.
      const paramString = getCurrentQueryString();
      const paramsObj = parseParameters(paramString);
      const urlParams = new URLSearchParams(paramString);

      // During a suspended resume the first SDK call must contain only suspendedId.
      // Suppressing tree and authIndex prevents journey-client from injecting
      // authIndexType/authIndexValue, which AM would interpret as a journey restart.
      const isSuspendedResume = Boolean(this.suspendedId);

      const stepParams = {
        query: {},
        tree: isSuspendedResume ? undefined : this.treeId || this.$route.params.tree || undefined,
        realmPath: this.realm,
      };

      if (stepParams.tree === undefined || stepParams.tree === 'undefined') {
        delete stepParams.tree;
      }

      const MANAGED_QUERY_KEYS = new Set([
        'authIndexType',
        'authIndexValue',
        'suspendedId',
        'goto',
        'gotoOnFail',
        'realm',
        'state',
        'code',
        'scope',
        'form_post_entry',
        'responsekey',
      ]);
      // Use the decoded value from URLSearchParams so that percent-encoded pass-through
      // params (e.g. sunamcompositeadvice) are not double-encoded by stringify().
      Object.keys(paramsObj).forEach((key) => {
        if (!MANAGED_QUERY_KEYS.has(key)) {
          stepParams.query[key] = urlParams.get(key);
        }
      });

      // authIndex is derived from state; the URL is never trusted for it.
      // journey-client re-derives these on start(); on next() the SDK does
      // not, so this is where they reach AM.
      // Suppressed during suspended resume — AM rehydrates full context from suspendedId.
      if (!isSuspendedResume) {
        if (stepParams.tree) {
          stepParams.query.authIndexType = 'service';
          stepParams.query.authIndexValue = stepParams.tree;
        } else if (this.authIndex) {
          stepParams.query.authIndexType = this.authIndex.type;
          stepParams.query.authIndexValue = this.authIndex.value;
        }
      }

      stepParams.query.goto = paramsObj.goto ? decodeURIComponent(paramsObj.goto) : undefined;
      stepParams.query.gotoOnFail = paramsObj.gotoOnFail ? decodeURIComponent(paramsObj.gotoOnFail) : undefined;

      // Session resumption tokens come from state, captured once in
      // evaluateUrlParams() and then removed from the URL to prevent replay.
      if (this.suspendedId) {
        stepParams.query.suspendedId = this.suspendedId;
      } else if (this.treeResumptionParameters) {
        Object.entries(this.treeResumptionParameters).forEach(([key, value]) => {
          if (value !== undefined) {
            stepParams.query[key] = value;
          }
        });
      }

      return stepParams;
    },
    /**
     * @description Performs DOM and URL actions necessary to execute a redirect based on the passed callback.
     * @param {Object} redirectCallback the redirect callback that informs how and where to redirect the user
     */
    handleRedirectCallback(redirectCallback) {
      const redirectUrl = redirectCallback.getOutputByName('redirectUrl');
      const redirectByPost = redirectCallback.getOutputByName('redirectMethod') === 'POST';
      const expectToReturnFromRedirect = redirectCallback.getOutputByName('trackingCookie');

      if (expectToReturnFromRedirect) {
        // Save current step information for later resumption of tree.
        addTreeResumeDataToStorage(this.step, this.realm);
      }

      if (redirectByPost) {
        // Build and submit a post form that submits the passed redirect data
        const redirectData = redirectCallback.getOutputByName('redirectData');
        const form = document.createElement('form');
        form.method = 'post';
        form.action = redirectUrl;

        Object.entries(redirectData).forEach(([key, value]) => {
          const hiddenField = document.createElement('input');
          hiddenField.type = 'hidden';
          hiddenField.name = key;
          hiddenField.value = value;

          form.appendChild(hiddenField);
        });

        document.body.appendChild(form);
        form.submit();
      } else {
        window.location.href = redirectUrl;
      }
    },
    /**
     * @description Gets callbacks needed for authentication when this.step is undefined, and submits callback values when
     * this.step is defined. Then determines based on step.type what action to take.
     * @param {Event} event the event that triggered this function, if any
     * @param {boolean} preventClear whether to prevent clearing of callbacks and loading state for this step transition,
     * used for when no change is expected between steps (stops a flash of white from rerender)
     * @param {Function[]} previousNextStepCallbacks consumed pre-submit callbacks to carry through an async request chain
     */
    nextStep(event, preventClear, previousNextStepCallbacks = []) {
      if (event?.isTrusted && this.submitting) return;
      if (event) {
        event.preventDefault();
      }
      if (!preventClear) {
        this.loading = true;
        this.showScriptElms = false;
        this.hiddenValueCallbacksRefs = [];
        this.setThemeLoading(true);
      }
      // Only clear error state on user-initiated submits (isTrusted events).
      // Auto-submitting callbacks (e.g. PingOneProtect, DeviceProfile) call nextStep without
      // an event, so we preserve the error message across those automatic transitions.
      const isUserSubmit = event?.isTrusted;
      if (isUserSubmit || !this.loginFailure) {
        this.loginFailure = false;
        this.errorMessage = '';
        this.linkToTreeStart = '';
      }

      if (this.mutationObserver) {
        this.mutationObserver.disconnect();
      }

      this.decideToRememberUsername();

      const callbacksForThisStep = [
        ...previousNextStepCallbacks,
        ...this.nextStepCallbacks,
      ];
      // invoke callbacks before nextStep
      // if a callback returns a promise, the promise is pushed to an array
      const callbackPromises = [];
      while (this.nextStepCallbacks.length) {
        const cb = this.nextStepCallbacks.shift();
        const returnPromise = cb();
        if (returnPromise && typeof returnPromise === 'object' && typeof returnPromise.then === 'function') {
          callbackPromises.push(returnPromise);
        }
      }
      // the array of promises is waited on to continue execution until all have resolved
      if (callbackPromises.length) {
        Promise.all(callbackPromises).finally(
          () => this.nextStep(event, preventClear, callbacksForThisStep),
        );
        return;
      }

      const stepParams = this.getStepParams();

      const { client } = useJourneyClientStore();

      if (!client) {
        this.$emit('component-ready', 'error');
        this.errorMessage = this.$t('login.issueConnecting');
        this.redirectToFailure(this.step);
        this.loading = false;
        return;
      }

      // `stepParams.tree` is remapped to `journey:` here; it is not passed as
      // `tree` because the new SDK does not recognise that field.
      // `stepParams.realmPath` is intentionally not passed to the SDK — the
      // realm is fixed by the wellknown URL chosen at bootstrap. Both fields
      // are still present on the struct because other consumers use them:
      // `realmPath` and `tree` build the session-storage cache key and the
      // `getLinkToTreeStart()` redirect URL.
      // Known limitation (IAM-10763): this approach only supports single-realm
      // journeys. Cross-realm flows — e.g. starting a journey in realm A and
      // resuming after a social IDP redirect via realm B — are not yet handled
      // because the journey-client is bootstrapped to a single wellknown URL at
      // startup and cannot switch realm mid-journey.
      this.submitting = true;
      // SDK callbacks remain mutable while the request is in flight.
      const submittedStringAttributeValues = [];
      if (preventClear && this.step?.callbacks) {
        this.step.callbacks.forEach((callback, index) => {
          if (callback.getType() === 'StringAttributeInputCallback') {
            submittedStringAttributeValues[index] = cloneDeep(callback.getInputValue());
          }
        });
      }
      const startNext = this.step
        ? client.next(this.step, stepParams.query ? { query: stepParams.query } : undefined)
        : client.start({
          ...(stepParams.tree ? { journey: stepParams.tree } : {}),
          ...(stepParams.query ? { query: stepParams.query } : {}),
        });

      startNext
        .then((step) => {
          let initialStep;
          const previousStep = this.step;
          this.isFirstStep = !previousStep;

          // Check if web storage exists before trying to use it - see IAM-1873
          // Hoisted above the unknown_error guard so the step-2+ recovery branch can use initialStep.
          if (this.$store.state.SharedStore.webStorageAvailable) {
            const realmAndTreeInitialStep = JSON.parse(sessionStorage.getItem('initialStep')) || '';
            const realmAndTreeKey = `${stepParams.realmPath}/${stepParams.tree || ''}`;
            if (realmAndTreeInitialStep && realmAndTreeInitialStep.key === realmAndTreeKey) {
              initialStep = createJourneyStep(realmAndTreeInitialStep.step.payload);
            }
            // A resumed journey's first step is mid-journey; don't cache it as the initial step.
            if (this.isFirstStep && !this.suspendedId
              && step?.type !== 'LoginFailure' && step?.type !== 'unknown_error') {
              sessionStorage.setItem('initialStep', JSON.stringify(
                {
                  key: realmAndTreeKey,
                  step,
                },
              ));
            }
          }

          // Guard against GenericError objects resolved by journey-client on transport failures.
          // Step 2+ (previousStep exists): AM rejected the step (wrong answer, unconnected
          //   Choice Collector outcome, MessageNode wrong-branch, etc.) — mirror the
          //   LoginFailure recovery: redirectToFailure first (honours ?gotoOnFail= URL param),
          //   then restore initialStep and rebuild the form.
          //   finaliseLoginFailure rearms the authId on the restored step for whitelist-state
          //   journeys, matching the LoginFailure branch's inline rearm above.
          // Step 1 (no previousStep): the network may genuinely be unreachable — show the
          //   generic connectivity error.
          if (step?.type === 'unknown_error') {
            if (previousStep) {
              this.redirectToFailure(this.step).then(() => {
                this.errorMessage = this.$t('login.loginFailure');
                this.step = initialStep;
                this.retry = true;
                if (this.step && this.step.callbacks) {
                  this.componentList = [];
                  this.buildTreeForm();
                } else {
                  this.clearTreeForm();
                }
                if ((!initialStep || !initialStep.callbacks) && !this.linkToTreeStart) {
                  this.linkToTreeStart = this.getStartOverLink(stepParams);
                }
                this.finaliseLoginFailure(stepParams);
              });
              this.isFirstStep = true;
              return;
            }
            this.$emit('component-ready', 'error');
            this.errorMessage = this.$t('login.issueConnecting');
            this.loginFailure = true;
            this.redirectToFailure(this.step);
            this.loading = false;
            return;
          }
          this.step = step;

          // Tree resumption parameters should generally only be supplied once, so we remove them from memory after we've sent them to the SDK (see IAM-492)
          if (this.treeResumptionParameters) {
            this.treeResumptionParameters = undefined;
          }

          // At this point we have used suspendedId if it was set so we can remove it so it
          // is not used in further auth steps, and we only need to remember that it WAS set.
          let suspendedIdWasSet = false;
          if (this.suspendedId) {
            this.suspendedId = null;
            suspendedIdWasSet = true;
          }

          let reusableKeys = null;

          switch (step.type) {
            case 'LoginSuccess':
              this.checkAndNotifyPromotionParentOfLoginSuccess();
              // Check if web storage exists before trying to use it - see IAM-1873
              if (this.$store.state.SharedStore.webStorageAvailable) {
                sessionStorage.removeItem('initialStep');
              }
              this.getIdFromSession()
                .then(this.getUserInfo)
                .then((userObj) => {
                  let isAdmin = false;
                  const rolesArray = userObj.data.roles;

                  if (rolesArray.includes('ui-global-admin') || rolesArray.includes('ui-realm-admin')) {
                    isAdmin = true;
                  }
                  return this.verifyGotoUrlAndRedirect(step.getSuccessUrl(), this.realm, isAdmin);
                })
                .then((res) => {
                  window.location.href = res;
                })
                .catch(() => {
                  // attempt to redirect user on failure
                  this.verifyGotoUrlAndRedirect(step.getSuccessUrl(), this.realm, false)
                    .then((res) => {
                      window.location.href = res;
                    });
                });
              break;
            case 'LoginFailure':
              this.loading = true;
              if (this.retry && isSessionTimedOut(step.payload, suspendedIdWasSet)) {
                this.retry = false;
                this.loginFailure = true;
                this.retryWithNewAuthId(previousStep, stepParams);
              } else if (suspendedIdWasSet && isSessionTimedOut(step.payload, suspendedIdWasSet)) {
                this.errorMessage = step.payload.message || this.$t('login.loginFailure');
                this.linkToTreeStart = this.getStartOverLink(stepParams);
                this.loading = false;
                this.loginFailure = true;
              } else {
                this.redirectToFailure(step).then(() => {
                  this.errorMessage = step.payload.message || this.$t('login.loginFailure');
                  this.step = initialStep;
                  this.retry = true;
                  if (this.step && this.step.callbacks) {
                    this.componentList = [];
                    this.buildTreeForm();
                  } else {
                    this.clearTreeForm();
                  }
                  if ((!initialStep || !initialStep.callbacks) && !this.linkToTreeStart) {
                    // No step to restore: offer Start Over so the banner isn't a dead end.
                    this.linkToTreeStart = this.getStartOverLink(stepParams);
                  }
                  this.finaliseLoginFailure(stepParams);
                });
              }
              this.isFirstStep = true;
              break;
            default:
              // Not on resume: its first step is mid-journey, so a 110 must show the timeout error.
              this.retry = !previousStep && !suspendedIdWasSet;

              // check if we are still polling with the same callbacks and set loading to false
              if (preventClear && previousStep) {
                const locallyEditedCallbackIndices = locallyEditedStringAttributeIndices(
                  previousStep,
                  step,
                  submittedStringAttributeValues,
                );
                const sameCallbacks = stepCallbacksUnchanged(previousStep, step, locallyEditedCallbackIndices);
                this.loading = !sameCallbacks;
                this.showScriptElms = sameCallbacks;
                if (sameCallbacks) {
                  // Rebuild edited field props with the later local value, not the echoed request value.
                  locallyEditedCallbackIndices.forEach((index) => {
                    step.callbacks[index].setInputValue(previousStep.callbacks[index].getInputValue());
                  });
                  // Associate each old key with its original callback position, not its position in
                  // componentList. Some callbacks are not rendered, and IdP/WebAuthn components are
                  // extracted into separate collections, so componentList positions can differ.
                  // buildTreeForm() looks keys up by callback index — using componentList order
                  // would give a callback another component's key or cause an unnecessary remount.
                  const previousComponents = [
                    ...this.componentList,
                    ...(this.idpComponent ? [this.idpComponent] : []),
                    ...this.webAuthnComponentGroup,
                  ];
                  reusableKeys = previousComponents.reduce((keys, component) => {
                    keys[component.index - 1] = component.key;
                    return keys;
                  }, []);
                  // Pre-submit callbacks are consumed on each request but must survive an unchanged poll.
                  this.nextStepCallbacks = callbacksForThisStep;
                }
              }
              // setup the form based on callback info/values obtained from this.step
              this.buildTreeForm(reusableKeys);
              this.loading = false;

              // WCAG 2.4.3: if the server returned field-level errors, move focus to the first invalid field.
              if (this.componentList.some((c) => (c.callbackSpecificProps?.errors?.length || 0) > 0)) {
                this.$nextTick(() => this.handleFocus());
              }
              break;
          }
        },
        () => {
          this.$emit('component-ready', 'error');
          this.errorMessage = this.$t('login.issueConnecting');
          this.loginFailure = true;
          this.redirectToFailure(this.step);
          this.loading = false;
        }).finally(() => {
          this.submitting = false;
          this.$emit('set-theme', this.realm, this.treeId, this.nodeThemeId);
        });
    },
    // Start Over url: suspend-time auth-index context, else tree start, else realm root.
    getStartOverLink(stepParams) {
      if (this.suspendedStartContext) {
        return getLinkToAuthIndexStart(this.suspendedStartContext, stepParams);
      }
      if (stepParams.tree) {
        return getLinkToTreeStart(stepParams);
      }
      return getLinkToRealmRoot(stepParams);
    },
    // Clear a dead step's form; stale callbacks would otherwise be clickable and restart the journey.
    clearTreeForm() {
      this.componentList = [];
      this.idpComponent = undefined;
      this.webAuthnComponentGroup = [];
      this.header = '';
      this.description = '';
      this.pageNodeFooterLocalized = null;
      this.nextButtonVisible = false;
      this.nextButtonDisabledArray = [false];
      this.screenReaderMessage = '';
      this.screenReaderMessageType = '';
      this.rememberMeVisible = false;
      this.showScriptElms = false;
    },
    /**
     * Set loading/loginFailure state after restoring initialStep on a LoginFailure or unknown_error
     * recovery. Rearms the authId if the restored step uses AM's whitelist-state feature.
     *
     * @param {Object} stepParams - current step params, forwarded to getNewAuthId if needed
     */
    finaliseLoginFailure(stepParams) {
      if (this.step?.payload && this.allowListingsEnabled(this.step.payload.authId)) {
        this.getNewAuthId(stepParams).then((authId) => {
          this.step.payload.authId = authId;
          this.loading = false;
          this.loginFailure = true;
          this.$nextTick(() => this.handleFocus());
        }).catch(() => {
          this.loading = false;
          this.loginFailure = true;
          this.errorMessage = this.$t('login.loginFailure');
          this.$nextTick(() => this.handleFocus());
        });
      } else {
        this.loading = false;
        this.loginFailure = true;
        this.$nextTick(() => this.handleFocus());
      }
    },
    /**
     * Determine if there is a gotoOnFail parameter. If it exists, verify and redirect to that url or hash
     * Redirect to failureUrl when it exists, and display login failure message if not
     *
     * @param {Object} step - callback metadata containing url of failure
     *
     * @returns {Promise}
     */
    redirectToFailure(step) {
      const urlParams = new URLSearchParams(window.location.search);
      const gotoOnFail = urlParams.get('gotoOnFail');

      return new Promise((resolve) => {
        if (gotoOnFail) {
          this.verifyGotoUrlAndRedirect(gotoOnFail, this.realm, false, true)
            .then((res) => {
              if (res && res.length) {
                window.location.href = res;
              } else if (has(step, 'payload.detail.failureUrl') && step.payload.detail.failureUrl.length) {
                window.location.href = step.payload.detail.failureUrl;
              }
              resolve();
            })
            .catch((error) => {
              this.showErrorMessage(error, this.$t('login.verifyUrlError'));
              resolve();
            });
        } else if (has(step, 'payload.detail.failureUrl') && step.payload.detail.failureUrl.length) {
          window.location.href = step.payload.detail.failureUrl;
        } else {
          resolve();
        }
      });
    },
    /**
    * AllowListings is a AM auth tree setting that can be enabled. When it is
    * enabled an extra allowlist-state parameter is sent in the authId of every
    * Authentication request to AM. This function determines whether that
    * setting is enabled or not.
    * @param {String} authId - the authId to test for AllowListings
    * @returns {Boolean} - whether AllowListings is enabled or not
    */
    allowListingsEnabled(authId) {
      return !!decodeJwt(authId)['whitelist-state'];
    },
    /**
    * Get a new authId by starting a fresh journey via the SDK's start() call.
    * @param {Object} stepParams - step params (`tree`, `query`); `realmPath` is
    *   ignored — the realm is fixed at bootstrap by the wellknown URL.
    * @returns {Promise<String>} the new auth id
    */
    getNewAuthId(stepParams) {
      const { client } = useJourneyClientStore();
      return client.start({
        ...(stepParams.tree ? { journey: stepParams.tree } : {}),
        ...(stepParams.query ? { query: stepParams.query } : {}),
      }).then((step) => step.payload.authId);
    },
    /**
     * Retry a previously failed step with a new authId. this.nextStep is
     * called with the previously failed step and the new authId
     *
     * @param {Object} previousStep - previous step data with prototype intact
     * @param {Object} stepParams - step params
     *
     */
    retryWithNewAuthId(previousStep, stepParams) {
      this.getNewAuthId(stepParams)
        .then((authId) => {
          this.step = previousStep;
          if (has(this.step, 'payload')) {
            this.step.payload.authId = authId;
          }
          this.nextStep();
        });
    },
    setRealm(config) {
      this.realm = config ? config.data.realm : '/';
    },
    /**
     * Sets page title depending on the journey service type
     *
     * @param {String} hash - window.location.hash
     * @param {URLSearchParams} params - params.get(string)
     */
    setPageTitle(hash, params) {
      // For the following registration url params:
      // &authIndexType=service&authIndexValue=Registration
      if (params && params.get('authIndexType') === 'service' && params.get('authIndexValue')) {
        document.title = params.get('authIndexValue');

      // For the following registration url:
      // #/service/Registration
      } else if (hash.includes('service')) {
        const hashSplit = hash.split('/');
        const serviceIndex = hashSplit.indexOf('service');
        // makes sure that the hashSplit array has at least one more valid element after 'service'
        const serviceValueExists = (serviceIndex + 1) < hashSplit.length && hashSplit[serviceIndex + 1].length > 0;

        if (serviceIndex !== -1 && serviceValueExists) {
          const [title] = hashSplit[serviceIndex + 1].split('?');
          try {
            document.title = decodeURIComponent(title);
          } catch (error) {
            document.title = title; // fallback to non-decoded title in case of URIError from decodeURIComponent
          }
        }
      }
    },
    /**
     * Sends a postMessage to the parent window notifying of login success if this window has been opened
     * by the promotion ingress environment in the promotion hierarchy.
     *
     * @event postMessage
     */
    checkAndNotifyPromotionParentOfLoginSuccess() {
      // Check if web storage exists before trying to use it - see IAM-1873
      if (this.$store.state.SharedStore.webStorageAvailable) {
        if (sessionStorage.getItem('parentIsPromotionIngressEnvironment') === 'true') {
          window.opener.postMessage('loginSuccess', sessionStorage.getItem('fraasPromotionIngressUrl'));
        }
      }
    },
    /**
     * Decides whether to save the value of a username field to localStorage
     * based on the value of the rememberMe checkbox and whether the current step
     * includes a username field
     *
     * @returns {String} username
     */
    decideToRememberUsername() {
      if (this.$store.state.SharedStore.webStorageAvailable) {
        if (this.rememberMeValue && this.step.getCallbacksOfType(this.FrCallbackType.NameCallback).length) {
          const usernameValue = this.step
            .getCallbacksOfType(this.FrCallbackType.NameCallback)[0]
            .getInputValue();
          localStorage.setItem('frUsername', usernameValue);
          this.rememberMeValue = false;
        } else if (this.rememberMeVisible && this.rememberMeValue === false) {
          localStorage.removeItem('frUsername');
        }
      }
    },
    /**
     * Gets a username that has been stored in localStorage and returns it if
     * it exists, returns null if it does not
     *
     * @returns {String} username
     */
    getRememberedUsernameIfExists() {
      let username = null;
      if (this.$store.state.SharedStore.webStorageAvailable) {
        username = localStorage.getItem('frUsername');
      }
      return username;
    },
    /**
     * Sets a remembered username in the username field of the current auth step
     * and shows the rememberMe checkbox only when current step contains a valid NameCallback.
     *
     * Note: NameCallback is used for fields like username and/or OTP fields and cannot be distinguished
     * by type alone. For journeys where OTP also uses a NameCallback, per-step theme
     * configuration (journeyRememberMeEnabled) must be used to hide the checkbox on the OTP step.
     */
    setRememberedUsername() {
      if (this.journeyRememberMeEnabled) {
        const userName = this.getRememberedUsernameIfExists();
        const nameCallback = this.componentList.find((component) => component.callback.getType() === this.FrCallbackType.NameCallback);
        this.rememberMeVisible = !!nameCallback;
        if (nameCallback && userName) {
          nameCallback.callbackSpecificProps.value = userName;
        }
        this.rememberMeValue = !!userName;
      } else {
        this.rememberMeValue = false;
        this.rememberMeVisible = false;
      }
    },
  },
};
</script>
<style lang="scss" scoped>
#callbacksPanel :deep {
  span.material-icons {
    line-height: 22px;
  }

  .callback-component:not(:last-of-type):not(.hidden) {
    margin-bottom: 1rem;
  }

  .hide-polling-spinner ~ .polling-spinner-container {
    display: none;
  }

  .max-width-600 {
    max-width: 600px;
  }

  .journey-card {
    background-color: $white;
  }
}

.card-footer {
  border: 0;
  padding: 0;
}

@media (min-width: 768px) {
  .w-md-50 {
    width: 50% !important;
  }
}

@media (max-width: 576px) {
  .fr-fullscreen-mobile {
    .container,
    .col-lg-12 {
      margin: 0;
      padding: 0;
      height: 100%;
    }
  }
}

// The NVDA screen reader struggles to read elements with the 'hidden' attribute. This behaves the same but allows the screen reader to read out the legend.
.legend-hidden {
  position: absolute !important;
  height: 1px; width: 1px;
  overflow: hidden;
}

// remove browsers enforced focus-visible from the auto focused element
.auto-focused:focus-visible {
  outline: none;
}

.mh-100px {
  min-height: 100px;
}
</style>
