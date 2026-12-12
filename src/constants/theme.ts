/** Mobile tokens derived from the Vensar website's colors.css and design-system.css. */
import { Platform } from 'react-native';

export const Brand = {
  navy: '#123F78', navyDeep: '#0D2D53', teal: '#16778A',
  blue: '#1769AA', cyan: '#0A9FC0', green: '#188452',
  red: '#B42318', violet: '#7559C8',
} as const;

/** Series colors from the website’s project TrendChart palette. */
export const TrendSeriesColors = { power: '#168B68', ghi: '#E9654B', gti: '#D69516' } as const;

/** Calm, spacious palette for the welcome and sign-in flow. */
export const WelcomeColors = {
  canvas: '#FFFFFF',
  ink: '#172B4D',
  inkPressed: '#10213D',
  muted: '#61718A',
  action: '#1767D4',
  actionPressed: '#0F55B7',
  accent: Brand.teal,
  blueMist: '#F0F4FF',
  sand: '#F7F8FC',
  border: '#DEE5EF',
  surface: '#FFFFFF',
  fieldSurface: '#FCFDFF',
  loginGlassBase: '#F6FBFF44',
} as const;

/** Quiet gradients used only on the welcome artwork, actions, and featured KPI. */
export const Gradients = {
  loginSky: 'linear-gradient(180deg, #F0F6FB 0%, #F5F8FDEB 17%, #EDF6F6E0 33%, #E4F2F457 43%, #E4F2F400 52%)',
  loginHorizon: 'linear-gradient(180deg, #10263F00 52%, #10263F20 74%, #10263F44 100%)',
  otpSheet: 'linear-gradient(155deg, #EDF5FF 0%, #FFFFFF 53%, #EDF7F7 100%)',
  loginSheet: 'linear-gradient(180deg, #EAF5FF8F 0%, #F5FAFFC7 36%, #F8FBFFF2 75%, #FAFCFF 100%)',
  welcomeCanvas: 'linear-gradient(160deg, #FFFFFF 0%, #FBFBFF 55%, #FFFFFF 100%)',
  welcomeHalo: 'linear-gradient(145deg, #E8EEFF 0%, #F1F0FF 58%, #E8F4F5 100%)',
  welcomeAction: 'linear-gradient(115deg, #3584EA 0%, #1767D4 60%, #1559BC 100%)',
  welcomeActionPressed: 'linear-gradient(115deg, #1D65CF 0%, #104FAF 100%)',
  monitoringHeader: 'linear-gradient(180deg, #F7FAFC 0%, #F7FAFCFA 27%, #F7FAFC90 48%, #F7FAFC00 78%)',
  monitoringHeaderDark: 'linear-gradient(180deg, #071724 0%, #071724FA 27%, #0717249A 48%, #07172400 80%)',
  monitoringBanner: 'linear-gradient(90deg, #ECF2F8 0%, #ECF2F8 32%, #EBF2F9DE 54%, #DDE9F445 100%)',
  monitoringBannerDark: 'linear-gradient(90deg, #102536 0%, #102536 32%, #102536ED 58%, #10253685 100%)',
  monitoringSky: 'linear-gradient(180deg, #F7FAFC 0%, #F5F7F9 52%, #F4F6F7 100%)',
  monitoringSummary: 'linear-gradient(135deg, #FFFFFF 0%, #FBFDFE 62%, #F6FAFB 100%)',
  monitoringSummaryDark: 'linear-gradient(135deg, #0E2535 0%, #102737 62%, #142B3A 100%)',
  monitoringFeature: 'linear-gradient(135deg, #F4FAFB 0%, #ECF6F8 54%, #E2EFF5 100%)',
  monitoringFeatureDark: 'linear-gradient(135deg, #19333D 0%, #1B303E 58%, #202B3F 100%)',
  accountProfile: 'linear-gradient(125deg, #E7F2FF 0%, #F4F8FD 55%, #EAF6F5 100%)',
  accountProfileDark: 'linear-gradient(125deg, #173852 0%, #182C3C 55%, #1A363A 100%)',
  accountAvatar: 'linear-gradient(145deg, #2978BB 0%, #123F78 100%)',
  solarHeroLight: 'linear-gradient(145deg, #E9F6F7 0%, #F6FBFC 55%, #E0EFF6 100%)',
  solarHeroDark: 'linear-gradient(145deg, #142F3D 0%, #1A3542 55%, #203449 100%)',
} as const;

