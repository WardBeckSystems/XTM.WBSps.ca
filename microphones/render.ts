/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The microphone drawings: which body and polar patterns a catalogue record has (by the rules of drawings.json), and
 * one SVG (Scalable Vector Graphics) drawing of a body with its patterns. The file formats are in README.md.
 *
 * Why it is plain string handling: it runs the same in the browser and in Node (tools/build-mics.mjs). Node runs
 * this TypeScript file directly, so it uses only type syntax that can be erased.
 *
 * Used by: src/modules/mic-drawings.ts (renderPatterns) and tools/build-mics.mjs (bodyOf, patternsOf).
 */
import { escapeMarkup } from '../src/core/escape-markup.ts';

/** The part of a microphones.json record that the rules read. A rule can name any field by a dotted path. */
export interface MicrophoneRecord {
  classification?: { pattern_icons?: string[] | null; [field: string]: unknown };
  [field: string]: unknown;
}

/** A `when` object of drawings.json: every key must match. */
export interface Condition { [field: string]: unknown }

export interface DrawingRules {
  bodies: { body: string; when?: Condition }[];
  patterns: {
    names: Record<string, string[] | Record<string, string[]>>;
    byBody?: Record<string, { replace?: Record<string, string>; empty?: string[] }>;
    flags?: { when?: Condition; add: string; ifNone?: string[]; ifFewer?: number }[];
    empty?: string[];
  };
}

/** A plain name is a field of record.classification; a dotted name is a path from the record itself. */
function fieldOf(record: MicrophoneRecord, name: string): unknown {
  if (!name.includes('.')) return record.classification?.[name];
  return name.split('.').reduce<unknown>((value, part) => (value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined), record);
}

/** A wanted list matches any of its items, a list field matches by any of its items, and null matches a missing field. */
function valueMatches(value: unknown, wanted: unknown): boolean {
  if (Array.isArray(wanted)) return wanted.some((each) => valueMatches(value, each));
  if (Array.isArray(value)) return value.includes(wanted);
  return wanted === null ? value === null || value === undefined : value === wanted;
}

/** A key that ends in `~` searches the field's text with a regular expression, in any letter case. */
function textMatches(value: unknown, source: string): boolean {
  const expression = new RegExp(source, 'i');
  const texts: unknown[] = Array.isArray(value) ? value : [value];
  return texts.some((text) => text !== null && text !== undefined && expression.test(String(text)));
}

function matches(record: MicrophoneRecord, condition: Condition = {}): boolean {
  return Object.entries(condition).every(([key, wanted]) => {
    if (key === 'not') return !matches(record, wanted as Condition);
    if (key.endsWith('~')) return textMatches(fieldOf(record, key.slice(0, -1)), wanted as string);
    return valueMatches(fieldOf(record, key), wanted);
  });
}

/** Gives the body of a catalogue record (the first rule that matches), or null. */
export function bodyOf(record: MicrophoneRecord, rules: DrawingRules): string | null {
  return rules.bodies.find((rule) => matches(record, rule.when))?.body ?? null;
}

/** Gives the polar patterns of a catalogue record, in the order the record lists them, each one time. */
export function patternsOf(record: MicrophoneRecord, rules: DrawingRules, body: string | null = bodyOf(record, rules)): string[] {
  const { names, byBody, flags = [], empty = [] } = rules.patterns;
  const bodyRules = byBody?.[body ?? ''] ?? {};
  const mapped = (record.classification?.pattern_icons ?? []).flatMap((icon) => {
    const entry = names[icon];
    if (!entry) return [];
    return Array.isArray(entry) ? entry : entry[body ?? ''] ?? entry['*'] ?? [];
  });
  const patterns = new Set(mapped.map((name) => bodyRules.replace?.[name] ?? name));
  for (const flag of flags) {
    if (!matches(record, flag.when)) continue;
    if (flag.ifNone?.some((name) => patterns.has(name))) continue;
    if (flag.ifFewer !== undefined && patterns.size >= flag.ifFewer) continue;
    patterns.add(flag.add);
  }
  return patterns.size ? [...patterns] : [...(bodyRules.empty ?? empty)];
}

/** One drawing file taken apart: the attributes of its root element, what is inside it, and its view box. */
interface Drawing { attributes: Record<string, string>; content: string; viewBox: [number, number, number, number] }

function readDrawing(source: string): Drawing {
  const rootTag = /<svg\b([^>]*)>/i.exec(source);
  if (!rootTag) throw new Error('not an SVG drawing');
  const attributes: Record<string, string> = {};
  for (const [, name, doubleQuoted, singleQuoted] of rootTag[1]!.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attributes[name!] = doubleQuoted ?? singleQuoted!;
  const closingTag = source.lastIndexOf('</svg>');
  // the drawing's own title and comments stay out: the composed drawing has one title
  const content = source.slice(rootTag.index + rootTag[0].length, closingTag < 0 ? undefined : closingTag)
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '').replace(/<!--[\s\S]*?-->/g, '').trim();
  return { attributes, content, viewBox: numbersOf(attributes.viewBox || '0 0 100 100') as Drawing['viewBox'] };
}

const numbersOf = (text: string): number[] => text.trim().split(/[\s,]+/).map(Number);

const rounded = (value: number): number => Number(value.toFixed(2));

/** The root attributes that describe the file, not the look: they do not go to the group that replaces the root. */
const NOT_CARRIED = /^(xmlns(:\w+)?|viewBox|width|height|class|style|id|data-[\w-]+|version|x|y)$/;

