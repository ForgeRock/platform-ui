/**
 * Copyright (c) 2025-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { escapeQueryFilterValue } from '../queryFilterUtils';

/**
 * Extracts the source id stored on an account property from an entitlement's
 * composite keys.entitlementId. Connected and disconnected catalog rows both
 * use <applicationId>/<objectType>/<sourceId>; a bare source id is also valid.
 * Connector-specific fields are consulted only when the account schema names
 * one through referencedObjectField (for example, _id or __NAME__ on the
 * entitlement object); otherwise no connector-specific fallback is attempted.
 *
 * @param {Object} resource - An entitlement catalog row or account grant.
 * @param {String} [referencedObjectField] - Schema-declared entitlement property
 *   to use instead of keys.entitlementId.
 * @returns {String|undefined} The final non-empty id segment, if available.
 */
export function getEntitlementAccountValue(resource, referencedObjectField) {
  const entitlementId = referencedObjectField
    ? resource?.entitlement?.[referencedObjectField]
    : resource?.keys?.entitlementId;
  if (typeof entitlementId !== 'string' || !entitlementId) return undefined;
  return entitlementId.split('/').pop() || undefined;
}

/**
 * Extracts the object type from an account resource.
 *
 * Checks item.objectType first, then falls back to parsing the accountId path:
 *   Connected app:    system/<app>/<objectType>/<id>  → index 2
 *   Disconnected app: <app>/<objectType>/<id>         → index 1
 *
 * @param {Object} item - The account item object, may contain objectType.
 * @param {Object} keys - The account keys object containing accountId.
 * @param {boolean} isDisconnected - Whether the application is disconnected.
 * @returns {string|undefined} The object type, or undefined if not determinable.
 */
export function getObjectTypeFromAccountId(item, keys, isDisconnected) {
  if (item?.objectType) return item.objectType;
  const parts = keys?.accountId?.split('/');
  return isDisconnected !== true ? parts?.[2] : parts?.[1];
}

/**
 * Extracts the account object type name — the object type that maps to the
 * managed user resource — from a saved application object. Relies on the
 * mapping-name convention `system{Connector}{ObjectType}_managed{Resource}`
 * (getMappingNames) and on only the account object type having an inbound
 * mapping to user. When the app declares object types, the parsed name is
 * canonicalized against them (casing); when it does not (e.g. catalog items),
 * the raw parsed name is returned.
 * @param {Object} app application object (connectorId, mappingNames, objectTypes?)
 * @returns {String|undefined} the account object type name, e.g. '__ACCOUNT__'
 */
export function getAccountObjectTypeNameFromApp(app) {
  const connectorPrefix = `system${app?.connectorId || ''}`.toLowerCase();
  const parsedNames = (app?.mappingNames || [])
    .map((mappingName) => {
      const n = mappingName.toLowerCase();
      if (!n.startsWith(connectorPrefix) || !n.endsWith('_user')) return undefined;
      const managedIndex = n.lastIndexOf('_managed');
      return managedIndex > connectorPrefix.length
        ? mappingName.slice(connectorPrefix.length, managedIndex)
        : undefined;
    })
    .filter(Boolean);
  if (!parsedNames.length) return undefined;

  const objectType = app.objectTypes?.find(
    (type) => parsedNames.some((name) => name.toLowerCase() === type.name?.toLowerCase()),
  )?.name;
  return objectType ?? parsedNames[0];
}

/**
 * Retrieves the account attribute from the provided item.
 *
 * The function checks for the `accountAttribute` property in the `item.item` object.
 * If not found, it searches within the `application.objectTypes` array for an object
 * whose `name` matches the `objectType` of `item.item`, and retrieves its `accountAttribute`.
 *
 * @param {Object} item - The object containing entitlement and application details.
 * @returns {string|undefined} The account attribute if found, otherwise undefined.
 */
export function getAccountAttribute(item) {
  return item?.item?.accountAttribute
  || item?.application?.objectTypes?.find((x) => (x.name === item.item?.objectType))?.accountAttribute;
}

/**
 * Maps the account attributes of an application that are provisioned through
 * entitlements to the object type that provisions them: each object type that
 * declares an accountAttribute maps grants of that object type onto the named
 * account attribute (e.g. a '__GROUP__' type with accountAttribute 'memberOf'
 * populates the account's memberOf field).
 *
 * @param {Object} app - The application object, as returned by getApplication.
 * @returns {Object} Map of account attribute name → entitlement object type name.
 */
