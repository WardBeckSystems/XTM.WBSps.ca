# SPORTS — plan for the sport modules (prototype)

User, 2026-12-21: "i want to see the penalties reduced to one module", "controls - SPORTS and then under the controls
controllers and outputs for each of these", "it needs an ON AI input that then starts the generation of the triggers
for obs", "controls group needs a rack per sport", "all things that are in the event. score boards, judges controllers
for all the sports", "think of each place we have", "it needs a sports controller", "dont use the brands".

Sources read (prototypes, in ~/Downloads): the basketball scoreboard with its stat panel, the universal booth console
(89 sports, 7 categories, 5 architectures, 4 layers, an 8-key bank per sport), the curling / golf dual multi-end board,
the arena dot-LED scoreboard. **No brand from them is used**: no maker's name, badge, model sticker, "MP-80", "Masters"
or league name, on faces, cards, code or comments. Only the generic looks (dot-LED digits, ring colons, membrane keys,
olive LCD, green golf card) and the controls carry over.

## 1. What is there now

| Part | Where | Note |
|---|---|---|
| M752S arena scoreboard, M752S-C game clock, M752S-G score / period / horn | `Timer.WBSps.ca/web/scoreboard.ts` | the TIMER rack's `sb-bay` |
| M752S-H home penalties, M752S-V visitor penalties | same, `penaltiesControllerHtml(team)` | **two modules: to become one** |
| Game state on the Tap | `Timer.WBSps.ca/rust/src/scoreboard.rs` (GET / POST `/api/scoreboard`) | 4 penalties, they tick with the game clock |
| Sending | `scoreboard_send.rs` / `scoreboard_receive.rs` | each part its own SMPTE ST 2110-40 stream |
| M830S OBS graphic | `Timer.WBSps.ca/web/obs-bridge.ts` | a browser-source page; no obs-websocket client anywhere |
| Places | `Placements.WBSps.ca/Places/*` | **84 sport places** (`sports.*.json`) + 6 sports with racks of their own (ping pong, hockey, boxing, tennis, swimming, bobsleigh) = 90, the booth console's 89 near one for one; 8 venues, 49 other places |
| LOGIC (M5200) | `src/modules/logic/` | Blockly programs, `wbs_when_*` event blocks: the trigger engine to reuse |
| Footer groups | `GROUPS`, `src/app/lower-unit-switcher.ts:545` | CONTROL = STREAM DECK · RPC · OBS |

Nothing yet: shot clock, fouls / bonus, timeouts, possession, rosters, judges, timing gates, flags, multi-end cards, AI.

## 2. The shape: one SPORTS group, a controller, a rack per sport

A new footer drop-up **SPORTS**, beside CONTROL:

1. **SPORTS CONTROLLER**, the first key: the one master for the event (section 4).
2. **One rack per game**: a sport assigned to a venue (section 8). The sports to assign are in the booth console's 7
   columns (INDOOR · FIELDS · WATER · STREET · MOUNTAIN · MOTORSPORT · HISTORIC).

Every sport rack is laid out the same way, top to bottom:

| Row | Modules |
|---|---|
| Scoreboard | the board face for the sport's architecture (section 3) |
| Controllers | the architecture's controller(s), the PENALTIES module where the sport has penalties, the sport's 8-key bank |
| People | the TEAM SHEET and a PLAYER STRIP per person (section 6) |
| Outputs | TRIGGERS, the VIDEO WRITER (MXL into OBS), the ST 2110-40 data streams, the event log |

90 racks are **not** 90 hand-made views: one view, `sport`, built from the sport's **profile** (section 5), with the
venue and place id in the view key (`game:arena:hockey`). The place's placement map and its sport rack link to each other (a GAME key
on the map, a PLACE key on the rack).

## 3. Architectures: six controllers cover all 90 sports

From the booth console's five architectures, with multi-end split out of the counters:

| # | Architecture | Sports (examples) | Controller | Scoreboard face |
|---|---|---|---|---|
| 1 | Rally / counter | ping pong, badminton, volleyball, tennis, squash, baseball, cricket, pelota | **RALLY DESK**: points, serve / side-out, set / game / inning, umpire calls (fault, let, out, challenge) | sets-and-points board |
| 2 | Clock and penalties | hockey, basketball, handball, water polo, lacrosse, football, rugby, field hockey, polo | **GAME DESK**: the basketball membrane panel (home and visitor zones, centre spine): clock, up/down, period, shot / play clock (12 / 14 / 24 / 25 / 30 / 40), possession, timeouts, team fouls and bonus, officials' time-out | arena dot-LED board: clock, scores, period, shot clock, fouls, timeouts, possession, bonus |
| 3 | Combat / bout | boxing, judo, fencing, taekwondo, wrestling, karate | **BOUT DESK**: round, rest 60, warnings per corner, medical / injury / blood timer, priority, golden score | bout board: red / blue corner, round clock |
| 4 | Precision timing | athletics, swimming, rowing, every motorsport, alpine, cycling | **TIMING GATE**: arm gate, lap / split, false start, time penalties (+2 / +5 / +10), race-control flags (green, yellow, safety car, red, chequered), split table with delta to leader | running clock to the millisecond, lap, flag |
| 5 | Judged | gymnastics, diving, skating, surfing, ski jump, weightlifting, breaking, BMX freestyle | **JUDGES**: 5-judge D / E array with high / low drop and difficulty factor, commit, routine clock; 3-judge white / red lights (good lift / no lift) | judges board: each judge, dropped ones dimmed, final |
| 6 | Multi-end | curling, golf, archery, croquet | **END CARD**: curling 10 ends + extra end, hammer, two thinking clocks, stones left, blank end, undo; golf 18 holes, par, player A / B, match / stroke play, pace-of-play clock | end-by-end sheet; green golf card with birdie / eagle / bogey rings |

Each sport also gets its **8-KEY BANK** (the booth console's per-sport keys, e.g. hockey: GOAL OFF, SHOTS, PEN H, PEN V,
INT TIMER, CLR PEN, PER +1, HORN). Destructive keys (resets, red flag, DQ) show LOCK and need PGM LOCK off.

## 4. The modules

Scoreboard control is the **S7xx** series (user, 2026-12-21: "SXXX should be used for score board control"; S7xx
is free, the only S model is S482):

| Model | Name | Does |
|---|---|---|
| S751 | **PENALTIES** | **the two penalty modules made one**: home and visitor side by side in one face, 2 rows each (player, time, 2:00, 5:00, ON, CLR) plus a waiting queue for stacked penalties; M752S-H and M752S-V go away |
| S750 | **SPORTS CONTROLLER** | the event's master: assign sports to venues, arm the sport on the air, HORN, START, STOP, PGM LOCK, **COLLECTION ON**, the shared event log |
| S752 | GAME DESK | architecture 2 |
| S753 | RALLY DESK | architecture 1 |
| S754 | BOUT DESK | architecture 3 |
| S755 | TIMING GATE | architecture 4 |
| S756 | JUDGES | architecture 5 |
| S757 | END CARD | architecture 6 |
| S758 | 8-KEY BANK | the sport's own keys |
| S760 | **TEAM SHEET** | the teams and the people on the sheet (section 6) |
| S761 | **PLAYER STRIP** | one person: number, name, ON ICE / BENCH, score, their microphone (section 6) |
| S770 | **TRIGGERS** (output) | game event → OBS action; armed, fired, blocked (section 7) |
| S771 | **VIDEO WRITER** (output) | the scoreboard graphic written by the Tap as an MXL video flow (section 7) |
| M752S (existing) | SCOREBOARD | gains the board face per architecture |
| M830S (existing) | OBS GRAPHIC | stays the browser-source fallback |

## 5. Sport profiles: the one table

`Timer.WBSps.ca/web/sports/profiles.ts`, one entry per place id (90), all spelled out:

```
hockey: { place: 'HOCKEY', category: 'INDOOR', architecture: 'clock-and-penalties',
  periodName: 'PERIOD', periodCount: 3, overtime: true, clockSeconds: 1200, clockDirection: 'down',
  shotClockPresets: [], scoreKeys: [1], penalties: { slotsPerTeam: 2, presets: [120, 300] },
  sheet: { sides: ['HOME', 'VISITOR'], roles: ['PLAYER', 'GOALIE', 'COACH'], onPlay: 6, dressed: 20,
    officials: ['REFEREE 1', 'REFEREE 2', 'LINESMAN 1', 'LINESMAN 2'], placesLabel: ['ON ICE', 'BENCH', 'BOX'] },
  bank: ['GOAL OFF', 'SHOTS', 'PEN H', 'PEN V', 'INT TIMER', 'CLR PEN', 'PER +1', 'HORN'],
  destructive: ['GOAL OFF', 'CLR PEN'], triggers: ['goal', 'penalty', 'period-end', 'power-play'] }
```

The sheet differs per sport: golf is golfers (a group of 1–4, name, country, handicap, caddie), curling a rink (lead,
second, third, skip, alternate), tennis players 1–2 a side, boxing two corners and their seconds, a race its drivers
and car numbers, the judged sports their athletes in start order.

