/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The data contract of an insert module face: the controls, the panel items and the face itself (`InsertFace`).
 *
 * Why: the faces are data. The folders of the racks (Filters.WBSps.ca, Compressor.WBSps.ca, Reverb.WBSps.ca …)
 * describe their modules with these types, and insert-rack.ts draws and drives them.
 *
 * Why a separate file: these are types only. insert-panel.ts, insert-rack.ts and deep-panel.ts share them, and
 * insert-rack.ts re-exports them, so the faces import them from insert-rack.ts as before.
 */

import type { RackModule } from '../audio/engine/racks';
import type { TapeStore } from './masking-tape';
import type { SignalType } from '../core/signal-types';

/** The value of one setting of a module. */
export type Setting = number | boolean | string;

/**
 * The colours of the knob caps, as the VST3 / CLAP (CLever Audio Plug-in) faces have them (Ward-Beck-Plugin-Core panel `Cap`): LF green,
 * MF / LMF yellow, HMF amber, HF red, Q and the cut switches black, DRIVE / SENS white.
 */
// orange = time (user, 2026-12-13: "Orange should be all the things time related in the newest modules")
export type Cap = 'green' | 'yellow' | 'amber' | 'orange' | 'red' | 'black' | 'white' | 'blue';
/** The look of a knob. `cap`: the colour of the cap (default black). `ticks`: the number of ticks on the scale, as on the face of the plugin (default 11; 0 = none). */
export interface KnobLook { cap?: Cap; ticks?: number }
/** A knob over a number setting. `reverse`: the scale goes from high to low, clockwise (ATTENUATION on the M467, SLOPE on the M466). */
export interface KnobControl extends KnobLook { kind: 'knob'; key: string; label: string; minimum: number; maximum: number; log?: boolean; step?: number; unit?: string; reverse?: boolean; fmt?: (value: number) => string }
/** A switch with positions 0 … n-1, each with its legend (the cut selectors of the M464 / M404). It has one tick for each position. */
export interface StepsControl extends KnobLook { kind: 'steps'; key: string; label: string; legends: string[] }
/** A latching key over a flag setting. */
export interface KeyControl { kind: 'key'; key: string; label: string; title?: string }
/** Interlocked keys over one setting (HIGH / BOTH / LOW on the M404). */
export interface ChoiceControl { kind: 'choice'; key: string; label: string; choices: [string, string][] }
/** One control of a group. */
export type Control = KnobControl | StepsControl | KeyControl | ChoiceControl;

