/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import store from '@/store';

/**
 * Reads a stored access token for a native fetch request from IndexedDB.
 * @param {String} baseURL target URL used as the token-store key
 * @returns {Promise<String>} resolves to the matching token; missing tokens end the session and reject
 */
export function getToken(baseURL) {
  return new Promise((resolve, reject) => {
    let dbReq;
    try {
      dbReq = window.indexedDB.open('appAuth');
    } catch (error) {
      reject(error);
      return;
    }
    dbReq.onerror = (dbError) => {
      reject(dbError);
    };
    dbReq.onsuccess = (dbResponse) => {
      try {
        const db = dbResponse.target.result;
        const dbStoreName = store.state.SharedStore.currentPackage === 'admin' ? 'Primary' : 'endUserUIClient';
        const objectStoreRequest = db.transaction([dbStoreName], 'readonly').objectStore(dbStoreName).get('tokens');

        objectStoreRequest.onerror = (objectStoreError) => {
          reject(objectStoreError);
        };
        objectStoreRequest.onsuccess = (objectStoreResponse) => {
          try {
            const token = objectStoreResponse.target.result?.[baseURL];
            if (token == null) {
              window.logout();
              reject(new Error('Authentication token not found'));
            } else {
              resolve(token);
            }
          } catch (error) {
            reject(error);
          }
        };
      } catch (error) {
        reject(error);
      }
    };
  });
}
