import { CircuitId, LanguageCode } from '../types/game';

export type FlagCenterSymbol =
  | 'star'
  | 'largeStar'
  | 'pentagram'
  | 'twoStars'
  | 'quincunx'
  | 'stars'
  | 'disc'
  | 'ringDisc'
  | 'circle'
  | 'chakra'
  | 'emblem'
  | 'crescent'
  | 'uprightCrescent'
  | 'maple'
  | 'sun'
  | 'crown'
  | 'eagle'
  | 'cedar'
  | 'shield'
  | 'cross'
  | 'trident'
  | 'temple'
  | 'panel';

export type FlagSpec =
  | {
      type: 'h3';
      colors: [string, string, string];
      ratios?: [number, number, number];
      center?: FlagCenterSymbol;
      centerColor?: string;
      centerColor2?: string;
      centerX?: number;
      centerY?: number;
    }
  | {
      type: 'hBands';
      bands: Array<{ color: string; r: number }>;
      center?: FlagCenterSymbol;
      centerColor?: string;
      centerColor2?: string;
      centerX?: number;
      centerY?: number;
      topLeftCrescent?: { color: string; starsColor?: string };
    }
  | {
      type: 'h2';
      colors: [string, string];
      center?: FlagCenterSymbol;
      centerColor?: string;
      centerX?: number;
      centerY?: number;
    }
  | {
      type: 'hStripes';
      colors: [string, string];
      count: number;
      canton?: {
        color: string;
        symbol?: 'stars' | 'star' | 'crescent' | 'sun' | 'cross' | 'union';
        symbolColor?: string;
      };
    }
  | {
      type: 'v3';
      colors: [string, string, string];
      ratios?: [number, number, number];
      center?: FlagCenterSymbol;
      centerColor?: string;
      centerX?: number;
    }
  | {
      type: 'v2';
      colors: [string, string];
      ratio?: number;
      center?: FlagCenterSymbol;
      centerColor?: string;
      centerX?: number;
      centerY?: number;
    }
  | { type: 'nordic'; bg: string; cross: string; fimb?: string }
  | { type: 'cross'; bg: string; cross: string; fimb?: string; subCrosses?: boolean; centerDisc?: string }
  | { type: 'saltire'; bg: string; cross: string }
  | {
      type: 'diag';
      c1: string;
      c2: string;
      band?: string;
      fimb?: string;
      dir?: 'tr' | 'br';
      emblem?: FlagCenterSymbol;
      emblemColor?: string;
      emblemX?: number;
      emblemY?: number;
    }
  | { type: 'triangle'; stripes: string[]; tri: string; star?: string; star2?: string; emblem?: string }
  | {
      type: 'canton';
      bg: string;
      topBg?: string;
      canton: string;
      symbol?: 'star' | 'stars' | 'cnStars' | 'sun' | 'union' | 'cross';
      symbolColor?: string;
      starSide?: string;
      sideShield?: string;
    }
  | { type: 'disc'; bg: string; disc: string; offset?: number; ring?: string }
  | { type: 'starField'; bg: string; star: string; hollow?: boolean }
  | { type: 'crescent'; bg: string; fg: string; innerRect?: string; sideStar?: boolean }
  | { type: 'brazil' }
  | { type: 'uk' }
  | { type: 'southAfrica' }
  | { type: 'southKorea' }
  | { type: 'switzerland' }
  | { type: 'monaco' }
  | { type: 'serrated'; hoist: string; field: string; teeth?: number }
  | { type: 'quarter'; c1: string; c2: string; center?: string; shield?: string }
  | { type: 'bicolorSplit'; hoist: string; top: string; mid?: string; bottom: string; star?: string; ratioTop?: number }
  | { type: 'panama' }
  | { type: 'jamaica' }
  | { type: 'burundi' }
  | { type: 'guyana' }
  | { type: 'antigua' }
  | { type: 'seychelles' }
  | { type: 'nepal' }
  | { type: 'saudi' }
  | { type: 'israel' }
  | { type: 'macedonia' }
  | { type: 'stLucia' }
  | { type: 'micronesia' }
  | { type: 'albania' }
  | { type: 'car' }
  | { type: 'grenada' }
  | { type: 'singapore' }
  | { type: 'tunisia' }
  | { type: 'turkmenistan' }
  | { type: 'bosnia' }
  | { type: 'kosovo' }
  | { type: 'belarus' }
  | { type: 'cyprus' }
  | { type: 'kiribati' };

export interface CountryInfo {
  code: string;
  en: string;
  es: string;
  flag: FlagSpec;
}

