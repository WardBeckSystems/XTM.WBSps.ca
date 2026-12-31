# TALLY — MXL VIDEO BUCKET (XTM#203)

This bucket shows who is on air, on everything that lights. The VISION MIXER's tallies go to 16 lamps, to the Tap's
IS-07 store and out as TSL UMD.

| Model | Module | Width | What it controls |
|---|---|---|---|
| X738 | TALLY MASTER | 2 | The state screen: LIVE (green), REHEARSAL (yellow), NO MIXER or NO TAP. A 4 × 4 grid of lamps, each with a yellow source name. PUSH a lamp, then use the SOURCE ring to map it. LIVE / REH / TEST ALL. |
| X739 | TSL OUT (× 8) | 1 each | The destination's yellow name (dot keyboard), ON with a SEND lamp, TSL 3.1 / 5, UDP / TCP, an ADDRESS ring (the first display address; lamp n goes to ADDRESS + n − 1), and HOST and PORT screens (dot keyboard). A send error shows as an alarm on the HOST screen. |
| X754 | CAMERA FOLLOW | 3 | The automatic camera director: AUTO, the camera and fader of each A566 microphone, the wide shot, the slate and the times. The switcher is an ATEM of X750 or the MXL VISION MIXER. A manual cut at the switcher ends AUTO. Hidden on a Tap without it. |

The lamp colours are:

| Mode | On air | On preview |
|---|---|---|
| LIVE | red | green |
| REH (rehearsal) | amber, never red | green |

TEST ALL lights every lamp: red in LIVE, amber in REH.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X738 Tally Master
- X739 TSL Output
- X754 Camera Follow

### X738 Tally Master

#### What it is for

The X738 shows who is on air. It has 16 lamps that follow the vision mixer, and it sends their state to the cameras and to the TSL outputs. Use it to say which source lights which lamp.

#### How it works

Each lamp follows one source of the vision mixer. Red means on programme and green means on preview. In rehearsal, amber replaces red, so nobody thinks that the studio is on air. Each lamp follows the state of one show, or of all shows. The X739 modules send the same lamps to other equipment. A lamp can also light the tally of a PTZ camera.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **State** | Shows LIVE in green, REHEARSAL in yellow, NO MIXER or NO TAP. |
| 2 | **Lamps 1 to 16** | Show the tally and the name of the source. Push a lamp to pick it for the two rings. |
| 3 | **SOURCE** | Picks the mixer source that lights the picked lamp. Lamp 1 starts with source 1, and so on. |
| 4 | **LAMP PTZ** | Picks the PTZ camera that gets the tally of the picked lamp, or NONE. It starts at NONE. |
| 5 | **LAMP SHOW** | Picks the show that the picked lamp follows, or CONSOLE for all shows. The lamp is amber while that show is in REHEARSE. It starts at CONSOLE. |
| 6 | **LIVE** | Uses red for programme. It takes the followed shows from REHEARSE to OFF AIR. A show that is ON AIR stays ON AIR. |
| 7 | **REH** | Uses amber for programme. No red goes out. It takes the followed shows from OFF AIR to REHEARSE. A show that is ON AIR stays ON AIR. |
| 8 | **TEST ALL** | Lights each lamp while it is lit. The lamps are red in LIVE and amber in REH. |
| 9 | **TEST** | Lights the picked lamp while you hold the key. All that the lamp feeds follows: TSL OUT, its camera key and the lamp devices. The lamp is red, and amber while its show is in REHEARSE. The real state is back when you let go. The Audio Tap ends the test by itself if the page closes. The key shows only with an Audio Tap that has it. |

#### How to give a camera its tally

1. Push the lamp that you want to use.
2. Step SOURCE to the mixer input of the camera.
3. Step the PTZ ring to the number of the PTZ camera.
4. Cut to the camera on the mixer in rehearsal and look at the camera.

**Result:** The lamp on the camera is red when the mixer has it on programme.

#### How to test all tally lights before a show

1. Tell the studio that this is a test.
2. Push TEST ALL.
3. Look at each camera and monitor.
4. Push TEST ALL again to put it out.

**Result:** Each light in the studio works.

#### How to go from rehearsal to live

1. Push REH for the rehearsal.
2. Do the rehearsal with amber lights.
3. Push LIVE before the show.

**Result:** The state screen shows LIVE in green.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The state screen shows NO MIXER. | The vision mixer has not given its tallies. | Start the vision mixer of the console and make one cut. |
| All lamps are lit. | TEST ALL is on. | Push TEST ALL to put it out. |
| The lamp is amber on air. | The show that the lamp follows is in REHEARSE. | Put the show ON AIR on the S750, or push LIVE. |
| The wrong camera lights. | The lamp has the wrong SOURCE or the wrong camera. | Push the lamp and correct the two rings. |

### X739 TSL Output

#### What it is for

