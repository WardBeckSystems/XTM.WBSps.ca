/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The INTERCOM sheets of the SCHEMATIC: the crosspoint matrix, and the stations, IFBs and talkback keys.
 *
 * Why a separate file: the intercom is a matrix, not a console, so it has its own drawing. schematic-sheet-list.ts
 * uses it through schematic-sheets.ts.
 */

import { cut, svgText, inkLine, dot, decibelText, type JsonObject } from './schematic-ink';
import { mixer, vu, apiBus, type Strip, type Drawn } from './schematic-mixer';
import { pot, keySwitch, selector, readBack } from './schematic-racks';
import { escapeMarkup } from '../core/escape-markup';

// ───────────────────────── The intercom ─────────────────────────

/**
 * Draws the crosspoint matrix of the intercom: the sources in rows, the destinations in columns, a switch at each
 * crosspoint, and the far end of each destination.
 *
 * Why: the user asked for an intercom page (user, 2026-12-08: "the intercome needs a page as well").
 */
export function intercom(answer: JsonObject, sheetWidth = 2560): Drawn {
  const sources: string[] = answer.sources ?? [], destinations: string[] = answer.dests ?? [];
  const crosspoints: JsonObject = answer.xp ?? {};
  // Each panel has its own row and column (user, 2026-12-09: "the intercom matrix should be much larger"): 32 × 41.
  // The sheet is as wide as the columns need, so that their names are legible (minimum. 52). The notes are to their right.
  const apiTop = 110, matrixLeft = 360, matrixTop = 300, rowHeight = 30;
  const columnWidth = Math.max(52, Math.min(74, Math.floor((1860 - matrixLeft) / Math.max(1, destinations.length))));
  sheetWidth = Math.max(sheetWidth, matrixLeft + destinations.length * columnWidth + 700);
  const receiverFlowOf = (sourceName: string): string => {
    const slot = sourceName.toLowerCase();
    if (answer.rx?.[slot]) return answer.rx[slot].flow || 'NO SOURCE';
    if (sourceName === 'TALK') return 'OPERATOR MIC (hw)';
    if (/^MXL67/.test(sourceName)) return answer.router?.[sourceName] ?? '';
    return answer.rx?.[slot === 'program' ? 'program' : slot]?.flow ?? '';
  };
  let markup = apiBus(matrixLeft - 200, sheetWidth - 70, apiTop, '/api/coms', 'POST /api/coms {xp: {src, dst, on?, db?}} · {stn: {n, …}} · {ifb: {n, …}} · {rx: {slot: flow}}');
  markup += svgText(90, 74, 'INTERCOM · COMS · THE CROSSPOINT MATRIX', 'sc-head');
  // The network rail that the receivers come from.
  markup += inkLine(70, matrixTop - 40, 70, matrixTop + sources.length * rowHeight + 10, 'sc-ink sc-railline') + svgText(76, matrixTop - 48, 'AoIP NETWORK · MXL', 'sc-sub');
  const matrixRight = matrixLeft + destinations.length * columnWidth;
  sources.forEach((name, sourceIndex) => {
    const rowTop = matrixTop + sourceIndex * rowHeight;
    markup += dot(70, rowTop, 3) + inkLine(70, rowTop, matrixLeft - 110, rowTop, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    markup += svgText(matrixLeft - 104, rowTop + 4, escapeMarkup(name.replace(/^MXL67/, 'X67')), 'sc-pin sc-bold') /* the key stays MXL67-n */ + svgText(76, rowTop - 4, escapeMarkup(cut(receiverFlowOf(name), 30)), 'sc-tiny sc-mono');
    // The first row of each kind of panel shows its module.
    const kind = /^(LINE|PNL|STN)1$/.exec(name)?.[1];
    if (kind) markup += svgText(matrixLeft - 104, rowTop - 14, { LINE: 'M7887 LINES', PNL: 'M7880 PANELS', STN: 'M7886 TURRETS (MIC GATED)' }[kind]!, 'sc-micro sc-bold');
    markup += inkLine(matrixLeft - 40, rowTop, matrixRight, rowTop, 'sc-ink sc-busline');
    const sourceLevel = answer.src_dbfs?.[name];
    if (typeof sourceLevel === 'number' && sourceLevel > -100) markup += svgText(matrixLeft - 44, rowTop - 4, `${sourceLevel.toFixed(0)}`, 'sc-tiny', 'end');
  });
  destinations.forEach((name, destinationIndex) => {
    const columnLeft = matrixLeft + destinationIndex * columnWidth + columnWidth / 2, matrixBottom = matrixTop + sources.length * rowHeight;
    markup += inkLine(columnLeft, matrixTop - 30, columnLeft, matrixBottom + 10, 'sc-ink sc-busline') + svgText(columnLeft, matrixTop - 36, escapeMarkup(name), 'sc-pin sc-bold', 'middle');
    // The dotted control down each destination column.
    markup += dot(columnLeft + 10, apiTop + 6, 2) + inkLine(columnLeft + 10, apiTop + 6, columnLeft + 10, matrixBottom - 8, 'sc-api sc-faint');
    sources.forEach((sourceName, sourceIndex) => {
      const rowTop = matrixTop + sourceIndex * rowHeight, crosspoint = crosspoints[`${sourceName}>${name}`];
      if (!crosspoint) return;
      // The crosspoint: a switch from the row down onto the column.
      markup += `<circle cx="${columnLeft}" cy="${rowTop + 8}" r="2" class="sc-contact${crosspoint.on ? ' sc-on' : ''}"/>` + dot(columnLeft - 8, rowTop, 1.6);
      markup += crosspoint.on ? inkLine(columnLeft - 8, rowTop, columnLeft - 1, rowTop + 7, 'sc-ink sc-wiper') + svgText(columnLeft + 4, rowTop + 16, escapeMarkup(decibelText(crosspoint.db)), 'sc-tiny') : inkLine(columnLeft - 8, rowTop, columnLeft + 2, rowTop + 1, 'sc-ink sc-faint');
      if (crosspoint.on) markup += inkLine(columnLeft + 10, rowTop + 3, columnLeft - 3, rowTop + 3, 'sc-api');
    });
    // Out to its flow, with its meter.
    markup += vu(columnLeft, matrixBottom + 10, answer.dst_dbfs?.[name]);
    markup += inkLine(columnLeft, matrixBottom + 52, columnLeft, matrixBottom + 80, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    markup += `<text class="sc-t sc-tiny sc-mono" transform="translate(${columnLeft + 4} ${matrixBottom + 90}) rotate(90)">${escapeMarkup(answer.flows?.[name] ?? '')}</text>`;
    // What is at the far end (user, 2026-12-08: "each announcer turret and each module in the rack and each turret should
    // be on this"). Each panel has its own column (2026-12-09): LINE n its M494, `PNL` n its M7880, `STN` n its M7886
    // announcer turret. A talk bus and PARTY belong to the M451.
    const panelMatch = /^(LINE|PNL|STN)(\d)$/.exec(name);
    const ifb = /^IFB(\d)$/.exec(name)?.[1], auxiliaryNumber = /^AUX(\d)$/.exec(name)?.[1];
    const far = panelMatch ? [`${{ LINE: 'M7887', PNL: 'M7880', STN: 'M7886' }[panelMatch[1]!]} ${panelMatch[2]}`] : /^TB\d|PARTY/.test(name) ? ['M451'] : ifb ? [`M7889 ${ifb}`] : auxiliaryNumber ? [`M479 ${auxiliaryNumber}`] : [];
    far.forEach((farEnd, farIndex) => {
      const boxTop = matrixBottom + 250 + farIndex * 34;
      markup += inkLine(columnLeft, matrixBottom + 236 + farIndex * 34, columnLeft, boxTop - 2, 'sc-ink', ' marker-end="url(#sc-arrow)"') + `<rect x="${columnLeft - (columnWidth - 8) / 2}" y="${boxTop}" width="${columnWidth - 8}" height="22" class="sc-box"/>` + svgText(columnLeft, boxTop + 15, farEnd, 'sc-micro sc-bold', 'middle');
    });
  });
  // The modules of the rack around the matrix: the M494 of a line, the M451 of the talk buses, the M712M MATRIX itself (dashed).
  {
    const matrixBottom = matrixTop + sources.length * rowHeight;
    markup += `<rect x="${matrixLeft - 50}" y="${matrixTop - 64}" width="${matrixRight - matrixLeft + 60}" height="${matrixBottom - matrixTop + 84}" class="sc-box sc-anc"/>` + svgText(matrixLeft - 44, matrixTop - 70, 'M712M MATRIX', 'sc-tiny sc-bold');
    // The destination groups above the columns.
    let groupStart = 0;
    for (const [groupName, pattern] of [['TALK BUSES', /^TB/], ['LINES · M7887', /^LINE/], ['PANELS · M7880', /^PNL/], ['TURRETS · M7886', /^STN/], ['PARTY', /^PARTY/], ['IFB · M7889', /^IFB/], ['AUX', /^AUX/]] as [string, RegExp][]) {
      const groupWidth = destinations.filter((destination) => pattern.test(destination)).length;
      if (!groupWidth) continue;
      const groupLeft = matrixLeft + groupStart * columnWidth + 4, groupRight = matrixLeft + (groupStart + groupWidth) * columnWidth - 4;
      markup += inkLine(groupLeft, matrixTop - 56, groupRight, matrixTop - 56, 'sc-ink') + svgText((groupLeft + groupRight) / 2, matrixTop - 60, groupName, 'sc-micro sc-bold', 'middle');
      groupStart += groupWidth;
    }
    markup += svgText(matrixLeft - 104, matrixTop - 14, 'M451 OPERATOR', 'sc-micro');
    markup += svgText(matrixLeft + 2, matrixBottom + 252, 'AT THE FAR END', 'sc-tiny sc-bold', 'end');
  }
  return { width: sheetWidth, height: Math.max(matrixTop + sources.length * rowHeight + 420, 1400), body: markup, notes: [
    'ROWS = SOURCES (THE RECEIVERS), COLUMNS = DESTINATIONS. A CLOSED CROSSPOINT ROUTES THE ROW TO THE COLUMN AT ITS LEVEL.',
    'EVERY CROSSPOINT IS AN EXTERNAL CONTROL: POST /api/coms {xp: {src, dst, on, db}} (DOTTED).',
    'X67-1 … 6 ARE THE ROUTER\'S FLOWS INTO THE MATRIX; TB 1-4, LINE 1-8, PNL 1-8, PARTY AND AUX 1-4 GO OUT AS AES67.',
    'EVERY PANEL IS ITS OWN ENDPOINT: LINE n = M7887, PNL n = M7880, STN n = M7886 TURRET (3 CH: SPEAKER, HEADSET L, R); TB 1-4 AND PARTY ARE THE M451\'S BUSES.',
    'A TURRET\'S ROW IS ITS MIC, OPEN WHILE MIC ON OR TALKBACK; EVERY LINE, PANEL AND TURRET ON PARTY HEARS IT LESS ITS OWN VOICE.',
    'IFB n TALKS STRAIGHT INTO THAT IFB (ITS PROGRAM DUCKS); AUX n SUMS INTO THE FADERS\' AUX n BEFORE ITS M479.',
    'THE STATIONS, IFBs AND TALKBACK KEYS ARE ON THE NEXT SHEET.',
  ] };
}

/** The name given to turret n on the INTERCOM (xtm.coms.names `STN`<n>, for example TERRY), or ''. Why: the bunch carries it. */
function turretName(turretNumber: number): string {
  try { return String(JSON.parse(localStorage.getItem('xtm.coms.names') ?? '{}')?.[`STN${turretNumber}`] ?? '').trim(); } catch { return ''; }
}

/**
 * Draws the stations and IFBs of the intercom and the keys of the M451, as strips from the same URL (Uniform Resource Locator) bus.
 *
 * Why: they have a sheet of their own (user, 2026-12-09: "this is crammed up … add to a new page").
 */
export function intercomStations(answer: JsonObject, sheetWidth = 2560): Drawn {
  const strips: Strip[] = [
    // Each turret is one bunch (user, 2026-12-13: "the turret signal path to appear on the screen as one group"): its
    // strip carries its whole rack row in order: M7886 keys, M755 TALLY, the M467 GATE, M462B `EQ` and M466 `COMP` inserts
    // (chain, chain_live), the M466M METER, then its speaker and headset levels; a dashed box around it.
    ...(answer.stn ?? []).map((turret: JsonObject) => ({ title: `M7886 ${turret.n}`, label: turretName(turret.n) || `TURRET · STN ${turret.n}`, tape: !!turretName(turret.n), flow: turret.rx ?? '', body: `{stn: {n: ${turret.n}}}`, out: turret.flow, dbfs: turret.dbfs,
      group: `TURRET ${turret.n}${turretName(turret.n) ? ` · ${turretName(turret.n)}` : ''}`,
      controls: [keySwitch('mic', turret.mic), keySwitch('talkback', turret.talkback), selector('M755', turret.mic ? 'RED' : turret.talkback ? 'YELLOW' : 'GREEN'),
        ...((turret.chain ?? []) as string[]).map((insertModule) => keySwitch(`${/^M467/.test(insertModule) ? 'gate' : /^M462/.test(insertModule) ? 'eq' : 'comp'} ${insertModule}`, turret.chain_live)),
        { kind: 'meter' as const, key: 'M466M', value: 'M466M' },
        pot('spk_db', turret.spk_db), pot('hs_l_db', turret.hs_l_db), pot('hs_r_db', turret.hs_r_db)] })),
    ...(answer.ifb ?? []).map((feed: JsonObject) => ({ title: `M7889 ${feed.n}`, label: `ON ${feed.bus}`, body: `{ifb: {n: ${feed.n}}}`, out: feed.flow, dbfs: feed.dbfs, returnFeed: feed.ret || `TALENT ${feed.n} TALKBACK`,
      controls: [selector('order', (feed.order ?? []).filter(Boolean)[0] ?? '—'), pot('depth_db', feed.depth_db, -40, 0), readBack('live', String(feed.live ?? '—')), keySwitch('keyed', feed.keyed)] })),
    { title: 'M451', label: 'TALKBACK KEYS', body: '{op_talk…}', controls: [keySwitch('op_talk', answer.op_talk), keySwitch('prod_talk', answer.prod_talk), keySwitch('slate', answer.slate), pot('threshold_db', answer.threshold_db, -40, 0), pot('level_db', answer.level_db, -20, 10), readBack('gr', decibelText(answer.gr_db))] },
  ];
  const drawn = mixer({ api: '/api/coms', head: 'INTERCOM · STATIONS · IFB · TALKBACK KEYS', strips, buses: [] }, sheetWidth);
  return { ...drawn, notes: [
    'EACH DASHED BOX IS ONE TURRET: M7886 KEYS · M755 TALLY (GREEN OFF, RED MIC, YELLOW TALKBACK) · M467 GATE · M462B EQ · M466 COMP · M466M METER.',
    'M7886 n IS ANNOUNCER TURRET STN n, ITS OWN ROW AND COLUMN ON THE MATRIX: MIC ON / TALKBACK OPEN ITS MIC (ALSO OUT ALONE ON wbs-coms-mic n); SPEAKER AND HEADSET SIDES OF ITS OWN MIX AT THEIR LEVELS.',
    'EACH IFB: THE FIRST OPEN INPUT OF ITS ORDER IS HEARD OVER THE PROGRAM, WHICH DROPS BY depth_db WHILE IT TALKS.',
    'EACH IFB HAS A RETURN: THE TALENT\'S TALKBACK, BACK UP BESIDE ITS OUTPUT (RECEIVER RET 1 … 8).',
    'EVERY CONTROL IS EXTERNAL: POST /api/coms {stn: {n, …}} · {ifb: {n, …}} · {op_talk, prod_talk, slate, …} (DOTTED).',
  ] };
}