/** The look of a drawing's root (fill, stroke …), as attributes for the group that replaces it. */
const lookOf = (drawing: Drawing): string => Object.entries(drawing.attributes)
  .filter(([name]) => !NOT_CARRIED.test(name))
  .map(([name, value]) => ` ${name}="${escapeMarkup(value)}"`)
  .join('');

/** Puts `prefix` before every identifier of a drawing and before each reference to it, so drawings can share one page. */
function prefixIdentifiers(content: string, prefix: string): string {
  const identifiers = new Set([...content.matchAll(/\bid\s*=\s*"([^"]+)"/g)].map((found) => found[1]!));
  if (!identifiers.size) return content;
  return content
    .replace(/\bid\s*=\s*"([^"]+)"/g, (_whole, identifier: string) => `id="${prefix}${identifier}"`)
    .replace(/url\(\s*#([^)\s]+)\s*\)/g, (whole, identifier: string) => (identifiers.has(identifier) ? `url(#${prefix}${identifier})` : whole))
    .replace(/((?:xlink:)?href\s*=\s*")#([^"]+)"/g, (whole, start: string, identifier: string) => (identifiers.has(identifier) ? `${start}#${prefix}${identifier}"` : whole));
}

/** The reference circle and the axis tick of a pattern. */
const GUIDE_ELEMENT = /<(\w+)\b[^>]*\bclass="(?:ref|axis)"[^>]*?(\/>|>[\s\S]*?<\/\1>)/g;

/** Body units from the capsule to the 0 decibel circle, and the radius of that circle in a pattern file. */
const REACH = 70, PATTERN_RADIUS = 80;
/** The space around the drawing, and how strong the patterns behind the first one are. */
const MARGIN = 4, FAINT_OPACITY = 0.35;

let drawingCount = 0;

/**
 * Draws one body with its polar patterns: the first pattern solid and on top, the others faint behind it (a
 * switchable microphone). `idPrefix` keeps the identifiers of two drawings on one page apart.
 */
export function renderPatterns(bodyDrawing: string, patternDrawings: string[] = [], options: { idPrefix?: string } = {}): string {
  const body = readDrawing(bodyDrawing);
  const prefix = options.idPrefix ?? `mic${++drawingCount}-`;
  const [viewLeft, viewTop, viewWidth, viewHeight] = body.viewBox;
  const capsule = body.attributes['data-capsule'];
  const [capsuleHorizontal, capsuleVertical] = (capsule ? numbersOf(capsule) : [viewLeft + viewWidth / 2, viewTop + viewHeight / 4]) as [number, number];
  const axis = Number(body.attributes['data-axis'] || 0) || 0;
  const radians = (axis * Math.PI) / 180, cosine = Math.cos(radians), sine = Math.sin(radians);
  const scale = REACH / PATTERN_RADIUS;

  let left = viewLeft, top = viewTop, right = viewLeft + viewWidth, bottom = viewTop + viewHeight;
  const names: string[] = [], layers: string[] = [];
  patternDrawings.filter(Boolean).forEach((source, position) => {
    const pattern = readDrawing(source);
    // the drawing grows until the pattern's own view box, scaled and turned to the axis, fits
    const [patternLeft, patternTop, patternWidth, patternHeight] = pattern.viewBox;
    for (const horizontal of [patternLeft, patternLeft + patternWidth]) {
      for (const vertical of [patternTop, patternTop + patternHeight]) {
        const turnedHorizontal = capsuleHorizontal + scale * (horizontal * cosine - vertical * sine);
        const turnedVertical = capsuleVertical + scale * (horizontal * sine + vertical * cosine);
        left = Math.min(left, turnedHorizontal); right = Math.max(right, turnedHorizontal);
        top = Math.min(top, turnedVertical); bottom = Math.max(bottom, turnedVertical);
      }
    }
    const name = pattern.attributes['data-pattern'] || `pattern${position}`;
    names.push(name);
    const behind = position > 0;
    let content = prefixIdentifiers(pattern.content, `${prefix}p${position}-`);
    if (behind) content = content.replace(GUIDE_ELEMENT, '');
    // put at the front of the list, so the first pattern is drawn last: on top
    layers.unshift(`<g class="mic-pattern${behind ? ' mic-pattern-alt' : ''}" data-pattern="${escapeMarkup(name)}"${behind ? ` opacity="${FAINT_OPACITY}"` : ''}`
      + ` transform="translate(${rounded(capsuleHorizontal)} ${rounded(capsuleVertical)}) rotate(${rounded(axis)}) scale(${rounded(scale)})"${lookOf(pattern)}>${content}</g>`);
  });

  left -= MARGIN; top -= MARGIN; right += MARGIN; bottom += MARGIN;
  const bodyName = body.attributes['data-body'] || 'body';
  const title = names.length ? `${bodyName}, ${names.join(' / ')}` : bodyName;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${rounded(left)} ${rounded(top)} ${rounded(right - left)} ${rounded(bottom - top)}" class="mic" role="img"`
    + ` data-body="${escapeMarkup(bodyName)}" data-patterns="${escapeMarkup(names.join(' '))}"><title>${escapeMarkup(title)}</title>${layers.join('')}`
    + `<g class="mic-body"${lookOf(body)}>${prefixIdentifiers(body.content, `${prefix}b-`)}</g></svg>`;
}