The X739 sends the 16 lamps of the X738 to one other device, such as a multiviewer, a monitor wall or a router. There are eight of these modules, one for each destination.

#### How it works

The module sends TSL UMD, the tally protocol of Television Systems Limited for Under-Monitor Displays. It sends the name and the colour of each lamp at each change and also once a second. Lamp 1 goes to the number at ADDRESS, lamp 2 to the next number, and so on.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Name** | The name of the destination, 12 characters maximum. Push it to type. |
| 2 | **ON** | Starts and stops the output. It is off at first. |
| 3 | **SEND** | Lights while the module sends without a fault. |
| 4 | **3.1 and 5** | Pick the version of TSL. It starts at 5. |
| 5 | **UDP and TCP** | Pick how the messages go over the network. It starts at UDP. |
| 6 | **ADDRESS** | The number of lamp 1 at the destination: 0 to 111 with 3.1, 0 to 239 with 5. It starts at 0. |
| 7 | **HOST** | The network address of the destination. Push it to type. It shows NO SEND when a send fails. |
| 8 | **PORT** | The port of the destination. Push it to type. It starts at 8900. |

#### How to send the tally to a multiviewer

1. Find the TSL version, the port and the first number in the manual of the device.
2. Push HOST and type its address.
3. Push PORT and type its port.
4. Push 3.1 or 5, and UDP or TCP.
5. Step ADDRESS to the number of the first tile.
6. Push ON and make sure that SEND lights.

**Result:** The tiles get a red mark when their source is on air.

#### How to make sure that the numbers agree

1. Push TEST ALL on the X738 and look at the device.
2. Put TEST ALL out.
3. Cut to source 1 on the mixer.
4. Step ADDRESS up or down until the correct tile lights.

**Result:** Each tile lights with its own source.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| HOST shows NO SEND. | The address is wrong, or the device does not accept the connection. | Correct HOST and PORT. With TCP, make sure that the device is on. |
| SEND is lit, but the device shows nothing. | The version or the port is different. UDP gives no answer, so the module cannot know. | Set the same version and port on both sides. |
| The tally is on the wrong tile. | ADDRESS does not agree with the first number of the device. | Step ADDRESS. Some devices count from 0, and others count from 1. |

#### Good to know

- In rehearsal the module sends amber, not red.

### X754 Camera Follow

#### What it is for

The X754 is an automatic camera director. With AUTO on, the video switcher cuts to the person who talks. Use it for a talk programme with one camera for each person and one wide shot.

#### How it works

The Audio Tap reads the speech lamps of the A566 automatic mixer and the faders. It puts the camera of the talker on preview, then it cuts. It does not cut again before the minimum shot time is over. When two people talk together, it goes to the wide shot. When nobody talks, it goes to the wide shot after the hold time, or to the slate when no microphone is open. The switcher is an ATEM of the X750 or the VISION MIXER. A cut that somebody makes at the switcher ends AUTO, and the shot stays. The Tap writes each shot and each talker with timecode in a log.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **AUTO** | Starts and stops the director. It is off when the Tap starts. This page holds it: when the page is lost, AUTO goes off and the shot stays. |
| 2 | **State** | Shows what is on air and the next shot, or why AUTO went off. |
| 3 | **Microphone lamps** | Light green when the person talks, and red when the camera of that person is on air. |
| 4 | **Level** | Shows the level of the microphone, NO SOURCE or NO SIGNAL. |
| 5 | **Camera keys** | Pick the switcher input for each microphone. NONE means that the microphone moves no camera. |
| 6 | **Fader keys** | Set the console fader of each microphone. 0 means none. A fader that starts brings its camera when nobody talks. |
| 7 | **Switcher** | Picks the switcher and its mix effect: an ATEM of the X750, or the VISION MIXER. |
| 8 | **WIDE** | Picks the input of the wide shot. |
| 9 | **SLATE** | Picks the input that shows when no microphone is open. |
| 10 | **TWO WIDE** | Sends the wide shot when two people talk together. When it is off, the shot stays. |
| 11 | **MIN SHOT, HOLD, WIDE EVERY** | Set the times in seconds: the shortest shot, the wait after speech, and how often a close shot gives way to the wide shot. |

#### How to let the switcher follow the talkers

1. Push the switcher key under SHOTS and pick the ATEM or the VISION MIXER.
2. Push the camera key of each microphone and pick its input.
3. Push WIDE and pick the wide shot.
4. Push AUTO.

**Result:** The state screen shows ON AIR and the input of the person who talks.

#### How to take the picture back by hand

1. Cut to an input at the switcher.
2. Look at the state screen.

**Result:** AUTO goes off and the state screen shows AUTO OFF: MANUAL CUT. Your shot stays.

#### How to make the cuts slower

1. Push MIN SHOT.
2. Type a longer time in seconds.

