/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { useEsvInputStore } from '../stores/esvInput';
import { formatIdAsPlaceholder } from '../utils/esvUtils';
import { getAllEsvs } from '../api/EsvApi';

/**
 * Load ESV secrets and variables and save them to the store, along with a reactive loading state.
 * @param {string} variableTypeToRequest the type of ESV variable to request
 * @param {string} esvType='all' The type of ESV to load ('variables', 'secrets', or 'all').
 */
export async function loadEsvInputData(variableTypeToRequest, esvType = 'all') {
  const esvInputStore = useEsvInputStore();

  esvInputStore.loading = true;
  esvInputStore.variables = [];
  esvInputStore.secrets = [];

  try {
    const { variables, secrets } = await getAllEsvs({ expressionType: variableTypeToRequest, esvType });

    esvInputStore.variables = variables
      .filter((variable) => variable.loaded === true)
      .map((variable) => ({
        id: variable._id,
        placeholder: formatIdAsPlaceholder(variable._id),
        expressionType: variable.expressionType,
      }));

    esvInputStore.secrets = secrets
      .filter((secret) => secret.loaded === true && secret.useInPlaceholders === true)
      .map((secret) => ({
        id: secret._id,
        placeholder: formatIdAsPlaceholder(secret._id),
      }));
  } catch {
    // Error retrieving API data, do nothing
  } finally {
    esvInputStore.loading = false;
  }
}