/** One insert module face, as data. Why: each rack folder describes its modules with it. */
export interface InsertFace {
  id: string;
  /** The type of signal that the module works on (src/core/signal-types.ts): the colour of its red dot-matrix screens. */
  signalType?: SignalType;
  /** The model number on the face, when it is not the id of its DSP (Digital Signal Processing): the M466S DSP on the M401 face. */
  model?: string;
  /**
   * The model of the original that the face is an homage to (the McCurdy CP159): the LEITCH (Leitch Technology) theme shows it in place of the
   * WBS (Ward-Beck Systems) number (data-homage, css/themes/leitch.css). Why: the user, 2026-12-19: "use these model numbers as an homage".
   */
  homage?: string;
  /** The designation strip. */
  label: string;
  /** The IN switch of the module (a flag in its settings). */
  inKey?: string;
  /**
   * Where the A / B key of an equaliser is on its panel, when its usual place (the right end of the IN row,
   * insert-pair.ts) is taken. The key shows only when the Tap tells of the pair.
   */
  pairAt?: At;
  /** The groups of controls, each one below its engraved legend. */
  groups: { title: string; controls: Control[] }[];
  /** The lamps that the meters light: [meter key, legend, colour]. */
  lamps?: [string, string, 'green' | 'amber' | 'red'][];
  /** The module starts a new rack (rack-ratio.ts data-rack-break="rack"). 'page': a tab of its own, where a tab holds more racks than one. */
  rackBreak?: boolean | 'page';
  /**
   * How many modules wide it is (default 1; its panel's `width` that many module widths, 55.49 millimetres each). Why: a module whose
   * function needs more room (the M462P's 32 bands and their curve, 2 wide; DSP audit 2026-12-13: "PEQ / GEQ / MTX may
   * be 2–4 units").
   */
  units?: number;
  /**
   * The settings a new copy starts with, sent with its first source (the DSP's defaults otherwise). Why: the LEVEL
   * rack's M466Ls start in TRUE PEAK, as the M466Ps they replace (2026-12-13), while an M466L elsewhere starts as it
   * always did.
   */
  initial?: Record<string, Setting>;
  /** The module has a KEY input (the M467): a second receiver, the flow that opens it (default: itself). */
  keyed?: boolean;
  /**
   * What the KEY does, for its picker's title (default: the M467's "what opens the gate", else "what its detector
   * hears"). Why: the CM-15's KEY is its REFERENCE (DSP audit 2026-12-13, XTM (Ward-Beck XTM console)#137).
   */
  keyDoes?: string;
  /** The panel of the module (the front panel from its repository). It replaces `groups` / `lamps` / `inKey`. */
  panel?: Panel;
  /**
   * A meter module next to another module (the M466M next to its M466, the M406M next to its M406B; user, 2026-12-06).
   * It has no DSP and no receiver. It shows the module that `follows` names. Its keys are its own (`local` holds the
   * defaults; this browser keeps them). `meters` gives the values for its lamps and VU (Volume Unit) from that module and these keys.
   */
  follows?: string;
  local?: Record<string, Setting>;
  meters?: (live: RackModule | null, local: Record<string, Setting>) => Record<string, number | boolean>;
  /**
   * Gives the `html` parts of the panel (kind 'html', by key) from the settings: the digits of the M423K. The rack
   * handles the buttons in them that have data-ir-kind "step" (data-ir-step, -min, -max: one step of the setting) or
   * "tap" (the setting becomes the time between two pushes, in milliseconds).
   */
  html?: (settings: Record<string, Setting>, adjusting?: string) => Record<string, string>;
  /**
   * Gives the text of the face's live dot-matrix screens (elements with data-ir-screen = key, data-ir-cols = cells) from
   * its meters, each frame the lamps are lit. Why: a value that only the DSP knows (the M401F's last howl in Hertz).
   */
  screens?: (meters: Record<string, unknown> | null) => Record<string, string>;
  /**
   * Draws the face's live graphics (the bars of the CM-14, the curves of the CM-15) into `mod`, the module's element,
   * from its meters (null: no Tap or no flow), each frame the meters change. Why: a reading that is a picture, not a
   * lamp or a line of dots (DSP audit 2026-12-13, XTM#136 / #137).
   */
  draw?: (moduleElement: HTMLElement, meters: Record<string, unknown> | null) => void;
  /**
   * The store of the masking tapes of the face (html parts drawn with maskingTape). A click on a tape opens its editor
   * (user, 2026-12-10: tapes on the EQs of the console, of the sub-groups and of each M466M). `tapeMaximum`: the maximum
   * number of letters.
   */
  tapes?: TapeStore;
  /**
   * A module that keeps its own settings, over those of its DSP (Digital Signal Processing) on the Audio Tap: its knobs
   * and keys work with no source and no Tap (the GANGED DELAY rack, Long-Delay.WBSps.ca). `standalone`: it has no DSP at
   * all, so it has no receiver.
   */
  own?: { settings(): Record<string, Setting>; set(key: string, value: Setting): void; defaults?: Record<string, Setting>; standalone?: boolean };
  tapeMaximum?: number;
  /**
   * Gives the markup of a module of a different kind after this one in the rack (the CHANNELS module of the CONSOLE EQUALISER,
   * after the eighth EQUALISER of each bank, Faders.WBSps.ca console-inserts.ts). The host of the rack handles its clicks.
   */
  after?: () => string;
}

/** A point on a panel in millimetres, as MECHANICAL/<Mxxx>.model.json of the module repository gives its holes: x across from the left edge, y up from the bottom. */
export type At = [number, number];
/**
 * A knob on a panel. `diameter`: the diameter of the skirt. `scale`: the engraved legends at their values. `values` makes it
 * a switch over a word setting (position i = values[i], HIGH / BOTH / LOW on the M404).
 */
