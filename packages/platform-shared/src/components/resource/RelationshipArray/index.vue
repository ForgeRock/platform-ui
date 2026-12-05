<!-- Copyright (c) 2020-2026 ForgeRock. All rights reserved.

This software may be modified and distributed under the terms
of the MIT license. See the LICENSE file for details. -->
<template>
  <div>
    <div class="px-4 py-3 card-header">
      <BRow>
        <BCol
          md="6"
          v-show="!relationshipArrayProperty.readOnly || isOpenidmAdmin">
          <div class="d-md-inline-block mb-3 mb-md-0">
            <BButton
              variant="primary"
              class="mr-1 text-nowrap flex-shrink-0"
              @click="openCreateModal"
              :id="'add_' + relationshipArrayProperty.key"
              block>
              <FrIcon
                icon-class="mr-2"
                :outlined="false"
                name="add">
                {{ addButtonText }}
              </FrIcon>
            </BButton>
          </div>
          <div class="d-md-inline-block mb-3 ml-md-3 mb-md-0">
            <BButton
              class="text-nowrap flex-shrink-0"
              v-show="selected.length > 0"
              variant="outline-primary"
              @click="$refs[removeModalId].show()"
              :id="'delete_' + relationshipArrayProperty.key"
              block>
              {{ $t('common.remove') }}
            </BButton>
          </div>
        </BCol>
        <BCol
          md="6"
          class="d-md-inline-block">
          <FrSearchInput
            v-if="showFilter && !disableSortAndSearch"
            :value="filter"
            :placeholder="$t('common.search')"
            @clear="clear"
            @search="search"
            @input="filterChange"
            @search-input-focus="setHelpTextFromSearchLength"
            @search-input-blur="removeHelpText"
            class="w-100"
            :class="{'fr-search-focus': hasFocus}">
            <template #append>
              <BInputGroupText>
                <small
                  role="searchbox"
                  class="d-none d-md-block text-muted"
                  :class="{'pr-3': filter.length > 0, 'mr-3': filter.length > 0}">
                  <div :class="{'text-danger': submitBeforeLengthValid, shake: submitBeforeLengthValid}">
                    {{ searchHelpText }}
                  </div>
                </small>
              </BInputGroupText>
            </template>
          </FrSearchInput>
        </BCol>
      </BRow>
    </div>
    <BTable
      class="mb-0"
      v-resizable-table="{ persistKey: `relationship-table-${$store.state.realm}-${parentResource}-${relationshipArrayProperty.propName}` }"
      hover
      ref="relationshipArrayGrid"
      responsive
      selected-variant="transparent"
      show-empty
      :empty-text="$t('common.noRecordsToShow')"
      :fields="columns"
      :items="gridData"
      :per-page="0"
      :no-local-sorting="true"
      :sort-by.sync="sortBy"
      :sort-desc.sync="sortDesc"
      :sort-direction="sortDirection"
      :selectable="!relationshipArrayProperty.readOnly || isOpenidmAdmin"
      @row-clicked="resourceClicked"
      @row-selected="onRowSelected"
      @sort-changed="sortingChanged">
      <template #head(selected)>
        <div
          v-show="gridData.length > 0"
          class="cursor-pointer"
          @click="toggleSelectAll">
          <BFormCheckbox
            class="pl-3"
            disabled
            v-model="allRowsSelected">
            <span class="sr-only">
              {{ $t('common.select') }}
            </span>
          </BFormCheckbox>
        </div>
      </template>
      <template #cell(selected)="data">
        <BFormCheckbox
          class="pl-3"
          :id="'rowSelectCheckbox_' + relationshipArrayProperty.key + data.index"
          @change="onCheckboxClicked(data)"
          v-model="data.rowSelected">
          <span class="sr-only">
            {{ $t('common.selectSelection', { selection: data.item.name ? data.item.name: data.item._relationshipDetails.join(' ') }) }}
          </span>
        </BFormCheckbox>
      </template>
      <template #cell(_relationshipDetails)="data">
        <div
          class="media cursor-pointer"
          @click="resourceClicked(data.item)">
          <div class="media-body">
            <div class="text-bold">
              {{ data.value[0] }}
            </div>
            <div>
              <span
                v-for="(display, index) in data.value"
                :key="`displayField_${display}_${index}`"
                v-show="index !== 0"
                class="pr-1 text-muted">
                {{ display }}
              </span>
            </div>
          </div>
        </div>
      </template>
      <template #cell(assignment)="data">
        <slot
          name="assignment"
          :data="data" />
      </template>
      <template #cell(actions)="data">
        <slot
          name="actions"
          :data="data"
          :on-relationship-delete="onRelationshipDelete" />
      </template>
    </BTable>
    <FrPagination
      v-if="gridData.length && gridData.length === gridPageSize || currentPage > 0"
      :value="paginationPage"
      align="center"
      hide-page-size-selector
      :dataset-size="DatasetSize.CUSTOM"
      :disabled="gridIsLoading"
      :last-page="lastPage"
      @change="loadGrid($event)"
    />

    <BModal
      cancel-variant="link"
      :id="createModalId"
      :ok-disabled="newRelationships.length === 0"
      :ok-title="$t('common.save')"
      :ref="createModalId"
      :title="addRelationshipModalTitle"
      size="lg"
      @ok="saveNewRelationships">
      <FrRelationshipEdit
        :query-filter-extension="additionalQueryFilter"
        :parent-resource="parentResource"
        :relationship-property="relationshipArrayProperty"
        :index="0"
        @setValue="addNewRelationship" />
    </BModal>

    <BModal
      :id="removeModalId"
      :ref="removeModalId"
      :title="$t('pages.access.removeModalTitle')">
      <div>
        {{ removeModalMessage }}
      </div>
      <template #modal-footer>
        <div class="w-100">
          <div class="float-right">
            <BButton
              variant="btn-link text-danger mr-2"
              @click="$refs[removeModalId].hide()">
              {{ $t('common.cancel') }}
            </BButton>
            <FrButtonWithSpinner
              variant="danger"
              :button-text="$t('common.remove')"
              :disabled="dataIsUpdating"
              :show-spinner="dataIsUpdating"
              :spinner-text="$t('common.remove')"
              @click="removeRelationships" />
          </div>
        </div>
      </template>
    </BModal>
  </div>
