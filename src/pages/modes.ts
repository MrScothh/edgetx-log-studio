/** Colours for the flight mode text the flight controller sends over CRSF (INAV and Betaflight). */
const FIXED: Record<string, string> = {
  MANU: '#8a8a8a', PASS: '#8a8a8a',
  ACRO: '#eb6834', AIR: '#eb6834',
  ANGL: '#2a78d6', HOR: '#6250d6', ANGH: '#6250d6',
  AH: '#1baf7a', ALTH: '#1baf7a', HOLD: '#1baf7a', POSH: '#1baf7a', LOTR: '#1baf7a', CRUZ: '#008300', CRSH: '#008300',
  RTH: '#e87ba4', WP: '#eda100', LAND: '#e87ba4', '!FS!': '#e34948', '!ERR': '#e34948',
  OK: '#b0b0b0', WAIT: '#b0b0b0', TURT: '#c98500', HRST: '#c98500', GEO: '#c98500',
};
const EXTRA = ['#199e70', '#9085e9', '#d55181', '#3987e5', '#c98500'];

export function modeColor(fm: string): string {
  const base = fm.replace(/[*!?]$/, '');
  if (FIXED[fm]) return FIXED[fm];
  if (FIXED[base]) return FIXED[base];
  let h = 0;
  for (const ch of base) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return EXTRA[h % EXTRA.length];
}