The game state is one shape for all architectures (scores, clock, period, possession, penalties, fouls, timeouts,
sets, ends, laps, splits, flags, judges, **and the sheet: each person's number, name, place and score**), with the
parts a sport does not use left empty; the same JSON as the Tap's `/api/scoreboard`.

## 6. COLLECTION ON: the people, their microphones, their scores

User: "ai on is more collection on", "we then need teams on the sheet the golfer name etc", "masking tape for
sure", "put those players as microphones in the event", "player 1-4, ref, player 1-5 on ice and in bench",
"each shall be tracked with a number and a score", "their goals and scores show up on the channels and scribble strips".

- **COLLECTION ON** (key on S750): the event collects. Every press on a controller is stamped (time of day, game clock,
  period, who) and kept in the event log; the per-person totals (goals, assists, points, fouls, penalty minutes,
  shots, strokes, ends won, judges' scores) build up on the sheet. Off: the board still runs, nothing is kept.
- **TEAM SHEET (S760)**: the sides, and on each side its people in rows: number, name, role, ON ICE / BENCH / BOX (or
  the sport's own words: ON COURT, IN THE GROUP, ON DECK…), and the officials (REF 1, REF 2, LINESMEN, JUDGES). The
  names are on **masking tape** (the page's tape style, `masking-tape.ts`: HANDWRITTEN, MYDO, SISTER).
- **Each person is a microphone in the event.** The sheet makes one channel per person wearing a microphone (players
  1–N, the referee, the coaches) in the venue's placement map, each with its SDP (Session Description Protocol)
  stream as every connection is. The channel's **scribble strip and its masking tape** carry `#12 SMITH` and the live
  score line (`G 2 A 1`, `+3`, `-2 THRU 9`, `PIM 4`), updated as the game changes; ON ICE players' channels are lit,
  BENCH ones dimmed, BOX ones marked.
- **PLAYER STRIP (S761)**: one person's strip on the channel — number, name, place, score, and the keys that score for
  them (GOAL, ASSIST, SHOT, PENALTY, or the sport's), so a goal can be given from the person's own channel.
- A goal (or point, birdie, end) given on a controller asks *who* (a number pad with the ON ICE numbers first), and the
  score goes to that person, their strip and their tape.

## 7. Outputs: through MXL into OBS

User: "this should be through a WBS-Video bridge to OBS, all MXL if possible, so the MXL reader in OBS reads what MXL
video the Tap writes".

- **VIDEO WRITER (S771)**: the Tap draws the scoreboard graphic (the board face of the sport, the lower thirds:
  scorer, penalty, period end, leader board) and writes it as an **MXL video flow** in shared memory, with its flow
  descriptor (its SDP). One flow per graphic layer, with an alpha channel, so OBS keys it.
- **OBS plugin** (`Ward-Beck-OBS-Plugin`, which already reads MXL shared memory for audio): a new source **WBS VIDEO**
  that reads an MXL video flow, picked like the WBS TAP source picks its streams. No browser source, no network.
- **TRIGGERS (S770)**: game event → action. The actions go to OBS **in the same plugin** (an MXL data flow the plugin
  reads and turns into OBS's own calls: scene, source show / hide, media play), not obs-websocket. The video
  graphics change by themselves on the Tap side (S771 writes what the event shows).
- The ST 2110-40 data streams stay, for everything else that reads the game.
- **Trigger generation**: with COLLECTION ON, the controller proposes triggers from the sport's profile and the OBS
  scene list the plugin reports (a goal → the GOAL scene for 8 s and the scorer's lower third); they go into
  TRIGGERS as LOGIC programs (M5200's blocks, a new `wbs_when_game_event` block), marked *proposed*; the operator arms
  them. PGM LOCK still blocks destructive ones.

## 8. Each place

User: "sports should be assignable but one instantiated per venue per sport as its needed".

- The SPORTS CONTROLLER's event sheet: each venue (stage, arena, stadium, studio, gathering, audience, concert hall,
  open field) gets the sports assigned to it. A sport is **made only when assigned**, once per venue: hockey in the
  ARENA is one game (its sheet, its people, its microphones, its board, its flows); hockey assigned to the STADIUM too
  is a second, separate game.
- The SPORTS drop-up lists the games made (`ARENA · HOCKEY`), not all 90.
- The 84 sport places and 6 sport racks give each sport its floor (the placement map the players' microphones sit on).
- Other places (studio, concert, …): none.

## 9. Phases

1. **PENALTIES one module (S751)**: face, CSS, card; M752S-H / M752S-V cards removed; the Rust side unchanged (it
   already holds 4 penalties).
2. **Profiles** for the 90 sports with their sheets, the shared game state (TypeScript, in the page), the event stream.
3. **SPORTS group, SPORTS CONTROLLER, assigning sports to venues**, the generic game rack, links with the placement maps.
4. **TEAM SHEET, PLAYER STRIP, COLLECTION ON**: the people, numbers and scores; the people as microphone channels; the
   scores on the scribble strips and masking tape.
5. **The six controllers and their board faces**, the 8-key bank; PGM LOCK on destructive keys.
6. **Outputs**: VIDEO WRITER on the Tap (MXL video flows), the WBS VIDEO source and the trigger actions in the OBS
   plugin, TRIGGERS and their generation into LOGIC.
7. **Back end**: the game state and the sheet into `scoreboard.rs`, tests in `api_tests.rs`.
8. Each phase: cards (`tools/build-module-cards.mjs`), `check-module-cards`, `check-themes`, the full-name sweep
   (`tools/expanded_variable_sweep.py --check`), a screenshot; deploy only when asked.

## 10. SPEAKER COUNTDOWN (the TIMER rack, beside the M752U-B)

User, 2026-12-21: "a speakers countdown module", "speakers name, organization should be entered in a run down like an
RCS and speakers list then says this is them", "the lights should be modules", "the timer controller should be the
same buttons as the M752U-B", "the rack with the M752U-B is where this speaker counter light module and controller
shall live". From the prototype speaker_countdown_timer.html (its product name not used): a talk length, a yellow
warning (5 min left), a red one (1 min left), an overtime window that flashes red and counts up, chimes on each change.

| Model | Name | Does |
|---|---|---|
| M752U-S | **SPEAKER TIMER** | the controller: the M752U-B's own keys in its own places (SEC/FRM, UP/DN, INPUT, CLEAR, 0-9, PRESET, INC +, DEC -, SHIFT, START/STOP); the dot screen's top line the speaker on now (`3 SMITH · ACME`), its digits the time left, then `+00:12` in overtime. PRESET loads the talk length from the rundown; SHIFT + INC / DEC go to the next / previous speaker; SHIFT + 0-9 set the yellow and red points |
| M752U-R | **SPEAKER RUNDOWN** | the running order, as a newsroom rundown (an RCS's): each row order, NAME, ORGANIZATION, title, talk length, yellow, red; the names on masking tape; the row on now lit ON NOW, the next NEXT, the done ones struck; typed in, moved up and down, kept in the .WBS |
| M752U-Q | **CUE LIGHT** | one lamp module: green ON TIME, yellow (minutes left), red (minute left), red flashing OVERTIME; as many as there are stages or lecterns, each following a SPEAKER TIMER; also sent as a data stream so a lamp elsewhere (or OBS through the MXL video, section 7) shows the same |

Its own phase, after S751 PENALTIES: the M752U-S face and its keys (the M752U-B's code shared), the rundown and its
store, the CUE LIGHT, then its stream.

## 10a. GAME SHOWS: the seventh architecture, `quiz` (user, 2026-12-21)

From the two game-show prototypes in ~/Downloads (no brand of theirs drawn): "add a game show", "add qa game show",
"8th as well", "quizz buzz ins", "one module per columns", "dont use dollar signs, just numbers".

- A new category, SHOWS: GAME SHOW and QUIZ BOWL. Assigned to a venue (a STUDIO) like a sport: one game each.
- **M752S** board: the round clock, its GREEN / YELLOW / RED cue lamps (red blinks at time's up), BUZZERS OPEN or LOCKED,
  who buzzed and in how many seconds, and **eight podiums** (keys 1-8) with their points.
- **S759 QUIZ DESK**: the open clue (question and answer typed in place), REVEAL (A), CORRECT (Y), WRONG (N),
  SKIP / CLOSE; ARM (Space) opens the buzzers and runs the clock; RESET / LOCK (R); BUZZER (B); +10 S; PENALTY ON/OFF
  (a wrong answer costs the value); the round 5 s to 2 min; the yellow and red points; BUZZ IN 1-8; CLEAR LOCKOUT.
  The first buzz while open takes it, freezes the clock, locks the rest out; a wrong answer locks that podium out of
  the clue.
- **S762 CLUE COLUMN**: a module a category (five by default), its name typed on it, five values as plain numbers
  (100-500; 10-50 for the quiz bowl). A played value goes dark.
- The contestants are people on the TEAM SHEET with microphones, as players are; their points show on their strips'
  scribble strips; the triggers are buzz, right, wrong, times-up, round-end, winner.

## 11. Decided (user, 2026-12-21)

1. AI ON is **COLLECTION ON**: the event collects the people, their numbers and scores; the people are microphones;
   the scores show on the channels' scribble strips and masking tape.
2. OBS through **MXL**: the Tap writes MXL video, the OBS plugin reads it (WBS VIDEO); the triggers through the same
   plugin.
3. Sports **assignable, one game per venue per sport, made when assigned**.
4. Scoreboard control is the **S7xx** series.
