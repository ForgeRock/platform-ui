/**
 * Copyright 2026 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import { addOverrides, deleteOverrides, getOverrides } from '@e2e/api/localizationApi.e2e';

export default class LocalizationApiSteps {
  /**
   * Per-locale pre-existing state, captured before seeding:
   * - null: record was absent, must not be restored
   * - { body }: complete payload to restore in cleanup
   */
  static existingOverrides = {};

  /**
   * Complete records the suite itself created (no snapshot existed) that
   * cleanup must delete.
   */
  static createdLocales = [];

  /**
   * Snapshot the current record for a locale. Must be called before seeding
   * so cleanup knows whether to restore or delete. Only the first snapshot
   * per locale is kept: later steps in the suite may re-snapshot a locale
   * whose state this suite has already changed, and cleanup must restore the
   * pristine pre-run record, not an intermediate one.
   */
  static snapshotOverride(locale) {
    return getOverrides(locale).then((response) => {
      if (locale in LocalizationApiSteps.existingOverrides) {
        return response;
      }
      if (response.status === 200) {
        LocalizationApiSteps.existingOverrides[locale] = { body: response.body };
      } else if (response.status === 404) {
        LocalizationApiSteps.existingOverrides[locale] = null;
      } else {
        throw new Error(`Unexpected status ${response.status} snapshotting uilocale/${locale}`);
      }
      return response;
    });
  }

  /**
   * Seed a locale only after snapshotting its pre-existing state. If a record
   * already exists, its complete payload is captured for restore; otherwise
   * the seeded record is tracked for deletion.
   */
  static seedOverrides(locale, body) {
    return LocalizationApiSteps.snapshotOverride(locale).then(() => addOverrides(locale, body).then((response) => {
      expect(response.status).to.be.oneOf([200, 201]);
      if (LocalizationApiSteps.existingOverrides[locale] === null) {
        LocalizationApiSteps.createdLocales.push(locale);
      }
      return response;
    }));
  }

  /**
   * Ensure a locale record is absent. If one exists, its complete payload is
   * captured for restore. Used by C20207 to establish the missing-PL
   * precondition for a locale that may pre-exist on shared environments.
   */
  static ensureOverrideAbsent(locale) {
    return LocalizationApiSteps.snapshotOverride(locale).then((response) => {
      if (response.status === 200) {
        return deleteOverrides(locale).then((deleteResponse) => {
          expect(deleteResponse.status).to.eq(200);
          return deleteResponse;
        });
      }
      return response;
    });
  }

  /**
   * Fetch the current record for a locale (200 or 404).
   * @param {string} locale
   */
  static getOverride(locale) {
    return getOverrides(locale);
  }

  /**
   * Re-seed a locale only when its current record matches the leftover state
   * a previous test attempt may have abandoned: after a Cypress retry the
   * earlier attempt's afterEach cleanup has not run (it runs only after the
   * final attempt) and a mid-run kill can leave even the final state unrestored.
   * The Make Default / Deactivate menu items only exist for non-default and
   * active locales, so a leaked mutation blocks the retried attempt's UI
   * steps. Seeds `healBody` when the record's values at the given dot paths
   * (e.g. '_meta.status') all equal `leakedValues`; otherwise leaves the
   * record untouched.
   * @param {string} locale
   * @param {Object<string, *>} leakedValues - Dot paths mapped to the values
   *   identifying the leftover state
   * @param {Object} healBody - Full record body to seed when leaked
   */
  static seedOverridesIfCurrent(locale, leakedValues, healBody) {
    return getOverrides(locale).then((response) => {
      if (response.status !== 200) return response;
      const leaked = Object.entries(leakedValues).every(([path, value]) => Cypress._.get(response.body, path) === value);
      if (leaked) {
        return LocalizationApiSteps.seedOverrides(locale, healBody);
      }
      return response;
    });
  }

  /**
   * Assert a locale record was persisted with the given values.
   * @param {string} locale - Locale code or 'defaultLocaleCode'
   * @param {Object<string, string>} pathValueMap - Lodash dot paths
   *   (e.g. 'shared.common.save') mapped to their expected values
   */
  static assertOverrideValues(locale, pathValueMap) {
    return getOverrides(locale).then((response) => {
      expect(response.status).to.eq(200);
      Object.entries(pathValueMap).forEach(([path, expected]) => {
        expect(Cypress._.get(response.body, path), `uilocale/${locale}:${path}`).to.eq(expected);
      });
      return response;
    });
  }

  /**
   * Track a locale created through the UI (e.g. the Add Language flow) so
   * cleanup deletes it. Complements snapshotOverride, which handles locales
   * seeded by the suite itself.
   * @param {string} locale
   */
  static trackCreatedLocale(locale) {
    if (!(locale in LocalizationApiSteps.existingOverrides)) {
      if (!LocalizationApiSteps.createdLocales.includes(locale)) {
        LocalizationApiSteps.createdLocales.push(locale);
      }
    }
  }

  static cleanupOverrides() {
    return cy.wrap({ restores: LocalizationApiSteps.existingOverrides, deletes: [...LocalizationApiSteps.createdLocales] }, { log: false })
      .then(({ restores, deletes }) => {
        // Restores first: re-PUT complete payloads for records that existed before the run.
        const restoreEntries = Object.entries(restores).filter(([, snapshot]) => snapshot !== null);

        return cy.wrap(restoreEntries, { log: false }).each(([locale, snapshot]) => addOverrides(locale, snapshot.body).then((response) => {
          expect(response.status).to.be.oneOf([200, 201]);
        })).then(() => cy.wrap(deletes, { log: false }).each((locale) => deleteOverrides(locale, false).then((response) => {
          expect(response.status).to.be.oneOf([200, 404]);
        })));
      })
      .then(() => {
        LocalizationApiSteps.existingOverrides = {};
        LocalizationApiSteps.createdLocales = [];
      });
  }

  /**
   * Reset the browser-preference override (navigator.languages) the suite
   * set via Cypress.env('LOCALESLIST'). Environment state, not tenant state —
   * lives here rather than in each test because a test failing mid-way with
   * the override active would otherwise poison the next test's admin boot.
   */
  static clearBrowserPreferenceOverride() {
    cy.then(() => {
      Cypress.env('LOCALESLIST', undefined);
      Cypress.env('LOCALE', undefined);
    });
  }

  /**
   * Make the enduser SPA resolve its locale from the given browser
   * preference chain (applied on every window load by support/index.js).
   * @param {string[]} locales - navigator.languages preference list, e.g. ['fr', 'de']
   */
  static setBrowserPreferenceOverride(locales) {
    cy.then(() => {
      Cypress.env('LOCALESLIST', locales);
    });
  }

  /**
   * Seed the browser-preference fallback fixture: fr, de and es records each
   * carrying the given shared.pages.profile.editPersonalInfo sentinel, plus
   * the defaultLocaleCode record. All snapshots run first, so cleanup
   * restores the pre-run tenant state in afterEach.
   * @param {Object<string, string>} localeSentinels - Locale codes mapped to
   *   their editPersonalInfo sentinel, e.g. { fr: '...', de: '...', es: '...' }
   * @param {string|null} defaultLocale - Locale to make the tenant default,
   *   or null to snapshot defaultLocaleCode only (the test under test flips
   *   the default through the UI)
   */
  static seedFallbackLocales(localeSentinels, defaultLocale) {
    Object.entries(localeSentinels).forEach(([locale, sentinel]) => {
      LocalizationApiSteps.seedOverrides(locale, {
        _meta: { status: true },
        shared: { pages: { profile: { editPersonalInfo: sentinel } } },
      });
    });
    if (defaultLocale) {
      LocalizationApiSteps.seedOverrides('defaultLocaleCode', { defaultLocale });
    } else {
      // Snapshot only: cleanup restores the pre-run value.
      LocalizationApiSteps.snapshotOverride('defaultLocaleCode');
    }
  }

  /**
   * Heal cross-attempt tenant-state leaks before the Make-Default fallback
   * test's UI steps: a retried test's earlier attempt leaves its own
   * mutations behind (cleanup runs only after the final attempt, and a
   * churn-killed cleanup can leak even the final state). The Make Default
   * and Deactivate menu items only exist for non-default and active locales,
   * so their preconditions are re-established via API — only where leaked.
   * @param {string} defaultLocale - Default-locale value identifying the
   *   leaked state (seeded by this suite), e.g. 'es'
   * @param {string} localeSentinel - fr editPersonalInfo sentinel to re-seed
   *   alongside the re-activated fr status
   */
  static healFallbackPreconditions(defaultLocale, localeSentinel) {
    LocalizationApiSteps.seedOverridesIfCurrent('defaultLocaleCode', { defaultLocale }, { defaultLocale: 'en' });
    LocalizationApiSteps.seedOverridesIfCurrent('fr', { '_meta.status': false }, {
      _meta: { status: true },
      shared: { pages: { profile: { editPersonalInfo: localeSentinel } } },
    });
  }
}
