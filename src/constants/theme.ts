/** Mobile tokens derived from the Vensar website's colors.css and design-system.css. */
import { Platform } from 'react-native';

export const Brand = {
  navy: '#123F78', navyDeep: '#0D2D53', orange: '#F0642F',
  blue: '#1769AA', cyan: '#0A9FC0', green: '#188452',
  amber: '#A86805', red: '#B42318', violet: '#7559C8',
} as const;

/** Calm, spacious palette for the welcome and sign-in flow. */
export const WelcomeColors = {
  canvas: '#FFFFFF',
  ink: '#172B4D',
  inkPressed: '#10213D',
  muted: '#61718A',
  action: '#1767D4',
  actionPressed: '#0F55B7',
  accent: Brand.orange,
  peach: '#FFF1EA',
  blueMist: '#F0F4FF',
  sand: '#F7F8FC',
  border: '#DEE5EF',
  surface: '#FFFFFF',
  fieldSurface: '#FCFDFF',
  loginGlassBase: '#F6FBFF44',
} as const;

/** Quiet gradients used only on the welcome artwork, actions, and featured KPI. */
export const Gradients = {
  loginSky: 'linear-gradient(180deg, #F0F6FB 0%, #F5F8FDEB 17%, #FFF8EDE0 33%, #FFF5E857 43%, #FFF5E800 52%)',
  loginHorizon: 'linear-gradient(180deg, #10263F00 52%, #10263F20 74%, #10263F44 100%)',
  otpSheet: 'linear-gradient(155deg, #EDF5FF 0%, #FFFFFF 53%, #FFF9F1 100%)',
  loginSheet: 'linear-gradient(180deg, #EAF5FF8F 0%, #F5FAFFC7 36%, #F8FBFFF2 75%, #FAFCFF 100%)',
  welcomeCanvas: 'linear-gradient(160deg, #FFFFFF 0%, #FBFBFF 55%, #FFFFFF 100%)',
  welcomeHalo: 'linear-gradient(145deg, #E8EEFF 0%, #F1F0FF 58%, #FFF1E9 100%)',
  welcomeAction: 'linear-gradient(115deg, #3584EA 0%, #1767D4 60%, #1559BC 100%)',
  welcomeActionPressed: 'linear-gradient(115deg, #1D65CF 0%, #104FAF 100%)',
  monitoringHeader: 'linear-gradient(180deg, #F7FAFC 0%, #F7FAFCFA 27%, #F7FAFC90 48%, #F7FAFC00 78%)',
  monitoringHeaderDark: 'linear-gradient(180deg, #071724 0%, #071724FA 27%, #0717249A 48%, #07172400 80%)',
  monitoringBanner: 'linear-gradient(90deg, #ECF2F8 0%, #ECF2F8 32%, #EBF2F9DE 54%, #DDE9F445 100%)',
  monitoringBannerDark: 'linear-gradient(90deg, #102536 0%, #102536 32%, #102536ED 58%, #10253685 100%)',
  monitoringSky: 'linear-gradient(180deg, #F7FAFC 0%, #F7F6F1 52%, #F4F6F7 100%)',
  monitoringFeature: 'linear-gradient(135deg, #FFFCF3 0%, #FFFAEC 54%, #FCEDDA 100%)',
  monitoringFeatureDark: 'linear-gradient(135deg, #26313A 0%, #292932 58%, #3C3028 100%)',
  solarHeroLight: 'linear-gradient(145deg, #FFF5EC 0%, #FFFDFB 55%, #FFE9D9 100%)',
  solarHeroDark: 'linear-gradient(145deg, #30251F 0%, #362A22 55%, #4A2E22 100%)',
} as const;

export const MonitoringAccent = {
  chartLight: ['#308B6B', '#6199DA', '#D79245', '#8A74C1'],
  chartDark: ['#72CCA3', '#86BBF8', '#F0AB64', '#B7A0ED'],
} as const;

export const DashboardSurface = {
  radius: 24,
  shadow: '0 4px 16px rgba(23, 43, 77, 0.055), 0 1px 3px rgba(23, 43, 77, 0.035)',
  selectedShadow: '0 1px 4px rgba(23, 43, 77, 0.07)',
  edge: '#E9EEF1',
} as const;

export const ProjectDashboardSurface = {
  light: {
    card: '#F0F4F7',
    inset: '#E7EEF3',
    selected: '#DCE8F2',
    edge: '#D4DFE8',
    separator: '#D4DEE6',
    icon: '#52647C',
    energyWash: 'linear-gradient(130deg, #F7E8D4 0%, #F3EBDF 50%, #EBEFF2 100%)',
    conversionWash: 'linear-gradient(135deg, #E0EBF4 0%, #EDF2F5 58%, #E2ECE6 100%)',
  },
  dark: {
    card: '#172734',
    inset: '#1B3040',
    selected: '#243D51',
    edge: '#2B4151',
    separator: '#304657',
    icon: '#A2B5C6',
    energyWash: 'linear-gradient(130deg, #392F28 0%, #302D2C 50%, #1C3040 100%)',
    conversionWash: 'linear-gradient(135deg, #19354B 0%, #1B2F3D 58%, #1C3633 100%)',
  },
  shadow: '0 3px 12px rgba(19, 38, 63, 0.055)',
} as const;

