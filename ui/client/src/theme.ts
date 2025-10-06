import { extendTheme } from '@mui/joy/styles';

const theme = extendTheme({
  colorSchemes: {
    light: {
      palette: {
        purple: {
          50: '#faf5ff',
          100: '#f3e8ff',
          200: '#e9d5ff',
          300: '#d8b4fe',
          400: '#c084fc',
          500: '#a855f7',
          600: '#9333ea',
          700: '#7c3aed',
          800: '#6b21a8',
          900: '#581c87',
          plainColor: 'var(--joy-palette-purple-700)',
          plainHoverBg: 'var(--joy-palette-purple-100)',
          plainActiveBg: 'var(--joy-palette-purple-200)',
          plainDisabledColor: 'var(--joy-palette-purple-300)',
          
          outlinedColor: 'var(--joy-palette-purple-700)',
          outlinedBorder: 'var(--joy-palette-purple-300)',
          outlinedHoverBg: 'var(--joy-palette-purple-100)',
          outlinedActiveBg: 'var(--joy-palette-purple-200)',
          outlinedDisabledColor: 'var(--joy-palette-purple-300)',
          outlinedDisabledBorder: 'var(--joy-palette-purple-200)',
          
          softColor: 'var(--joy-palette-purple-700)',
          softBg: 'var(--joy-palette-purple-100)',
          softHoverBg: 'var(--joy-palette-purple-200)',
          softActiveBg: 'var(--joy-palette-purple-300)',
          softDisabledColor: 'var(--joy-palette-purple-300)',
          softDisabledBg: 'var(--joy-palette-purple-50)',
          
          solidColor: '#fff',
          solidBg: 'var(--joy-palette-purple-600)',
          solidHoverBg: 'var(--joy-palette-purple-700)',
          solidActiveBg: 'var(--joy-palette-purple-800)',
          solidDisabledColor: 'var(--joy-palette-purple-300)',
          solidDisabledBg: 'var(--joy-palette-purple-200)',
        },
      },
    },
    dark: {
      palette: {
        purple: {
          50: '#581c87',
          100: '#6b21a8',
          200: '#7c3aed',
          300: '#9333ea',
          400: '#a855f7',
          500: '#c084fc',
          600: '#d8b4fe',
          700: '#e9d5ff',
          800: '#f3e8ff',
          900: '#faf5ff',
          plainColor: 'var(--joy-palette-purple-400)',
          plainHoverBg: 'var(--joy-palette-purple-800)',
          plainActiveBg: 'var(--joy-palette-purple-700)',
          plainDisabledColor: 'var(--joy-palette-purple-600)',
          
          outlinedColor: 'var(--joy-palette-purple-400)',
          outlinedBorder: 'var(--joy-palette-purple-600)',
          outlinedHoverBg: 'var(--joy-palette-purple-800)',
          outlinedActiveBg: 'var(--joy-palette-purple-700)',
          outlinedDisabledColor: 'var(--joy-palette-purple-600)',
          outlinedDisabledBorder: 'var(--joy-palette-purple-700)',
          
          softColor: 'var(--joy-palette-purple-400)',
          softBg: 'var(--joy-palette-purple-800)',
          softHoverBg: 'var(--joy-palette-purple-700)',
          softActiveBg: 'var(--joy-palette-purple-600)',
          softDisabledColor: 'var(--joy-palette-purple-600)',
          softDisabledBg: 'var(--joy-palette-purple-900)',
          
          solidColor: '#fff',
          solidBg: 'var(--joy-palette-purple-400)',
          solidHoverBg: 'var(--joy-palette-purple-300)',
          solidActiveBg: 'var(--joy-palette-purple-200)',
          solidDisabledColor: 'var(--joy-palette-purple-600)',
          solidDisabledBg: 'var(--joy-palette-purple-700)',
        },
      },
    },
  },
});

declare module '@mui/joy/styles' {
  interface Palette {
    purple: {
      50: string;
      100: string;
      200: string;
      300: string;
      400: string;
      500: string;
      600: string;
      700: string;
      800: string;
      900: string;
      plainColor: string;
      plainHoverBg: string;
      plainActiveBg: string;
      plainDisabledColor: string;
      outlinedColor: string;
      outlinedBorder: string;
      outlinedHoverBg: string;
      outlinedActiveBg: string;
      outlinedDisabledColor: string;
      outlinedDisabledBorder: string;
      softColor: string;
      softBg: string;
      softHoverBg: string;
      softActiveBg: string;
      softDisabledColor: string;
      softDisabledBg: string;
      solidColor: string;
      solidBg: string;
      solidHoverBg: string;
      solidActiveBg: string;
      solidDisabledColor: string;
      solidDisabledBg: string;
    };
  }
  
  interface PaletteBackground {
    purple: string;
  }
}

declare module '@mui/joy/Chip' {
  interface ChipPropsColorOverrides {
    purple: true;
  }
}

export default theme;