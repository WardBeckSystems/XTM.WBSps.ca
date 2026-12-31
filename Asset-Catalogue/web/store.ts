/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * STORE (the sixth module of the face): the import and its quarantine, the ledger, the storage tiers, and the legal
 * hold of the picked asset.
 *
 * All of it is read only, but for the hold: SET HOLD asks who and why and places a hold; LIFT asks who, why and the
 * token of the Tap, sends the token with that one request and forgets it (WBSps.ca-Site-building-tools #144, #148,
 * #153, #154). The routes: /api/import, /api/ledger, /api/catalogue/tiers, /api/catalogue.
 *
 * Acronyms: UUID (Universally Unique Identifier).
 */
import { ask, send } from './tap';
import { groupOf, keyOf, keysOf, moduleOf, NARROW, screenIn, screenOf, show } from './parts';
import { fileName } from './words';
import type { Panel, Shared } from './shared';

interface ImportReply {
  error?: string | null; stores?: { store: string; open: boolean; assets?: number }[]; jobs?: { state: string }[];
  watch?: { waiting?: number; importing?: number; failed?: unknown[]; error?: string | null } | null;
}
interface QuarantineReply { quarantine?: { uuid: string | null; path: string; source_name?: string; reasons?: string[] }[]; closed?: string[] }
interface LedgerReply { state?: string; error?: string; missed?: number; scrub?: { running?: boolean; error?: string | null; run?: { started?: string; finished?: string | null } | null; problem_count?: number } }
interface TiersReply { tiers?: { name: string; speed: string; connected: boolean; reason?: string | null }[] }
interface HoldReply { hold?: string }

/** The day of a time of the Tap ("2026-12-31T08:41:06Z"), or the words for none. */
const dayOf = (time: string | null | undefined): string => (time ? time.slice(0, 10) : 'NEVER');

export function storePanel(shared: Shared): Panel {
  let imports: ImportReply | null = null, quarantine: QuarantineReply | null = null, ledger: LedgerReply | null = null, tiers: TiersReply | null = null;

  const element = moduleOf('STORE', 'Asset Store', 1,
    groupOf('IMPORT', screenOf('stores', 'Stores of the import', NARROW), screenOf('jobs', 'Import jobs', NARROW), screenOf('watch', 'Watch folder', NARROW)),
    groupOf('QUARANTINE', screenOf('quarantine', 'Files in the quarantine', NARROW, 'quarantine-list')),
    groupOf('LEDGER', screenOf('ledger', 'State of the ledger', NARROW), screenOf('checked', 'Last check of the recordings', NARROW), screenOf('problems', 'Mismatches of the last check', NARROW)),
    groupOf('TIERS', screenOf('tiers', 'Storage tiers', NARROW, 'tiers-list')),
    groupOf('HOLD', screenOf('held', 'Legal hold of the picked asset', NARROW),
      keysOf(keyOf('SET HOLD', 'hold-set', 'Place a legal hold on the picked asset: it asks who and why'), keyOf('LIFT', 'hold-lift', 'Lift the hold: a privileged action. It asks who, why and the token of the Tap, and does not keep the token')),
      keysOf(keyOf('LOOK', 'store-look', 'Read the import, the ledger and the tiers again'))));

  async function read(): Promise<void> {
    const [first, second, third, fourth] = await Promise.all([
      ask<ImportReply>('/api/import'), ask<QuarantineReply>('/api/import?quarantine=1'), ask<LedgerReply>('/api/ledger'), ask<TiersReply>('/api/catalogue/tiers'),
    ]);
    imports = first.error ? null : first.body;
    quarantine = second.error ? null : second.body;
    ledger = third.error ? null : third.body;
    tiers = fourth.error ? null : fourth.body;
    shared.paint();
  }
  /** Asks who and why, as each change of a hold needs. */
  async function whoAndWhy(what: string): Promise<{ by: string; why: string } | null> {
    const by = await shared.type(`${what}: YOUR NAME`, '', 32);
    if (!by) { shared.say(`${what} NEEDS A NAME`, 'caution'); return null; }
    const why = await shared.type(`${what}: WHY`, '', 64);
    if (!why) { shared.say(`${what} NEEDS A REASON`, 'caution'); return null; }
    return { by, why };
  }
  async function setHold(): Promise<void> {
    const uuid = shared.picked?.asset ? shared.picked.uuid : null;
    if (!uuid) { shared.say('PICK AN ASSET FIRST', 'caution'); return; }
    const said = await whoAndWhy('HOLD');
    if (!said) return;
    const answer = await send<HoldReply>('/api/catalogue', { action: 'hold', uuid, ...said });
    await shared.reload();
    shared.say(answer.error ? `NO HOLD: ${answer.error}` : 'HOLD PLACED', answer.error ? 'dead' : 'nominal');
  }
  async function liftHold(): Promise<void> {
    const own = shared.picked?.lifecycle?.holds.find((hold) => hold.through === 'itself') ?? shared.picked?.lifecycle?.holds[0];
    if (!own) { shared.say('THE PICKED ASSET HAS NO HOLD', 'caution'); return; }
    const said = await whoAndWhy('LIFT');
    if (!said) return;
    const token = await shared.type('LIFT: TOKEN OF THE TAP', '', 64);
    const answer = await send('/api/catalogue', { action: 'lift', hold: own.hold, ...said }, token);
    await shared.reload();
    shared.say(answer.error ? `NOT LIFTED: ${answer.error}` : 'HOLD LIFTED', answer.error ? 'dead' : 'nominal');
  }

  const actions: Panel['actions'] = {
    'store-look': () => read(),
    'hold-set': setHold,
    'hold-lift': liftHold,
    'quarantine-list': async (pressed) => {
      const files = quarantine?.quarantine ?? [];
      if (files.length) await shared.choose(pressed, 'QUARANTINE', files.map((file, place) => ({ value: String(place), label: `${file.source_name ?? fileName(file.path)}: ${(file.reasons ?? []).join(', ') || 'no reason given'}` })), '');
    },
    'tiers-list': async (pressed) => {
      const list = tiers?.tiers ?? [];
      if (list.length) await shared.choose(pressed, 'TIERS', list.map((tier) => ({ value: tier.name, label: `${tier.name} (${tier.speed}): ${tier.connected ? 'CONNECTED' : `AWAY${tier.reason ? `, ${tier.reason}` : ''}`}` })), '');
    },
  };

  function paintImport(): void {
    const stores = imports?.stores ?? [], open = stores.filter((store) => store.open).length;
    show(screenIn(element, 'stores'), !imports ? '-' : imports.error ? imports.error : `${open} OF ${stores.length} OPEN`, !imports ? 'off' : imports.error ? 'dead' : open === stores.length ? 'nominal' : 'caution');
    const running = (imports?.jobs ?? []).filter((job) => job.state === 'running' || job.state === 'waiting').length;
    show(screenIn(element, 'jobs'), !imports ? '-' : running ? `${running} JOB${running === 1 ? '' : 'S'} RUN` : 'NO JOB', running ? 'nominal' : 'off');
    const watch = imports?.watch;
    const watchWords = !imports ? '-' : !watch ? 'WATCH OFF' : watch.error ? `WATCH: ${watch.error}` : `WATCH ${watch.waiting ?? 0} WAIT`;
    show(screenIn(element, 'watch'), watchWords, !watch ? 'off' : watch.error || watch.failed?.length ? 'caution' : 'nominal');
    const held = quarantine?.quarantine?.length ?? 0, closed = quarantine?.closed?.length ?? 0;
    show(screenIn(element, 'quarantine'), !quarantine ? '-' : `${held} FILE${held === 1 ? '' : 'S'}${closed ? ' AND MORE' : ''}`, !quarantine ? 'off' : held || closed ? 'caution' : 'nominal');
    if (closed) screenIn(element, 'quarantine')!.title = `${held} in the open stores; ${closed} store(s) not open: their quarantine is not known`;
  }
  function paintLedger(): void {
    show(screenIn(element, 'ledger'), !ledger ? '-' : ledger.state === 'ready' ? 'READY' : ledger.error ?? 'UNAVAILABLE', !ledger ? 'off' : ledger.state === 'ready' ? 'nominal' : 'dead');
    const scrub = ledger?.scrub;
    const checked = !ledger ? '-' : scrub?.running ? 'CHECK RUNS' : `CHECKED ${dayOf(scrub?.run?.finished)}`;
    show(screenIn(element, 'checked'), checked, !ledger ? 'off' : scrub?.run?.finished || scrub?.running ? 'nominal' : 'caution');
    const problems = scrub?.problem_count ?? 0, missed = ledger?.missed ?? 0;
    show(screenIn(element, 'problems'), !ledger ? '-' : `${problems} MISMATCH${problems === 1 ? '' : 'ES'}`, !ledger ? 'off' : problems || missed ? 'dead' : 'nominal');
    if (ledger) screenIn(element, 'problems')!.title = `${problems} recordings differ from their checksum, are missing or cannot be read; ${missed} entries were missed${scrub?.error ? `; ${scrub.error}` : ''}`;
  }
  function paint(): void {
    paintImport();
    paintLedger();
    const list = tiers?.tiers ?? [], away = list.filter((tier) => !tier.connected).length;
    show(screenIn(element, 'tiers'), !tiers ? '-' : list.length ? `${list.length} TIER${list.length === 1 ? '' : 'S'}${away ? `, ${away} AWAY` : ''}` : 'NO TIER', !tiers || !list.length ? 'off' : away ? 'caution' : 'nominal');
    const lifecycle = shared.picked?.lifecycle;
    show(screenIn(element, 'held'), !lifecycle ? 'PICK AN ASSET' : lifecycle.held ? `HELD ${lifecycle.holds.length}` : 'NOT HELD', !lifecycle ? 'off' : lifecycle.held ? 'caution' : 'nominal');
    if (lifecycle?.held) screenIn(element, 'held')!.title = `HELD: ${lifecycle.reason ?? 'no reason given'}`;
  }

  return { element, paint, actions, refresh: read };
}
