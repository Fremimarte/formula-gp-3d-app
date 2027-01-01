import {
  LiveryFontId,
  LiveryLayer,
  LiveryShapeType,
  LiveryZone,
  TeamConfig,
} from '../types/game';
import { normalizeCountryCode } from './countries';

export const DEFAULT_TEAMS: TeamConfig[] = [
  {
    id: 'rossa',
    name: 'Femani',
    flagCode: 'IT',
    primaryColor: '#DC1E28',
    secondaryColor: '#FFFFFF',
    accentColor: '#1D4ED8',
    rimColor: '#EF4444',
    haloStripeColor: '#FFFFFF',
    drivers: [
      { id: 'mar', name: 'Luca Marchetti', code: 'MAR', number: 16, flagCode: 'IT', helmetColor: '#DC1E28', paceFactor: 0.992 },
      { id: 'val', name: 'Henri Valen', code: 'VAL', number: 44, flagCode: 'MC', helmetColor: '#FACC15', paceFactor: 0.986 },
    ],
  },
  {
    id: 'solaris',
    name: 'Mcklein',
    flagCode: 'GB',
    primaryColor: '#FF6B00',
    secondaryColor: '#18181B',
    accentColor: '#38BDF8',
    rimColor: '#FF6B00',
    haloStripeColor: '#18181B',
    drivers: [
      { id: 'nor', name: 'Lando Vance', code: 'VAN', number: 4, flagCode: 'GB', helmetColor: '#BEF264', paceFactor: 0.998 },
      { id: 'pia', name: 'Oscar Mercer', code: 'MER', number: 81, flagCode: 'AU', helmetColor: '#FF6B00', paceFactor: 0.994 },
    ],
  },
  {
    id: 'trident',
    name: 'Bed Rull',
    flagCode: 'AT',
    primaryColor: '#16255C',
    secondaryColor: '#E11D48',
    accentColor: '#FACC15',
    rimColor: '#E11D48',
    haloStripeColor: '#FACC15',
    drivers: [
      { id: 'sto', name: 'Max Storm', code: 'STO', number: 1, flagCode: 'NL', helmetColor: '#FFFFFF', paceFactor: 1.0 },
      { id: 'lin', name: 'Kalle Lindqvist', code: 'LIN', number: 30, flagCode: 'FI', helmetColor: '#F97316', paceFactor: 0.968 },
    ],
  },
  {
    id: 'silvercrest',
    name: 'Meredith Arrows GP',
    flagCode: 'DE',
    primaryColor: '#3B3B3B',
    secondaryColor: '#14B8A6',
    accentColor: '#383838',
    rimColor: '#2DD4BF',
    haloStripeColor: '#2DD4BF',
    drivers: [
      { id: 'ste', name: 'George Sterling', code: 'STE', number: 63, flagCode: 'GB', helmetColor: '#38BDF8', paceFactor: 0.988 },
      { id: 'ant', name: 'Andrea Conti', code: 'CON', number: 12, flagCode: 'IT', helmetColor: '#10B981', paceFactor: 0.976 },
    ],
  },
  {
    id: 'verdant',
    name: 'Austin Marvin',
    flagCode: 'GB',
    primaryColor: '#047857',
    secondaryColor: '#BEF264',
    accentColor: '#064E3B',
    rimColor: '#BEF264',
    haloStripeColor: '#BEF264',
    drivers: [
      { id: 'nav', name: 'Mateo Navarro', code: 'NAV', number: 14, flagCode: 'ES', helmetColor: '#3B82F6', paceFactor: 0.972 },
      { id: 'tho', name: 'Liam Thorne', code: 'THO', number: 18, flagCode: 'CA', helmetColor: '#047857', paceFactor: 0.958 },
    ],
  },
  {
    id: 'lumiere',
    name: 'Aline',
    flagCode: 'FR',
    primaryColor: '#0284C7',
    secondaryColor: '#F472B6',
    accentColor: '#0F172A',
    rimColor: '#F472B6',
    haloStripeColor: '#F472B6',
    drivers: [
      { id: 'mor', name: 'Pierre Moreau', code: 'MOR', number: 10, flagCode: 'FR', helmetColor: '#EC4899', paceFactor: 0.964 },
      { id: 'doo', name: 'Jack Donovan', code: 'DON', number: 7, flagCode: 'AU', helmetColor: '#38BDF8', paceFactor: 0.952 },
    ],
  },
  {
    id: 'vanguard',
    name: 'Huus GR',
    flagCode: 'US',
    primaryColor: '#F1F5F9',
    secondaryColor: '#DC2626',
    accentColor: '#18181B',
    rimColor: '#DC2626',
    haloStripeColor: '#DC2626',
    drivers: [
      { id: 'oco', name: 'Esteban Novak', code: 'NOV', number: 31, flagCode: 'FR', helmetColor: '#EF4444', paceFactor: 0.962 },
      { id: 'bea', name: 'Oliver Bennett', code: 'BEN', number: 87, flagCode: 'GB', helmetColor: '#F8FAFC', paceFactor: 0.956 },
    ],
  },
  {
    id: 'torovolt',
    name: 'Bull Race',
    flagCode: 'IT',
    primaryColor: '#FFFFFF',
    secondaryColor: '#162B66',
    accentColor: '#DC2626',
    rimColor: '#DC2626',
    haloStripeColor: '#DC2626',
    drivers: [
      { id: 'tsu', name: 'Yuki Takeda', code: 'TAK', number: 22, flagCode: 'JP', helmetColor: '#FACC15', paceFactor: 0.966 },
      { id: 'had', name: 'Isack Hadar', code: 'HAD', number: 6, flagCode: 'FR', helmetColor: '#3B82F6', paceFactor: 0.954 },
    ],
  },
  {
    id: 'grove',
    name: 'Winston Racing',
    flagCode: 'GB',
    primaryColor: '#214496',
    secondaryColor: '#4A76D4',
    accentColor: '#6E9DCE',
    rimColor: '#6E9DCE',
    haloStripeColor: '#6E9DCE',
    drivers: [
      { id: 'alb', name: 'Alex Alboni', code: 'ALB', number: 23, flagCode: 'TH', helmetColor: '#60A5FA', paceFactor: 0.968 },
      { id: 'sai', name: 'Carlos Soler', code: 'SOL', number: 55, flagCode: 'ES', helmetColor: '#EF4444', paceFactor: 0.974 },
    ],
  },
  {
    id: 'krypton',
    name: 'Alvis',
    flagCode: 'CH',
    primaryColor: '#4F4F4F',
    secondaryColor: '#DC1E28',
    accentColor: '#18181B',
    rimColor: '#DC1E28',
    haloStripeColor: '#DC1E28',
    drivers: [
      { id: 'hul', name: 'Nico Hulken', code: 'HUL', number: 20, flagCode: 'DE', helmetColor: '#DC2626', paceFactor: 0.96 },
      { id: 'bor', name: 'Gabriel Borto', code: 'BOR', number: 5, flagCode: 'BR', helmetColor: '#FACC15', paceFactor: 0.95 },
    ],
  },
];

