import { Bell1Stroke, CameraMovie1Stroke, DashboardSquare1Stroke, User4Stroke } from '@lineiconshq/free-icons';
import type { LineiconsProps } from '@lineiconshq/react-native-lineicons';

function monitoringIcon(name: string, path: string): LineiconsProps['icon'] {
  return {
    name,
    viewBox: '0 0 24 24',
    svg: `<path d="${path}" fill="none" stroke="{color}" stroke-width="{strokeWidth}" />`,
    hasFill: false,
    hasStroke: true,
    hasStrokeWidth: true,
  };
}

export const solarArrayIcon = monitoringIcon('SolarArray',
  'M5 4h14l3 12H2L5 4ZM3.5 10h17M9 4 8 16m7-12 1 12m-4 0v5m-5 0h10');

export const alternatingCurrentIcon = monitoringIcon('AlternatingCurrent',
  'M2 12c3.3 0 3.3-6 6.7-6s3.3 12 6.6 12 3.4-6 6.7-6');

export const inverterIcon = monitoringIcon('Inverter',
  'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7.5 11c1.5 0 1.5-2.5 3-2.5s1.5 5 3 5 1.5-2.5 3-2.5M10 17h4');

export const utilityGridIcon = monitoringIcon('UtilityGrid',
  'm6 22 6-20 6 20M6 7h12M4 12h16M5 12v2m14-2v2M8 16h8m-8 0 9 6m-1-6-9 6');

export const monitoringTabIcons = {
  Overview: DashboardSquare1Stroke,
  Sites: solarArrayIcon,
  Alarms: Bell1Stroke,
  CCTV: CameraMovie1Stroke,
  Account: User4Stroke,
} as const;

// Shared paths from the website’s DashboardIcons.
export const websiteEnergyIcon = monitoringIcon('Energy', 'm13 2-8 12h7l-1 8 8-12h-7l1-8Z');
export const websiteChartIcon = monitoringIcon('Chart', 'M4 19V5M4 19h16M7 15l4-4 3 2 5-6');
export const websitePlantIcon = monitoringIcon('Plant',
  'M3 20h18M5 20V9l5-3v14M10 11l5-3v12M15 12l4-2v10M7.5 11.5h.01M7.5 15h.01M12.5 12.5h.01M12.5 16h.01M17 14h.01M17 17h.01');
export const websiteWeatherIcon = monitoringIcon('Weather',
  'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4');