export const WORLD_COUNTRIES: readonly CountryInfo[] = [
  { code: 'AF', en: 'Afghanistan', es: 'Afganistán', flag: { type: 'v3', colors: ['#111111', '#D32011', '#007A36'], center: 'emblem', centerColor: '#FFFFFF' } },
  { code: 'AL', en: 'Albania', es: 'Albania', flag: { type: 'albania' } },
  { code: 'DZ', en: 'Algeria', es: 'Argelia', flag: { type: 'v2', colors: ['#006233', '#FFFFFF'], center: 'crescent', centerColor: '#D21034', centerX: 12 } },
  { code: 'AD', en: 'Andorra', es: 'Andorra', flag: { type: 'v3', colors: ['#10069F', '#FEDD00', '#D50032'], ratios: [7, 10, 7], center: 'shield', centerColor: '#B87333' } },
  { code: 'AO', en: 'Angola', es: 'Angola', flag: { type: 'h2', colors: ['#CC092F', '#111111'], center: 'star', centerColor: '#FFCB00' } },
  { code: 'AG', en: 'Antigua & Barbuda', es: 'Antigua y Barbuda', flag: { type: 'antigua' } },
  { code: 'AR', en: 'Argentina', es: 'Argentina', flag: { type: 'h3', colors: ['#74ACDF', '#FFFFFF', '#74ACDF'], center: 'sun', centerColor: '#F6B40E' } },
  { code: 'AM', en: 'Armenia', es: 'Armenia', flag: { type: 'h3', colors: ['#D90012', '#0033A0', '#F2A800'] } },
  { code: 'AU', en: 'Australia', es: 'Australia', flag: { type: 'canton', bg: '#012169', canton: '#012169', symbol: 'union', starSide: '#FFFFFF' } },
  { code: 'AT', en: 'Austria', es: 'Austria', flag: { type: 'h3', colors: ['#ED2939', '#FFFFFF', '#ED2939'] } },
  { code: 'AZ', en: 'Azerbaijan', es: 'Azerbaiyán', flag: { type: 'h3', colors: ['#00B5E2', '#EF3340', '#509E2F'], center: 'crescent', centerColor: '#FFFFFF' } },
  { code: 'BS', en: 'Bahamas', es: 'Bahamas', flag: { type: 'triangle', stripes: ['#00778B', '#FFC72C', '#00778B'], tri: '#111111' } },
  { code: 'BH', en: 'Bahrain', es: 'Baréin', flag: { type: 'serrated', hoist: '#FFFFFF', field: '#CE1126', teeth: 5 } },
  { code: 'BD', en: 'Bangladesh', es: 'Bangladés', flag: { type: 'disc', bg: '#006A4E', disc: '#F42A41', offset: -1.5 } },
  { code: 'BB', en: 'Barbados', es: 'Barbados', flag: { type: 'v3', colors: ['#00267F', '#FFC726', '#00267F'], center: 'trident', centerColor: '#111111' } },
  { code: 'BY', en: 'Belarus', es: 'Bielorrusia', flag: { type: 'belarus' } },
  { code: 'BE', en: 'Belgium', es: 'Bélgica', flag: { type: 'v3', colors: ['#111111', '#FAE042', '#ED2939'] } },
  { code: 'BZ', en: 'Belize', es: 'Belice', flag: { type: 'h3', colors: ['#D90F19', '#171696', '#D90F19'], ratios: [1, 6, 1], center: 'ringDisc', centerColor: '#FFFFFF', centerColor2: '#1B6B38' } },
  { code: 'BJ', en: 'Benin', es: 'Benín', flag: { type: 'bicolorSplit', hoist: '#008751', top: '#FCD116', bottom: '#E8112D' } },
  { code: 'BT', en: 'Bhutan', es: 'Bután', flag: { type: 'diag', c1: '#FFCC33', c2: '#FF4E12', dir: 'tr', emblem: 'emblem', emblemColor: '#FFFFFF', emblemX: 12, emblemY: 8 } },
  { code: 'BO', en: 'Bolivia', es: 'Bolivia', flag: { type: 'h3', colors: ['#D52B1E', '#F9E300', '#007934'] } },
  { code: 'BA', en: 'Bosnia & Herzegovina', es: 'Bosnia y Herzegovina', flag: { type: 'bosnia' } },
  { code: 'BW', en: 'Botswana', es: 'Botsuana', flag: { type: 'hBands', bands: [{ color: '#6DA9D2', r: 9 }, { color: '#FFFFFF', r: 1.5 }, { color: '#111111', r: 4 }, { color: '#FFFFFF', r: 1.5 }, { color: '#6DA9D2', r: 9 }] } },
  { code: 'BR', en: 'Brazil', es: 'Brasil', flag: { type: 'brazil' } },
  { code: 'BN', en: 'Brunei', es: 'Brunéi', flag: { type: 'diag', c1: '#F7E017', c2: '#F7E017', band: '#111111', fimb: '#FFFFFF', dir: 'br', emblem: 'emblem', emblemColor: '#CF1126', emblemX: 12, emblemY: 8 } },
  { code: 'BG', en: 'Bulgaria', es: 'Bulgaria', flag: { type: 'h3', colors: ['#FFFFFF', '#00966E', '#D62612'] } },
  { code: 'BF', en: 'Burkina Faso', es: 'Burkina Faso', flag: { type: 'h2', colors: ['#EF2B2D', '#009E49'], center: 'star', centerColor: '#FCD116' } },
  { code: 'BI', en: 'Burundi', es: 'Burundi', flag: { type: 'burundi' } },
  { code: 'CV', en: 'Cabo Verde', es: 'Cabo Verde', flag: { type: 'hBands', bands: [{ color: '#003893', r: 6 }, { color: '#FFFFFF', r: 1 }, { color: '#CF2027', r: 1.5 }, { color: '#FFFFFF', r: 1 }, { color: '#003893', r: 2.5 }], center: 'stars', centerColor: '#F7D116', centerX: 9, centerY: 8.5 } },
  { code: 'KH', en: 'Cambodia', es: 'Camboya', flag: { type: 'h3', colors: ['#032EA1', '#E00025', '#032EA1'], ratios: [1, 2, 1], center: 'temple', centerColor: '#FFFFFF' } },
  { code: 'CM', en: 'Cameroon', es: 'Camerún', flag: { type: 'v3', colors: ['#007A5E', '#CE1126', '#FCD116'], center: 'star', centerColor: '#FCD116' } },
  { code: 'CA', en: 'Canada', es: 'Canadá', flag: { type: 'v3', colors: ['#FF0000', '#FFFFFF', '#FF0000'], ratios: [1, 2, 1], center: 'maple', centerColor: '#FF0000' } },
  { code: 'CF', en: 'Central African Rep.', es: 'Rep. Centroafricana', flag: { type: 'car' } },
  { code: 'TD', en: 'Chad', es: 'Chad', flag: { type: 'v3', colors: ['#002664', '#FECB00', '#C60C30'] } },
  { code: 'CL', en: 'Chile', es: 'Chile', flag: { type: 'canton', bg: '#D52B1E', topBg: '#FFFFFF', canton: '#0039A6', symbol: 'star', symbolColor: '#FFFFFF' } },
  { code: 'CN', en: 'China', es: 'China', flag: { type: 'canton', bg: '#EE1C25', canton: '#EE1C25', symbol: 'cnStars', symbolColor: '#FFFF00' } },
  { code: 'CO', en: 'Colombia', es: 'Colombia', flag: { type: 'h3', colors: ['#FCD116', '#003893', '#CE1126'], ratios: [2, 1, 1] } },
  { code: 'KM', en: 'Comoros', es: 'Comoras', flag: { type: 'triangle', stripes: ['#FFC61E', '#FFFFFF', '#CE1126', '#3A75C4'], tri: '#3D8E33', star: '#FFFFFF' } },
  { code: 'CG', en: 'Congo', es: 'Congo', flag: { type: 'diag', c1: '#009543', c2: '#DC241F', band: '#FBDE4A', dir: 'tr' } },
  { code: 'CD', en: 'DR Congo', es: 'RD del Congo', flag: { type: 'diag', c1: '#007FFF', c2: '#007FFF', band: '#CE1021', fimb: '#F7D618', dir: 'tr', emblem: 'star', emblemColor: '#F7D618', emblemX: 4.5, emblemY: 3.6 } },
  { code: 'CR', en: 'Costa Rica', es: 'Costa Rica', flag: { type: 'hBands', bands: [{ color: '#002B7F', r: 1 }, { color: '#FFFFFF', r: 1 }, { color: '#CE1126', r: 2 }, { color: '#FFFFFF', r: 1 }, { color: '#002B7F', r: 1 }] } },
  { code: 'HR', en: 'Croatia', es: 'Croacia', flag: { type: 'h3', colors: ['#FF0000', '#FFFFFF', '#171796'], center: 'shield', centerColor: '#FF0000' } },
  { code: 'CU', en: 'Cuba', es: 'Cuba', flag: { type: 'triangle', stripes: ['#002A8F', '#FFFFFF', '#002A8F', '#FFFFFF', '#002A8F'], tri: '#CF142B', star: '#FFFFFF' } },
  { code: 'CY', en: 'Cyprus', es: 'Chipre', flag: { type: 'cyprus' } },
  { code: 'CZ', en: 'Czechia', es: 'Chequia', flag: { type: 'triangle', stripes: ['#FFFFFF', '#D7141A'], tri: '#11457E' } },
  { code: 'DK', en: 'Denmark', es: 'Dinamarca', flag: { type: 'nordic', bg: '#C60C30', cross: '#FFFFFF' } },
  { code: 'DJ', en: 'Djibouti', es: 'Yibuti', flag: { type: 'triangle', stripes: ['#6AB2E7', '#12AD2B'], tri: '#FFFFFF', star: '#D7141A' } },
  { code: 'DM', en: 'Dominica', es: 'Dominica', flag: { type: 'cross', bg: '#006B3F', cross: '#FCD116', fimb: '#111111', centerDisc: '#D41C30' } },
  { code: 'DO', en: 'Dominican Rep.', es: 'Rep. Dominicana', flag: { type: 'quarter', c1: '#002D62', c2: '#CE1126', center: '#FFFFFF', shield: '#006A4E' } },
  { code: 'EC', en: 'Ecuador', es: 'Ecuador', flag: { type: 'h3', colors: ['#FFD100', '#034EA2', '#ED1C24'], ratios: [2, 1, 1], center: 'shield', centerColor: '#996515' } },
  { code: 'EG', en: 'Egypt', es: 'Egipto', flag: { type: 'h3', colors: ['#CE1126', '#FFFFFF', '#111111'], center: 'eagle', centerColor: '#C09300' } },
  { code: 'SV', en: 'El Salvador', es: 'El Salvador', flag: { type: 'h3', colors: ['#0047AB', '#FFFFFF', '#0047AB'], center: 'emblem', centerColor: '#C59216' } },
  { code: 'GQ', en: 'Equatorial Guinea', es: 'Guinea Ecuatorial', flag: { type: 'triangle', stripes: ['#3E9A00', '#FFFFFF', '#E32118'], tri: '#0073CE' } },
  { code: 'ER', en: 'Eritrea', es: 'Eritrea', flag: { type: 'triangle', stripes: ['#4189DD', '#12AD2B'], tri: '#EA0437', star: '#FFC726' } },
  { code: 'EE', en: 'Estonia', es: 'Estonia', flag: { type: 'h3', colors: ['#0072CE', '#111111', '#FFFFFF'] } },
  { code: 'SZ', en: 'Eswatini', es: 'Esuatini', flag: { type: 'hBands', bands: [{ color: '#3E5EB9', r: 3 }, { color: '#FFD900', r: 1 }, { color: '#B10C0C', r: 8 }, { color: '#FFD900', r: 1 }, { color: '#3E5EB9', r: 3 }], center: 'shield', centerColor: '#111111' } },
  { code: 'ET', en: 'Ethiopia', es: 'Etiopía', flag: { type: 'h3', colors: ['#078930', '#FCDD09', '#DA121A'], center: 'ringDisc', centerColor: '#0F47AF', centerColor2: '#FCDD09' } },
  { code: 'FJ', en: 'Fiji', es: 'Fiyi', flag: { type: 'canton', bg: '#68BFE5', canton: '#012169', symbol: 'union', sideShield: '#FFFFFF' } },
  { code: 'FI', en: 'Finland', es: 'Finlandia', flag: { type: 'nordic', bg: '#FFFFFF', cross: '#003580' } },
  { code: 'FR', en: 'France', es: 'Francia', flag: { type: 'v3', colors: ['#0055A4', '#FFFFFF', '#EF4135'] } },
  { code: 'GA', en: 'Gabon', es: 'Gabón', flag: { type: 'h3', colors: ['#009E60', '#FCD116', '#3A75C4'] } },
  { code: 'GM', en: 'Gambia', es: 'Gambia', flag: { type: 'hBands', bands: [{ color: '#CE1126', r: 6 }, { color: '#FFFFFF', r: 1 }, { color: '#0C1C8C', r: 4 }, { color: '#FFFFFF', r: 1 }, { color: '#3A7728', r: 6 }] } },
  { code: 'GE', en: 'Georgia', es: 'Georgia', flag: { type: 'cross', bg: '#FFFFFF', cross: '#FF0000', subCrosses: true } },
  { code: 'DE', en: 'Germany', es: 'Alemania', flag: { type: 'h3', colors: ['#111111', '#DD0000', '#FFCE00'] } },
  { code: 'GH', en: 'Ghana', es: 'Ghana', flag: { type: 'h3', colors: ['#CE1126', '#FCD116', '#006B3F'], center: 'star', centerColor: '#111111' } },
  { code: 'GR', en: 'Greece', es: 'Grecia', flag: { type: 'hStripes', colors: ['#0D5EAF', '#FFFFFF'], count: 9, canton: { color: '#0D5EAF', symbol: 'cross', symbolColor: '#FFFFFF' } } },
  { code: 'GD', en: 'Grenada', es: 'Granada', flag: { type: 'grenada' } },
  { code: 'GT', en: 'Guatemala', es: 'Guatemala', flag: { type: 'v3', colors: ['#4997D0', '#FFFFFF', '#4997D0'], center: 'emblem', centerColor: '#3B7A57' } },
  { code: 'GN', en: 'Guinea', es: 'Guinea', flag: { type: 'v3', colors: ['#CE1126', '#FCD116', '#009460'] } },
  { code: 'GW', en: 'Guinea-Bissau', es: 'Guinea-Bisáu', flag: { type: 'bicolorSplit', hoist: '#CE1126', top: '#FCD116', bottom: '#009E49', star: '#111111' } },
  { code: 'GY', en: 'Guyana', es: 'Guyana', flag: { type: 'guyana' } },
  { code: 'HT', en: 'Haiti', es: 'Haití', flag: { type: 'h2', colors: ['#00209F', '#D21034'], center: 'panel', centerColor: '#FFFFFF' } },
  { code: 'HN', en: 'Honduras', es: 'Honduras', flag: { type: 'h3', colors: ['#00BCE4', '#FFFFFF', '#00BCE4'], center: 'quincunx', centerColor: '#00BCE4' } },
  { code: 'HU', en: 'Hungary', es: 'Hungría', flag: { type: 'h3', colors: ['#CE2939', '#FFFFFF', '#477050'] } },
  { code: 'IS', en: 'Iceland', es: 'Islandia', flag: { type: 'nordic', bg: '#02529C', cross: '#DC1E35', fimb: '#FFFFFF' } },
  { code: 'IN', en: 'India', es: 'India', flag: { type: 'h3', colors: ['#FF9933', '#FFFFFF', '#138808'], center: 'chakra', centerColor: '#000080' } },
  { code: 'ID', en: 'Indonesia', es: 'Indonesia', flag: { type: 'h2', colors: ['#FF0000', '#FFFFFF'] } },
  { code: 'IR', en: 'Iran', es: 'Irán', flag: { type: 'h3', colors: ['#239F40', '#FFFFFF', '#DA0000'], center: 'emblem', centerColor: '#DA0000' } },
  { code: 'IQ', en: 'Iraq', es: 'Irak', flag: { type: 'h3', colors: ['#CE1126', '#FFFFFF', '#111111'], center: 'emblem', centerColor: '#007A3D' } },
  { code: 'IE', en: 'Ireland', es: 'Irlanda', flag: { type: 'v3', colors: ['#169B62', '#FFFFFF', '#FF883E'] } },
  { code: 'IL', en: 'Israel', es: 'Israel', flag: { type: 'israel' } },
  { code: 'IT', en: 'Italy', es: 'Italia', flag: { type: 'v3', colors: ['#009246', '#FFFFFF', '#CE2B37'] } },
  { code: 'CI', en: "Côte d'Ivoire", es: 'Costa de Marfil', flag: { type: 'v3', colors: ['#F77F00', '#FFFFFF', '#009E60'] } },
  { code: 'JM', en: 'Jamaica', es: 'Jamaica', flag: { type: 'jamaica' } },
  { code: 'JP', en: 'Japan', es: 'Japón', flag: { type: 'disc', bg: '#FFFFFF', disc: '#BC002D' } },
  { code: 'JO', en: 'Jordan', es: 'Jordania', flag: { type: 'triangle', stripes: ['#111111', '#FFFFFF', '#007A3D'], tri: '#CE1126', star: '#FFFFFF' } },
  { code: 'KZ', en: 'Kazakhstan', es: 'Kazajistán', flag: { type: 'disc', bg: '#00AFCA', disc: '#FEC50C', ring: '#00AFCA' } },
  { code: 'KE', en: 'Kenya', es: 'Kenia', flag: { type: 'hBands', bands: [{ color: '#111111', r: 6 }, { color: '#FFFFFF', r: 1 }, { color: '#BB0000', r: 6 }, { color: '#FFFFFF', r: 1 }, { color: '#006600', r: 6 }], center: 'shield', centerColor: '#BB0000' } },
  { code: 'KI', en: 'Kiribati', es: 'Kiribati', flag: { type: 'kiribati' } },
  { code: 'KP', en: 'North Korea', es: 'Corea del Norte', flag: { type: 'hBands', bands: [{ color: '#024FA2', r: 3 }, { color: '#FFFFFF', r: 1 }, { color: '#ED1C27', r: 10 }, { color: '#FFFFFF', r: 1 }, { color: '#024FA2', r: 3 }], center: 'ringDisc', centerColor: '#FFFFFF', centerColor2: '#ED1C27', centerX: 8.2, centerY: 8 } },
  { code: 'KR', en: 'South Korea', es: 'Corea del Sur', flag: { type: 'southKorea' } },
  { code: 'XK', en: 'Kosovo', es: 'Kosovo', flag: { type: 'kosovo' } },
  { code: 'KW', en: 'Kuwait', es: 'Kuwait', flag: { type: 'triangle', stripes: ['#007A3D', '#FFFFFF', '#CE1126'], tri: '#111111' } },
  { code: 'KG', en: 'Kyrgyzstan', es: 'Kirguistán', flag: { type: 'starField', bg: '#E8112D', star: '#FFEF00', hollow: true } },
  { code: 'LA', en: 'Laos', es: 'Laos', flag: { type: 'h3', colors: ['#CE1126', '#002868', '#CE1126'], ratios: [1, 2, 1], center: 'disc', centerColor: '#FFFFFF' } },
  { code: 'LV', en: 'Latvia', es: 'Letonia', flag: { type: 'h3', colors: ['#9E3039', '#FFFFFF', '#9E3039'], ratios: [2, 1, 2] } },
  { code: 'LB', en: 'Lebanon', es: 'Líbano', flag: { type: 'h3', colors: ['#ED1C24', '#FFFFFF', '#ED1C24'], ratios: [1, 2, 1], center: 'cedar', centerColor: '#00A651' } },
  { code: 'LS', en: 'Lesotho', es: 'Lesoto', flag: { type: 'h3', colors: ['#00209F', '#FFFFFF', '#009543'], center: 'emblem', centerColor: '#111111' } },
  { code: 'LR', en: 'Liberia', es: 'Liberia', flag: { type: 'hStripes', colors: ['#BF0A30', '#FFFFFF'], count: 11, canton: { color: '#002868', symbol: 'star', symbolColor: '#FFFFFF' } } },
  { code: 'LY', en: 'Libya', es: 'Libia', flag: { type: 'h3', colors: ['#E70013', '#111111', '#239E46'], ratios: [1, 2, 1], center: 'crescent', centerColor: '#FFFFFF' } },
  { code: 'LI', en: 'Liechtenstein', es: 'Liechtenstein', flag: { type: 'h2', colors: ['#002B7F', '#CE1126'], center: 'crown', centerColor: '#FFD83D', centerX: 5.5, centerY: 4 } },
  { code: 'LT', en: 'Lithuania', es: 'Lituania', flag: { type: 'h3', colors: ['#FDB913', '#006A44', '#C1272D'] } },
  { code: 'LU', en: 'Luxembourg', es: 'Luxemburgo', flag: { type: 'h3', colors: ['#EA141D', '#FFFFFF', '#51ADDA'] } },
  { code: 'MG', en: 'Madagascar', es: 'Madagascar', flag: { type: 'bicolorSplit', hoist: '#FFFFFF', top: '#FC3D32', bottom: '#007E3A' } },
  { code: 'MW', en: 'Malawi', es: 'Malaui', flag: { type: 'h3', colors: ['#111111', '#CE1126', '#339E35'], center: 'sun', centerColor: '#CE1126', centerY: 4.5 } },
  { code: 'MY', en: 'Malaysia', es: 'Malasia', flag: { type: 'hStripes', colors: ['#CC0001', '#FFFFFF'], count: 14, canton: { color: '#010066', symbol: 'crescent', symbolColor: '#FFCC00' } } },
  { code: 'MV', en: 'Maldives', es: 'Maldivas', flag: { type: 'crescent', bg: '#D21034', innerRect: '#007E3A', fg: '#FFFFFF' } },
  { code: 'ML', en: 'Mali', es: 'Malí', flag: { type: 'v3', colors: ['#14B53A', '#FCD116', '#CE1126'] } },
  { code: 'MT', en: 'Malta', es: 'Malta', flag: { type: 'v2', colors: ['#FFFFFF', '#CF142B'], center: 'cross', centerColor: '#B8B8B8', centerX: 4.5, centerY: 4 } },
  { code: 'MH', en: 'Marshall Islands', es: 'Islas Marshall', flag: { type: 'diag', c1: '#003893', c2: '#003893', band: '#DD7500', fimb: '#FFFFFF', dir: 'tr', emblem: 'sun', emblemColor: '#FFFFFF', emblemX: 5.5, emblemY: 4.5 } },
  { code: 'MR', en: 'Mauritania', es: 'Mauritania', flag: { type: 'h3', colors: ['#D01C1F', '#00A95C', '#D01C1F'], ratios: [1, 3, 1], center: 'uprightCrescent', centerColor: '#FFD700' } },
  { code: 'MU', en: 'Mauritius', es: 'Mauricio', flag: { type: 'hBands', bands: [{ color: '#EA2839', r: 1 }, { color: '#1A206D', r: 1 }, { color: '#FFD500', r: 1 }, { color: '#00A551', r: 1 }] } },
  { code: 'MX', en: 'Mexico', es: 'México', flag: { type: 'v3', colors: ['#006847', '#FFFFFF', '#CE1126'], center: 'eagle', centerColor: '#8B5A2B' } },
  { code: 'FM', en: 'Micronesia', es: 'Micronesia', flag: { type: 'micronesia' } },
  { code: 'MD', en: 'Moldova', es: 'Moldavia', flag: { type: 'v3', colors: ['#0046AE', '#FFD200', '#CC092F'], center: 'eagle', centerColor: '#8B5A2B' } },
  { code: 'MC', en: 'Monaco', es: 'Mónaco', flag: { type: 'monaco' } },
  { code: 'MN', en: 'Mongolia', es: 'Mongolia', flag: { type: 'v3', colors: ['#DA2032', '#0066B3', '#DA2032'], center: 'sun', centerColor: '#FFD900', centerX: 4 } },
  { code: 'ME', en: 'Montenegro', es: 'Montenegro', flag: { type: 'disc', bg: '#C40308', disc: '#D4AF37', ring: '#D4AF37' } },
  { code: 'MA', en: 'Morocco', es: 'Marruecos', flag: { type: 'starField', bg: '#C1272D', star: '#006233', hollow: true } },
  { code: 'MZ', en: 'Mozambique', es: 'Mozambique', flag: { type: 'triangle', stripes: ['#007168', '#FFFFFF', '#111111', '#FFFFFF', '#FCE100'], tri: '#D21034', star: '#FCE100' } },
  { code: 'MM', en: 'Myanmar', es: 'Myanmar', flag: { type: 'h3', colors: ['#FECB00', '#34B233', '#EA2839'], center: 'largeStar', centerColor: '#FFFFFF' } },
  { code: 'NA', en: 'Namibia', es: 'Namibia', flag: { type: 'diag', c1: '#003580', c2: '#009543', band: '#D21034', fimb: '#FFFFFF', dir: 'tr', emblem: 'sun', emblemColor: '#FFCE00', emblemX: 4.5, emblemY: 3.8 } },
  { code: 'NR', en: 'Nauru', es: 'Nauru', flag: { type: 'h3', colors: ['#002B7F', '#FFC61E', '#002B7F'], ratios: [5, 1, 5], center: 'star', centerColor: '#FFFFFF', centerX: 6.5, centerY: 12.2 } },
  { code: 'NP', en: 'Nepal', es: 'Nepal', flag: { type: 'nepal' } },
  { code: 'NL', en: 'Netherlands', es: 'Países Bajos', flag: { type: 'h3', colors: ['#AE1C28', '#FFFFFF', '#21468B'] } },
  { code: 'NZ', en: 'New Zealand', es: 'Nueva Zelanda', flag: { type: 'canton', bg: '#012169', canton: '#012169', symbol: 'union', starSide: '#C8102E' } },
  { code: 'NI', en: 'Nicaragua', es: 'Nicaragua', flag: { type: 'h3', colors: ['#0067C6', '#FFFFFF', '#0067C6'], center: 'emblem', centerColor: '#D4AF37' } },
  { code: 'NE', en: 'Niger', es: 'Níger', flag: { type: 'h3', colors: ['#E05206', '#FFFFFF', '#0DB02B'], center: 'disc', centerColor: '#E05206' } },
  { code: 'NG', en: 'Nigeria', es: 'Nigeria', flag: { type: 'v3', colors: ['#008751', '#FFFFFF', '#008751'] } },
  { code: 'MK', en: 'North Macedonia', es: 'Macedonia del Norte', flag: { type: 'macedonia' } },
  { code: 'NO', en: 'Norway', es: 'Noruega', flag: { type: 'nordic', bg: '#BA0C2F', cross: '#00205B', fimb: '#FFFFFF' } },
  { code: 'OM', en: 'Oman', es: 'Omán', flag: { type: 'bicolorSplit', hoist: '#DB161B', top: '#FFFFFF', mid: '#DB161B', bottom: '#008000' } },
  { code: 'PK', en: 'Pakistan', es: 'Pakistán', flag: { type: 'v2', colors: ['#FFFFFF', '#01411C'], ratio: 0.28, center: 'crescent', centerColor: '#FFFFFF', centerX: 15.2, centerY: 8 } },
  { code: 'PW', en: 'Palau', es: 'Palaos', flag: { type: 'disc', bg: '#0085CA', disc: '#FFD100', offset: -1.5 } },
  { code: 'PS', en: 'Palestine', es: 'Palestina', flag: { type: 'triangle', stripes: ['#111111', '#FFFFFF', '#007A3D'], tri: '#CE1126' } },
  { code: 'PA', en: 'Panama', es: 'Panamá', flag: { type: 'panama' } },
  { code: 'PG', en: 'Papua New Guinea', es: 'Papúa Nueva Guinea', flag: { type: 'diag', c1: '#111111', c2: '#CE1126', dir: 'br', emblem: 'stars', emblemColor: '#FCD116', emblemX: 6.5, emblemY: 11.5 } },
  { code: 'PY', en: 'Paraguay', es: 'Paraguay', flag: { type: 'h3', colors: ['#D52B1E', '#FFFFFF', '#0038A8'], center: 'circle', centerColor: '#FCD116' } },
  { code: 'PE', en: 'Peru', es: 'Perú', flag: { type: 'v3', colors: ['#D91023', '#FFFFFF', '#D91023'] } },
  { code: 'PH', en: 'Philippines', es: 'Filipinas', flag: { type: 'triangle', stripes: ['#0038A8', '#CE1126'], tri: '#FFFFFF', star: '#FCD116' } },
  { code: 'PL', en: 'Poland', es: 'Polonia', flag: { type: 'h2', colors: ['#FFFFFF', '#DC143C'] } },
  { code: 'PT', en: 'Portugal', es: 'Portugal', flag: { type: 'v2', colors: ['#006600', '#FF0000'], ratio: 0.4, center: 'shield', centerColor: '#FFCC00', centerX: 9.6 } },
  { code: 'QA', en: 'Qatar', es: 'Catar', flag: { type: 'serrated', hoist: '#FFFFFF', field: '#8D1B3D', teeth: 9 } },
  { code: 'RO', en: 'Romania', es: 'Rumania', flag: { type: 'v3', colors: ['#002B7F', '#FCD116', '#CE1126'] } },
  { code: 'RU', en: 'Russia', es: 'Rusia', flag: { type: 'h3', colors: ['#FFFFFF', '#0039A6', '#D52B1E'] } },
  { code: 'RW', en: 'Rwanda', es: 'Ruanda', flag: { type: 'h3', colors: ['#00A1DE', '#FAD201', '#20603D'], ratios: [2, 1, 1], center: 'sun', centerColor: '#FAD201', centerX: 18.8, centerY: 4 } },
  { code: 'KN', en: 'Saint Kitts & Nevis', es: 'San Cristóbal y Nieves', flag: { type: 'diag', c1: '#009E49', c2: '#CE1126', band: '#111111', fimb: '#FCD116', dir: 'tr', emblem: 'twoStars', emblemColor: '#FFFFFF', emblemX: 12, emblemY: 8 } },
  { code: 'LC', en: 'Saint Lucia', es: 'Santa Lucía', flag: { type: 'stLucia' } },
  { code: 'VC', en: 'St. Vincent & Gren.', es: 'San Vicente y Gran.', flag: { type: 'v3', colors: ['#0072C6', '#FCD116', '#009E60'], ratios: [1, 2, 1], center: 'emblem', centerColor: '#009E60' } },
  { code: 'WS', en: 'Samoa', es: 'Samoa', flag: { type: 'canton', bg: '#CE1126', canton: '#002B7F', symbol: 'stars', symbolColor: '#FFFFFF' } },
  { code: 'SM', en: 'San Marino', es: 'San Marino', flag: { type: 'h2', colors: ['#FFFFFF', '#5EB6E4'], center: 'shield', centerColor: '#D4AF37' } },
  { code: 'ST', en: 'São Tomé & Príncipe', es: 'Santo Tomé y Príncipe', flag: { type: 'triangle', stripes: ['#12AD2B', '#FFCE00', '#12AD2B'], tri: '#D21034', star2: '#111111' } },
  { code: 'SA', en: 'Saudi Arabia', es: 'Arabia Saudita', flag: { type: 'saudi' } },
  { code: 'SN', en: 'Senegal', es: 'Senegal', flag: { type: 'v3', colors: ['#00853F', '#FDEF42', '#E31B23'], center: 'star', centerColor: '#00853F' } },
  { code: 'RS', en: 'Serbia', es: 'Serbia', flag: { type: 'h3', colors: ['#C6363C', '#0C4076', '#FFFFFF'], center: 'shield', centerColor: '#F3D050', centerX: 8.5 } },
  { code: 'SC', en: 'Seychelles', es: 'Seychelles', flag: { type: 'seychelles' } },
  { code: 'SL', en: 'Sierra Leone', es: 'Sierra Leona', flag: { type: 'h3', colors: ['#1EB53A', '#FFFFFF', '#0072C6'] } },
  { code: 'SG', en: 'Singapore', es: 'Singapur', flag: { type: 'singapore' } },
  { code: 'SK', en: 'Slovakia', es: 'Eslovaquia', flag: { type: 'h3', colors: ['#FFFFFF', '#0B4EA2', '#EE1C25'], center: 'shield', centerColor: '#EE1C25', centerX: 8.2 } },
  { code: 'SI', en: 'Slovenia', es: 'Eslovenia', flag: { type: 'h3', colors: ['#FFFFFF', '#005DA4', '#ED1C24'], center: 'shield', centerColor: '#005DA4', centerX: 7, centerY: 5.5 } },
  { code: 'SB', en: 'Solomon Islands', es: 'Islas Salomón', flag: { type: 'diag', c1: '#0051BA', c2: '#215B33', band: '#FCD116', dir: 'tr', emblem: 'stars', emblemColor: '#FFFFFF', emblemX: 5, emblemY: 4 } },
  { code: 'SO', en: 'Somalia', es: 'Somalia', flag: { type: 'starField', bg: '#4189DD', star: '#FFFFFF' } },
  { code: 'ZA', en: 'South Africa', es: 'Sudáfrica', flag: { type: 'southAfrica' } },
  { code: 'SS', en: 'South Sudan', es: 'Sudán del Sur', flag: { type: 'triangle', stripes: ['#111111', '#FFFFFF', '#DA121A', '#FFFFFF', '#078930'], tri: '#0F47AF', star: '#FCDD09' } },
  { code: 'ES', en: 'Spain', es: 'España', flag: { type: 'h3', colors: ['#AA151B', '#F1BF00', '#AA151B'], ratios: [1, 2, 1], center: 'shield', centerColor: '#AA151B', centerX: 8.2 } },
  { code: 'LK', en: 'Sri Lanka', es: 'Sri Lanka', flag: { type: 'bicolorSplit', hoist: '#00534E', top: '#8D153A', bottom: '#8D153A', star: '#FFBE29', ratioTop: 0.35 } },
  { code: 'SD', en: 'Sudan', es: 'Sudán', flag: { type: 'triangle', stripes: ['#D21034', '#FFFFFF', '#111111'], tri: '#007229' } },
  { code: 'SR', en: 'Suriname', es: 'Surinam', flag: { type: 'hBands', bands: [{ color: '#377E3F', r: 2 }, { color: '#FFFFFF', r: 1 }, { color: '#B40A2D', r: 4 }, { color: '#FFFFFF', r: 1 }, { color: '#377E3F', r: 2 }], center: 'star', centerColor: '#ECC81D' } },
  { code: 'SE', en: 'Sweden', es: 'Suecia', flag: { type: 'nordic', bg: '#006AA7', cross: '#FECC00' } },
  { code: 'CH', en: 'Switzerland', es: 'Suiza', flag: { type: 'switzerland' } },
  { code: 'SY', en: 'Syria', es: 'Siria', flag: { type: 'h3', colors: ['#CE1126', '#FFFFFF', '#111111'], center: 'twoStars', centerColor: '#007A3D' } },
  { code: 'TW', en: 'Taiwan', es: 'Taiwán', flag: { type: 'canton', bg: '#FE0000', canton: '#000095', symbol: 'sun', symbolColor: '#FFFFFF' } },
  { code: 'TJ', en: 'Tajikistan', es: 'Tayikistán', flag: { type: 'h3', colors: ['#CC0000', '#FFFFFF', '#006600'], ratios: [2, 3, 2], center: 'crown', centerColor: '#F8C300' } },
  { code: 'TZ', en: 'Tanzania', es: 'Tanzania', flag: { type: 'diag', c1: '#1EB53A', c2: '#00A3DD', band: '#111111', fimb: '#FCD116', dir: 'tr' } },
  { code: 'TH', en: 'Thailand', es: 'Tailandia', flag: { type: 'hBands', bands: [{ color: '#A51931', r: 1 }, { color: '#FFFFFF', r: 1 }, { color: '#2D2A4A', r: 2 }, { color: '#FFFFFF', r: 1 }, { color: '#A51931', r: 1 }] } },
  { code: 'TL', en: 'Timor-Leste', es: 'Timor Oriental', flag: { type: 'triangle', stripes: ['#DC241F'], tri: '#111111', star: '#FFFFFF' } },
  { code: 'TG', en: 'Togo', es: 'Togo', flag: { type: 'hStripes', colors: ['#006A4E', '#FFCE00'], count: 5, canton: { color: '#D21034', symbol: 'star', symbolColor: '#FFFFFF' } } },
  { code: 'TO', en: 'Tonga', es: 'Tonga', flag: { type: 'canton', bg: '#C10000', canton: '#FFFFFF', symbol: 'cross', symbolColor: '#C10000' } },
  { code: 'TT', en: 'Trinidad & Tobago', es: 'Trinidad y Tobago', flag: { type: 'diag', c1: '#CE1126', c2: '#CE1126', band: '#111111', fimb: '#FFFFFF', dir: 'br' } },
  { code: 'TN', en: 'Tunisia', es: 'Túnez', flag: { type: 'tunisia' } },
  { code: 'TR', en: 'Türkiye', es: 'Turquía', flag: { type: 'crescent', bg: '#E30A17', fg: '#FFFFFF', sideStar: true } },
  { code: 'TM', en: 'Turkmenistan', es: 'Turkmenistán', flag: { type: 'turkmenistan' } },
  { code: 'TV', en: 'Tuvalu', es: 'Tuvalu', flag: { type: 'canton', bg: '#009CDE', canton: '#012169', symbol: 'union', starSide: '#FEDD00' } },
  { code: 'UG', en: 'Uganda', es: 'Uganda', flag: { type: 'hBands', bands: [{ color: '#111111', r: 1 }, { color: '#FCDC04', r: 1 }, { color: '#D90000', r: 1 }, { color: '#111111', r: 1 }, { color: '#FCDC04', r: 1 }, { color: '#D90000', r: 1 }], center: 'disc', centerColor: '#FFFFFF', centerColor2: '#D90000' } },
  { code: 'UA', en: 'Ukraine', es: 'Ucrania', flag: { type: 'h2', colors: ['#0057B7', '#FFD700'] } },
  { code: 'AE', en: 'UAE', es: 'Emiratos Árabes', flag: { type: 'bicolorSplit', hoist: '#FF0000', top: '#00732F', mid: '#FFFFFF', bottom: '#111111' } },
  { code: 'GB', en: 'United Kingdom', es: 'Reino Unido', flag: { type: 'uk' } },
  { code: 'US', en: 'United States', es: 'Estados Unidos', flag: { type: 'hStripes', colors: ['#B22234', '#FFFFFF'], count: 13, canton: { color: '#3C3B6E', symbol: 'stars', symbolColor: '#FFFFFF' } } },
  { code: 'UY', en: 'Uruguay', es: 'Uruguay', flag: { type: 'hStripes', colors: ['#FFFFFF', '#0038A8'], count: 9, canton: { color: '#FFFFFF', symbol: 'sun', symbolColor: '#FCD116' } } },
  { code: 'UZ', en: 'Uzbekistan', es: 'Uzbekistán', flag: { type: 'hBands', bands: [{ color: '#0099B5', r: 5 }, { color: '#CE1126', r: 0.8 }, { color: '#FFFFFF', r: 5 }, { color: '#CE1126', r: 0.8 }, { color: '#1EB53A', r: 5 }], topLeftCrescent: { color: '#FFFFFF', starsColor: '#FFFFFF' } } },
  { code: 'VU', en: 'Vanuatu', es: 'Vanuatu', flag: { type: 'triangle', stripes: ['#D21034', '#009543'], tri: '#111111', star: '#FDCE12' } },
  { code: 'VA', en: 'Vatican City', es: 'Ciudad del Vaticano', flag: { type: 'v2', colors: ['#FFE000', '#FFFFFF'], center: 'emblem', centerColor: '#D4AF37', centerX: 18 } },
  { code: 'VE', en: 'Venezuela', es: 'Venezuela', flag: { type: 'h3', colors: ['#FFCC00', '#00247D', '#CF142B'], center: 'stars', centerColor: '#FFFFFF' } },
  { code: 'VN', en: 'Vietnam', es: 'Vietnam', flag: { type: 'starField', bg: '#DA251D', star: '#FFFF00' } },
  { code: 'YE', en: 'Yemen', es: 'Yemen', flag: { type: 'h3', colors: ['#CE1126', '#FFFFFF', '#111111'] } },
  { code: 'ZM', en: 'Zambia', es: 'Zambia', flag: { type: 'bicolorSplit', hoist: '#198A00', top: '#198A00', bottom: '#DE2010', star: '#EF7D00' } },
  { code: 'ZW', en: 'Zimbabwe', es: 'Zimbabue', flag: { type: 'triangle', stripes: ['#319208', '#FFD200', '#DE2010', '#111111', '#DE2010', '#FFD200', '#319208'], tri: '#FFFFFF', star: '#DE2010' } },
] as const;

