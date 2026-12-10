/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** Human-readable YAML profile (.WBS) serialisation, parsing and download. */

import * as yaml from 'js-yaml';
import type { WbsConsoleConfig } from './config-types';

export function configToWbsYaml(config: WbsConsoleConfig): string {
  const yamlBody = yaml.dump(config, {
    indent: 2,
    lineWidth: -1,
    noRefs: true
  });

  const header = [
    '# ======================================================================',
    '# WARD-BECK SYSTEMS - CONSOLE PROFILE (.WBS): THE WHOLE CONSOLE',
    '# console / ballistics / pod22 / scope: the XTM-4 meter and POD-22',
    '# browser: racks, routes (ins and outs), selectors, scribble, masking tape (and its pencil), look',
    '# tap: the Audio Tap\'s saved state, every app (router, faders, intercom, carts, stage, racks …)',
    `# Exported: ${config.timestamp}`,
    '# Compatible with: https://xtm.wbsps.ca/',
    '# ======================================================================\n\n'
  ].join('\n');

  return header + yamlBody;
}

export function downloadYamlText(yamlContent: string, customFilename?: string): void {
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = customFilename || `WBS-Console-Config-${dateStr}.WBS`;

  const blob = new Blob([yamlContent], { type: 'text/yaml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 150);
}

export function parseWbsYamlText(yamlStr: string): WbsConsoleConfig {
  const loaded = yaml.load(yamlStr);
  if (!loaded || typeof loaded !== 'object') {
    throw new Error('Invalid YAML configuration file format.');
  }
  const c = loaded as Partial<WbsConsoleConfig>;
  if (!c.console && !c.ballistics && !c.scope) {
    throw new Error('Unrecognized WBS configuration structure: missing console, ballistics, or scope blocks.');
  }
  return loaded as WbsConsoleConfig;
}
