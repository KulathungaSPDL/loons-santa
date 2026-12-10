import { createTheme, alpha } from '@mui/material/styles';
import { colors, fonts, radii, shadows } from './tokens';

declare module '@mui/material/Button' {
  interface ButtonPropsVariantOverrides {
    gold: true;
    ruby: true;
    ghost: true;
  }
}

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: colors.gold, contrastText: colors.night },
    secondary: { main: colors.ruby, contrastText: colors.white },
    success: { main: '#5FA88A' },
    background: { default: colors.night, paper: colors.night2 },
    text: { primary: colors.snow, secondary: alpha(colors.snow, 0.72) },
    divider: alpha(colors.gold, 0.16),
  },
  shape: { borderRadius: radii.sm },
  typography: {
    fontFamily: fonts.body,
    h1: { fontFamily: fonts.display, fontWeight: 700, lineHeight: 1.02, letterSpacing: '-0.01em', fontSize: 'clamp(2.6rem, 5.6vw, 5.4rem)' },
    h2: { fontFamily: fonts.display, fontWeight: 700, lineHeight: 1.08, fontSize: 'clamp(2rem, 3.6vw, 3.4rem)' },
    h3: { fontFamily: fonts.display, fontWeight: 700, lineHeight: 1.1, fontSize: 'clamp(1.6rem, 2.6vw, 2.3rem)' },
    h4: { fontFamily: fonts.display, fontWeight: 700, fontSize: 'clamp(1.35rem, 2vw, 1.75rem)' },
    h5: { fontFamily: fonts.display, fontWeight: 700, fontSize: '1.3rem' },
    h6: { fontFamily: fonts.ui, fontWeight: 600, fontSize: '1rem' },
    subtitle1: { fontSize: 'clamp(1rem, 1.3vw, 1.2rem)', lineHeight: 1.6 },
    body1: { lineHeight: 1.65 },
    body2: { lineHeight: 1.6 },
    overline: { fontFamily: fonts.ui, fontWeight: 600, letterSpacing: '0.24em', fontSize: '0.72rem' },
    button: { fontFamily: fonts.ui, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'none' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: colors.night, color: colors.snow },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: radii.pill,
          paddingInline: 22,
          minHeight: 44,
          transition: 'transform .25s cubic-bezier(.22,1,.36,1), box-shadow .25s, background-color .25s',
          '&:focus-visible': { outline: `2px solid ${colors.goldSoft}`, outlineOffset: 3 },
        },
      },
      variants: [
        {
          props: { variant: 'gold' },
          style: {
            color: colors.night,
            background: `linear-gradient(180deg, ${colors.goldSoft} 0%, ${colors.gold} 55%, #C2964A 100%)`,
            boxShadow: shadows.goldGlow,
            '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 0 0 1px rgba(233,207,152,.6), 0 18px 50px -10px rgba(216,174,97,.65)' },
          },
        },
        {
          props: { variant: 'ruby' },
          style: {
            color: colors.white,
            background: `linear-gradient(180deg, #CC4552 0%, ${colors.ruby} 60%, ${colors.rubyDeep} 100%)`,
            boxShadow: shadows.rubyGlow,
            '&:hover': { transform: 'translateY(-2px)' },
          },
        },
        {
          props: { variant: 'ghost' },
          style: {
            color: colors.snow,
            border: `1px solid ${alpha(colors.gold, 0.35)}`,
            background: alpha(colors.night, 0.35),
            backdropFilter: 'blur(8px)',
            '&:hover': { background: alpha(colors.gold, 0.12), borderColor: alpha(colors.gold, 0.6) },
          },
        },
      ],
    },
    MuiIconButton: {
      styleOverrides: {
        root: { '&:focus-visible': { outline: `2px solid ${colors.goldSoft}`, outlineOffset: 2 } },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { background: colors.night2, border: `1px solid ${alpha(colors.gold, 0.25)}`, fontFamily: fonts.ui, fontSize: 12 },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },

    // Form fields: soft glass wells with a gold focus glow.
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          backgroundColor: alpha(colors.snow, 0.035),
          transition: 'background-color .25s, box-shadow .25s',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: alpha(colors.snow, 0.14), transition: 'border-color .25s' },
          '&:hover:not(.Mui-disabled, .Mui-error) .MuiOutlinedInput-notchedOutline': { borderColor: alpha(colors.gold, 0.45) },
          '&.Mui-focused': { backgroundColor: alpha(colors.snow, 0.055), boxShadow: `0 0 0 4px ${alpha(colors.gold, 0.14)}` },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: colors.gold, borderWidth: 1 },
          '&.Mui-error.Mui-focused': { boxShadow: `0 0 0 4px ${alpha(colors.ruby, 0.2)}` },
        },
        input: {
          '&:-webkit-autofill': { WebkitBoxShadow: `0 0 0 100px ${colors.night2} inset`, WebkitTextFillColor: colors.snow, caretColor: colors.snow, borderRadius: 'inherit' },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: { color: alpha(colors.snow, 0.6), '&.Mui-focused': { color: colors.goldSoft } },
      },
    },
    MuiFormHelperText: { styleOverrides: { root: { marginLeft: 4, fontSize: 12 } } },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 14, alignItems: 'center', fontSize: 14 },
        standardError: { background: alpha(colors.ruby, 0.14), color: '#F3C6CB', border: `1px solid ${alpha(colors.ruby, 0.4)}` },
        standardSuccess: { background: alpha('#5FA88A', 0.14), color: '#CBEBDD', border: `1px solid ${alpha('#5FA88A', 0.4)}` },
      },
    },
    MuiChip: { styleOverrides: { root: { fontFamily: fonts.ui, fontWeight: 600 } } },
    MuiTableCell: { styleOverrides: { root: { borderColor: alpha(colors.snow, 0.07) }, head: { fontFamily: fonts.ui, fontWeight: 600, fontSize: 12, letterSpacing: '.04em', color: alpha(colors.snow, 0.55) } } },
  },
});