export const CIRCUIT_COUNTRY_CODE: Record<CircuitId, string> = {
  melbourne: 'AU',
  shanghai: 'CN',
  suzuka: 'JP',
  bahrain: 'BH',
  canada: 'CA',
  monaco: 'MC',
  barcelona: 'ES',
  austria: 'AT',
  silverstone: 'GB',
  spa: 'BE',
  portimao: 'PT',
  zandvoort: 'NL',
  hungaroring: 'HU',
  monza: 'IT',
  paulRicard: 'FR',
  hockenheim: 'DE',
  baku: 'AZ',
  istanbul: 'TR',
  sepang: 'MY',
  singapore: 'SG',
  austin: 'US',
  mexico: 'MX',
  interlagos: 'BR',
  abuDhabi: 'AE',
};

const COUNTRY_BY_CODE = new Map<string, CountryInfo>(
  WORLD_COUNTRIES.map((c) => [c.code, c])
);

export function isValidCountryCode(code: unknown): code is string {
  return typeof code === 'string' && COUNTRY_BY_CODE.has(code.trim().toUpperCase());
}

export function normalizeCountryCode(code: unknown, fallback = 'ES'): string {
  if (typeof code === 'string') {
    const upper = code.trim().toUpperCase();
    if (COUNTRY_BY_CODE.has(upper)) return upper;
  }
  return COUNTRY_BY_CODE.has(fallback) ? fallback : 'ES';
}