**Result:** No shot is shorter than this time.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| AUTO does not light. | No microphone has a camera, or the switcher or the A566 does not answer. | Read the state screen, give one microphone its camera, and connect the switcher. |
| The state screen shows X737 AUDIO FOLLOW HAS THE MIXER. | The AUTO-FOLLOW of the X737 cuts the VISION MIXER. | Switch AUTO-FOLLOW off at the X737. |
| AUTO went off during the programme. | Somebody cut at the switcher, or the switcher, the microphones or this page was lost. | Read the reason on the state screen, then push AUTO again. |
| The module is not shown. | The Tap is older and has no camera director. | Install the current Audio Tap. |
<!-- /made:manual -->

## The Tap side

Crate `wbs-x-tally` in `Ward-Beck-Audio-Tap/apps/x-tally`. Its plugin is named `xtally`, because `tally` is already a
key in racks.toml.

```text
GET  /api/tally   {mode, test, map, cams, vmix, sources: [{n, name}], lamps: [{n, source, camera, name, colour}],
                   dests: [{n, name, host, port, proto, version, address, screen, on, sent, error, ok}]}
POST /api/tally   {"mode": "live"|"reh"} | {"test": true} | {"lamp": 1, "source": 3} | {"lamp": 1, "camera": 2} |
                  {"dest": 1, "host": "10.0.0.7", "port": 8900, "proto": "udp"|"tcp", "version": "3.1"|"5",
                   "address": 0, "screen": 0, "on": true, "name": "MULTIVIEWER"}
```

- **Where the tally comes from:** the VISION MIXER's IS-07 tallies (`vmix/src/<n>/program|preview|name`), read with
  `wbs_tally::value`. Neither crate depends on the other, so they work in separate Tap processes.
- **Where it goes:**
  - the IS-07 store: `tally/mode`, and `tally/lamp/<n>/program`, `…/preview` and `…/colour` (off / red / green / amber);
  - TSL to each destination that is ON, sent at each change and once a second:
    - v3.1: one 18-byte message per lamp. The ADDRESS may be 0-111, so the 16 lamps fit under 126;
    - v5.0: one packet for all 16 lamps (split at 2048 bytes). Index = ADDRESS + lamp − 1, and the colour is on RH,
      on the text and on LH;
    - TCP v5 is DLE/STX framed;
  - the PTZ cameras' keys (#203): a lamp given a camera (`{"lamp": n, "camera": c}`, IS-12 `tally/lamp/<n>/camera`,
    0 = none) sends `POST /api/ptz {"tally": {camera, pgm, pvw}}`: red or amber = PGM, green = PVW, two lamps on one
    camera both count. Changes go at once, all again every 5 s; a camera taken off the map is sent dark once.
- Settings are kept in `tally.json` beside the Tap log; the lamp → camera map is a pick, kept in STATEBASE
  (`tally.cams`: 16 camera numbers, lamp 1 first), so the whole-console `.WBS` carries it. The face has no key for
  the camera map yet: set it over the API or IS-12.

## Files

- `web/index.ts`: the faces. It exports `bucket` (`tally`, `TALLY`, order 110) and `mount`.
- `web/tally.ts`: the client for `/api/tally`.
- `web/tally.css`: the styles.
- `web/camera-follow.ts`: X754, the client of `/api/camera-follow` (the Tap's `apps/x-camera-follow` holds the rules).
- `module.json`: one entry per module.
- `INTEGRATION.md`: the lines this bucket needs in shared files.

## TEST of one outgoing tally (XTM #449)

One press sends a tally by hand, to prove the lamp or relay at the far end. Each TEST key is held: the tally is on
only while the key is down.

| Module | Key | While it is held |
|---|---|---|
| X738 TALLY MASTER | TEST | The picked lamp is red (amber in rehearsal), and all that it feeds follows. |
| X749 TALLY LAMPS | TEST | The picked lamp device shows programme in red (amber, with the state `rehearse`, in rehearsal). TEST wins over IDENTIFY. |
| X749 TALLY LAMPS | WALK | Not held: one press starts a walk in the Audio Tap. Each lamp device is tested in number order for 2 seconds. Then the module lists the lamps that were not received: those that never reported, or whose reports stopped. The key reads STOP while the walk runs. |
| X748 TSL CONTROL | TEST | The picked display shows three red lamps and TEST. A value set by hand is back when you let go. With an older Audio Tap the key is a press that lasts three seconds. |

The Audio Tap lays the test over the real state. The real state is back at once when you let go, also when it changed
during the test. The page repeats the hold each second; if the page closes or the network fails, the Audio Tap ends the
test 3 seconds later. A restart of the Audio Tap ends every test. A test of LOGIC or of a control protocol, with one
request and no repeat, lasts 10 seconds.

Not built yet: a second press while the show of the tally is ON AIR (XTM #400), and the receipt beside the key (XTM
#451).
