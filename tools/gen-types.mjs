#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * gen-types.mjs: makes the TypeScript types of a module's Tap API (Application Programming Interface) from the JSON (JavaScript Object Notation) Schema of its Rust crate (#22).
 *
 * Each module repository in SCHEMAS has rust/schema/<name>.schema.json and <name>-post.schema.json. Its tests
 * `schema_is_current` and `post_schema_is_current` (cargo test in the Tap) write them from the Rust structs of the GET
 * reply (types.rs) and of the POST body (body.rs), with serde + schemars. This tool writes <repository>/web/api-types.ts from
 * them. The face imports its types from there.
 *
 * Why: one typed state for the faces and the crates. A Rust field renamed changes the schema, then this file, then
 * `npx tsc --noEmit` fails wherever a face reads the old name. CI runs this tool before tsc.
 *
 * The converter knows the subset of JSON Schema (draft 7) that schemars 0.8 writes: objects with properties and
 * required, maps (additionalProperties), arrays, string enums, "type": [T, "null"] (Option), `$ref` to #/definitions,
 * allOf with one `$ref`, and anyOf / oneOf (a union). Anything else is an error, so a new shape is not typed as
 * `unknown` without notice. A type in both schemas of a repository (one Rust type used by the reply and the body) is
 * declared once. No npm package: the XTM (Ward-Beck XTM console) keeps its dependencies few.
 *
 * Usage: node tools/gen-types.mjs           write the files
 *        node tools/gen-types.mjs --check   exit 1 when a file is not current (writes nothing)
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The XTM root. Why: the module repositories are submodules at the root. */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The modules that have a typed API: repository → schema files (rust/schema/): the GET reply, then the POST body. Why: #22
 *  types one module at a time; a module joins here when its crate has types.rs, body.rs and the two schemas. */
const SCHEMAS = {
  'SUB MODULE - Faders.WBSps.ca': ['faders.schema.json', 'faders-post.schema.json'],
  'SUB MODULE - COMS.WBSps.ca': ['coms.schema.json', 'coms-post.schema.json'],
  'SUB MODULE - PreMix.WBSps.ca': ['premix.schema.json', 'premix-post.schema.json'],
  'SUB MODULE - CLD.WBSps.ca': ['cld.schema.json', 'cld-post.schema.json'],
  'SUB MODULE - ANC.WBSps.ca': ['captions.schema.json', 'captions-post.schema.json'],
  'SUB MODULE - Captioner.WBSps.ca': ['c303.schema.json', 'c303-post.schema.json'],
  'SUB MODULE - Timer.WBSps.ca': ['timer.schema.json', 'timer-post.schema.json'],
  'SUB MODULE - A566.WBSps.ca': ['a566.schema.json', 'a566-post.schema.json'],
};

/** The copyright line of every generated file. Why: each source file carries it (tools/stamp-copyright.mjs). */
const COPYRIGHT = '/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */';

/**
 * Gives a JSDoc comment for a description, at an indent ('' when there is none).
 *
 * Why: the documentation comments of the Rust fields go on to the TypeScript types, so the face sees them on hover.
 */