export function getEntitlementAccountAttributes(app) {
  return (app?.objectTypes || [])
    .filter((type) => type.accountAttribute)
    .reduce((map, type) => ({ ...map, [type.accountAttribute]: type.name }), {});
}

/**
 * Extracts the entitlement scope from an object-type schema's flagged
 * properties: a property marked isEntitlement whose reference names an object
 * type (e.g. an 'Entitlements' array referencing 'Entitlement') identifies the
 * catalog object type its values come from, so the field can be searched even
 * when neither the application's accountAttribute mapping nor the account's
 * grants identify it. Connector schemas express the same scope with the
 * non-account-object convention, where nonAccountObject holds the referenced
 * object type name; a boolean nonAccountObject (the platform-admin NAO shape)
 * names no type and cannot scope a search.
 *
 * @param {Object} properties - The schema's properties map, as returned by
 *   getObjectTypeSchema (data.properties).
 * @returns {Object} Map of property name → referenced entitlement object type.
 */
export function getEntitlementAttributesFromSchema(properties) {
  return Object.entries(properties || {})
    .filter(([, property]) => property?.isEntitlement)
    .reduce((map, [name, property]) => {
      const objectType = property.reference?.objectType
        || (typeof property.nonAccountObject === 'string' ? property.nonAccountObject : undefined);
      if (!objectType) return map;
      return { ...map, [name]: objectType };
    }, {});
}

/**
 * Builds the entitlement-catalog scope clauses for an account attribute: the
 * catalog must be filtered to the account's application and — when known — the
 * entitlement object type that provisions the attribute, or searches return
 * rows from every application/object type.
 *
 * @param {string} applicationId - The account's application id.
 * @param {string} [objectType] - The entitlement object type provisioning the attribute,
 *   when the application's accountAttribute mapping identified it.
 * @returns {string[]} queryFilter clauses joined with ' and ' by the caller;
 *   empty when the application id is unknown (no scope can be enforced).
 */
export function getEntitlementScopeClauses(applicationId, objectType) {
  if (!applicationId) return [];
  // ids are server-derived, so escape them like user input: an apostrophe in
  // either value would break (or extend) the single-quoted filter literal
  const clauses = [`application.id eq '${escapeQueryFilterValue(applicationId)}'`];
  if (objectType) clauses.push(`item.objectType eq '${escapeQueryFilterValue(objectType)}'`);
  return clauses;
}

/**
 * Determines the object type for a modifyEntitlement request, used to fetch the correct entitlement schema.
 *
 * Connected applications carry the attribute name on the assignment; it is matched against the
 * application's object types to find the one that owns that attribute.
 *
 * Disconnected applications synthesize assignments without attributes, so the object type is parsed
 * from the entitlement id instead, which is formatted {applicationId}/{objectType}/{sourceId}.
 *
 * @param {Object} request - The hydrated request object.
 * @returns {string} The object type name, or an empty string if it cannot be determined.
 */
export function getModifyEntitlementObjectType(request) {
  if (request?.application?.isDisconnected) {
    const parts = request?.request?.entitlement?.entitlementId?.split('/');
    return parts?.length === 3 ? parts[1] : '';
  }
  const attributeName = request?.assignment?.attributes?.[0]?.name;
  if (attributeName === undefined) return '';
  return request?.application?.objectTypes?.find((type) => type.accountAttribute === attributeName)?.name || '';
}

/**
 * Normalizes an entitlementOwner/roleOwner field into an array of owners, for display or editing.
 *
 * Handles the legacy single-owner object shape, the current multi-owner array shape, and the
 * empty-owner placeholder (e.g. `{}`) some backend responses use for "no owner" - which is
 * otherwise truthy and would render as a blank owner row.
 *
 * @param {Object|Object[]} owners - The raw entitlementOwner/roleOwner field value.
 * @returns {Object[]} Array of owner objects with no empty/nullish entries.
 */
export function normalizeOwners(owners) {
  const isNonEmptyOwner = (owner) => !!owner && typeof owner === 'object' && Object.keys(owner).length > 0;
  if (Array.isArray(owners)) return owners.filter(isNonEmptyOwner);
  if (isNonEmptyOwner(owners)) return [owners];
  return [];
}