export const DashboardTones = {
  dawn: { light: { tint: '#FFF2D9', border: '#F1D9B5', ink: '#874915', icon: '#FFE5B7' }, dark: { tint: '#30251F', border: '#5E4631', ink: '#FFBD86', icon: '#523621' } },
  sky: { light: { tint: '#EAF4FF', border: '#D5E6F6', ink: '#225B91', icon: '#D9EAFC' }, dark: { tint: '#11293C', border: '#294D68', ink: '#A2D1FF', icon: '#1F405B' } },
  indigo: { light: { tint: '#F1EEFF', border: '#E3DDF6', ink: '#55438A', icon: '#E7DFFF' }, dark: { tint: '#252139', border: '#4A4063', ink: '#D0BDF8', icon: '#3C325A' } },
  sage: { light: { tint: '#EAF6EB', border: '#D3E9D8', ink: '#276349', icon: '#D7EEDF' }, dark: { tint: '#142C27', border: '#2D4F44', ink: '#9ADDC0', icon: '#25463B' } },
} as const;

export type DashboardTone = keyof typeof DashboardTones;

export const Colors = {
  light: {
    text: '#13263F', textSecondary: '#5D6E86', textInverse: '#FFFFFF',
    monitoringCanvas: '#F4F6F7',
    background: '#FFFFFF', backgroundElement: '#FFFFFF',
    backgroundSelected: '#EAF3FF', border: '#DFE7F0',
    primary: Brand.navy, primaryPressed: Brand.navyDeep, onPrimary: '#FFFFFF',
    accent: Brand.orange, success: Brand.green, successSoft: '#E9F7F0',
    warning: Brand.amber, warningSoft: '#FFF4DC', danger: Brand.red,
    dangerSoft: '#FCECEF', info: Brand.blue, infoSoft: '#EAF3FF',
    solarSurface: '#FFF4EA', solarOutline: '#F8D7C0',
    solarBar: '#FFD4B6', solarHeroBar: '#FFC294', solarEyebrow: '#B4531F',
  },
  dark: {
    text: '#EAF5FB', textSecondary: '#A0B7C9', textInverse: '#0D1F33',
    monitoringCanvas: '#071724',
    background: '#071724', backgroundElement: '#0E2535',
    backgroundSelected: '#163449', border: '#2E4B62',
    primary: '#82B8FF', primaryPressed: '#B4D4FF', onPrimary: '#0D1F33',
    accent: '#FF946B', success: '#66D7A5', successSoft: '#103B31',
    warning: '#FFD27C', warningSoft: '#493514', danger: '#FF9892',
    dangerSoft: '#48272B', info: '#8DC8FF', infoSoft: '#17395C',
    solarSurface: '#30251F', solarOutline: '#654533',
    solarBar: '#9C5C3E', solarHeroBar: '#B8764F', solarEyebrow: '#FFAD82',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Geist is the site's data face and the mobile app's licensed UI face. */
export const Fonts = {
  regular: 'Geist_400Regular', medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold', bold: 'Geist_700Bold',
  mono: Platform.select({ ios: 'ui-monospace', android: 'monospace', default: 'monospace' }),
  sans: 'Geist_400Regular',
  serif: Platform.select({ ios: 'ui-serif', default: 'serif' }),
  rounded: 'Geist_600SemiBold',
} as const;

export const Typography = {
  hero: { fontFamily: Fonts.bold, fontSize: 38, lineHeight: 44 },
  display: { fontFamily: Fonts.bold, fontSize: 34, lineHeight: 40 },
  title: { fontFamily: Fonts.bold, fontSize: 28, lineHeight: 34 },
  heading: { fontFamily: Fonts.semibold, fontSize: 22, lineHeight: 28 },
  subheading: { fontFamily: Fonts.semibold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: Fonts.medium, fontSize: 14, lineHeight: 20 },
  labelStrong: { fontFamily: Fonts.semibold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: Fonts.regular, fontSize: 12, lineHeight: 16 },
  tileMetric: { fontFamily: Fonts.semibold, fontSize: 23, lineHeight: 28, fontVariant: ['tabular-nums'] as ['tabular-nums'] },
  heroMetric: { fontFamily: Fonts.bold, fontSize: 46, lineHeight: 52, fontVariant: ['tabular-nums'] as ['tabular-nums'] },
  metric: { fontFamily: Fonts.semibold, fontSize: 30, lineHeight: 36, fontVariant: ['tabular-nums'] as ['tabular-nums'] },
} as const;
export type TextVariant = keyof typeof Typography;

export const Spacing = {
  half: 2, one: 4, two: 8, compact: 12, three: 16,
  comfortable: 20, four: 24, five: 32, six: 48,
} as const;
export const Radius = { small: 8, medium: 12, large: 16, extraLarge: 20, pill: 999 } as const;
export const ControlHeight = { compact: 40, regular: 48, large: 56 } as const;
export const Motion = { fast: 120, normal: 200, slow: 350 } as const;
export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