function documentation(text, indent) {
  if (!text) return '';
  const lines = text.replace(/\*\//g, '* /').split('\n');
  if (lines.length === 1) return `${indent}/** ${lines[0]} */\n`;
  return `${indent}/**\n${lines.map((line) => `${indent} *${line ? ` ${line}` : ''}`).join('\n')}\n${indent} */\n`;
}

/**
 * Gives the TypeScript type of one schema node.
 *
 * Why: each property, item and map value is a schema node. `where` names the node in an error.
 */
function typescriptType(schema, where) {
  if (schema.$ref) {
    const match = /^#\/definitions\/(\w+)$/.exec(schema.$ref);
    if (!match) throw new Error(`${where}: $ref ${schema.$ref} is not #/definitions/<Name>`);
    return match[1];
  }
  if (schema.allOf) {
    if (schema.allOf.length !== 1) throw new Error(`${where}: allOf with ${schema.allOf.length} parts`);
    return typescriptType(schema.allOf[0], where);
  }
  // anyOf: an untagged enum. oneOf: an enum whose variants have documentation comments (schemars writes one string enum each).
  const union = schema.anyOf ?? schema.oneOf;
  if (union) return union.map((member, memberIndex) => typescriptType(member, `${where}|${memberIndex}`)).join(' | ');
  if (schema.enum) return schema.enum.map((value) => JSON.stringify(value)).join(' | ');
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  return types.map((typeName) => one(schema, typeName, where)).join(' | ');
}

/**
 * Gives the TypeScript type of a schema node for one of its JSON types.
 *
 * Why: an Option is "type": [T, "null"]; each part becomes one member of a union.
 */
function one(schema, typeName, where) {
  switch (typeName) {
    case 'string': return 'string';
    case 'integer': case 'number': return 'number';
    case 'boolean': return 'boolean';
    case 'null': return 'null';
    case 'array': {
      if (!schema.items || Array.isArray(schema.items)) throw new Error(`${where}: an array needs one "items" schema`);
      const item = typescriptType(schema.items, `${where}[]`);
      return /[|&]/.test(item) ? `(${item})[]` : `${item}[]`;
    }
    case 'object':
      if (schema.properties) return body(schema, where, '');
      if (schema.additionalProperties && typeof schema.additionalProperties === 'object') return `Record<string, ${typescriptType(schema.additionalProperties, `${where}{}`)}>`;
      throw new Error(`${where}: an object without properties or additionalProperties`);
    default: throw new Error(`${where}: type ${JSON.stringify(typeName)} is not known`);
  }
}

/**
 * Gives the body `{ … }` of an object type: each property with its comment, optional when it is not required.
 *
 * Why: the interfaces and inline objects share it.
 */
function body(schema, where, indent) {
  const required = new Set(schema.required ?? []);
  const inner = `${indent}  `;
  const properties = Object.entries(schema.properties ?? {}).map(([key, value]) => {
    const propertyName = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
    return `${documentation(value.description, inner)}${inner}${propertyName}${required.has(key) ? '' : '?'}: ${typescriptType(value, `${where}.${key}`)};`;
  });
  return `{\n${properties.join('\n')}\n${indent}}`;
}

/**
 * Gives one named type: an interface for an object with properties, else a type alias.
 *
 * Why: the root and each definition of the schema become one exported type.
 */
function declare(name, schema) {
  const head = documentation(schema.description, '');
  if (schema.type === 'object' && schema.properties) return `${head}export interface ${name} ${body(schema, name, '')}\n`;
  return `${head}export type ${name} = ${typescriptType(schema, name)};\n`;
}

/**
 * Gives the text of web/api-types.ts for the schema files of one repository.
 *
 * Why: one generated file in each repository; the face imports from it.
 */
function generate(repository, files) {
  const out = [COPYRIGHT, '/**',
    ` * GENERATED by XTM (Ward-Beck XTM console) tools/gen-types.mjs from ${files.map((file) => `rust/schema/${file}`).join(', ')}: do not edit.`,
    ' *',
    ' * The types of the Tap API (Application Programming Interface) of this module, from its Rust structs (rust/src/types.rs). After a change there:',
    ` * \`WBS_SCHEMA_BLESS=1 cargo test schema_is_current\` in the Tap, then \`node tools/gen-types.mjs\` in the XTM.`,
    ' */', ''];
  const seen = new Map();
  for (const file of files) {
    const schemaFile = JSON.parse(readFileSync(join(ROOT, repository, 'rust/schema', file), 'utf8'));
    if (!schemaFile.title) throw new Error(`${repository}/${file}: the root schema has no title`);
    const all = [[schemaFile.title, schemaFile], ...Object.entries(schemaFile.definitions ?? {})];
    for (const [name, definition] of all) {
      // The same Rust type in the reply and the body: declared once. Two different types of one name: an error.
      const text = JSON.stringify(definition);
      if (seen.has(name)) {
        if (seen.get(name) === text) continue;
        throw new Error(`${repository}: two schema types are named ${name}`);
      }
      seen.set(name, text);
      out.push(declare(name, definition));
    }
  }
  return out.join('\n');
}

const check = process.argv.includes('--check');
let stale = 0;
for (const [repository, files] of Object.entries(SCHEMAS)) {
  // A submodule pointer from before its schema (the face then has no api-types.ts to read): nothing to make yet.
  if (!files.every((file) => existsSync(join(ROOT, repository, 'rust/schema', file)))) {
    console.log(`skip ${repository}: no rust/schema/${files.join(', ')} at this commit`);
    continue;
  }
  const destination = join(ROOT, repository, 'web/api-types.ts');
  const text = generate(repository, files);
  const old = existsSync(destination) ? readFileSync(destination, 'utf8') : '';
  if (old === text) continue;
  if (check) {
    console.log(`STALE ${repository}/web/api-types.ts: run node tools/gen-types.mjs`);
    stale++;
  } else {
    writeFileSync(destination, text);
    console.log(`wrote ${repository}/web/api-types.ts`);
  }
}
process.exit(stale ? 1 : 0);