</template>

<script>
import {
  find,
  has,
  last,
  toArray,
  pick,
  map,
} from 'lodash';
import {
  BRow,
  BCol,
  BButton,
  BInputGroupText,
  BTable,
  BFormCheckbox,
  BModal,
} from 'bootstrap-vue';
import { useUserStore } from '@forgerock/platform-shared/src/stores/user';
import { getSchema } from '@forgerock/platform-shared/src/api/SchemaApi';

import dayjs from 'dayjs';
import { pluralizeSingular } from '@forgerock/platform-shared/src/utils/PluralizeUtils';

import { generateSearchQuery } from '@forgerock/platform-shared/src/utils/queryFilterUtils';
import FrButtonWithSpinner from '@forgerock/platform-shared/src/components/ButtonWithSpinner';
import FrRelationshipEdit from '@forgerock/platform-shared/src/components/resource/RelationshipEdit';
import NotificationMixin from '@forgerock/platform-shared/src/mixins/NotificationMixin';
import ResourceMixin from '@forgerock/platform-shared/src/mixins/ResourceMixin';
import RestMixin from '@forgerock/platform-shared/src/mixins/RestMixin';
import TranslationMixin from '@forgerock/platform-shared/src/mixins/TranslationMixin';

import FrIcon from '@forgerock/platform-shared/src/components/Icon';
import FrPagination from '@forgerock/platform-shared/src/components/Pagination';
import { DatasetSize } from '@forgerock/platform-shared/src/components/Pagination/types';
import FrSearchInput from '@forgerock/platform-shared/src/components/SearchInput';
import i18n from '@/i18n';

