/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import store from '@/store';
import { getToken } from './appAuthToken';

const originalIndexedDB = window.indexedDB;
const originalPackage = store.state.SharedStore.currentPackage;
const originalLogout = window.logout;
const baseURL = 'https://tenant.example.com/gateway';

function setupDatabase() {
  const dbReq = {};
  const objectStoreRequest = {};
  const objectStore = jest.fn(() => ({ get: jest.fn(() => objectStoreRequest) }));
  const db = {
    transaction: jest.fn(() => ({ objectStore })),
  };
  window.indexedDB = { open: jest.fn(() => dbReq) };
  return { db, dbReq, objectStoreRequest };
}

describe('appAuthToken.getToken', () => {
  beforeEach(() => {
    store.state.SharedStore.currentPackage = 'admin';
    window.logout = jest.fn();
  });

  afterAll(() => {
    store.state.SharedStore.currentPackage = originalPackage;
    window.indexedDB = originalIndexedDB;
    window.logout = originalLogout;
  });

  it('reads the admin token from the Primary object store for the requested base URL', async () => {
    const { db, dbReq, objectStoreRequest } = setupDatabase();
    const pendingToken = getToken(baseURL);

    dbReq.onsuccess({ target: { result: db } });
    objectStoreRequest.onsuccess({ target: { result: { [baseURL]: 'admin-token' } } });

    await expect(pendingToken).resolves.toBe('admin-token');
    expect(window.indexedDB.open).toHaveBeenCalledWith('appAuth');
    expect(db.transaction).toHaveBeenCalledWith(['Primary'], 'readonly');
    expect(window.logout).not.toHaveBeenCalled();
  });

  it('uses the endUserUIClient object store outside the admin package', async () => {
    store.state.SharedStore.currentPackage = 'enduser';
    const { db, dbReq, objectStoreRequest } = setupDatabase();
    const pendingToken = getToken(baseURL);

    dbReq.onsuccess({ target: { result: db } });
    objectStoreRequest.onsuccess({ target: { result: { [baseURL]: 'enduser-token' } } });

    await expect(pendingToken).resolves.toBe('enduser-token');
    expect(db.transaction).toHaveBeenCalledWith(['endUserUIClient'], 'readonly');
    expect(window.logout).not.toHaveBeenCalled();
  });

  it('rejects when opening appAuth fails', async () => {
    const { dbReq } = setupDatabase();
    const error = new Error('IndexedDB unavailable');
    const pendingToken = getToken(baseURL);

    dbReq.onerror(error);

    await expect(pendingToken).rejects.toBe(error);
  });

  it('ends the session and settles when the tokens record is absent', async () => {
    const { db, dbReq, objectStoreRequest } = setupDatabase();
    const pendingToken = getToken(baseURL);

    dbReq.onsuccess({ target: { result: db } });
    objectStoreRequest.onsuccess({ target: { result: undefined } });

    await expect(pendingToken).rejects.toThrow('Authentication token not found');
    expect(window.logout).toHaveBeenCalledTimes(1);
  });

  it('ends the session and settles when the requested base URL has no token', async () => {
    const { db, dbReq, objectStoreRequest } = setupDatabase();
    const pendingToken = getToken(baseURL);

    dbReq.onsuccess({ target: { result: db } });
    objectStoreRequest.onsuccess({ target: { result: {} } });

    await expect(pendingToken).rejects.toThrow('Authentication token not found');
    expect(window.logout).toHaveBeenCalledTimes(1);
  });

  it('rejects when reading the tokens record fails', async () => {
    const { db, dbReq, objectStoreRequest } = setupDatabase();
    const error = new Error('token read failed');
    const pendingToken = getToken(baseURL);

    dbReq.onsuccess({ target: { result: db } });
    objectStoreRequest.onerror(error);

    await expect(pendingToken).rejects.toBe(error);
    expect(window.logout).not.toHaveBeenCalled();
  });

  it('rejects synchronous object-store setup errors', async () => {
    const { db, dbReq } = setupDatabase();
    const error = new Error('object store unavailable');
    db.transaction.mockImplementation(() => { throw error; });
    const pendingToken = getToken(baseURL);

    dbReq.onsuccess({ target: { result: db } });

    await expect(pendingToken).rejects.toBe(error);
  });

  it('returns a rejected promise when indexedDB.open throws synchronously', async () => {
    setupDatabase();
    const error = new Error('IndexedDB blocked');
    window.indexedDB.open.mockImplementation(() => { throw error; });

    const pendingToken = getToken(baseURL);

    await expect(pendingToken).rejects.toBe(error);
  });
});
