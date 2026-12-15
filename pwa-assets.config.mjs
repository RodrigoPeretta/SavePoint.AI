import {
  defineConfig,
  minimal2023Preset,
} from '@vite-pwa/assets-generator/config';

// PWA icons (S20, estrutura-app/TD-02): `npm run pwa:icons` generates the PNGs
// from the simplified logo (F17 S13) into public/, where they are versioned. The padding
// of the maskable and Apple icons is filled with the theme background.
const THEME_BACKGROUND = '#0b0e14';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: {
      ...minimal2023Preset.maskable,
      resizeOptions: { background: THEME_BACKGROUND },
    },
    apple: {
      ...minimal2023Preset.apple,
      resizeOptions: { background: THEME_BACKGROUND },
    },
  },
  images: ['public/icon.svg'],
});
