import { definePreset } from '@primeng/themes';
import Aura from '@primeng/themes/aura';

import { CORES_MARCA } from './theme/colors';

/** Tema do PrimeNG derivado do "Aura", com a cor primária da marca. */
export const PrimeNgPreset = definePreset(Aura, {
  semantic: {
    primary: { ...CORES_MARCA },
    colorScheme: {
      light: {
        primary: {
          color: '{primary.600}',
          hoverColor: '{primary.700}',
          activeColor: '{primary.800}',
        },
        formField: {
          borderColor: '{slate.500}',
          hoverBorderColor: '{slate.600}',
        },
      },
    },
  },
});

export const PRIMENG_THEME_OPTIONS = {
  darkModeSelector: '.app-dark',
  cssLayer: {
    name: 'primeng',
    order: 'tailwind-base, primeng, tailwind-utilities',
  },
};
