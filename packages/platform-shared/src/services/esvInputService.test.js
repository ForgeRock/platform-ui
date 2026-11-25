/**
 * Copyright 2023-2025 ForgeRock AS. All Rights Reserved
 *
 * Use of this code requires a commercial software license with ForgeRock AS
 * or with one of its affiliates. All use shall be exclusively subject
 * to such license between the licensee and ForgeRock AS.
 */

import { setActivePinia } from 'pinia';
import { createTestingPinia } from '@pinia/testing';
import { useEsvInputStore } from '@forgerock/platform-shared/src/stores/esvInput';
import * as esvApi from '@forgerock/platform-shared/src/api/EsvApi';
import { loadEsvInputData } from './esvInputService';

describe('esvInputService', () => {
  function setupTestStore() {
    const testPinia = createTestingPinia({
      initialState: {
        esvInput: { variables: [], secrets: [] },
      },
    });
    setActivePinia(testPinia);
  }

  function mockGetAllEsvsCall(secrets, variables) {
    jest.spyOn(esvApi, 'getAllEsvs').mockResolvedValue({ secrets, variables });
  }

  it('only adds variables which are loaded to the store', async () => {
    setupTestStore();
    mockGetAllEsvsCall([], [
      {
        loaded: false,
        _id: 'esv-bool2',
        expressionType: 'smile',
      },
      {
        loaded: true,
        _id: 'esv-bool3',
        expressionType: 'frown',
      },
    ]);

    const esvInputStore = useEsvInputStore();
    expect(esvInputStore.variables.length).toBe(0);
    expect(esvInputStore.secrets.length).toBe(0);

    await loadEsvInputData();

    expect(esvInputStore.variables.length).toBe(1);
    expect(esvInputStore.variables).toStrictEqual([
      { id: 'esv-bool3', placeholder: '&{esv.bool3}', expressionType: 'frown' },
    ]);
    expect(esvInputStore.secrets.length).toBe(0);
  });

  it('formats variables to only include id, placeholder and expressionType parameters', async () => {
    setupTestStore();
    mockGetAllEsvsCall([], [
      {
        loaded: true,
        _id: 'esv-bool3',
        expressionType: 'frown',
        aProp: 'blah',
        anOtherProp: 'aoidnfawiondaw',
      },
    ]);

    const esvInputStore = useEsvInputStore();
    expect(esvInputStore.variables.length).toBe(0);
    expect(esvInputStore.secrets.length).toBe(0);

    await loadEsvInputData();

    expect(esvInputStore.variables.length).toBe(1);
    expect(esvInputStore.variables).toStrictEqual([
      { id: 'esv-bool3', placeholder: '&{esv.bool3}', expressionType: 'frown' },
    ]);
    expect(esvInputStore.secrets.length).toBe(0);
  });

  it('only adds secrets which are loaded and can be usedInPlaceholders to the store', async () => {
    setupTestStore();
    mockGetAllEsvsCall([
      {
        loaded: false,
        useInPlaceholders: true,
        _id: 'esv-sec1',
      },
      {
        loaded: true,
        useInPlaceholders: true,
        _id: 'esv-sec2',
      },
      {
        loaded: true,
        useInPlaceholders: false,
        _id: 'esv-sec3',
      },
      {
        loaded: false,
        useInPlaceholders: false,
        _id: 'esv-sec4',
      },
    ], []);

    const esvInputStore = useEsvInputStore();
    expect(esvInputStore.variables.length).toBe(0);
    expect(esvInputStore.secrets.length).toBe(0);

    await loadEsvInputData();

    expect(esvInputStore.variables.length).toBe(0);
    expect(esvInputStore.secrets.length).toBe(1);
    expect(esvInputStore.secrets).toStrictEqual([
      { id: 'esv-sec2', placeholder: '&{esv.sec2}' },
    ]);
  });

  it('formats secrets to only include id and placeholder parameters', async () => {
    setupTestStore();
    mockGetAllEsvsCall([
      {
        loaded: true,
        useInPlaceholders: true,
        _id: 'esv-sec2',
        aProp: 'blah',
        anOtherProp: 'aoidnfawiondaw',
      },
    ], []);

    const esvInputStore = useEsvInputStore();
    expect(esvInputStore.variables.length).toBe(0);
    expect(esvInputStore.secrets.length).toBe(0);

    await loadEsvInputData();

    expect(esvInputStore.variables.length).toBe(0);
    expect(esvInputStore.secrets.length).toBe(1);
    expect(esvInputStore.secrets).toStrictEqual([
      { id: 'esv-sec2', placeholder: '&{esv.sec2}' },
    ]);
  });

  it('Updates loading state in the store as it progresses', async () => {
    setupTestStore();
    mockGetAllEsvsCall([], []);

    const esvInputStore = useEsvInputStore();
    expect(esvInputStore.loading).toBe(false);

    const getEsvPromise = loadEsvInputData();

    expect(esvInputStore.loading).toBe(true);

    getEsvPromise.then(() => {
      expect(esvInputStore.loading).toBe(false);
    });
  });

  it('Passes the correct variableTypeToRequest to the API', async () => {
    setupTestStore();
    mockGetAllEsvsCall([], []);

    const esvInputStore = useEsvInputStore();
    expect(esvInputStore.loading).toBe(false);

    await loadEsvInputData('testType');

    expect(esvApi.getAllEsvs).toHaveBeenCalledWith({ expressionType: 'testType', esvType: 'all' });
  });
});
