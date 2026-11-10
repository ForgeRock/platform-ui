/**
 * Copyright (c) 2023-2026 ForgeRock. All rights reserved.
 *
 * This software may be modified and distributed under the terms
 * of the MIT license. See the LICENSE file for details.
 */

import { shallowMount } from '@vue/test-utils';
import store from '@/store';
import ThemeInjector from './index';

const fontProvider = 'https://fonts.bunny.net';
describe('Theme Injector Component', () => {
  afterEach(() => {
    store.state.SharedStore.isAirGapped = false;
  });

  it('Constructs Bunny Fonts font url from object', () => {
    const wrapper = shallowMount(ThemeInjector, {
      props: {
        theme: {
          fontFamily: {
            family: 'Luxurious Script',
            variants: ['regular'],
          },
        },
      },
      data() {
        return {
          fontProvider,
        };
      },
    });

    expect(wrapper.vm.fontUrl).toEqual(`${fontProvider}/css2?family=Luxurious+Script:regular&display=swap`);
  });

  it('Returns Bunny Fonts font url from string', () => {
    const wrapper = shallowMount(ThemeInjector, {
      props: {
        theme: {
          fontFamily: 'Open Sans',
        },
      },
    });
    expect(wrapper.vm.fontUrl).toEqual(`${fontProvider}/css2?family=Open+Sans:ital,wght@0,100..900;1,100..900&display=swap`);
  });

  it('Returns null if font is ignored', () => {
    const wrapper = shallowMount(ThemeInjector, {
      props: {
        theme: {
          fontFamily: 'Helvetica',
        },
      },
    });
    expect(wrapper.vm.fontUrl).toEqual(null);
  });

  it('Returns null when air-gapped, even for a non-ignored font', () => {
    store.state.SharedStore.isAirGapped = true;
    const wrapper = shallowMount(ThemeInjector, {
      props: {
        theme: {
          fontFamily: 'Open Sans',
        },
      },
    });
    expect(wrapper.vm.fontUrl).toEqual(null);
  });

  it('Returns Bunny Fonts font url when not air-gapped', () => {
    store.state.SharedStore.isAirGapped = false;
    const wrapper = shallowMount(ThemeInjector, {
      props: {
        theme: {
          fontFamily: 'Open Sans',
        },
      },
    });
    expect(wrapper.vm.fontUrl).toEqual(`${fontProvider}/css2?family=Open+Sans:ital,wght@0,100..900;1,100..900&display=swap`);
  });

  describe('getContrastColor', () => {
    let wrapper;
    beforeEach(() => {
      wrapper = shallowMount(ThemeInjector);
    });

    it('should return "inherit" for invalid hex colors', () => {
      expect(wrapper.vm.getContrastColor('invalid')).toBe('inherit');
      expect(wrapper.vm.getContrastColor('#1234')).toBe('inherit');
      expect(wrapper.vm.getContrastColor('123456')).toBe('inherit');
    });

    it('should return white for dark colors with sufficient contrast', () => {
      expect(wrapper.vm.getContrastColor('#000000')).toBe('#ffffff');
      expect(wrapper.vm.getContrastColor('#333333')).toBe('#ffffff');
      expect(wrapper.vm.getContrastColor('#505050')).toBe('#ffffff');
    });

    it('should return black for light colors with sufficient contrast', () => {
      expect(wrapper.vm.getContrastColor('#ffffff')).toBe('#000000');
      expect(wrapper.vm.getContrastColor('#eeeeee')).toBe('#000000');
      expect(wrapper.vm.getContrastColor('#cccccc')).toBe('#000000');
    });

    it('should return the best contrast color if neither black nor white meet the target ratio', () => {
      // Example: #808080 (gray) has a contrast ratio of 4.5:1 or greater with black, but less with white
      expect(wrapper.vm.getContrastColor('#808080')).toBe('#000000');
    });

    it('should use the provided light and dark colors', () => {
      expect(wrapper.vm.getContrastColor('#000000', 4.5, '#f0f0f0', '#101010')).toBe('#f0f0f0');
      expect(wrapper.vm.getContrastColor('#ffffff', 4.5, '#f0f0f0', '#101010')).toBe('#101010');
    });

    it('should use the provided target ratio', () => {
      // Example: #808080 (gray) has a contrast ratio of 3:1 with white, which is sufficient for large text
      expect(wrapper.vm.getContrastColor('#808080', 3, '#ffffff', '#000000')).toBe('#ffffff');
    });
  });

  describe('enduser stylesheet', () => {
    it('includes .fr-search-input-holder .input-group:focus-within styled with accountCardInputFocusBorderColor', () => {
      const accountCardInputFocusBorderColor = '#ff0000';
      const wrapper = shallowMount(ThemeInjector, {
        props: {
          isEnduser: true,
          theme: {
            accountCardInputFocusBorderColor,
          },
        },
      });

      const html = wrapper.html();
      expect(html).toContain('.fr-search-input-holder .input-group:focus-within');
      expect(wrapper.vm.accountCardInputFocusBorderColor).toBe(accountCardInputFocusBorderColor);
      expect(html).toContain(accountCardInputFocusBorderColor);
    });

    it('falls back to primaryColor for .fr-search-input-holder focus style when accountCardInputFocusBorderColor is unset', () => {
      const primaryColor = '#0000ff';
      const wrapper = shallowMount(ThemeInjector, {
        props: {
          isEnduser: true,
          theme: { primaryColor },
        },
      });

      expect(wrapper.vm.accountCardInputFocusBorderColor).toBe(primaryColor);
      expect(wrapper.html()).toContain('.fr-search-input-holder .input-group:focus-within');
    });

    it('applies accountCardInputSelectColor as background for multiselect tags', () => {
      const accountCardInputSelectColor = '#abc123';
      const wrapper = shallowMount(ThemeInjector, {
        props: {
          isEnduser: true,
          theme: { accountCardInputSelectColor },
        },
      });
      const html = wrapper.html();
      expect(html).toContain('.multiselect__tag');
      expect(html).toContain(accountCardInputSelectColor);
    });

    it('applies accountCardInputTextColor to text-dark and tag-icon inside multiselect tags', () => {
      const accountCardInputTextColor = '#1a1a2e';
      const wrapper = shallowMount(ThemeInjector, {
        props: {
          isEnduser: true,
          theme: { accountCardInputTextColor },
        },
      });
      const html = wrapper.html().replace(/\s+/g, ' ');
      expect(html).toContain('.multiselect__tag .text-dark');
      expect(html).toContain('.multiselect__tag .multiselect__tag-icon::after');
      expect(html).toContain(accountCardInputTextColor);
    });

    it('defaults multiselect tag text to #23282e when accountCardInputTextColor is unset', () => {
      const wrapper = shallowMount(ThemeInjector, {
        props: { isEnduser: true, theme: {} },
      });
      const html = wrapper.html().replace(/\s+/g, ' ');
      expect(html).toContain('.multiselect__tag .text-dark');
      expect(html).toContain('#23282e');
    });
  });

  describe('pressed button theming', () => {
    it('renders .btn-primary.active rule using brandSelectedColor', () => {
      const brandSelectedColor = '#123456';
      const wrapper = shallowMount(ThemeInjector, {
        props: {
          theme: { brandSelectedColor },
        },
      });
      const html = wrapper.html();
      expect(html).toContain('.btn-primary.active');
      expect(html).toContain(`background-color: ${brandSelectedColor} !important`);
      expect(html).toContain(`border-color: ${brandSelectedColor} !important`);
    });

    it('does not render .btn-primary.active rule when brandSelectedColor is not set', () => {
      const wrapper = shallowMount(ThemeInjector, {
        props: {
          theme: {},
        },
      });
      const html = wrapper.html();
      expect(html).not.toContain('.btn-primary.active');
      // placeholder comment must not sit inside the hover rule's selector list,
      // where it would break the next rule on reparse (serialized-HTML paths)
      expect(html).not.toContain('.btn-primary:hover {\n        background-color:  !important;\n      }\n      \n      <!--v-if-->');
      expect(html).not.toContain('.btn-primary:hover {\n        background-color:  !important;\n      } <!--v-if-->');
    });
  });

  describe('alert notification theming', () => {
    it('renders success alert styles using theme successColor', () => {
      const successColor = '#ff0000';
      const wrapper = shallowMount(ThemeInjector, {
        props: {
          isEnduser: true,
          theme: { successColor },
        },
      });
      const html = wrapper.html();
      expect(html).toContain(`border-left-color: ${successColor}`);
      expect(html).toContain(`color-mix(in srgb, ${successColor} 15%, white)`);
    });

    it('renders danger alert styles using theme dangerColor', () => {
      const dangerColor = '#0000ff';
      const wrapper = shallowMount(ThemeInjector, {
        props: {
          isEnduser: true,
          theme: { dangerColor },
        },
      });
      const html = wrapper.html();
      expect(html).toContain(`border-left-color: ${dangerColor}`);
      expect(html).toContain(`color-mix(in srgb, ${dangerColor} 15%, white)`);
    });

    it('renders warning alert styles using theme warningColor', () => {
      const warningColor = '#ff8800';
      const wrapper = shallowMount(ThemeInjector, {
        props: {
          isEnduser: true,
          theme: { warningColor },
        },
      });
      const html = wrapper.html();
      expect(html).toContain(`border-left-color: ${warningColor}`);
      expect(html).toContain(`color-mix(in srgb, ${warningColor} 15%, white)`);
    });
  });
});
