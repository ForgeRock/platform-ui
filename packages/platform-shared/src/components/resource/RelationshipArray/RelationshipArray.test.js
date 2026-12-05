/**
 * Copyright (c) 2020-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { mount, flushPromises } from '@vue/test-utils';
import Notifications from '@kyvg/vue3-notification';
import { nextTick } from 'vue';
import FrPagination from '@forgerock/platform-shared/src/components/Pagination';
import NotificationMixin from '@forgerock/platform-shared/src/mixins/NotificationMixin';
import RestMixin from '@forgerock/platform-shared/src/mixins/RestMixin';
import { setupTestPinia } from '../../../utils/testPiniaHelpers';
import RelationshipArray from './index';
import * as SchemaApi from '@/api/SchemaApi';
import i18n from '@/i18n';

const sampleRelationshipsData = [
  {
    _id: '410d063c-50ed-48ee-bcf2-50b1657c3bad',
    _refResourceCollection: 'managed/user',
    userName: 'mitzie.gould',
    givenName: 'Mitzie',
    sn: 'Gould',
    _ref: 'managed/user/0000bce5-ee51-4fef-a9df-e31244d4a56e',
  },
  {
    _id: '21faabb4-ed24-4308-b106-dfa813138f1e',
    _refResourceCollection: 'managed/user',
    userName: 'mitsuko.nicholson',
    givenName: 'Mitsuko',
    sn: 'Nicholson',
    _ref: 'managed/user/000126ed-6262-4db2-b5cd-889945aebbd7',
  },
  {
    _id: 'dd06d9fb-7b2d-4ff4-b62f-b74ca5d83c8b',
    _refResourceCollection: 'managed/user',
    userName: 'yuriko.wilkins',
    givenName: 'Yuriko',
    sn: 'Wilkins',
    _ref: 'managed/user/000383ac-1258-41ee-9f3f-2d6e5a6025e6',
  },
  {
    _id: 'ca539d43-0f80-47bd-93d3-62038ed30a33',
    _refResourceCollection: 'managed/user',
    userName: 'coletta.murray',
    givenName: 'Coletta',
    sn: 'Murray',
    _ref: 'managed/user/000393e8-7cfc-4d6c-813a-a839f388a43a',
  },
];
const sampleUserSchema = {
  title: 'User',
  order: [
    'userName',
    'givenName',
    'sn',
  ],
  properties: {
    userName: {
      title: 'Username',
      description: 'Username',
      viewable: true,
      type: 'string',
      searchable: true,
    },
    sn: {
      title: 'Last Name',
      description: 'Last Name',
      viewable: true,
      type: 'string',
      searchable: true,
    },
    givenName: {
      title: 'First Name',
      description: 'First Name',
      viewable: true,
      type: 'string',
      searchable: true,
    },
  },
  required: [
    'userName',
    'givenName',
    'sn',
  ],
};

describe('RelationshipArray', () => {
  let wrapper;
  let getRelationships;

  async function mountComponent(stubPagination = true) {
    const component = mount(RelationshipArray, {
      global: {
        mocks: {
          $t: (key) => key,
          $router: { push: jest.fn() },
          $store: {
            state: {
              userId: 'foo',
              SharedStore: {
                uiConfig: {
                  configuration: {
                    platformSettings: {
                      managedObjectsSettings: {
                        user: {
                          disableRelationshipSortAndSearch: true,
                          minimumUIFilterLength: 3,
                        },
                        internalrole: {
                          minimumUIFilterLength: 1,
                        },
                      },
                    },
                  },
                },
                managedObjectMinimumUIFilterLength: {
                  user: 3,
                },
              },
            },
            commit: () => {},
          },
        },
        plugins: [Notifications, i18n],
        stubs: stubPagination ? { FrPagination: true } : {},
      },
      props: {
        parentId: 'bjensen',
        parentResource: 'user',
        relationshipArrayProperty: {
          propName: 'reports',
          title: 'Reports',
          items: {
            resourceCollection: [
              {
                path: 'managed/user',
                conditionalAssociation: true,
                notify: true,
                label: 'User',
                query: {
                  queryFilter: 'true',
                  fields: [
                    'userName',
                    'givenName',
                    'sn',
                  ],
                },
              },
            ],
          },
        },
      },
    });
    await flushPromises();
    return component;
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    setupTestPinia();
    getRelationships = jest.fn(() => Promise.resolve({
      data: {
        result: [],
        pagedResultsCookie: true,
      },
    }));
    jest.spyOn(RestMixin.methods, 'getRequestService').mockImplementation(() => ({
      get: getRelationships,
      patch: () => Promise.resolve({ data: { _rev: 'revision' } }),
    }));

    jest.spyOn(SchemaApi, 'getSchema').mockImplementation(() => Promise.resolve({
      data: {
        resourceCollection: 'managed/user',
        _id: 'testId',
        order: [
          'test',
          'userName',
        ],
        title: 'testTitle',
        properties: {
          ...sampleUserSchema.properties,
          test: {
            value: 'test',
            viewable: true,
            type: 'object',
            title: 'testTitle',
            propName: 'testPropName',
            order: [
              'innerTest',
            ],
            properties: {
              innerTest: {},
            },
            isTemporalConstraint: true,
          },
          userName: {
            value: 'userName',
            type: 'string',
            title: 'test2Title',
            propName: 'test2PropName',
            viewable: true,
            isTemporalConstraint: false,
            isConditional: true,
          },
        },
      },
    }));
    wrapper = await mountComponent();
    wrapper.vm.createModalId = 'testId';
    wrapper.vm.removeModalId = 'testId';
  });

  afterEach(() => {
    wrapper.unmount();
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  it('Correctly builds grid url', async () => {
    wrapper.vm.disableSortAndSearch = false;
    expect(wrapper.vm.buildGridUrl(0)).toEqual('user/bjensen/reports?_pageSize=10&_totalPagedResultsPolicy=ESTIMATE&_queryFilter=true&_fields=*');
    wrapper.vm.pagedResultsCookies[1] = 'cookie/2==';
    expect(wrapper.vm.buildGridUrl(1)).toEqual('user/bjensen/reports?_pageSize=10&_totalPagedResultsPolicy=ESTIMATE&_queryFilter=true&_fields=*&_pagedResultsCookie=cookie%2F2%3D%3D');
    wrapper.vm.sortBy = 'userName';
    expect(wrapper.vm.buildGridUrl(0)).toEqual('user/bjensen/reports?_pageSize=10&_totalPagedResultsPolicy=ESTIMATE&_queryFilter=true&_fields=*&_sortKeys=-userName');
    expect(wrapper.vm.buildGridUrl(1)).toEqual('user/bjensen/reports?_pageSize=10&_totalPagedResultsPolicy=ESTIMATE&_queryFilter=true&_fields=*&_pagedResultsCookie=cookie%2F2%3D%3D&_sortKeys=-userName');
    wrapper.vm.sortDesc = true;
    expect(wrapper.vm.buildGridUrl(0)).toEqual('user/bjensen/reports?_pageSize=10&_totalPagedResultsPolicy=ESTIMATE&_queryFilter=true&_fields=*&_sortKeys=userName');

    await wrapper.setProps({
      filter: 'filterValue',
      additionalQueryFilter: 'userName=\'test\'',
      relationshipArrayProperty: {
        items: {
          resourceCollection: [{
            path: 'managed/user',
            query: {
              fields: [],
            },
          }],
        },
      },
    });
    const resourceCollectionSchema = {
      resourceCollection: 'managed/user',
    };
    expect(wrapper.vm.buildGridUrl(0, resourceCollectionSchema)).toEqual('user?_pageSize=10&_totalPagedResultsPolicy=ESTIMATE&_queryFilter=userName=\'test\'&_fields=_ref,_refResourceCollection,_refResourceId,_refProperties,&_sortKeys=userName');

    wrapper.vm.$store.state.SharedStore.uiConfig.configuration.platformSettings.managedObjectsSettings.user.disableRelationshipSortAndSearch = false;
    wrapper.vm.disableSortAndSearch = wrapper.vm.getRelationshipSortAndSearchDisabled('user');
    expect(wrapper.vm.buildGridUrl(0, resourceCollectionSchema)).toEqual('user?_pageSize=10&_totalPagedResultsPolicy=ESTIMATE&_queryFilter=userName=\'test\'&_fields=_ref,_refResourceCollection,_refResourceId,_refProperties,&_sortKeys=userName');
  });

  it('Correctly sets columns', () => {
    const columns = wrapper.vm.getColumns(null, wrapper.vm.relationshipArrayProperty, true);
    expect(columns.length).toEqual(2);
    expect(columns[0].key).toEqual('selected');
    expect(columns[1].key).toEqual('_relationshipDetails');

    wrapper.vm.relationshipArrayProperty.relationshipGrantTemporalConstraintsEnforced = true;
    const temporalColumns = wrapper.vm.getColumns(null, wrapper.vm.relationshipArrayProperty, true);
    expect(temporalColumns.length).toEqual(3);
    expect(temporalColumns[2].key).toEqual('_refProperties.temporalConstraints[0].duration');
    expect(temporalColumns[2].formatter(false)).toEqual(false);
    // this next assertion is really weird looking because of timezone difference between local dev and pipeline server location
    // normally there would be no indexOf it would just be .toEqual('June 10, 2021 12:05 PM to June 10, 2021 7:05 PM')
    expect(temporalColumns[2].formatter('2021-06-10T19:05:00.000Z/2021-06-11T02:05:00.000Z').indexOf('June')).toEqual(0);

    wrapper.vm.relationshipArrayProperty.relationshipGrantTemporalConstraintsEnforced = false;
    const schemaColumns = wrapper.vm.getColumns(sampleUserSchema, wrapper.vm.relationshipArrayProperty, true);
    expect(schemaColumns.length).toEqual(4);
    expect(schemaColumns[1].key).toEqual('userName');
  });

  it('Correctly builds gridData', async () => {
    const gridData = await wrapper.vm.buildGridData(sampleRelationshipsData, wrapper.vm.relationshipArrayProperty, false);
    expect(gridData.length).toEqual(4);
    expect(gridData[0].givenName).toEqual('Mitzie');
    await wrapper.vm.buildGridData(sampleRelationshipsData, wrapper.vm.relationshipArrayProperty, true);
  });

  it('Correctly handles sorting change and clearing', () => {
    wrapper.vm.sortingChanged({ sortBy: 'sn', sortDesc: true });
    expect(wrapper.vm.currentPage).toEqual(1);
    expect(wrapper.vm.sortBy).toEqual('sn');
    expect(wrapper.vm.sortDesc).toEqual(true);

    wrapper.vm.clear();
    expect(wrapper.vm.filter).toEqual('');
    expect(wrapper.vm.sortBy).toEqual(null);
    expect(wrapper.vm.sortDesc).toEqual(false);
  });

  it('Correctly handles search', async () => {
    await wrapper.vm.loadGrid(0);
    wrapper.vm.sortBy = 'userName';
    wrapper.vm.search();
    expect(wrapper.vm.sortBy).toEqual(null);
    wrapper.vm.filter = 'Mitzie';
    wrapper.vm.sortDesc = true;
    wrapper.vm.search();
    expect(wrapper.vm.sortDesc).toEqual(false);

    const loadGridSpy = jest.spyOn(wrapper.vm, 'loadGrid');
    wrapper.vm.filter = 'a';
    wrapper.vm.sortBy = 'userName';
    wrapper.vm.sortDesc = true;
    wrapper.vm.search();
    expect(loadGridSpy).not.toHaveBeenCalled();
    expect(wrapper.vm.sortBy).toEqual('userName');
    expect(wrapper.vm.sortDesc).toEqual(true);
  });

  it('Correctly sets newRelationships', () => {
    wrapper.vm.addNewRelationship(sampleRelationshipsData);
    expect(wrapper.vm.newRelationships).toEqual(sampleRelationshipsData);
  });

  it('Correctly sets selected and allRowsSelected', async () => {
    const relationships = sampleRelationshipsData.map((relationship) => ({
      ...relationship,
      _relationshipDetails: [relationship.userName],
    }));
    wrapper.vm.gridData = relationships;
    await nextTick();

    wrapper.vm.$refs.relationshipArrayGrid.selectAllRows();
    await nextTick();

    expect(wrapper.vm.selected[0]._id).toEqual(relationships[0]._id);
    expect(wrapper.vm.allRowsSelected).toEqual(true);

    wrapper.vm.toggleSelectAll();
    await nextTick();

    expect(wrapper.vm.allRowsSelected).toEqual(false);

    wrapper.vm.toggleSelectAll();
    await nextTick();

    expect(wrapper.vm.allRowsSelected).toEqual(true);
  });

  it('Correctly sets disableSortAndSearch', () => {
    const resourceName = wrapper.vm.relationshipArrayProperty.items.resourceCollection[0].path.split('/')[1];
    wrapper.vm.disableSortAndSearch = wrapper.vm.getRelationshipSortAndSearchDisabled(resourceName);
    expect(wrapper.vm.disableSortAndSearch).toEqual(true);
    wrapper.vm.$store.state.SharedStore.uiConfig.configuration.platformSettings.managedObjectsSettings.user.disableRelationshipSortAndSearch = false;
    wrapper.vm.disableSortAndSearch = wrapper.vm.getRelationshipSortAndSearchDisabled(resourceName);
    expect(wrapper.vm.disableSortAndSearch).toEqual(false);
    wrapper.vm.$store.state.SharedStore.uiConfig.configuration.platformSettings.managedObjectsSettings.internalrole = { disableRelationshipSortAndSearch: true };
    wrapper.vm.disableSortAndSearch = wrapper.vm.getRelationshipSortAndSearchDisabled('internalrole');
    expect(wrapper.vm.disableSortAndSearch).toEqual(true);
  });

  it('Correctly sets minimumUIFilterLength', async () => {
    const resourceName = wrapper.vm.relationshipArrayProperty.items.resourceCollection[0].path.split('/')[1];
    wrapper.vm.queryThreshold = await wrapper.vm.getMinimumUIFilterLength(resourceName);
    expect(wrapper.vm.queryThreshold).toEqual(3);
    wrapper.vm.$store.state.SharedStore.uiConfig.configuration.platformSettings.managedObjectsSettings.user.minimumUIFilterLength = 2;
    wrapper.vm.queryThreshold = await wrapper.vm.getMinimumUIFilterLength(resourceName);
    expect(wrapper.vm.queryThreshold).toEqual(2);
    wrapper.vm.queryThreshold = await wrapper.vm.getMinimumUIFilterLength('internalrole');
    expect(wrapper.vm.queryThreshold).toEqual(1);
    wrapper.vm.$store.state.SharedStore.uiConfig.configuration.platformSettings.managedObjectsSettings.internalrole.minimumUIFilterLength = 2;
    wrapper.vm.queryThreshold = await wrapper.vm.getMinimumUIFilterLength('internalrole');
    expect(wrapper.vm.queryThreshold).toEqual(2);
  });

  it('disables pagination without changing the last page state while loading', async () => {
    let resolveRequest;
    const get = jest.fn(() => new Promise((resolve) => {
      resolveRequest = resolve;
    }));
    jest.spyOn(wrapper.vm, 'getRequestService').mockReturnValue({ get });
    jest.spyOn(wrapper.vm, 'getColumns').mockImplementation();
    jest.spyOn(wrapper.vm, 'buildGridData').mockImplementation((relationships) => relationships);

    const request = wrapper.vm.loadGrid(2);
    await flushPromises();
    await nextTick();

    const pagination = wrapper.findComponent(FrPagination);
    expect(pagination.exists()).toBe(true);
    expect(wrapper.vm.lastPage).toBe(false);
    expect(pagination.props('disabled')).toBe(true);
    expect(pagination.props('lastPage')).toBe(false);

    resolveRequest({ data: { result: [], pagedResultsCookie: null } });
    await request;
    await flushPromises();
    await nextTick();

    expect(wrapper.vm.gridIsLoading).toBe(false);
    expect(pagination.props('lastPage')).toBe(true);
  });

  it('keeps pagination disabled while relationship rows are being hydrated', async () => {
    let resolveRelationshipFields;
    const relationship = {
      _id: 'relationship-id',
      _ref: 'managed/user/user-id',
      _refResourceCollection: 'managed/user',
    };
    const get = jest.fn((url) => {
      if (url.startsWith('managed/user/')) {
        return new Promise((resolve) => {
          resolveRelationshipFields = resolve;
        });
      }
      return Promise.resolve({ data: { result: [relationship], pagedResultsCookie: null } });
    });
    jest.spyOn(wrapper.vm, 'getRequestService').mockReturnValue({ get });
    jest.spyOn(wrapper.vm, 'getColumns').mockImplementation();

    const request = wrapper.vm.loadGrid(1);
    await flushPromises();
    await nextTick();

    const pagination = wrapper.findComponent(FrPagination);
    expect(wrapper.vm.gridIsLoading).toBe(true);
    expect(wrapper.vm.gridData).toEqual([]);
    expect(pagination.props('disabled')).toBe(true);

    resolveRelationshipFields({ data: { userName: 'mitzie.gould' } });
    await request;
    await flushPromises();
    await nextTick();

    expect(wrapper.vm.gridIsLoading).toBe(false);
    expect(wrapper.vm.gridData).toHaveLength(1);
    expect(wrapper.vm.gridData[0].userName).toBe('mitzie.gould');
    expect(pagination.props('disabled')).toBe(false);
  });

  it('advances to the next page through the real pagination control', async () => {
    const paginationWrapper = await mountComponent(false);
    const get = jest.fn()
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: 'cookie/2==' } })
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: null } });
    jest.spyOn(paginationWrapper.vm, 'getRequestService').mockReturnValue({ get });

    await paginationWrapper.vm.loadGrid(1);
    await flushPromises();
    await nextTick();

    const nextButton = paginationWrapper.find('.fr-pagination-next .page-link');
    expect(nextButton.exists()).toBe(true);
    await nextButton.trigger('click');
    await flushPromises();
    await nextTick();

    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[1][0]).toContain('&_pagedResultsCookie=cookie%2F2%3D%3D');
    expect(paginationWrapper.vm.currentPage).toBe(2);
    expect(paginationWrapper.findComponent(FrPagination).props('value')).toBe(2);
    paginationWrapper.unmount();
  });

  it('restores the real pagination control after a page request fails', async () => {
    const paginationWrapper = await mountComponent(false);
    const get = jest.fn().mockRejectedValue(new Error('Page request failed'));
    jest.spyOn(paginationWrapper.vm, 'getRequestService').mockReturnValue({ get });
    const showErrorMessage = jest.spyOn(paginationWrapper.vm, 'showErrorMessage').mockImplementation();

    await paginationWrapper.find('.fr-pagination-next .page-link').trigger('click');
    await flushPromises();
    await nextTick();

    expect(get).toHaveBeenCalledTimes(1);
    expect(paginationWrapper.vm.currentPage).toBe(1);
    expect(paginationWrapper.findComponent(FrPagination).props('value')).toBe(1);
    expect(paginationWrapper.find('.page-item.active .page-link').text()).toBe('1');
    expect(paginationWrapper.find('.fr-pagination-next').classes()).not.toContain('disabled');
    expect(showErrorMessage).toHaveBeenCalledTimes(1);
    paginationWrapper.unmount();
  });

  it('pages relationships with cookies and resets cursors for a new query', async () => {
    const get = jest.fn()
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: 'cookie/2==' } })
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: 'cookie-page-3' } })
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: null } })
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: 'refreshed-cookie-page-3' } })
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: 'new-cookie-page-2' } });
    jest.spyOn(wrapper.vm, 'getRequestService').mockReturnValue({ get });
    jest.spyOn(wrapper.vm, 'getColumns').mockImplementation();
    jest.spyOn(wrapper.vm, 'buildGridData').mockImplementation((relationships) => relationships);

    const loadPage = async (page) => {
      await wrapper.vm.loadGrid(page);
      await flushPromises();
    };

    await loadPage(1);
    await loadPage(2);

    expect(get).toHaveBeenCalledTimes(2);
    expect(wrapper.vm.pagedResultsCookies[2]).toBe('cookie-page-3');

    await loadPage(3);

    expect(get).toHaveBeenCalledTimes(3);
    expect(get.mock.calls[0][0]).not.toContain('_pagedResultsCookie');
    expect(get.mock.calls[1][0]).toContain('&_pagedResultsCookie=cookie%2F2%3D%3D');
    expect(get.mock.calls[2][0]).toContain('&_pagedResultsCookie=cookie-page-3');
    get.mock.calls.forEach(([url]) => {
      expect(url).not.toContain('_pagedResultsOffset');
    });
    expect(wrapper.vm.lastPage).toBe(true);

    await loadPage(2);
    expect(get.mock.calls[3][0]).toContain('&_pagedResultsCookie=cookie%2F2%3D%3D');
    expect(wrapper.vm.pagedResultsCookies[2]).toBe('refreshed-cookie-page-3');

    await loadPage(1);
    expect(get.mock.calls[4][0]).not.toContain('_pagedResultsCookie');
    expect(wrapper.vm.pagedResultsCookies).toEqual(['', 'new-cookie-page-2']);
  });

  it('keeps the current page unchanged when a page request fails', async () => {
    const initialRows = [{ _id: 'initial-row', _relationshipDetails: ['Initial row'] }];
    const get = jest.fn()
      .mockResolvedValueOnce({ data: { result: initialRows, pagedResultsCookie: 'page-two-cookie' } })
      .mockRejectedValueOnce(new Error('Page request failed'));
    jest.spyOn(wrapper.vm, 'getRequestService').mockReturnValue({ get });
    jest.spyOn(wrapper.vm, 'buildGridData').mockImplementation((relationships) => relationships);
    const showErrorMessage = jest.spyOn(wrapper.vm, 'showErrorMessage').mockImplementation();

    await wrapper.vm.loadGrid(1);
    await wrapper.vm.loadGrid(2);
    await flushPromises();

    expect(get).toHaveBeenCalledTimes(2);
    expect(wrapper.vm.currentPage).toBe(1);
    expect(wrapper.vm.gridData).toEqual(initialRows);
    expect(wrapper.vm.lastPage).toBe(false);
    expect(showErrorMessage).toHaveBeenCalledTimes(1);
  });

  it('restores the previous query and cursor history when a first-page query fails', async () => {
    const firstPageRows = [{ _id: 'first-page-row', _relationshipDetails: ['First page row'] }];
    const secondPageRows = [{ _id: 'second-page-row', _relationshipDetails: ['Second page row'] }];
    const get = jest.fn()
      .mockResolvedValueOnce({ data: { result: firstPageRows, pagedResultsCookie: 'page-two-cookie' } })
      .mockResolvedValueOnce({ data: { result: secondPageRows, pagedResultsCookie: 'page-three-cookie' } })
      .mockRejectedValueOnce(new Error('Page request failed'))
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: null } });
    jest.spyOn(wrapper.vm, 'getRequestService').mockReturnValue({ get });
    jest.spyOn(wrapper.vm, 'buildGridData').mockImplementation((relationships) => relationships);
    const showErrorMessage = jest.spyOn(wrapper.vm, 'showErrorMessage').mockImplementation();

    wrapper.vm.activeFilter = 'Mitzie';
    wrapper.vm.sortBy = 'userName';
    wrapper.vm.sortDesc = true;
    await wrapper.vm.loadGrid(1);
    await wrapper.vm.loadGrid(2);

    wrapper.vm.filter = 'Gould';
    wrapper.vm.search();
    await flushPromises();

    expect(wrapper.vm.currentPage).toBe(2);
    expect(wrapper.vm.paginationPage).toBe(2);
    expect(wrapper.vm.gridData).toEqual(secondPageRows);
    expect(wrapper.vm.activeFilter).toBe('Mitzie');
    expect(wrapper.vm.sortBy).toBe('userName');
    expect(wrapper.vm.sortDesc).toBe(true);
    expect(wrapper.vm.pagedResultsCookies).toEqual(['', 'page-two-cookie', 'page-three-cookie']);
    expect(showErrorMessage).toHaveBeenCalledTimes(1);

    await wrapper.vm.loadGrid(3);
    await flushPromises();

    expect(get).toHaveBeenCalledTimes(4);
    expect(get.mock.calls[3][0]).toContain('Mitzie');
    expect(get.mock.calls[3][0]).toContain('&_sortKeys=userName');
    expect(get.mock.calls[3][0]).toContain('&_pagedResultsCookie=page-three-cookie');
    expect(wrapper.vm.currentPage).toBe(3);
  });

  it('uses only submitted filters when paging relationships with cookies', async () => {
    const get = jest.fn()
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: 'unfiltered-page-two' } })
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: 'unfiltered-page-three' } })
      .mockResolvedValueOnce({ data: { result: [], pagedResultsCookie: 'filtered-page-two' } });
    jest.spyOn(wrapper.vm, 'getRequestService').mockReturnValue({ get });
    jest.spyOn(wrapper.vm, 'buildGridData').mockImplementation((relationships) => relationships);

    await wrapper.vm.loadGrid(1);
    await flushPromises();

    wrapper.vm.filterChange('Mitzie');
    expect(wrapper.vm.filter).toBe('Mitzie');
    expect(wrapper.vm.activeFilter).toBe('');
    expect(get).toHaveBeenCalledTimes(1);

    await wrapper.vm.loadGrid(2);
    await flushPromises();

    expect(get.mock.calls[1][0]).toContain('&_queryFilter=true&_pagedResultsCookie=unfiltered-page-two');

    wrapper.vm.search();
    await flushPromises();

    expect(wrapper.vm.activeFilter).toBe('Mitzie');
    expect(wrapper.vm.currentPage).toBe(1);
    expect(get).toHaveBeenCalledTimes(3);
    expect(get.mock.calls[2][0]).toContain('Mitzie');
    expect(get.mock.calls[2][0]).not.toContain('_pagedResultsCookie');
    expect(wrapper.vm.pagedResultsCookies).toEqual(['', 'filtered-page-two']);
  });

  it('enables sorting only when the submitted filter meets the query threshold', async () => {
    wrapper.vm.disableSortAndSearch = false;
    wrapper.vm.columns = wrapper.vm.getColumnSorting([{ key: 'userName', sortable: true }]);

    wrapper.vm.filterChange('Mit');
    await nextTick();
    expect(wrapper.vm.columns[0].sortable).toBe(false);

    wrapper.vm.search();
    await flushPromises();
    await nextTick();

    expect(wrapper.vm.activeFilter).toBe('Mit');
    expect(wrapper.vm.columns[0].sortable).toBe(true);
  });

  it('resets to the first page when the requested page cursor is missing', async () => {
    const get = jest.fn().mockResolvedValue({
      data: { result: [], pagedResultsCookie: 'fresh-page-two-cookie' },
    });
    jest.spyOn(wrapper.vm, 'getRequestService').mockReturnValue({ get });
    jest.spyOn(wrapper.vm, 'getColumns').mockImplementation();
    jest.spyOn(wrapper.vm, 'buildGridData').mockImplementation((relationships) => relationships);
    wrapper.vm.pagedResultsCookies = [''];

    await wrapper.vm.loadGrid(3);
    await flushPromises();

    expect(wrapper.vm.currentPage).toBe(1);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0][0]).not.toContain('_pagedResultsCookie');
    expect(wrapper.vm.pagedResultsCookies).toEqual(['', 'fresh-page-two-cookie']);
  });

  it('ignores stale grid responses after a newer query starts', async () => {
    const requests = [];
    const initialRelationships = [{ _id: 'initial-relationship', _relationshipDetails: ['Initial relationship'] }];
    const filteredRelationships = [{ _id: 'filtered-relationship', _relationshipDetails: ['Filtered relationship'] }];
    const get = jest.fn((url) => new Promise((resolve) => {
      requests.push({ url, resolve });
    }));
    jest.spyOn(wrapper.vm, 'getRequestService').mockReturnValue({ get });
    jest.spyOn(wrapper.vm, 'getColumns').mockImplementation();
    jest.spyOn(wrapper.vm, 'buildGridData').mockImplementation((relationships) => relationships);

    const initialRequest = wrapper.vm.loadGrid(1);
    await flushPromises();
    wrapper.vm.filter = 'Mitzie';
    const filteredRequest = wrapper.vm.loadGrid(1);
    await flushPromises();

    expect(requests).toHaveLength(2);
    requests[1].resolve({ data: { result: filteredRelationships, pagedResultsCookie: 'filtered-cookie' } });
    await filteredRequest;
    await flushPromises();

    expect(wrapper.vm.gridData).toEqual(filteredRelationships);
    expect(wrapper.vm.pagedResultsCookies[1]).toBe('filtered-cookie');
    expect(wrapper.vm.lastPage).toBe(false);
    expect(wrapper.vm.gridIsLoading).toBe(false);

    requests[0].resolve({ data: { result: initialRelationships, pagedResultsCookie: null } });
    await initialRequest;
    await flushPromises();

    expect(wrapper.vm.gridData).toEqual(filteredRelationships);
    expect(wrapper.vm.pagedResultsCookies[1]).toBe('filtered-cookie');
    expect(wrapper.vm.lastPage).toBe(false);
    expect(wrapper.vm.gridIsLoading).toBe(false);
  });

  it('ignores stale row hydration after a newer query completes', async () => {
    const gridRequests = [];
    const rowBuilds = [];
    const initialRelationships = [{ _id: 'initial-relationship', _relationshipDetails: ['Initial relationship'] }];
    const filteredRelationships = [{ _id: 'filtered-relationship', _relationshipDetails: ['Filtered relationship'] }];
    const get = jest.fn(() => new Promise((resolve) => {
      gridRequests.push({ resolve });
    }));
    jest.spyOn(wrapper.vm, 'getRequestService').mockReturnValue({ get });
    jest.spyOn(wrapper.vm, 'getColumns').mockImplementation();
    jest.spyOn(wrapper.vm, 'buildGridData').mockImplementation((relationships) => new Promise((resolve) => {
      rowBuilds.push({ relationships, resolve });
    }));

    const initialRequest = wrapper.vm.loadGrid(1);
    await flushPromises();
    gridRequests[0].resolve({ data: { result: initialRelationships, pagedResultsCookie: 'initial-cookie' } });
    await flushPromises();

    wrapper.vm.filter = 'Mitzie';
    const filteredRequest = wrapper.vm.loadGrid(1);
    await flushPromises();
    gridRequests[1].resolve({ data: { result: filteredRelationships, pagedResultsCookie: 'filtered-cookie' } });
    await flushPromises();

    expect(rowBuilds).toHaveLength(2);
    rowBuilds[1].resolve(filteredRelationships);
    await filteredRequest;
    await flushPromises();

    expect(wrapper.vm.gridData).toEqual(filteredRelationships);
    expect(wrapper.vm.pagedResultsCookies[1]).toBe('filtered-cookie');
    expect(wrapper.vm.lastPage).toBe(false);
    expect(wrapper.vm.gridIsLoading).toBe(false);

    rowBuilds[0].resolve(initialRelationships);
    await initialRequest;
    await flushPromises();

    expect(wrapper.vm.gridData).toEqual(filteredRelationships);
    expect(wrapper.vm.pagedResultsCookies[1]).toBe('filtered-cookie');
    expect(wrapper.vm.lastPage).toBe(false);
    expect(wrapper.vm.gridIsLoading).toBe(false);
  });

  it('loads schema, grid settings, and the initial grid on mount', () => {
    expect(SchemaApi.getSchema).toHaveBeenCalledTimes(1);
    expect(SchemaApi.getSchema).toHaveBeenCalledWith('managed/user');
    expect(wrapper.vm.disableSortAndSearch).toBe(true);
    expect(wrapper.vm.queryThreshold).toBe(3);
    expect(wrapper.vm.resourceCollectionSchema.resourceCollection).toBe('managed/user');
    expect(wrapper.vm.showFilter).toBe(true);
    expect(wrapper.vm.columns.map((column) => column.key)).toEqual([
      'selected',
      'userName',
      'givenName',
      'sn',
    ]);
    expect(getRelationships).toHaveBeenCalledTimes(1);
    expect(getRelationships.mock.calls[0][0]).not.toContain('_pagedResultsCookie');
  });

  it('reports column initialization errors and still loads the grid', async () => {
    const error = new Error('Invalid column schema');
    const showErrorMessage = jest.spyOn(NotificationMixin.methods, 'showErrorMessage').mockImplementation();
    const getColumns = jest.spyOn(RelationshipArray.methods, 'getColumns').mockImplementation(() => {
      throw error;
    });
    getRelationships.mockClear();

    const errorWrapper = await mountComponent();

    expect(showErrorMessage).toHaveBeenCalledWith(error, i18n.global.t('errors.errorRetrievingRelationships'));
    expect(getRelationships).toHaveBeenCalledTimes(1);
    errorWrapper.unmount();
    getColumns.mockRestore();
    showErrorMessage.mockRestore();
  });

  it('reuses the schema and grid settings loaded on mount for subsequent grid loads', async () => {
    const getMinimumUIFilterLength = jest.spyOn(wrapper.vm, 'getMinimumUIFilterLength');
    const getRelationshipSortAndSearchDisabled = jest.spyOn(wrapper.vm, 'getRelationshipSortAndSearchDisabled');
    SchemaApi.getSchema.mockClear();

    await wrapper.vm.loadGrid(1);
    await wrapper.vm.loadGrid(2);
    await wrapper.vm.loadGrid(1);

    expect(SchemaApi.getSchema).not.toHaveBeenCalled();
    expect(getMinimumUIFilterLength).not.toHaveBeenCalled();
    expect(getRelationshipSortAndSearchDisabled).not.toHaveBeenCalled();
  });

  it('loads grid', async () => {
    await wrapper.vm.loadGrid(0);
    expect(wrapper.vm.gridData).toStrictEqual([]);
    expect(wrapper.vm.lastPage).toBe(false);

    jest.spyOn(wrapper.vm, 'getRequestService').mockImplementation(() => (
      {
        get: () => Promise.resolve({
          data: {
            result: [],
            pagedResultsCookie: false,
            totalPagedResults: 15,
          },
        }),
      }
    ));
    await wrapper.vm.loadGrid(0);
    await flushPromises();
    expect(wrapper.vm.lastPage).toBe(true);
  });

  it('opens create modal', async () => {
    wrapper.vm.newRelationships = ['relationship'];
    await flushPromises();
    wrapper.vm.$refs.testId.show = () => {};
    const showTestIdSpy = jest.spyOn(wrapper.vm.$refs.testId, 'show');
    expect(wrapper.vm.newRelationships).toStrictEqual(['relationship']);
    wrapper.vm.openCreateModal();
    expect(showTestIdSpy).toHaveBeenCalled();
    expect(wrapper.vm.newRelationships).toStrictEqual([]);
  });

  it('hides modal', async () => {
    await flushPromises();
    const notificationSpy = jest.spyOn(wrapper.vm, 'displayNotification');
    wrapper.vm.$refs.testId.hide = () => {};
    const hideTestIdSpy = jest.spyOn(wrapper.vm.$refs.testId, 'hide');
    const relationships = sampleRelationshipsData.map((relationship) => ({
      ...relationship,
      _relationshipDetails: [relationship.userName],
    }));
    wrapper.vm.gridData = relationships;
    wrapper.vm.onRowSelected(relationships);
    expect(wrapper.vm.selected[0]).toEqual(relationships[0]);
    await wrapper.vm.removeRelationships();
    expect(notificationSpy).toHaveBeenCalledWith('success', 'Reports successfully removed');

    const error400 = { response: { status: 400 } };
    jest.spyOn(wrapper.vm, 'getRequestService').mockImplementation(() => (
      {
        get: () => Promise.resolve({
          data: {
            pagedResultsCookie: true,
          },
        }),
        patch: () => Promise.reject(error400),
      }
    ));
    await wrapper.vm.removeRelationships();
    expect(hideTestIdSpy).toHaveBeenCalled();
  });

  it('removes relationships', async () => {
    wrapper.vm.$refs.testId.show = () => {};
    const data = 'relationshipToDelete';
    wrapper.vm.onRelationshipDelete(data);
    expect(wrapper.vm.relationshipToDelete).toBe('relationshipToDelete');
  });
});
