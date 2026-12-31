/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * AUDITION (the third module of the face): the picked asset on player 1 of the Audio Tap, MATCH, and A/B inside its
 * version stack.
 *
 * MATCH is the equal loudness of the Tap at playback (WBSps.ca-Site-building-tools #155): the key shows whether it is
 * on, and the screen beside it says the gain, or why there is none. COMPARE loads two members of the stack into
 * players 1 and 2, sample on sample (#158); A and B choose which one is heard. The players run in the Tap: this module
 * reads them each second while it shows.
 *
 * Acronyms: UUID (Universally Unique Identifier).
 */
import { ask, send } from './tap';
import { groupOf, keyIn, keyOf, keysOf, light, moduleOf, NARROW, screenIn, screenOf, show } from './parts';
import { clockWords, short } from './words';
import type { Panel, Shared } from './shared';

interface MatchReply { on: boolean; state: string; gain_decibels: number; held_by_peak: boolean; reason: string | null }
interface PlayerReply { player: number; state: string; uuid: string | null; position: number | null; last_sample: number | null; error: string | null; match: MatchReply }
interface PlayersReply { sample_rate?: number; players?: PlayerReply[]; compare?: { players: [number, number]; chosen: number; aligned: boolean; equally_loud: boolean } | null }
interface Member { uuid: string; role: string; is_current?: boolean }
interface StackReply { uuid: string; titles?: { text: string }[]; members: Member[] }
interface ComparedReply { aligned_by?: string; notes?: string[]; level?: { difference?: number | null; louder?: string | null } }

/** What the MATCH screen says. */
export function matchWords(match: MatchReply | undefined): string {
  if (!match) return '-';
  if (match.state === 'not measured') return 'NOT MEASURED';
  if (!match.on) return 'MATCH OFF';
  return `${match.gain_decibels >= 0 ? '+' : ''}${match.gain_decibels.toFixed(1)} DB${match.held_by_peak ? ' PEAK' : ''}`;
}

export function auditionPanel(shared: Shared): Panel {
  let players: PlayersReply = {};
  let stack: StackReply | null = null;
  let sides: [string, string] = ['', ''];
  let compared: ComparedReply | null = null;

  const element = moduleOf('AUDITION', 'Asset Audition', 1,
    groupOf('PLAYER 1', screenOf('player', 'Player state', NARROW), screenOf('position', 'Position', NARROW),
      keysOf(keyOf('LOAD', 'player-load', 'Load the picked asset into player 1 of the Tap'), keyOf('EMPTY', 'player-unload', 'Empty the players of this module')),
      keysOf(keyOf('PLAY', 'player-play', 'Start: both players when two are compared'), keyOf('STOP', 'player-stop', 'Stop; the place is kept'))),
    groupOf('LOUDNESS', keysOf(keyOf('MATCH', 'player-match', 'MATCH: equal loudness at playback from the stored measurement, held by the true peak. Lit: on. No file is changed')), screenOf('match', 'Match gain', NARROW)),
    groupOf('STACK', screenOf('stack', 'Version stack', NARROW),
      screenOf('first', 'A: first of the comparison', NARROW, 'stack-first'), screenOf('second', 'B: second of the comparison', NARROW, 'stack-second'),
      keysOf(keyOf('COMPARE', 'stack-compare', 'Load A and B into players 1 and 2, sample on sample')),
      keysOf(keyOf('A', 'choose-first', 'Hear A; the switch has no gap'), keyOf('B', 'choose-second', 'Hear B; the switch has no gap')),
      screenOf('compared', 'How the two lie beside each other', NARROW)));

  const first = (): PlayerReply | undefined => players.players?.find((player) => player.player === 1);
  const memberWords = (uuid: string): string => {
    const member = stack?.members.find((each) => each.uuid === uuid);
    return member ? `${member.role} ${short(uuid)}` : '-';
  };

  /** Sends one order to the players and shows what they say. */
  async function order(body: Record<string, unknown>): Promise<void> {
    const answer = await send<PlayersReply>('/api/recording-player', body);
    if (answer.error) { shared.say(`PLAYER: ${answer.error}`, 'dead'); return; }
    if (answer.body.players) players = answer.body;
    shared.paint();
  }
  async function pickSide(pressed: HTMLElement, side: 0 | 1): Promise<void> {
    if (!stack) { shared.say('THE PICKED ASSET IS IN NO STACK', 'caution'); return; }
    const choices = stack.members.map((member) => ({ value: member.uuid, label: `${member.role.toUpperCase()} ${short(member.uuid)}${member.is_current ? ' CURRENT' : ''}`, title: member.uuid }));
    sides[side] = await shared.choose(pressed, side ? 'B' : 'A', choices, sides[side]);
    compared = null;
    shared.paint();
  }
  async function compare(): Promise<void> {
    if (!stack || !sides[0] || !sides[1] || sides[0] === sides[1]) { shared.say('COMPARE NEEDS TWO DIFFERENT MEMBERS OF A STACK AT A AND B', 'caution'); return; }
    const answer = await send<ComparedReply>('/api/catalogue/stacks', { action: 'compare', stack: stack.uuid, first: sides[0], second: sides[1], match: !!first()?.match.on });
    if (answer.error) { shared.say(`COMPARE: ${answer.error}`, 'dead'); return; }
    compared = answer.body;
    await tick();
  }
  const load = (): void | Promise<void> => {
    const picked = shared.picked;
    if (!picked?.asset) { shared.say('PICK AN ASSET FIRST', 'caution'); return; }
    const part = shared.audition?.uuid === picked.uuid && shared.audition.is_part ? shared.audition : null;
    return order({ action: 'load', player: 1, uuid: picked.uuid, ...(part ? { first_sample: part.first_sample, ...(part.last_sample === null ? {} : { last_sample: part.last_sample }) } : {}) });
  };
  const rolling = (): number[] => players.compare?.players ?? [1];

  const actions: Panel['actions'] = {
    'player-load': load,
    'player-unload': () => { compared = null; return order({ action: 'unload', players: rolling() }); },
    'player-play': () => order({ action: 'play', players: rolling() }),
    'player-stop': () => order({ action: 'stop', players: rolling() }),
    'player-match': () => order({ action: 'match', on: !first()?.match.on }),
    'stack-first': (pressed) => pickSide(pressed, 0),
    'stack-second': (pressed) => pickSide(pressed, 1),
    'stack-compare': compare,
    'choose-first': () => order({ action: 'choose', player: players.compare?.players[0] ?? 1 }),
    'choose-second': () => order({ action: 'choose', player: players.compare?.players[1] ?? 2 }),
  };

  /** Reads the players. Why each second: they roll in the Tap, whoever started them. */
  async function tick(): Promise<void> {
    const answer = await ask<PlayersReply>('/api/recording-player');
    players = answer.error ? {} : answer.body;
    const player = first();
    shared.playhead = player?.uuid && player.uuid === shared.picked?.uuid && player.position !== null ? { sample: player.position, last: player.last_sample } : null;
    paint();
  }
  /** Reads the stack that has the picked asset. A is the picked one; B is the current member, or the next one. */
  async function picked(): Promise<void> {
    stack = null; sides = ['', '']; compared = null;
    const uuid = shared.picked?.uuid;
    if (!uuid || !shared.picked?.asset) return;
    const answer = await ask<StackReply>(`/api/catalogue/stacks?member=${encodeURIComponent(uuid)}`);
    if (answer.error || !Array.isArray(answer.body.members)) return;
    stack = answer.body;
    const others = stack.members.filter((member) => member.uuid !== uuid);
    sides = [uuid, (others.find((member) => member.is_current) ?? others[0])?.uuid ?? ''];
  }

  function paint(): void {
    const player = first(), rate = players.sample_rate ?? 48000;
    const words = player ? (player.error ?? (player.uuid ? `${player.state} ${short(player.uuid)}` : 'EMPTY')) : shared.online ? 'NO PLAYER' : '-';
    show(screenIn(element, 'player'), words, player?.error ? 'dead' : player?.uuid ? 'nominal' : 'off');
    show(screenIn(element, 'position'), player?.position === null || !player ? '--:--:--' : clockWords(player.position, rate), player?.uuid ? 'nominal' : 'off');
    if (player?.position !== null && player) screenIn(element, 'position')!.title = `sample ${player.position} of ${player.last_sample ?? 'an unknown length'}`;
    light(keyIn(element, 'player-play'), player?.state === 'playing');
    light(keyIn(element, 'player-match'), !!player?.match.on);
    show(screenIn(element, 'match'), matchWords(player?.match), !player ? 'off' : player.match.state === 'not measured' ? 'caution' : player.match.on ? 'nominal' : 'off');
    if (player?.match.reason) screenIn(element, 'match')!.title = `MATCH: ${player.match.reason}`;
    show(screenIn(element, 'stack'), stack ? stack.titles?.[0]?.text ?? `STACK ${short(stack.uuid)}` : shared.picked?.asset ? 'IN NO STACK' : '-', stack ? 'nominal' : 'off');
    show(screenIn(element, 'first'), `A ${memberWords(sides[0])}`, sides[0] ? 'nominal' : 'off');
    show(screenIn(element, 'second'), `B ${memberWords(sides[1])}`, sides[1] ? 'nominal' : 'off');
    const compare = players.compare;
    light(keyIn(element, 'stack-compare'), !!compare);
    light(keyIn(element, 'choose-first'), !!compare && compare.chosen === compare.players[0]);
    light(keyIn(element, 'choose-second'), !!compare && compare.chosen === compare.players[1]);
    const lies = compare ? `${compare.aligned ? 'ALIGNED' : 'NOT ALIGNED'}${compared?.aligned_by ? ` BY ${compared.aligned_by}` : ''}` : '-';
    show(screenIn(element, 'compared'), lies, !compare ? 'off' : compare.aligned ? 'nominal' : 'caution');
    if (compare) screenIn(element, 'compared')!.title = [lies, compare.equally_loud ? 'equally loud' : 'not made equally loud', ...(compared?.notes ?? [])].join(' · ');
  }

  return { element, paint, actions, picked, tick };
}
