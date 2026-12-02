/**
 * Copyright (c) 2023-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { generateIgaApi } from '@forgerock/platform-shared/src/api/BaseApi';
import encodeQueryString from '@forgerock/platform-shared/src/utils/encodeQueryString';

/**
 * Retieves resource list from IGA backend using provided query parameters
 * @param {String} resource Type of resource to query
 * @param {Object} queryParams query parameters to search for resource list
 * @returns {Promise} IGA resources
 */
export function getResource(resource, queryParams = {}) {
  const baseResources = ['user', 'role', 'application', 'organization'];
  const adjustedResource = baseResources.includes(resource) ? `alpha_${resource}` : resource;

  queryParams.queryString = queryParams.queryString ?? '';
  const encodedQueryParams = encodeQueryString(queryParams, false);
  return generateIgaApi().get(`commons/search/${adjustedResource}${encodedQueryParams}`);
}

/**
 * Retieves config for approval requests including
 * {
 *  "requireRequestJustification": Boolean,
 *  "requireRejectJustification": Boolean,
 *  "requireApproveJustification": Boolean,
 *  "defaultApprover": String,
 *  "allowSelfApproval": Boolean
 * }
 * @returns {Promise} Contains IGA approval request config
 */
export function getIgaAccessRequest() {
  return generateIgaApi().get('commons/config/iga_access_request');
}

/**
 * Fetches the IGA Auto ID configuration
 * @returns {Promise} A promise that resolves to the IGA Auto ID configuration object.
 */
export async function getIgaAutoIdConfig() {
  return generateIgaApi().get('commons/config/iga_autoid_integration');
}

/**
 * Fetches the IGA UI configuration
 * @returns {Promise} A promise that resolves to the IGA UI configuration object.
 */
export async function getIgaUiConfig() {
  return generateIgaApi().get('commons/config/iga_ui_config');
}

/**
 * Fetches the IGA risk score configuration
 * @returns {Promise} A promise that resolves to the IGA risk score configuration object.
 */
export async function getIgaRiskScoreConfig() {
  return generateIgaApi().get('commons/config/iga_risk_score');
}

/**
 * Query users in IGA
 * @param {Object} params - parameters to filter the list
 * @returns {Promise} User results
 */
export function getUsers(params = {}) {
  const queryString = encodeQueryString(params, false);
  return generateIgaApi().get(`/governance/user${queryString}`);
}

/**
 * Get a single IGA user by ID
 * @param {String} userId - The user ID
 * @returns {Promise} User object
 */
export function getUserById(userId = '') {
  const queryString = encodeQueryString({ _queryFilter: `id eq '${userId}'` }, false);
  return generateIgaApi().get(`/governance/user${queryString}`);
}

/**
 * Query grants in IGA
 * @param {Object} params - parameters to filter the list
 * @returns {Promise} Grant results
 */
export function getGrants(params = {}) {
  const queryString = encodeQueryString(params, false);
  return generateIgaApi().get(`/governance/grants${queryString}`);
}

/**
 * get user information by grandType and ID
 * @param {String} userId ID of selected User
 * @param {Object} params - parameters to filter the list
 * @returns {Promise} User information
 */
export function getUserGrants(userId = '', params = {}) {
  const queryString = encodeQueryString(params, false);
  return generateIgaApi().get(`/governance/user/${userId}/grants${queryString}`);
}

/**
 * Get a single user grant by ID, optionally expanding paths for _displayData
 * @param {String} userId ID of the user
 * @param {String} grantId ID of the grant
 * @param {String[]} expandPaths paths to expand (default includes glossary.idx for _displayData)
 * @returns {Promise} Grant with optional _displayData
 */
export function getUserGrantById(userId = '', grantId = '', expandPaths = ['glossary.idx']) {
  const query = expandPaths?.length ? `?expandPaths=${expandPaths.join(',')}` : '';
  return generateIgaApi().get(`/governance/user/${userId}/grants/${grantId}${query}`);
}

/**
 * Get a single grant by ID, optionally expanding paths for _displayData
 * @param {String} grantId ID of the grant
 * @param {String[]} expandPaths paths to expand (default includes glossary.idx for _displayData)
 * @returns {Promise} Grant with optional _displayData
 */
export function getGrantById(grantId = '', expandPaths = ['glossary.idx']) {
  const query = expandPaths?.length ? `?expandPaths=${expandPaths.join(',')}` : '';
  return generateIgaApi().get(`/governance/grants/${grantId}${query}`);
}

/**
 * get schema of the glossary attributes for application, role, entitlement
 * @returns {Promise} Glossary schema for application, role, entitlement
 */
export function getGlossarySchema() {
  return generateIgaApi().get('commons/glossary/schemaConfig');
}

/**
 * It returns the filter schema for the certification.
 * @returns The schema for the filter form.
 */
export function getFilterSchema() {
  return generateIgaApi().post('/governance/certification/get-filter-schema');
}

/**
 * Get List of Glossary attributes based on filter payload and query parameters
 * @param {Object} payload request body payload to include in request
 * @param {Object} params Query parameters to pass to request
 *                 pageNumber - current page to request
 *                 pageSize - results in page
 *                 sortBy - field to sort results by
 *                 sortDir - (asc/desc) direction to sort results by
 * @returns The response is a promise that resolves to the data returned by the API.
 */
export function searchGovernanceResource(payload, params) {
  const queryParams = encodeQueryString(params, false);
  return generateIgaApi().post(`/governance/resource/search${queryParams}`, payload);
}

/**
 * Get a list of governance resources, optionally filtered (e.g. scoped to an
 * application via `_queryFilter=application.id eq '<id>'`).
 *
 * NOTE: in-progress IGA endpoint — not yet in the published API reference;
 * contract mirrors the other governance list endpoints (result + totalCount).
 *
 * @param {String} resource resource type (ignored — the endpoint is resource-type agnostic;
 *                          present for GovResourceList resourceFunction compatibility)
 * @param {Object} queryParams query parameters (`_queryFilter`, `_fields`, paging, etc.)
 * @returns {Promise} IGA resource list
 */
export function getResourceList(resource, queryParams = {}) {
  const encodedQueryParams = encodeQueryString(queryParams);
  return generateIgaApi().get(`governance/resource${encodedQueryParams}`);
}