export function getCountryInfo(code: string | undefined, fallback = 'ES'): CountryInfo {
  const normalized = normalizeCountryCode(code, fallback);
  return COUNTRY_BY_CODE.get(normalized) ?? WORLD_COUNTRIES[0];
}

const REGION_DISPLAY_CACHE = new Map<LanguageCode, Intl.DisplayNames | null>();

function getRegionDisplayNames(lang: LanguageCode): Intl.DisplayNames | null {
  if (REGION_DISPLAY_CACHE.has(lang)) {
    return REGION_DISPLAY_CACHE.get(lang) ?? null;
  }
  let formatter: Intl.DisplayNames | null = null;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      formatter = new Intl.DisplayNames([lang], { type: 'region' });
    }
  } catch {
    formatter = null;
  }
  REGION_DISPLAY_CACHE.set(lang, formatter);
  return formatter;
}

export function getCountryName(
  code: string | undefined,
  lang: LanguageCode = 'es',
  fallback = 'ES'
): string {
  const info = getCountryInfo(code, fallback);
  if (lang === 'es') return info.es;
  if (lang === 'en') return info.en;
  const formatter = getRegionDisplayNames(lang);
  if (formatter) {
    try {
      const localized = formatter.of(info.code);
      if (localized && localized !== info.code) {
        return localized;
      }
    } catch {
      // Fallback below
    }
  }
  return info.en;
}