export default {
  name: 'RelationshipArray',
  components: {
    BRow,
    BCol,
    BButton,
    BInputGroupText,
    BTable,
    BFormCheckbox,
    BModal,
    FrButtonWithSpinner,
    FrIcon,
    FrPagination,
    FrRelationshipEdit,
    FrSearchInput,
  },
  mixins: [
    NotificationMixin,
    RestMixin,
    ResourceMixin,
    TranslationMixin,
  ],
  props: {
    additionalQueryFilter: {
      type: String,
      default: '',
    },
    parentId: {
      type: String,
      required: true,
    },
    parentResource: {
      type: String,
      required: true,
    },
    parentResourceOverride: {
      type: String,
      default: '',
    },
    revision: {
      type: String,
      default: '',
    },
    relationshipArrayProperty: {
      type: Object,
      required: true,
    },
  },
  data() {
    const userStore = useUserStore();
    return {
      addButtonText: i18n.global.t('common.addObject', { object: this.getTranslation(this.relationshipArrayProperty.title) }),
      gridPageSize: 10,
      allRowsSelected: false,
      dataIsUpdating: false,
      gridData: [],
      gridIsLoading: false,
      gridRequestId: 0,
      columns: [],
      currentPage: 1,
      paginationPage: 1,
      sortBy: null,
      sortDesc: false,
      filter: '',
      activeFilter: '',
      lastSuccessfulGridQuery: {
        activeFilter: '',
        sortBy: null,
        sortDesc: false,
      },
      lastPage: false,
      pagedResultsCookies: [''],
      sortDirection: 'asc',
      createModalId: `create_${this.relationshipArrayProperty.propName}_modal`,
      addRelationshipModalTitle: i18n.global.t('common.addObject', { object: this.relationshipArrayProperty.title }),
      removeModalId: `delete_${this.relationshipArrayProperty.propName}_modal`,
      removeModalMessage: i18n.global.t('pages.access.removeConfirm', { type: this.relationshipArrayProperty.title }),
      newRelationships: [],
      relationshipToDelete: {},
      selected: [],
      isOpenidmAdmin: userStore.adminUser,
      showFilter: false,
      disableSortAndSearch: false,
      queryThreshold: null,
      resourceCollectionSchema: null,
      requiredProps: [
        '_ref',
        '_refResourceCollection',
        '_refResourceId',
        '_refProperties',
      ],
      DatasetSize,
    };
  },
  async mounted() {
    try {
      if (has(this.relationshipArrayProperty, 'items.resourceCollection') && this.relationshipArrayProperty.items.resourceCollection.length === 1) {
        const resourceCollection = this.relationshipArrayProperty.items.resourceCollection[0];
        const resourceType = resourceCollection.path.split('/')[0];
        let resourceName = resourceCollection.path.split('/')[1];
        // special case for internal/role
        if (resourceName === 'role' && resourceType === 'internal') {
          resourceName = 'internalrole';
        }

        this.disableSortAndSearch = this.getRelationshipSortAndSearchDisabled(resourceName);
        this.queryThreshold = await this.getMinimumUIFilterLength(resourceName);
        const response = await getSchema(resourceCollection.path);
        this.resourceCollectionSchema = response.data;
        this.showFilter = true;
      }
    } catch (error) {
      this.showErrorMessage(error, i18n.global.t('errors.errorRetrievingRelationships'));
    }

    try {
      const initialColumns = this.getColumns(
        this.resourceCollectionSchema,
        this.relationshipArrayProperty,
        !this.relationshipArrayProperty.readOnly || this.isOpenidmAdmin,
      );
      this.columns = this.getColumnSorting(initialColumns);
    } catch (error) {
      this.showErrorMessage(error, i18n.global.t('errors.errorRetrievingRelationships'));
    }
    this.loadGrid(1);
  },
  watch: {
    activeFilter() {
      this.columns = this.getColumnSorting(this.columns);
    },
  },
  methods: {
    /**
     * Builds table columns from the relationship schema and property configuration.
     * @param {Object|null} resourceCollectionSchema schema for the related resource collection
     * @param {Object} relationshipArrayProperty relationship array property configuration
     * @param {Boolean} showSelectColumn whether to include the row selection column
     * @returns {Array<Object>} table column definitions
     */
    getColumns(resourceCollectionSchema, relationshipArrayProperty, showSelectColumn) {
      const columns = [];
      if (showSelectColumn) {
        columns.push({
          key: 'selected',
          label: '',
          sortable: false,
          class: 'checkbox-column fr-no-resize sticky-left',
        });
      }

      if (resourceCollectionSchema) {
        relationshipArrayProperty.items.resourceCollection[0].query.fields.forEach((fieldName) => {
          columns.push({
            key: fieldName,
            label: this.getTranslation(resourceCollectionSchema.properties[fieldName].title || pluralizeSingular(fieldName)),
            sortable: true,
            sortDirection: 'desc',
          });
        });
      } else {
        columns.push({
          key: '_relationshipDetails',
          label: pluralizeSingular(relationshipArrayProperty.title),
        });
      }

      if (relationshipArrayProperty.relationshipGrantTemporalConstraintsEnforced) {
        columns.push({
          key: '_refProperties.temporalConstraints[0].duration',
          label: i18n.global.t('pages.access.timeConstraint'),
          formatter: (value) => {
            if (value) {
              const dates = map(value.split('/'), (date) => {
                const retVal = dayjs(date).format('MMMM D, YYYY h:mm A');
                return retVal;
              });
              return `${dates[0]} to ${dates[1]}`;
            }
            return value;
          },
        });
      }
      return columns;
    },
    /**
     * Applies the current relationship sorting rules to table columns.
     * @param {Array<Object>} columns table column definitions
     * @returns {Array<Object>} columns with sorting rules applied
     */
    getColumnSorting(columns) {
      // disallow sorting if there is a queryThreshold and the filter doesn't have at least the same number of chars as queryThreshold
      const sortable = (!this.disableSortAndSearch && !this.queryThreshold) || (this.activeFilter.length >= this.queryThreshold);
      return columns.map((col) => ({
        ...col,
        sortable: col.key === 'selected' ? col.sortable : sortable,
      }));
    },
    /**
     * Returns whether managed-object configuration disables relationship sorting and searching for non-admin users.
     * @param {String} resourceName managed object name used to look up the setting
     * @returns {Boolean} true when the configured restriction applies
     */
    getRelationshipSortAndSearchDisabled(resourceName) {
      const { uiConfig } = this.$store.state.SharedStore;
      const configDisableRelationshipSortAndSearch = has(uiConfig, `configuration.platformSettings.managedObjectsSettings.${resourceName}.disableRelationshipSortAndSearch`) ? uiConfig.configuration.platformSettings.managedObjectsSettings[resourceName].disableRelationshipSortAndSearch : false;
      return !this.isOpenidmAdmin && configDisableRelationshipSortAndSearch;
    },
    /**
     * Updates the draft search filter and minimum-length help text without querying the grid.
     * @param {String} filter current search text
     */
    filterChange(filter) {
      this.filter = filter;
      this.setHelpTextFromSearchLength();
    },
    /**
     * Loads a relationship page using its cached cursor, ignoring stale responses and restoring the last successful query on failure.
     * @param {Number} page one-based page to load; falls back to page one when its cursor is missing
     * @returns {Promise<void>}
     */
    async loadGrid(page) {
      const targetPage = page > 1 && !this.pagedResultsCookies[page - 1] ? 1 : page;
      const requestedGridQuery = {
        activeFilter: this.activeFilter,
        sortBy: this.sortBy,
        sortDesc: this.sortDesc,
      };
      this.gridRequestId += 1;
      const requestId = this.gridRequestId;
      this.paginationPage = targetPage;
      this.gridIsLoading = true;

      try {
        const gridUrl = this.buildGridUrl(targetPage - 1, this.resourceCollectionSchema);
        const resourceData = await this.getRequestService().get(gridUrl);
        const rows = await this.buildGridData(resourceData.data.result, this.relationshipArrayProperty, this.disableSortAndSearch);
        if (requestId !== this.gridRequestId) return;

        if (targetPage === 1) {
          this.pagedResultsCookies = [''];
        }
        this.lastSuccessfulGridQuery = requestedGridQuery;
        this.currentPage = targetPage;
        this.lastPage = !resourceData.data.pagedResultsCookie;
        this.pagedResultsCookies[targetPage] = resourceData.data.pagedResultsCookie || null;
        this.gridData = rows;
        this.$emit('resource-data', resourceData.data.result);
      } catch (error) {
        if (requestId === this.gridRequestId) {
          if (targetPage === 1) {
            this.activeFilter = this.lastSuccessfulGridQuery.activeFilter;
            this.sortBy = this.lastSuccessfulGridQuery.sortBy;
            this.sortDesc = this.lastSuccessfulGridQuery.sortDesc;
          }
          this.paginationPage = this.currentPage;
          this.showErrorMessage(error, i18n.global.t('errors.errorRetrievingRelationships'));
        }
      } finally {
        if (requestId === this.gridRequestId) {
          this.gridIsLoading = false;
        }
      }
    },

    /**
     * Builds display-ready relationship rows, fetching related resource fields when sorting and searching are disabled.
     * @param {Array<Object>} relationships relationship records returned by the grid query
     * @param {Object} schema relationship array property containing resource collection query configuration
     * @param {Boolean} disableSortAndSearch whether related resource fields must be fetched separately
     * @returns {Promise<Array<Object>>} rows populated with relationship display details
     */
    async buildGridData(relationships, schema, disableSortAndSearch) {
      if (disableSortAndSearch) {
        const promises = [];
        // When we disable sort and search the list of relationships does not include the related object's data.
        // In this case to retrieve the data needed to fill in grid columns we need to loop over each relationship
        // record and do a get on the _ref ('managed/user/USER_GUUID').
        relationships.forEach((relationship, index) => {
          const resourceCollectionSchema = find(schema.items.resourceCollection, { path: relationship._refResourceCollection });
          promises.push(
            this.getRelationshipFieldsData(relationship, resourceCollectionSchema.query.fields).then((fieldsData) => {
              // once we get fields data merge it with the existing relationship data
              relationships[index] = { ...relationship, ...fieldsData };
            }),
          );
        });

        await Promise.all(promises);
      }

      return relationships.map((relationship) => {
        const resourceCollectionSchema = find(schema.items.resourceCollection, { path: relationship._refResourceCollection });
        // special display logic for internal user
        if (resourceCollectionSchema && has(resourceCollectionSchema, 'path') && resourceCollectionSchema.path === 'internal/user') {
          // _ref looks "internal/user/openidm-admin"
          // here we are grabbing the last part of the path to display "userName" which is also the internal user's "_id"
          relationship._relationshipDetails = [last(relationship._ref.split('/'))];
        } else if (resourceCollectionSchema) {
          relationship._relationshipDetails = toArray(pick(relationship, resourceCollectionSchema.query.fields));
        } else {
          // if no schema information for resourceCollection just show the object's _id
          relationship._relationshipDetails = [relationship._id];
        }

        return relationship;
      });
    },
    getRelationshipFieldsData(relationship, fields) {
      return this.getRequestService().get(`${relationship._ref}?_fields=${fields}`).then((response) => pick(response.data, fields));
    },
    buildGridUrl(page, resourceCollectionSchema, disableSortAndSearch = this.disableSortAndSearch) {
      const currentResourceCollection = find(this.relationshipArrayProperty.items.resourceCollection, { path: resourceCollectionSchema ? resourceCollectionSchema.resourceCollection : null });
      const resourcePath = this.additionalQueryFilter
        ? this.parentResource
        : `${this.parentResource}/${this.parentId}/${this.relationshipArrayProperty.propName}`;
      const filter = this.activeFilter
        ? generateSearchQuery(this.activeFilter, currentResourceCollection.query.fields, resourceCollectionSchema.properties)
        : '';
      let resourceUrl = `${resourcePath}?_pageSize=${this.gridPageSize}&_totalPagedResultsPolicy=ESTIMATE`;

      if (filter && this.additionalQueryFilter) {
        resourceUrl = `${resourceUrl}&_queryFilter=${this.additionalQueryFilter} and (${filter})`;
      } else if (filter && !this.additionalQueryFilter) {
        resourceUrl = `${resourceUrl}&_queryFilter=${filter}`;
      } else if (!filter && this.additionalQueryFilter) {
        resourceUrl = `${resourceUrl}&_queryFilter=${this.additionalQueryFilter}`;
      } else {
        resourceUrl = `${resourceUrl}&_queryFilter=true`;
      }

      // Add required fields, query fields, and prop-passed fields to grid query
      if (!disableSortAndSearch) {
        if (currentResourceCollection) {
          const requiredProps = this.requiredProps.join(',');
          const resourceCollectionFields = currentResourceCollection.query.fields.join(',');
          resourceUrl = `${resourceUrl}&_fields=${requiredProps},${resourceCollectionFields}`;
        } else {
          resourceUrl = `${resourceUrl}&_fields=*`;
        }
      }

      if (this.pagedResultsCookies[page]) {
        resourceUrl = `${resourceUrl}&_pagedResultsCookie=${encodeURIComponent(this.pagedResultsCookies[page])}`;
      }

      if (this.sortBy) {
        const sortPrefix = this.sortDesc ? '' : '-';
        resourceUrl = `${resourceUrl}&_sortKeys=${sortPrefix}${this.sortBy}`;
      }

      return resourceUrl;
    },
    resourceClicked(item, index, event) {
      const noEvent = !event;
      const noClassList = event ? !event.target.classList.value : false;
      const noCheckboxClass = event
        ? event.target.classList.value.indexOf('checkbox') === -1
        : false;

      if (noEvent || noClassList || noCheckboxClass) {
        this.$router.push({
          name: 'EditResource',
          params: {
            resourceType: item._refResourceCollection.split('/')[0],
            resourceName: item._refResourceCollection.split('/')[1],
            resourceId: item._refResourceId,
          },
        });
      }
    },
    openCreateModal() {
      this.$refs[this.createModalId].show();
      this.newRelationships = [];
    },
    addNewRelationship(data) {
      if (data) {
        this.newRelationships = data;
      }
    },
    onCheckboxClicked(row) {
      if (row.rowSelected) {
        this.$refs.relationshipArrayGrid.selectRow(row.index);
      } else {
        this.$refs.relationshipArrayGrid.unselectRow(row.index);
      }
    },
    onRowSelected(items) {
      this.selected = items;
      this.allRowsSelected = items.length === Math.min(this.gridData.length, this.gridPageSize);
    },
    onRelationshipDelete(data) {
      this.relationshipToDelete = data;
      this.$refs[this.removeModalId].show();
    },
    toggleSelectAll() {
      const grid = this.$refs.relationshipArrayGrid;

      if (!this.allRowsSelected) {
        grid.selectAllRows();
      } else {
        grid.clearSelected();
      }
    },
    saveNewRelationships() {
      this.updateRelationship('add', this.newRelationships);
    },
    removeRelationships() {
      const relationshipsToRemove = [];

      this.dataIsUpdating = true;
      // If ellipses menu => delete option was selected on row,
      // push that row data up to the relationshipsToRemove array only,
      // otherwise push all selected rows.
      if (Object.keys(this.relationshipToDelete).length) {
        relationshipsToRemove.push(pick(this.relationshipToDelete, this.requiredProps));
      } else {
        this.selected.forEach((relationship) => {
          if (relationship) {
            relationshipsToRemove.push(pick(relationship, this.requiredProps));
          }
        });
      }

      this.updateRelationship('remove', relationshipsToRemove);
    },
    /**
     * Adds or removes relationships from array
     * @param {String} operation operation type
     * @param {Array} items resource
     * @fires patch#revision-update emits new _rev ID
     */
    updateRelationship(operation, items) {
      const resourcePath = this.parentResourceOverride || this.parentResource;
      const fieldProp = this.relationshipArrayProperty.propName;
      const patchArray = map(items, (item) => {
        if (operation === 'remove') {
          return {
            operation: 'remove',
            field: `/${fieldProp}`,
            value: item,
          };
        }
        return {
          operation: 'add',
          field: `/${fieldProp}/-`,
          value: item,
        };
      });
      const loadAndCloseModal = () => {
        const modal = operation === 'remove' ? this.removeModalId : this.createModalId;
        this.loadGrid(1);
        this.relationshipToDelete = {};
        if (this.$refs[modal]) {
          this.$refs[modal].hide();
        }
      };

      this.getRequestService({
        headers: {
          'if-match': this.revision,
        },
      })
        .patch(`${resourcePath}/${this.parentId}`, patchArray).then((response) => {
          const translation = operation === 'remove' ? 'pages.access.successRemoved' : 'pages.access.successAdded';
          loadAndCloseModal();
          this.displayNotification('success', i18n.global.t(translation, { resource: this.relationshipArrayProperty.title }));
          // _rev property needs updating in the parent component
          // in order for the headers if-match property to work
          // correctly on any subsequent call.
          this.$emit('revision-update', response.data._rev);
          if (operation === 'remove') this.$emit('relationship-removed');
        })
        .catch((error) => {
          loadAndCloseModal();
          this.showErrorMessage(error, i18n.global.t('errors.errorRetrievingRelationships'));
        })
        .finally(() => {
          this.dataIsUpdating = false;
        });
    },
    /**
     * Repulls data based on new sort, and returns table to first page
     *
     * @param {object} sort - Required object containing sort metadata
     */
    sortingChanged(sort) {
      this.sortBy = sort.sortBy;
      this.sortDesc = sort.sortDesc;

      this.loadGrid(1);
    },
    /**
     * Reloads data after search box filter text is cleared
     */
    clear() {
      this.filter = '';
      this.activeFilter = '';
      this.sortBy = null;
      this.sortDesc = false;

      this.loadGrid(1);
    },
    /**
     * Repulls data based on input search box text
     */
    search() {
      if (this.filter === '') {
        this.submitBeforeLengthValid = false;
        this.clear();
        return;
      }
      // only send search request if no queryThreshold is defined or the filter is empty or the filter has at least the same number of chars as queryThreshold
      if (!this.queryThreshold || !this.filter.length || this.filter.length >= this.queryThreshold) {
        this.submitBeforeLengthValid = false;
        this.sortBy = null;
        this.sortDesc = false;
        this.activeFilter = this.filter;
        this.loadGrid(1);
      } else if (this.queryThreshold) {
        this.submitBeforeLengthValid = true;
      }
    },
  },
};
</script>

<style lang="scss" scoped>
    :deep {
      .cursor-pointer {
        cursor: pointer;
      }

      .modal-body {
        overflow: visible;
      }

      .fr-icon-input-right {
        margin-top: 5px;
      }

      .input-group-text {
        border: none;
      }

      .fr-search-focus {
        height: 50px;
      }

      .shake {
        animation: shake 0.82s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
        transform: translate3d(0, 0, 0);
        backface-visibility: hidden;
        perspective: 1000px;
      }

      @keyframes shake {
        10%,
        90% {
          transform: translate3d(-1px, 0, 0);
        }

        20%,
        80% {
          transform: translate3d(2px, 0, 0);
        }

        30%,
        50%,
        70% {
          transform: translate3d(-4px, 0, 0);
        }

        40%,
        60% {
          transform: translate3d(4px, 0, 0);
        }
      }
    }
</style>
