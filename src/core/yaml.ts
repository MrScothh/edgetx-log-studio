/**
 * Minimal reader for EdgeTX model files (MODELS/model*.yml). They use a small YAML subset: two-space style
 * indentation, "key: value" scalars, "key: " opening a nested block, " -" opening a list item, double-quoted strings.
 * Anything else is read as a plain string.
 */
export type YamlValue = string | YamlMap | YamlValue[];
export interface YamlMap { [key: string]: YamlValue }

interface Line { indent: number; text: string }

function scalar(raw: string): string {
  const s = raw.trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1).replace(/\\"/g, '"');
  return s;
}

function parseBlock(lines: Line[], pos: { i: number }, indent: number): YamlValue {
  if (pos.i < lines.length && lines[pos.i].indent === indent && lines[pos.i].text.startsWith('-')) {
    const list: YamlValue[] = [];
    while (pos.i < lines.length && lines[pos.i].indent === indent && lines[pos.i].text.startsWith('-')) {
      const rest = lines[pos.i].text.slice(1).trim();
      pos.i++;
      if (rest) { list.push(scalar(rest)); continue; }
      const next = lines[pos.i];
      list.push(next && next.indent > indent ? parseBlock(lines, pos, next.indent) : {});
    }
    return list;
  }
  const map: YamlMap = {};
  while (pos.i < lines.length && lines[pos.i].indent === indent) {
    const { text } = lines[pos.i];
    const c = text.indexOf(':');
    if (c < 0 || text.startsWith('-')) { pos.i++; continue; }
    const key = scalar(text.slice(0, c));
    const rest = text.slice(c + 1);
    pos.i++;
    if (rest.trim() !== '') { map[key] = scalar(rest); continue; }
    const next = lines[pos.i];
    map[key] = next && next.indent > indent ? parseBlock(lines, pos, next.indent) : '';
  }
  return map;
}

export function parseYaml(text: string): YamlMap {
  const lines: Line[] = text.split(/\r?\n/)
    .filter((l) => l.trim() !== '' && !l.trim().startsWith('#'))
    .map((l) => ({ indent: l.length - l.trimStart().length, text: l.trim() }));
  const v = parseBlock(lines, { i: 0 }, lines.length ? lines[0].indent : 0);
  return Array.isArray(v) || typeof v === 'string' ? {} : v;
}

export function asMap(v: YamlValue | undefined): YamlMap {
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
export function asList(v: YamlValue | undefined): YamlValue[] {
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object') return Object.keys(v).sort((a, b) => Number(a) - Number(b)).map((k) => (v as YamlMap)[k]);
  return [];
}
export function str(v: YamlValue | undefined): string {
  return typeof v === 'string' ? v : '';
}