export interface PanelKnob extends KnobControl {
  at: At; diameter: number; scale: [number, string][]; values?: string[];
  /**
   * The travel: the degrees from 12 o'clock at the two ends of the scale (default −150 … +150). Example: the gain of the
   * M402B goes from −30 down the left, through 0 at the bottom, to +30 (−330). Its frequency ring is on the bottom arc.
   */
  arc?: [number, number];
  /** The winged outer ring of a concentric pair (the 400-series style guide, 2026-12-07): a tab on each side, the white pointer on the tab at the reading of `arc`. */
  wing?: boolean;
  /** The two-flute knob (user, 2026-12-09, on the M401: "wbs-2flute-knob"): a black barrel with ribs, a cap that a ridge divides into two flutes, and a white dot as the pointer. */
  flute?: boolean;
  /**
   * The big rotating knob, from the DR knob of the XTM (user, 2026-12-11: "just the rotating knob elma that is bigger
   * for the reverb based on the dr knob"). Its black barrel (14 moulded ribs) turns around the colour cap. It does not
   * have the saucer and the arrow head of the DR knob.
   */
  barrel?: boolean;
  /**
   * The face's own drawing of the knob, in place of the Ward-Beck knobs: the SVG (Scalable Vector Graphics) of its body for radius `radius`
   * (millimetres), whose turning parts carry class ir-rot and the transform `rotation`. The ticks and the legends stay the panel's.
   * Why: a homage face keeps its maker's knobs (the McCurdy compressor's grey fluted skirts and coloured caps); its drawing
   * lives in the face's own file, loaded with its rack.
   */
  body?: (radius: number, rotation: string) => string;
  /**
   * Which McCurdy knob this one wears (controls/mccurdy-filter-knobs.ts). Without it the cap decides: knurled for a black
   * cap, fluted for any other. Why: a fluted knob can have a black cap.
   */
  mcCurdyStyle?: 'knurled' | 'fluted';
  /** The Elma double wing on a knob that is not a gain (the M466's DS-NG; user, 2026-12-16: "the DSNG should be elma"). */
  elma?: true;
  /** The small knob on a winged ring, at the same `at`: only its cap, with the collar of the ring around it. */
  onRing?: boolean;
  /** The radius of the legends in millimetres (default: skirt + 3.5). The scale of an `onRing` knob is outside its ring. */
  scaleRadius?: number;
  /** The legends are one size smaller (the frequency sub-legends). */
  small?: boolean;
  /**
   * A fader in place of a knob: its travel in millimetres, bottom (minimum) to top (maximum); `diameter` is its cap's width. Dragged up and
   * down as a knob is. Why: a graphic equaliser's bands are faders (the M402G, DSP audit 2026-12-13 issue #126:
   * "sliders").
   */
  fader?: number;
  /**
   * A multi-turn trimmer pot in place of a knob: a screw head `diameter` millimetres across whose slot turns `turns` times
   * from end to end. No ticks and no legends. A drag is as many knob sweeps long as it has turns, one notch of the wheel
   * is one step, and a double-click (a finger: a double tap) centres it. A finger or a pen gets the touch bar, as on
   * other knobs. `screen`: the key of the panel's `html` part that shows the value while it turns, and for a short time
   * after the last change (InsertFace.html is given the control's key).
   *
   * Why: the user asked for it (XTM#362: "the L and the R should be trim pots with the 10 turn trimmer pot").
   */
  trimmer?: { turns: number; screen?: string };
}
/** A push key: a latching flag, or (with `value`) one key of an interlocked set over a number (the compressor TIE, `COMP TIE`, on the M467). */
export interface PanelPush {
  kind: 'push'; key: string; label: string; at: At; diameter: number; colour: 'red' | 'white' | 'black' | 'yellow'; value?: number;
  /** A square lamp key. Its `legend` lines are printed on the cap. It is lit while meter `lamp` is on (CP ON on the M406M). */
  square?: boolean; legend?: string[]; lamp?: string;
  /** A wink key (SUB MODULE - Faders.WBSps.ca/web/faders.css .mf-wink): its lens shutters part while it is on. The plugin draws a plain key. */
  wink?: boolean;
  /** A wide key: `width` millimetres wide, `diameter` millimetres tall (class ir-push-wide). Why: the M7888's stacked TALK and LISTEN fill their column. */
  width?: number;
}
/**
 * A lamp. It is lit while meter `meter` is on (`!meter`: off) and each setting in `when` is on.
 * `size`: in millimetres (default 4.6). `square`: a big lit key with rounded corners, as CHANNEL ON on the M490.
 */
export interface PanelLed { kind: 'led'; label: string; at: At; colour: 'red' | 'green' | 'amber'; meter?: string; when?: string[]; size?: number; square?: boolean }
/** The line printed between a lamp and its key. */
export interface PanelWire { kind: 'wire'; from: At; to: At }
/** Engraved text. `size`: the letter height in millimetres. `down`: one letter above the next. */
export interface PanelText { kind: 'text'; at: At; text: string; size?: number; down?: boolean }
/**
 * An edgewise VU (−20 … +3) on meter `meter`. `at`: its centre. `width` × `height`: its size in millimetres.
 * `square`: the small square VU (square-vu.ts), `width` wide and `width` tall, in place of the vertical VU.
 */
/** `reverberationTime`: the reverberation time scale of a plate's remote instead of the VU's (minimum, 1 … 5 s, maximum), its pointer at the
 *  setting `reverberationTime` names (1: LONG 4.5 s, 0: SHORT 1.8 s), moving as the damper's motor does (the M465P; user, 2026-12-17:
 *  "this is the scale", their photo of the plate's remote) */
export interface PanelVu { kind: 'vu'; at: At; width: number; height: number; meter: string; square?: boolean; reverberationTime?: string }
/**
 * A place on the panel that the module fills with its own markup (`html[key]`, given to panelHtml). Example: the
 * INPUT 1 / 2 receiver pickers of the POD16, red selectors where the legends were (user, 2026-12-06: "actually they
 * should be red selectors").
 */
export interface PanelSlotIn { kind: 'html'; key: string; at: At; width: number }
/** One item on a panel. */
export type PanelItem = PanelKnob | PanelPush | PanelLed | PanelWire | PanelText | PanelVu | PanelSlotIn;
/** A front panel. `width`: its width in millimetres. `top` … `bottom`: the band of the panel that shows below the INPUT keys. */
export interface Panel { width: number; top: number; bottom: number; items: PanelItem[] }
