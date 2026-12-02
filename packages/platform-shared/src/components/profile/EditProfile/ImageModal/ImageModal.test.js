/**
 * Copyright (c) 2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { shallowMount } from '@vue/test-utils';
import ImageModal from './index';

/* eslint-disable no-script-url */
// The suite asserts javascript:/vbscript: URIs are rejected by saveProfileImage.

const KEY_PREFIX = 'pages.profile.editProfile.profileImageModal.';

function setup(profileImage = '') {
  return shallowMount(ImageModal, {
    global: {
      mocks: {
        $t: (key) => key,
        $bvModal: { hide: jest.fn() },
      },
    },
    props: {
      profileImage,
    },
  });
}

describe('ImageModal saveProfileImage validation', () => {
  it('emits replace for a safe http(s) URL', () => {
    const wrapper = setup('https://example.com/avatar.png');
    wrapper.vm.saveProfileImage();
    expect(wrapper.emitted('updateProfileImage')[0][0]).toEqual([{
      operation: 'replace',
      field: '/profileImage',
      value: 'https://example.com/avatar.png',
    }]);
    expect(wrapper.vm.$bvModal.hide).toHaveBeenCalledWith('frProfileImageModal');
  });

  it.each([
    'javascript:alert(1)',
    'vbscript:msgbox',
    'data:text/html;base64,PGI+',
    'file:///etc/passwd',
    '//example.com/avatar.png',
  ])('blocks %s with the unsafeUrl error and emits nothing', (src) => {
    const wrapper = setup();
    wrapper.setData({ imageURL: src });
    wrapper.vm.saveProfileImage();
    expect(wrapper.emitted('updateProfileImage')).toBeUndefined();
    expect(wrapper.vm.$bvModal.hide).not.toHaveBeenCalled();
    expect(wrapper.vm.errors).toEqual([`${KEY_PREFIX}unsafeUrl`]);
  });

  it('shows the validUrl error for a malformed http URL', () => {
    const wrapper = setup();
    wrapper.setData({ imageURL: 'htp:/example.com/a.png' });
    wrapper.vm.saveProfileImage();
    expect(wrapper.emitted('updateProfileImage')).toBeUndefined();
    expect(wrapper.vm.errors).toEqual([`${KEY_PREFIX}unsafeUrl`]);
  });

  it('emits remove when the URL is cleared', () => {
    const wrapper = setup('https://example.com/avatar.png');
    wrapper.setData({ imageURL: '' });
    wrapper.vm.saveProfileImage();
    expect(wrapper.emitted('updateProfileImage')[0][0]).toEqual([{
      operation: 'remove',
      field: '/profileImage',
    }]);
  });
});