export const MonitoringAccent = {
  chartLight: ['#308B6B', '#6199DA', '#A64D78', '#8A74C1'],
  chartDark: ['#72CCA3', '#86BBF8', '#EB9AC3', '#B7A0ED'],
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
    energyWash: 'linear-gradient(130deg, #E2F5EB 0%, #EDF6F4 55%, #ECF2F8 100%)',
    conversionWash: 'linear-gradient(135deg, #E0EBF4 0%, #EDF2F5 58%, #E2ECE6 100%)',
  },
  dark: {
    card: '#172734',
    inset: '#1B3040',
    selected: '#243D51',
    edge: '#2B4151',
    separator: '#304657',
    icon: '#A2B5C6',
    energyWash: 'linear-gradient(130deg, #163D35 0%, #1B373E 55%, #202E42 100%)',
    conversionWash: 'linear-gradient(135deg, #19354B 0%, #1B2F3D 58%, #1C3633 100%)',
  },
  shadow: '0 3px 12px rgba(19, 38, 63, 0.055)',
} as const;

export const DashboardTones = {
  amber: { light: { tint: '#FBF5E9', border: '#EADFC7', ink: '#806128', icon: '#F3E7CE' }, dark: { tint: '#332A1C', border: '#59482B', ink: '#E8C484', icon: '#473823' } },
  aqua: { light: { tint: '#E7F4F6', border: '#C8E0E6', ink: '#215E73', icon: '#D6EBF0' }, dark: { tint: '#122E39', border: '#2B5060', ink: '#9AD6E5', icon: '#224655' } },
  sky: { light: { tint: '#EAF4FF', border: '#D5E6F6', ink: '#225B91', icon: '#D9EAFC' }, dark: { tint: '#11293C', border: '#294D68', ink: '#A2D1FF', icon: '#1F405B' } },
  indigo: { light: { tint: '#F1EEFF', border: '#E3DDF6', ink: '#55438A', icon: '#E7DFFF' }, dark: { tint: '#252139', border: '#4A4063', ink: '#D0BDF8', icon: '#3C325A' } },
  sage: { light: { tint: '#EAF6EB', border: '#D3E9D8', ink: '#276349', icon: '#D7EEDF' }, dark: { tint: '#142C27', border: '#2D4F44', ink: '#9ADDC0', icon: '#25463B' } },
} as const;

export type DashboardTone = keyof typeof DashboardTones;

export const NotificationUnread = { fill: '#D2273F', ink: '#FFFFFF' } as const;

export const AlarmSeverityColors = {
  light: {
    Critical: { ink: '#A51E36', tint: '#FCEBF0' },
    High: { ink: '#963C27', tint: '#FCEEE9' },
    Medium: DashboardTones.sky.light,
    Low: { ink: '#526174', tint: '#EEF1F5' },
  },
  dark: {
    Critical: { ink: '#FF9CAB', tint: '#48222D' },
    High: { ink: '#FFB49C', tint: '#422A27' },
    Medium: DashboardTones.sky.dark,
    Low: { ink: '#B5C2D1', tint: '#243240' },
  },
} as const;

export const Colors = {
  light: {
    text: '#13263F', textSecondary: '#5D6E86', textInverse: '#FFFFFF',
    monitoringCanvas: '#F4F6F7',
    background: '#FFFFFF', backgroundElement: '#FFFFFF',
    backgroundSelected: '#EAF3FF', border: '#DFE7F0',
    primary: Brand.navy, primaryPressed: Brand.navyDeep, onPrimary: '#FFFFFF',
    accent: Brand.teal, success: Brand.green, successSoft: '#E9F7F0',
    warning: DashboardTones.indigo.light.ink, warningSoft: DashboardTones.indigo.light.tint, danger: Brand.red,
    dangerSoft: '#FCECEF', info: Brand.blue, infoSoft: '#EAF3FF',
    solarSurface: DashboardTones.aqua.light.tint, solarOutline: DashboardTones.aqua.light.border,
    solarBar: '#B5DBE4', solarHeroBar: '#A1CEDB', solarEyebrow: DashboardTones.aqua.light.ink,
  },
  dark: {
    text: '#EAF5FB', textSecondary: '#A0B7C9', textInverse: '#0D1F33',
    monitoringCanvas: '#071724',
    background: '#071724', backgroundElement: '#0E2535',
    backgroundSelected: '#163449', border: '#2E4B62',
    primary: '#82B8FF', primaryPressed: '#B4D4FF', onPrimary: '#0D1F33',
    accent: '#80CDDC', success: '#66D7A5', successSoft: '#103B31',
    warning: DashboardTones.indigo.dark.ink, warningSoft: DashboardTones.indigo.dark.tint, danger: '#FF9892',
    dangerSoft: '#48272B', info: '#8DC8FF', infoSoft: '#17395C',
    solarSurface: DashboardTones.aqua.dark.tint, solarOutline: DashboardTones.aqua.dark.border,
    solarBar: '#2B6373', solarHeroBar: '#36798B', solarEyebrow: DashboardTones.aqua.dark.ink,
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
