/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-command.mjs: reads one line of `checks` in a module's test/module-test.json: a node script that the module runs.
 *
 * Why: the folders of the modules have spaces in their names (SUB MODULE - ...), so a split at the spaces reads a
 * command wrongly. A path may be in quotation marks. Without them, the path of the script ends at its .mjs, .js or .ts.
 *
 * Used by: module-test.mjs (runs it) and module-interface.mjs (what the module takes).
 */

/** Gives { program, script, argumentList }: the script, or '' when there is none, and all that follows the program. */
export function readCheckCommand(command) {
  if (/["']/.test(command)) {
    const [program = '', ...argumentList] = [...command.matchAll(/"([^"]*)"|'([^']*)'|([^\s"']+)/g)].map(([, double, single, plain]) => double ?? single ?? plain);
    return { program, script: argumentList.find((argument) => !argument.startsWith('-')) ?? '', argumentList };
  }
  const [, program = '', options = '', script = '', rest = ''] = /^(\S+)((?:\s+-\S+)*)(?:\s+(.*?\.(?:m?js|ts))(?=\s|$))?(.*)$/.exec(command.trim()) ?? [];
  return { program, script, argumentList: [...options.split(/\s+/), script, ...rest.split(/\s+/)].filter(Boolean) };
}