function makeDefaultLayer(
  overrides: Partial<LiveryLayer> & Pick<LiveryLayer, 'id' | 'type' | 'zone' | 'x' | 'y' | 'scale' | 'color'>
): LiveryLayer {
  return Object.freeze({
    scaleX: 1,
    scaleY: 1,
    useIndependentScale: false,
    rotation: 0,
    opacity: 1,
    gradientEnabled: false,
    color2: '#FFFFFF',
    gradientAngle: 0,
    mirror: false,
    visible: true,
    ...overrides,
  });
}

const DEFAULT_TEAM_LIVERIES: Readonly<Record<string, readonly LiveryLayer[]>> = Object.freeze({
  rossa: Object.freeze([
    makeDefaultLayer({
      id: 'ly_mxz9pjtq_x5uf',
      type: 'text',
      zone: 'right',
      x: 0.383,
      y: 0.725,
      scale: 0.35,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 350,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'Bye Man',
      font: 'mono',
    }),
    makeDefaultLayer({
      id: 'ly_mxz9i5jj_561k',
      type: 'shape',
      zone: 'right',
      x: 0.516,
      y: 0.723,
      scale: 0.46,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#FACC15',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'pentagon',
    }),
    makeDefaultLayer({
      id: 'ly_mxzcpqrf_nbp7',
      type: 'shape',
      zone: 'top',
      x: 0.143,
      y: 0.5,
      scale: 0.23,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 90,
      opacity: 1,
      color: '#FACC15',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: false,
      visible: true,
      shape: 'pentagon',
    }),
    makeDefaultLayer({
      id: 'ly_mxzd2ily_po98',
      type: 'sponsor',
      zone: 'right',
      x: 0.671,
      y: 0.719,
      scale: 0.46,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'amz',
    }),
    makeDefaultLayer({
      id: 'ly_my0j6x49_u9za',
      type: 'shape',
      zone: 'front',
      x: 0.483,
      y: 0.988,
      scale: 0.22,
      scaleX: 0.26,
      scaleY: 0.25,
      useIndependentScale: true,
      rotation: 270,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
  ]),
  solaris: Object.freeze([
    makeDefaultLayer({
      id: 'ly_mxzhqcwo_y3uc',
      type: 'text',
      zone: 'right',
      x: 0.433,
      y: 0.735,
      scale: 0.69,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#18181B',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'OKH',
      font: 'chakra',
    }),
    makeDefaultLayer({
      id: 'ly_my04c3gf_xbxu',
      type: 'text',
      zone: 'right',
      x: 0.686,
      y: 0.693,
      scale: 0.34,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#18181B',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'vello',
      font: 'chakra',
    }),
    makeDefaultLayer({
      id: 'ly_my04f329_xlss',
      type: 'shape',
      zone: 'right',
      x: 0.519,
      y: 0.662,
      scale: 0.22,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#FACC15',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'circle',
    }),
    makeDefaultLayer({
      id: 'ly_my04g1s1_agbm',
      type: 'shape',
      zone: 'right',
      x: 0.535,
      y: 0.661,
      scale: 0.22,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#DC1E28',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'circle',
    }),
    makeDefaultLayer({
      id: 'ly_my09lcmd_5fwy',
      type: 'shape',
      zone: 'front',
      x: 0.498,
      y: 0.969,
      scale: 0.22,
      scaleX: 0.22,
      scaleY: 0.39,
      useIndependentScale: true,
      rotation: 270,
      opacity: 1,
      color: '#18181B',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
  ]),
  trident: Object.freeze([
    makeDefaultLayer({
      id: 'ly_mxzgj8x7_71ma',
      type: 'shape',
      zone: 'top',
      x: 0.569,
      y: 0.284,
      scale: 0.35,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 4,
      opacity: 1,
      color: '#E11D48',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'stripe',
    }),
    makeDefaultLayer({
      id: 'ly_mxzgv63w_hqjm',
      type: 'shape',
      zone: 'front',
      x: 0.496,
      y: 0.884,
      scale: 0.27,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#FACC15',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
    makeDefaultLayer({
      id: 'ly_my0azzss_qmsj',
      type: 'shape',
      zone: 'top',
      x: 0.036,
      y: 0.5,
      scale: 0.47,
      scaleX: 0.47,
      scaleY: 0.3,
      useIndependentScale: true,
      rotation: 0,
      opacity: 1,
      color: '#FACC15',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
    makeDefaultLayer({
      id: 'ly_mxzgvs0z_xea6',
      type: 'shape',
      zone: 'right',
      x: 0.949,
      y: 0.871,
      scale: 0.55,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 16,
      opacity: 1,
      color: '#FACC15',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
    makeDefaultLayer({
      id: 'ly_my04kcnc_p3t6',
      type: 'text',
      zone: 'right',
      x: 0.469,
      y: 0.734,
      scale: 0.44,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 358,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#E11D48',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'ORACULO',
      font: 'chakra',
    }),
    makeDefaultLayer({
      id: 'ly_my0b3pmt_dm4a',
      type: 'shape',
      zone: 'front',
      x: 0.523,
      y: 0.94,
      scale: 0.27,
      scaleX: 0.2,
      scaleY: 0.26,
      useIndependentScale: true,
      rotation: 0,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
    makeDefaultLayer({
      id: 'ly_my04louq_serj',
      type: 'text',
      zone: 'right',
      x: 0.681,
      y: 0.626,
      scale: 0.22,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 2,
      opacity: 1,
      color: '#DC1E28',
      gradientEnabled: false,
      color2: '#E11D48',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'Bed Rull',
      font: 'chakra',
    }),
    makeDefaultLayer({
      id: 'ly_my04q83k_4wmc',
      type: 'shape',
      zone: 'right',
      x: 0.874,
      y: 0.808,
      scale: 0.48,
      scaleX: 0.33,
      scaleY: 0.51,
      useIndependentScale: true,
      rotation: 0,
      opacity: 1,
      color: '#E11D48',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'circle',
    }),
  ]),
  silvercrest: Object.freeze([
    makeDefaultLayer({
      id: 'ly_mxzhc68q_ad3f',
      type: 'shape',
      zone: 'top',
      x: 0.041,
      y: 0.498,
      scale: 0.16,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 90,
      opacity: 1,
      color: '#B5B5B5',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: false,
      visible: true,
      shape: 'star',
    }),
    makeDefaultLayer({
      id: 'ly_my04ufbv_m1m2',
      type: 'shape',
      zone: 'right',
      x: 0.535,
      y: 0.99,
      scale: 1.64,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#14B8A6',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'stripe',
    }),
    makeDefaultLayer({
      id: 'ly_my04zm1z_aidu',
      type: 'text',
      zone: 'right',
      x: 0.46,
      y: 0.734,
      scale: 0.41,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#14B8A6',
      gradientEnabled: false,
      color2: '#14B8A6',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'PETROMAX',
      font: 'chakra',
    }),
    makeDefaultLayer({
      id: 'ly_my054qnj_y2vd',
      type: 'sponsor',
      zone: 'right',
      x: 0.674,
      y: 0.652,
      scale: 0.29,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 2,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'mzg',
    }),
    makeDefaultLayer({
      id: 'ly_my0kdg6b_qota',
      type: 'shape',
      zone: 'front',
      x: 0.504,
      y: 0.955,
      scale: 0.22,
      scaleX: 0.2,
      scaleY: 0.32,
      useIndependentScale: true,
      rotation: 90,
      opacity: 1,
      color: '#000000',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
  ]),
  verdant: Object.freeze([
    makeDefaultLayer({
      id: 'ly_my03aj2c_4e3u',
      type: 'shape',
      zone: 'right',
      x: 0.528,
      y: 0.99,
      scale: 1.7,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#BEF264',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'stripe',
    }),
    makeDefaultLayer({
      id: 'ly_my03f7x8_13p7',
      type: 'text',
      zone: 'right',
      x: 0.452,
      y: 0.704,
      scale: 0.39,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 359,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#BEF264',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'ALANKO',
      font: 'chakra',
    }),
    makeDefaultLayer({
      id: 'ly_my057kz2_0h1h',
      type: 'sponsor',
      zone: 'right',
      x: 0.697,
      y: 0.644,
      scale: 0.32,
      scaleX: 0.23,
      scaleY: 0.48,
      useIndependentScale: true,
      rotation: 3,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'salescloud',
    }),
    makeDefaultLayer({
      id: 'ly_my0jcblx_21ez',
      type: 'shape',
      zone: 'front',
      x: 0.51,
      y: 0.95,
      scale: 0.22,
      scaleX: 0.2,
      scaleY: 0.2,
      useIndependentScale: true,
      rotation: 90,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
  ]),
  lumiere: Object.freeze([
    makeDefaultLayer({
      id: 'ly_mxzhn6pt_py3p',
      type: 'text',
      zone: 'right',
      x: 0.447,
      y: 0.72,
      scale: 0.78,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#EC4899',
      gradientEnabled: false,
      color2: '#F472B6',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'BMI',
      font: 'impact',
    }),
    makeDefaultLayer({
      id: 'ly_my0bu9eb_dv1v',
      type: 'sponsor',
      zone: 'right',
      x: 0.696,
      y: 0.679,
      scale: 0.24,
      scaleX: 0.24,
      scaleY: 0.75,
      useIndependentScale: true,
      rotation: 5,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'bancamarino',
    }),
    makeDefaultLayer({
      id: 'ly_my0jkc7j_3ysp',
      type: 'shape',
      zone: 'front',
      x: 0.499,
      y: 0.99,
      scale: 0.22,
      scaleX: 0.28,
      scaleY: 0.33,
      useIndependentScale: true,
      rotation: 90,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
  ]),
  vanguard: Object.freeze([
    makeDefaultLayer({
      id: 'ly_my03o014_ttt1',
      type: 'shape',
      zone: 'top',
      x: 0.65,
      y: 0.281,
      scale: 0.72,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 184,
      opacity: 1,
      color: '#DC2626',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'stripe',
    }),
    makeDefaultLayer({
      id: 'ly_my03tq4y_vjwr',
      type: 'text',
      zone: 'right',
      x: 0.454,
      y: 0.718,
      scale: 0.65,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 0,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#DC2626',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'HUUS',
      font: 'impact',
    }),
    makeDefaultLayer({
      id: 'ly_my0bzp51_fv3o',
      type: 'sponsor',
      zone: 'right',
      x: 0.686,
      y: 0.672,
      scale: 0.18,
      scaleX: 0.2,
      scaleY: 0.49,
      useIndependentScale: true,
      rotation: 4.5,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'segurogp',
    }),
    makeDefaultLayer({
      id: 'ly_my0jtf9l_saw5',
      type: 'shape',
      zone: 'front',
      x: 0.517,
      y: 0.89,
      scale: 0.22,
      scaleX: 0.2,
      scaleY: 0.2,
      useIndependentScale: true,
      rotation: 180,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
  ]),
  torovolt: Object.freeze([
    makeDefaultLayer({
      id: 'def_toro_sp',
      type: 'sponsor',
      zone: 'right',
      x: 0.686,
      y: 0.696,
      scale: 0.28,
      scaleX: 0.25,
      scaleY: 0.55,
      useIndependentScale: true,
      rotation: 0,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'moviluno',
    }),
    makeDefaultLayer({
      id: 'ly_my0c5jkj_jzo0',
      type: 'text',
      zone: 'right',
      x: 0.493,
      y: 0.701,
      scale: 0.54,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 354.5,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#162B66',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      text: 'wisa',
      font: 'chakra',
    }),
    makeDefaultLayer({
      id: 'ly_my0l1c0k_g385',
      type: 'shape',
      zone: 'top',
      x: 0.068,
      y: 0.5,
      scale: 0.22,
      scaleX: 0.36,
      scaleY: 0.3,
      useIndependentScale: true,
      rotation: 180,
      opacity: 1,
      color: '#FACC15',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
    makeDefaultLayer({
      id: 'ly_my0l5hbz_zv1r',
      type: 'shape',
      zone: 'right',
      x: 0.928,
      y: 0.841,
      scale: 0.22,
      scaleX: 0.47,
      scaleY: 0.63,
      useIndependentScale: true,
      rotation: 180,
      opacity: 1,
      color: '#FACC15',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
    makeDefaultLayer({
      id: 'ly_my0l35qd_1e58',
      type: 'shape',
      zone: 'front',
      x: 0.522,
      y: 0.99,
      scale: 0.22,
      scaleX: 0.2,
      scaleY: 1.09,
      useIndependentScale: true,
      rotation: 180,
      opacity: 1,
      color: '#FACC15',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
    makeDefaultLayer({
      id: 'ly_my0jwxq1_2snz',
      type: 'shape',
      zone: 'front',
      x: 0.507,
      y: 0.99,
      scale: 0.22,
      scaleX: 0.26,
      scaleY: 0.26,
      useIndependentScale: true,
      rotation: 90,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
    makeDefaultLayer({
      id: 'ly_my0l7qyr_1d0r',
      type: 'shape',
      zone: 'right',
      x: 0.867,
      y: 0.814,
      scale: 0.36,
      scaleX: 0.36,
      scaleY: 0.57,
      useIndependentScale: true,
      rotation: 0,
      opacity: 1,
      color: '#DC1E28',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'circle',
    }),
  ]),
  grove: Object.freeze([
    makeDefaultLayer({
      id: 'ly_mxzhtjua_8j2b',
      type: 'sponsor',
      zone: 'right',
      x: 0.45,
      y: 0.742,
      scale: 0.64,
      scaleX: 0.37,
      scaleY: 0.76,
      useIndependentScale: true,
      rotation: 357,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'alianza',
    }),
    makeDefaultLayer({
      id: 'ly_my0hw2m4_qvu7',
      type: 'sponsor',
      zone: 'right',
      x: 0.694,
      y: 0.719,
      scale: 0.24,
      scaleX: 0.22,
      scaleY: 0.57,
      useIndependentScale: true,
      rotation: 4.5,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'sanlanger',
    }),
    makeDefaultLayer({
      id: 'ly_my0hzmrd_vunz',
      type: 'text',
      zone: 'top',
      x: 0.043,
      y: 0.5,
      scale: 0.22,
      scaleX: 1,
      scaleY: 1,
      useIndependentScale: false,
      rotation: 90,
      opacity: 1,
      color: '#6E9DCE',
      gradientEnabled: false,
      color2: '#4A76D4',
      gradientAngle: 0,
      mirror: false,
      visible: true,
      text: 'W',
      font: 'chakra',
    }),
    makeDefaultLayer({
      id: 'ly_my0k3ss6_d7xx',
      type: 'shape',
      zone: 'front',
      x: 0.514,
      y: 0.95,
      scale: 0.22,
      scaleX: 0.2,
      scaleY: 0.3,
      useIndependentScale: true,
      rotation: 90,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
  ]),
  krypton: Object.freeze([
    makeDefaultLayer({
      id: 'def_rings_sp',
      type: 'sponsor',
      zone: 'right',
      x: 0.463,
      y: 0.708,
      scale: 0.29,
      scaleX: 0.35,
      scaleY: 0.47,
      useIndependentScale: true,
      rotation: 0,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'cronotag',
    }),
    makeDefaultLayer({
      id: 'def_rings_stripe',
      type: 'shape',
      zone: 'right',
      x: 0.438,
      y: 0.842,
      scale: 0.38,
      scaleX: 0.47,
      scaleY: 0.35,
      useIndependentScale: true,
      rotation: 0,
      opacity: 1,
      color: '#DC1E28',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'stripe',
    }),
    makeDefaultLayer({
      id: 'ly_my0cbsj7_zs36',
      type: 'sponsor',
      zone: 'right',
      x: 0.693,
      y: 0.677,
      scale: 0.24,
      scaleX: 0.2,
      scaleY: 0.58,
      useIndependentScale: true,
      rotation: 0,
      opacity: 1,
      color: '#FFFFFF',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      sponsorId: 'kaspshield',
    }),
    makeDefaultLayer({
      id: 'ly_my0k962a_fmwh',
      type: 'shape',
      zone: 'front',
      x: 0.504,
      y: 0.963,
      scale: 0.22,
      scaleX: 0.2,
      scaleY: 0.33,
      useIndependentScale: true,
      rotation: 270,
      opacity: 1,
      color: '#111827',
      gradientEnabled: false,
      color2: '#FFFFFF',
      gradientAngle: 0,
      mirror: true,
      visible: true,
      shape: 'rectangle',
    }),
  ]),
});

export function getDefaultLiveryLayers(teamId: string): LiveryLayer[] {
  const preset = DEFAULT_TEAM_LIVERIES[teamId];
  if (!preset) return [];
  return preset.map((layer) => ({ ...layer }));
}

export function isTeamAtDefaultLivery(team: TeamConfig, defaultTeam: TeamConfig): boolean {
  if (
    team.name.trim() !== defaultTeam.name ||
    team.primaryColor.toUpperCase() !== defaultTeam.primaryColor.toUpperCase() ||
    team.secondaryColor.toUpperCase() !== defaultTeam.secondaryColor.toUpperCase() ||
    team.accentColor.toUpperCase() !== defaultTeam.accentColor.toUpperCase()
  ) {
    return false;
  }
  const current = team.liveryLayers ?? [];
  const defaults = DEFAULT_TEAM_LIVERIES[defaultTeam.id] ?? [];
  if (current.length !== defaults.length) return false;
  for (let i = 0; i < current.length; i++) {
    const a = current[i];
    const b = defaults[i];
    if (
      a.id !== b.id ||
      a.type !== b.type ||
      a.zone !== b.zone ||
      Math.abs(a.x - b.x) > 1e-4 ||
      Math.abs(a.y - b.y) > 1e-4 ||
      Math.abs(a.scale - b.scale) > 1e-4 ||
      Math.abs(a.scaleX - b.scaleX) > 1e-4 ||
      Math.abs(a.scaleY - b.scaleY) > 1e-4 ||
      Boolean(a.useIndependentScale) !== Boolean(b.useIndependentScale) ||
      Math.abs(a.rotation - b.rotation) > 1e-3 ||
      Math.abs(a.opacity - b.opacity) > 1e-3 ||
      a.color.toUpperCase() !== b.color.toUpperCase() ||
      Boolean(a.gradientEnabled) !== Boolean(b.gradientEnabled) ||
      a.color2.toUpperCase() !== b.color2.toUpperCase() ||
      Math.abs(a.gradientAngle - b.gradientAngle) > 1e-3 ||
      Boolean(a.mirror) !== Boolean(b.mirror) ||
      (a.visible !== false) !== (b.visible !== false) ||
      (a.shape ?? '') !== (b.shape ?? '') ||
      (a.text ?? '') !== (b.text ?? '') ||
      (a.font ?? '') !== (b.font ?? '') ||
      (a.sponsorId ?? '') !== (b.sponsorId ?? '')
    ) {
      return false;
    }
  }
  return true;
}

const TEAMS_STORAGE_KEY = 'apex_formula_gp_teams_v1';
const SELECTED_TEAM_STORAGE_KEY = 'apex_formula_gp_selected_team_v2';
const SELECTED_DRIVER_STORAGE_KEY = 'apex_formula_gp_selected_driver_v1';
const LIVERY_SEED_STORAGE_KEY = 'apex_formula_gp_livery_seed_v1';
const CURRENT_LIVERY_SEED_VERSION = '2';

export function cloneDefaultTeams(): TeamConfig[] {
  return DEFAULT_TEAMS.map((team) => ({
    ...team,
    liveryLayers: getDefaultLiveryLayers(team.id),
    drivers: [{ ...team.drivers[0] }, { ...team.drivers[1] }],
  }));
}

export function sanitizeDriverNumber(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isFinite(num)) {
    const rounded = Math.round(num);
    if (rounded >= 1 && rounded <= 99) return rounded;
  }
  return fallback;
}

export function sanitizeHelmetColor(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
      return trimmed.toUpperCase();
    }
  }
  return fallback;
}

const VALID_LIVERY_ZONES = new Set<LiveryZone>(['right', 'left', 'top', 'front', 'rear']);
const VALID_LIVERY_SHAPES = new Set<LiveryShapeType>([
  'square',
  'circle',
  'triangle',
  'rectangle',
  'star',
  'pentagon',
  'hexagon',
  'diamond',
  'stripe',
]);
const VALID_LIVERY_FONTS = new Set<LiveryFontId>(['chakra', 'impact', 'sans', 'serif', 'mono']);

const clampNum = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
};

const LOCKED_NOSE_TIP_LAYER_IDS = new Set<string>([
  'ly_my0j6x49_u9za', // rossa (Femani)
  'ly_my09lcmd_5fwy', // solaris (Mcklein)
  'ly_my0b3pmt_dm4a', // trident (Bed Rull)
  'ly_my0kdg6b_qota', // silvercrest (Meredith Arrows GP)
  'ly_my0jcblx_21ez', // verdant (Austin Marvin)
  'ly_my0jkc7j_3ysp', // lumiere (Aline)
  'ly_my0jtf9l_saw5', // vanguard (Huus GR)
  'ly_my0jwxq1_2snz', // torovolt (Bull Race)
  'ly_my0k3ss6_d7xx', // grove (Winston Racing)
  'ly_my0k962a_fmwh', // krypton (Alvis)
]);

export function isLockedNoseTipLayer(layer: Pick<LiveryLayer, 'id'> | null | undefined): boolean {
  return Boolean(layer && LOCKED_NOSE_TIP_LAYER_IDS.has(layer.id));
}

export function sanitizeLiveryLayers(raw: unknown): LiveryLayer[] {
  if (!Array.isArray(raw)) return [];
  const out: LiveryLayer[] = [];
  for (let i = 0; i < raw.length && out.length < 40; i++) {
    const item = raw[i] as Partial<LiveryLayer> | null;
    if (!item || typeof item !== 'object') continue;
    const type =
      item.type === 'text' || item.type === 'sponsor' || item.type === 'shape'
        ? item.type
        : 'shape';
    const zone: LiveryZone =
      typeof item.zone === 'string' && VALID_LIVERY_ZONES.has(item.zone as LiveryZone)
        ? (item.zone as LiveryZone)
        : 'right';
    const layer: LiveryLayer = {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.slice(0, 40) : `ly_${i}_${Date.now()}`,
      type,
      zone,
      x: clampNum(item.x, 0, 1, 0.5),
      y: clampNum(item.y, 0, 1, 0.5),
      scale: clampNum(item.scale, 0.08, 2.5, 0.45),
      scaleX: clampNum(item.scaleX, 0.2, 3.0, 1),
      scaleY: clampNum(item.scaleY, 0.2, 3.0, 1),
      useIndependentScale: Boolean(item.useIndependentScale),
      rotation: clampNum(item.rotation, 0, 360, 0),
      opacity: clampNum(item.opacity, 0, 1, 1),
      color: sanitizeHelmetColor(item.color, '#FFFFFF'),
      gradientEnabled: Boolean(item.gradientEnabled),
      color2: sanitizeHelmetColor(item.color2, '#DC1E28'),
      gradientAngle: clampNum(item.gradientAngle, 0, 360, 0),
      mirror: Boolean(item.mirror),
      visible: item.visible !== false,
    };
    if (type === 'shape') {
      layer.shape =
        typeof item.shape === 'string' && VALID_LIVERY_SHAPES.has(item.shape as LiveryShapeType)
          ? (item.shape as LiveryShapeType)
          : 'rectangle';
    } else if (type === 'text') {
      layer.text = typeof item.text === 'string' ? item.text.slice(0, 32) : 'FORMULA GP';
      layer.font =
        typeof item.font === 'string' && VALID_LIVERY_FONTS.has(item.font as LiveryFontId)
          ? (item.font as LiveryFontId)
          : 'chakra';
    } else if (type === 'sponsor') {
      layer.sponsorId =
        typeof item.sponsorId === 'string' && item.sponsorId.trim()
          ? item.sponsorId.slice(0, 32)
          : 'botex';
    }
    out.push(layer);
  }
  return out;
}

export function loadSavedTeams(): TeamConfig[] {
  try {
    const raw = localStorage.getItem(TEAMS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(LIVERY_SEED_STORAGE_KEY, CURRENT_LIVERY_SEED_VERSION);
      return cloneDefaultTeams();
    }
    const parsed = JSON.parse(raw) as TeamConfig[];
    if (!Array.isArray(parsed) || parsed.length !== DEFAULT_TEAMS.length) {
      localStorage.setItem(LIVERY_SEED_STORAGE_KEY, CURRENT_LIVERY_SEED_VERSION);
      return cloneDefaultTeams();
    }
    const needsLiverySeed =
      localStorage.getItem(LIVERY_SEED_STORAGE_KEY) !== CURRENT_LIVERY_SEED_VERSION;
    const legacyDefaultNames: Record<string, string[]> = {
      rossa: ['scuderia rossa'],
      solaris: ['solaris papaya'],
      trident: ['trident velocity'],
      silvercrest: ['silver crest gp', 'silver arrows gp'],
      verdant: ['verdant works'],
      lumiere: ['lumiere alpine'],
      vanguard: ['vanguard motorsport'],
      torovolt: ['cobalt toro'],
      grove: ['grove heritage'],
      krypton: ['krypton racing', 'rings racing'],
    };
    let migratedAnyName = false;
    const loaded: TeamConfig[] = parsed.map((saved, idx) => {
      const def = DEFAULT_TEAMS[idx];
      const rawName =
        typeof saved.name === 'string' && saved.name.trim() ? saved.name.slice(0, 28) : def.name;
      const lowerRawName = rawName.trim().toLowerCase();
      const shouldMigrateName = (legacyDefaultNames[def.id] ?? []).includes(lowerRawName);
      const migratedName = shouldMigrateName ? def.name : rawName;
      if (shouldMigrateName) migratedAnyName = true;
      const savedPrimary = sanitizeHelmetColor(saved.primaryColor, def.primaryColor);
      const savedSecondary = sanitizeHelmetColor(saved.secondaryColor, def.secondaryColor);
      const savedAccent = sanitizeHelmetColor(saved.accentColor, def.accentColor);
      const matchesLegacyDefault =
        (def.id === 'silvercrest' &&
          ((savedPrimary === '#6E7580' &&
            savedSecondary === '#10B981' &&
            savedAccent === '#0F172A') ||
            (savedPrimary === '#181A1F' &&
              savedSecondary === '#14B8A6' &&
              savedAccent === '#2DD4BF') ||
            (savedPrimary === '#363636' &&
              savedSecondary === '#383838' &&
              savedAccent === '#2DD4BF') ||
            (savedPrimary === '#363636' &&
              savedSecondary === '#14B8A6' &&
              savedAccent === '#383838'))) ||
        (def.id === 'torovolt' &&
          savedPrimary === '#2563EB' &&
          savedSecondary === '#FFFFFF' &&
          savedAccent === '#EF4444') ||
        (def.id === 'grove' &&
          ((savedPrimary === '#1D4ED8' &&
            savedSecondary === '#38BDF8' &&
            (savedAccent === '#F97316' || savedAccent === '#7DD3FC')) ||
            (savedPrimary === '#061E76' &&
              savedSecondary === '#6E9DCE' &&
              savedAccent === '#6E9DCE'))) ||
        (def.id === 'krypton' &&
          savedPrimary === '#5B606B' &&
          savedSecondary === '#FF6B00' &&
          savedAccent === '#18181B');
      return {
        ...def,
        name: migratedName,
        flagCode: normalizeCountryCode(saved.flagCode, def.flagCode),
        primaryColor: matchesLegacyDefault ? def.primaryColor : savedPrimary,
        secondaryColor: matchesLegacyDefault ? def.secondaryColor : savedSecondary,
        accentColor: matchesLegacyDefault ? def.accentColor : savedAccent,
        liveryLayers:
          needsLiverySeed &&
          (!Array.isArray(saved.liveryLayers) ||
            saved.liveryLayers.length === 0 ||
            saved.liveryLayers.every(
              (layer) => typeof layer?.id === 'string' && layer.id.startsWith('def_')
            ))
            ? getDefaultLiveryLayers(def.id)
            : sanitizeLiveryLayers(saved.liveryLayers),
        drivers: [
          {
            ...def.drivers[0],
            name:
              typeof saved.drivers?.[0]?.name === 'string' && saved.drivers[0].name.trim()
                ? saved.drivers[0].name.slice(0, 24)
                : def.drivers[0].name,
            code:
              typeof saved.drivers?.[0]?.code === 'string' && saved.drivers[0].code.trim()
                ? saved.drivers[0].code.toUpperCase().slice(0, 3)
                : def.drivers[0].code,
            number: sanitizeDriverNumber(saved.drivers?.[0]?.number, def.drivers[0].number),
            flagCode: normalizeCountryCode(saved.drivers?.[0]?.flagCode, def.drivers[0].flagCode),
            helmetColor: sanitizeHelmetColor(
              saved.drivers?.[0]?.helmetColor,
              def.drivers[0].helmetColor
            ),
          },
          {
            ...def.drivers[1],
            name:
              typeof saved.drivers?.[1]?.name === 'string' && saved.drivers[1].name.trim()
                ? saved.drivers[1].name.slice(0, 24)
                : def.drivers[1].name,
            code:
              typeof saved.drivers?.[1]?.code === 'string' && saved.drivers[1].code.trim()
                ? saved.drivers[1].code.toUpperCase().slice(0, 3)
                : def.drivers[1].code,
            number: sanitizeDriverNumber(saved.drivers?.[1]?.number, def.drivers[1].number),
            flagCode: normalizeCountryCode(saved.drivers?.[1]?.flagCode, def.drivers[1].flagCode),
            helmetColor: sanitizeHelmetColor(
              saved.drivers?.[1]?.helmetColor,
              def.drivers[1].helmetColor
            ),
          },
        ],
      };
    });
    if (needsLiverySeed || migratedAnyName) {
      if (needsLiverySeed) {
        localStorage.setItem(LIVERY_SEED_STORAGE_KEY, CURRENT_LIVERY_SEED_VERSION);
      }
      saveTeamsToStorage(loaded);
    }
    return loaded;
  } catch {
    return cloneDefaultTeams();
  }
}

export function saveTeamsToStorage(teams: TeamConfig[]): void {
  try {
    localStorage.setItem(TEAMS_STORAGE_KEY, JSON.stringify(teams));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetTeamsInStorage(): TeamConfig[] {
  const defaults = cloneDefaultTeams();
  saveTeamsToStorage(defaults);
  return defaults;
}

export function loadSelectedTeamIndex(): number {
  try {
    const raw = localStorage.getItem(SELECTED_TEAM_STORAGE_KEY);
    if (raw === null) return 0;
    const parsed = Number(raw);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed < DEFAULT_TEAMS.length) {
      return parsed;
    }
    return 0;
  } catch {
    return 0;
  }
}

export function saveSelectedTeamIndex(index: number): void {
  try {
    localStorage.setItem(SELECTED_TEAM_STORAGE_KEY, String(index));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSelectedDriverIndex(): 0 | 1 {
  try {
    const raw = localStorage.getItem(SELECTED_DRIVER_STORAGE_KEY);
    if (raw === '1') return 1;
    return 0;
  } catch {
    return 0;
  }
}

export function saveSelectedDriverIndex(index: 0 | 1): void {
  try {
    localStorage.setItem(SELECTED_DRIVER_STORAGE_KEY, index === 1 ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}
