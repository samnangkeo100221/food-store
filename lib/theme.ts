import { ThemeMode } from './types';

export const THEME_STORAGE_KEY = 'chak_mey_pos_theme_v1';

export interface ThemeMeta {
  id: ThemeMode;
  label: string;
  shortLabel: string;
  description: string;
  htmlClass: string;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchBg: string;
  chart: {
    barStart: string;
    barEnd: string;
    profitStart: string;
    profitEnd: string;
    grid: string;
    text: string;
    accent: string;
  };
}

export const THEME_ORDER: ThemeMode[] = ['light', 'classic', 'dark', 'aura'];

export const THEME_MAP: Record<ThemeMode, ThemeMeta> = {
  light: {
    id: 'light',
    label: '១. ទឹកកក',
    shortLabel: 'ទឹកកក',
    description: 'ខៀវជ្រៅ + ទឹកកកភ្លឺ (#13283d / #58a4d6)',
    htmlClass: 'dark theme-frost',
    swatchPrimary: '#58a4d6',
    swatchSecondary: '#88c9f2',
    swatchBg: '#13283d',
    chart: {
      barStart: '#58a4d6',
      barEnd: '#2e7cb5',
      profitStart: '#34d399',
      profitEnd: '#059669',
      grid: 'rgba(136, 201, 242, 0.14)',
      text: '#b6d5ec',
      accent: '#7ec3f0',
    },
  },
  classic: {
    id: 'classic',
    label: '២. ក្លាស៊ីកមេឃស្រទន់',
    shortLabel: 'មេឃស្រទន់',
    description: 'ពន្លឺមេឃស្រទន់ + ខៀវថ្លា (#ebf2fc / #357cf4)',
    htmlClass: 'theme-classic',
    swatchPrimary: '#357cf4',
    swatchSecondary: '#60a5fa',
    swatchBg: '#ebf2fc',
    chart: {
      barStart: '#357cf4',
      barEnd: '#1d4ed8',
      profitStart: '#10b981',
      profitEnd: '#047857',
      grid: 'rgba(53, 124, 244, 0.12)',
      text: '#475569',
      accent: '#2563eb',
    },
  },
  dark: {
    id: 'dark',
    label: '៣. រាត្រីពណ៌ស្វាយ',
    shortLabel: 'រាត្រីមាស',
    description: 'ខ្មៅជ្រៅ + មាសរាជវាំង (#090b10 / #f0c04a)',
    htmlClass: 'dark theme-midnight',
    swatchPrimary: '#f0c04a',
    swatchSecondary: '#d97706',
    swatchBg: '#090b10',
    chart: {
      barStart: '#f0c04a',
      barEnd: '#b45309',
      profitStart: '#34d399',
      profitEnd: '#059669',
      grid: 'rgba(240, 192, 74, 0.12)',
      text: '#a1a1aa',
      accent: '#f0c04a',
    },
  },
  aura: {
    id: 'aura',
    label: '៤. ឡាវេនឌ័រទន់',
    shortLabel: 'ឡាវេនឌ័រ',
    description: 'កញ្ចក់ផ្កាស្វាយទន់ (#efeaf9 / #8274f8 / #e489d3)',
    htmlClass: 'theme-aura',
    swatchPrimary: '#8274f8',
    swatchSecondary: '#e489d3',
    swatchBg: '#efeaf9',
    chart: {
      barStart: '#8274f8',
      barEnd: '#c065d8',
      profitStart: '#10b981',
      profitEnd: '#059669',
      grid: 'rgba(130, 116, 248, 0.14)',
      text: '#5b5178',
      accent: '#7060f0',
    },
  },
};

export function isValidThemeMode(value: string | null | undefined): value is ThemeMode {
  return value === 'light' || value === 'classic' || value === 'dark' || value === 'aura';
}

export function applyThemeToDocument(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.classList.remove('dark', 'theme-frost', 'theme-classic', 'theme-midnight', 'theme-aura');
  const meta = THEME_MAP[mode] || THEME_MAP.dark;
  meta.htmlClass.split(' ').filter(Boolean).forEach((cls) => html.classList.add(cls));
  html.dataset.theme = mode;
}
