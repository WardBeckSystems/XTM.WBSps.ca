/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The model of the XTM-4 meter's firmware (an emulation of the PIC16F874 / 42V400C).
 *
 * Why: the XTM-4 face, the VFD (Vacuum Fluorescent Display) and the profile need one state of the front panel. This file holds that state and the
 * rules of the keys, as the hardware firmware has them. A separate file, because it has no drawing and no audio.
 *
 * It holds:
 * - the state of the front panel (power, mode, sources, sensitivity, filter, termination, meter face);
 * - the actions of the keys (MODE, SOURCE, ▲/▼, the McCurdy range switch and attenuator);
 * - the text of the 8-character dot-matrix display;
 * - the EEPROM (localStorage key wbs_xtm4_eeprom).
 *
 * Used by: src/app.ts, src/app/app-context.ts, src/app/xtm-face-api.ts, src/views/xtm-view.ts,
 * src/views/xtm/runtime/vfd.ts, src/views/xtm/shell/center-console.ts, src/views/xtm/skins/mccurdy/range.ts,
 * src/views/data-stream-view.ts and src/config/*.
 */

import type {
  VisualizerMode,
  MeterStyle,
  XtmModeStateA,
  XtmModeStateD,
  XtmModeStateS,
  XtmModeStateSet
} from '../types/telemetry';

/**
 * The XTM-4's front panel and firmware rules. Each action saves the EEPROM (Electrically Erasable Programmable Read-Only Memory) and calls onChange.
 *
 * Why: the views draw from this state, and the keys change it here, so that all views agree.
 */
export class XtmModel {
  public power: boolean = true;
  public mode: VisualizerMode = 'A';
  public previousMode: VisualizerMode = 'A';

  public a: XtmModeStateA = { src: 0, lvl: 64 }; // level step 64 = +4 decibels unloaded (0 VU (Volume Unit) standard reference)
  public d: XtmModeStateD = { src: 1, lvl: 42 }; // level step 42 = -18 decibels full scale (0 VU standard reference)
  public s: XtmModeStateS = { pair: [1] };       // S1..S4 (1 kHz, pink noise, 400 hertz, sweep)
  public selectedInput: number = 1;             // 1..4 (the selector switch of the hardware)
  /** True while the lit selector key comes from an assigned input (input-assign.ts), not from the mode. */
  public inputAssigned = false;
  public mcRangeMode: 'outer' | 'inner' | 'cal' = 'outer'; // the McCurdy range switch
  public mcAttenuatorStep: number = 15;         // 0..30 (the McCurdy 31-step attenuator; step 15 = -20 decibels outer / 0 decibels inner)

  public hp: number = 0;   // 0 = HP OUT, 1 = HP IN (80 hertz rumble cut)
  public term: number = 0; // 0 = `TERM HZ` (high impedance), 1 = `TERM LZ` (600 ohm load)

  /** The screen of the SET mode: HP (the filter) or TERM (the termination). */
  public set: XtmModeStateSet = { scr: 'HP' };

  /** The meter face that the user selected. The getter meterStyle can give another face (MXL (Media eXchange Layer)). */
  private style: MeterStyle = 'fisam';
  /**
   * The meter face. In the MXL theme it is always 'mxl_square'.
   *
   * Why: MXL always shows its own meters (user, 2026-12-04: "legacy vu should not be in MXL"). A saved console (the
   * EEPROM, a loaded profile) can name another face and loads after the theme, so the theme wins here.
   */
  public get meterStyle(): MeterStyle {
    return typeof document !== 'undefined' && document.body?.classList.contains('theme-mxl') ? 'mxl_square' : this.style;
  }
  /** Sets the selected meter face. Why: the user and a profile select the face. */
  public set meterStyle(style: MeterStyle) { this.style = style; }
  public dialLamp: string = 'amber';
  public dialBackground: string = 'auto';
  public ppmLamp: string = 'unlit';
  public ppmDialBackground: string = 'auto';
  public ppmStyle: string = 'black';
  public artMode: string = 'svg';
  public vfdMetric: string = 'lufs';

  /** True when the dual-meter view is locked (`DUAL MTR`). */
  public isLockedExpanded: boolean = false;
  public autoRange: boolean = false;

  /** The message that the display shows for a short time, or null. */
  public flashMessage: string | null = null;
  /** Why the meters have no source: `NO INPUT` or `MIC BLOCKED`; null with a source. Not saved. Why: the screen shows it (#162). */
  public noInput: string | null = null;
  public flashTimer: any = null;
  /** True while no audio comes in. The display then shows 'WardBeck'. */
  public isIdle: boolean = true;

  /** The tone calibration levels: -60 dBFS to 0 dBFS in 1 decibels steps. */
  public toneCalLevels: number[] = (() => {
    const levelSteps: number[] = [];
    for (let stepDecibels = -60; stepDecibels <= 0; stepDecibels++) {
      levelSteps.push(stepDecibels);
    }
    return levelSteps;
  })();
  public toneCalibrationIndex: number = 42; // default: -18 dBFS (the 0 VU standard reference alignment)

  /** Called after each change. Why: the app draws the face again from it. */
  public onChange: ((model: XtmModel) => void) | null = null;

  /**
   * The router's POD-33, which the app connects here. `TEST GEN` (mode S) controls it.
   *
   * Why: the XTM-4 has no tone or calibration of its own. In mode S, SOURCE steps the POD-33's frequency and ▲/▼ its
   * level, on the POD-33 output that plays.
   */
  public pod33: { read: () => { frequency: number; levelDecibels: number } | null; set: (change: { frequency?: number; levelDecibels?: number }) => void } | null = null;

  /** Gives the POD-33's frequency and level as 8 characters ('POD-33  ' without a POD-33). Why: mode S shows it on the display. */
  private pod33Text(): string {
    const st = this.pod33?.read();
    if (!st) return 'POD-33  ';
    const frequencyText = st.frequency === 1000 ? '1k' : st.frequency ? String(st.frequency) : 'OFF';
    const levelText = st.levelDecibels <= -100 ? 'OFF' : (st.levelDecibels > 0 ? '+' : '') + st.levelDecibels + 'dB';
    const text = frequencyText + ' ' + levelText;
    return (text.length > 8 ? text.replace('dB', '') : text).padEnd(8).substring(0, 8);
  }

  /** Steps the POD-33's level by 1 decibels (-40 decibels to 0 decibels) and shows it. Why: ▲/▼ in mode S. */
  private stepPod33(direction: 1 | -1): void {
    const st = this.pod33?.read();
    if (!st) return;
    const levelDecibels = Math.max(-40, Math.min(0, Math.round(st.levelDecibels) + direction));
    this.pod33!.set({ levelDecibels: levelDecibels });
    this.flash(this.pod33Text());
  }

  /** Sets the tone calibration to -18 dBFS and loads the EEPROM. Why: the meter starts as the user left it. */
  constructor() {
    this.toneCalibrationIndex = this.toneCalLevels.indexOf(-18);
    if (this.toneCalibrationIndex < 0) this.toneCalibrationIndex = 42;
    this.loadEEPROM();
  }

  /** Gives the level in decibels of a level index (index 60 = 0 decibels). Why: the firmware keeps levels as indexes 0..90. */
  public levelDecibels(levelIndex: number): number {
    return levelIndex - 60;
  }

  /** Gives a level index as 3 characters: sign and two digits ('+04', '-18', ' 00'). Why: the display has 8 characters. */
  public levelCharacters(levelIndex: number): string {
    const decibels = this.levelDecibels(levelIndex);
    const sign = decibels > 0 ? '+' : (decibels < 0 ? '-' : ' ');
    const magnitude = Math.abs(decibels);
    const digits = magnitude < 10 ? '0' + magnitude : '' + magnitude;
    return sign + digits;
  }

  /** Shows `msg` on the display for `durationMs` (default 1200 milliseconds). Why: each key shows what it changed, as the hardware does. */
  public flash(message: string, durationMilliseconds: number = 1200): void {
    this.flashMessage = message;
    if (this.flashTimer) clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => {
      this.flashMessage = null;
      this.notify();
    }, durationMilliseconds);
  }

  /**
   * Gives the 8 characters on the dot-matrix display now.
   *
   * Why: the VFD draws this text. The order is: power off, a flash message, idle ('WardBeck'), then the mode's text.
   */
  public getDisplayText(): string {
    if (!this.power) return '        ';
    if (this.flashMessage) return this.flashMessage.padEnd(8).substring(0, 8);
    if (this.isIdle && this.mode !== 'SET') return 'WardBeck';

    if (this.mode === 'SET') {
      if (this.set.scr === 'HP') {
        return this.hp ? ' HP  IN ' : ' HP  OUT';
      } else {
        return this.term ? 'TERM LZ ' : 'TERM HZ ';
      }
    }

    if (this.mode === 'A') {
      const sourceText = 'A' + this.a.src;
      const terminationCharacter = this.term ? 'z' : ' ';
      const levelText = this.levelCharacters(this.a.lvl);
      const highPassCharacter = this.hp ? 'f' : ' ';
      return sourceText + terminationCharacter + levelText + highPassCharacter;
    }

    if (this.mode === 'D') {
      const levelText = this.levelCharacters(this.d.lvl);
      const highPassCharacter = this.hp ? 'f' : ' ';
      return 'SYS ' + levelText + highPassCharacter;
    }

    if (this.mode === 'S') return this.pod33Text();

    return 'XTM4    ';
  }

  /** Gives the source and its sensitivity as 8 characters ('A1 +4dB '). Why: the views show the input sensitivity. */
  public getInputSensText(): string {
    if (this.mode === 'A') {
      const sourceText = 'A' + this.a.src;
      const decibels = this.levelDecibels(this.a.lvl);
      const sens = (decibels >= 0 ? '+' : '') + decibels + 'dB';
      return (sourceText + ' ' + sens).padEnd(8).substring(0, 8);
    }
    if (this.mode === 'D') {
      const decibels = this.levelDecibels(this.d.lvl);
      const sens = (decibels >= 0 ? '+' : '') + decibels + 'dB';
      return ('SYS ' + sens).padEnd(8).substring(0, 8);
    }
    if (this.mode === 'S') return this.pod33Text();
    return 'A1 +4dB ';
  }

  /** MODE key: steps A (`CARD IN`) → D (`SYST OUT`) → S (POD-33) → A. In SET, it goes back to the mode before. Why: the MODE key of the hardware. */
  public pressMode(): void {
    this.inputAssigned = false;
    if (!this.power) return;
    if (this.mode === 'SET') {
      this.mode = this.previousMode;
    } else {
      if (this.mode === 'A') {
        this.mode = 'D';
        this.flash('SYST OUT');
      } else if (this.mode === 'D') {
        this.mode = 'S';
        this.flash('POD-33  ');
      } else {
        this.mode = 'A';
        this.flash('CARD IN ');
      }
    }
    this.saveEEPROM();
    this.notify();
  }

  /** Holding MODE goes into SET (or out of it). Why: the hardware sets the filter and termination in SET. */
  public holdMode(): void {
    if (!this.power) return;
    if (this.mode !== 'SET') {
      this.previousMode = this.mode;
      this.mode = 'SET';
      this.set.scr = 'HP';
      this.flash('SETUP   ');
    } else {
      this.mode = this.previousMode;
    }
    this.saveEEPROM();
    this.notify();
  }

  /** SOURCE key: in SET, HP ↔ TERM; in A and D, the other source; in S, the POD-33's next frequency. Why: the SOURCE key of the hardware. */
  public pressSource(): void {
    this.inputAssigned = false;
    if (!this.power) return;
    if (this.mode === 'SET') {
      this.set.scr = this.set.scr === 'HP' ? 'TERM' : 'HP';
    } else if (this.mode === 'A') {
      this.a.src = this.a.src === 0 ? 1 : 0;
      this.flash(this.a.src === 0 ? 'MIC / IN1' : 'LINE/IN2');
    } else if (this.mode === 'D') {
      this.d.src = this.d.src === 0 ? 1 : 0;
      this.flash(this.d.src === 1 ? 'SYST OUT' : '1kHZ TONE');
    } else if (this.mode === 'S') {
      // The POD-33's frequency: 1 kHz → 400 hertz → 100 hertz.
      const st = this.pod33?.read();
      if (st) {
        const steps = [1000, 400, 100];
        this.pod33!.set({ frequency: steps[(steps.indexOf(st.frequency) + 1) % steps.length] });
        this.flash(this.pod33Text());
      }
    }
    this.selectedInput = this.getSelectedInput();
    this.saveEEPROM();
    this.notify();
  }

  /** Gives the lit INPUT key (1..4, 0 = none). Why: the selector keys show the source of the mode. */
  public getSelectedInput(): number {
    // Assigned keys: the key that was pressed, or 0 (none lit) when something else selected the source.
    if (this.inputAssigned) return this.selectedInput;
    if (this.mode === 'A') {
      return this.a.src === 0 ? 1 : 2;
    }
    if (this.mode === 'D') return 3;
    if (this.mode === 'S') return 4;
    return this.selectedInput || 1;
  }

  /** Clears the INPUT keys. Why: a source selected outside INPUT 1-4 (the device list, the router, the eye) lights no key. */
  public clearInput(): void {
    if (this.inputAssigned && this.selectedInput === 0) return;
    this.inputAssigned = true;
    this.selectedInput = 0;
    this.notify();
  }

  /** Selects INPUT 1-4: 1 and 2 = mode A sources, 3 = mode D, 4 = mode S. Why: the INPUT keys (the router's `MTR 1-4` meter feeds). */
  public setInput(inputNumber: number): void {
    if (!this.power) return;
    this.selectedInput = inputNumber;
    if (inputNumber === 1) {
      this.mode = 'A';
      this.a.src = 0;
      this.flash('INPUT 1');
    } else if (inputNumber === 2) {
      this.mode = 'A';
      this.a.src = 1;
      this.flash('INPUT 2');
    } else if (inputNumber === 3) {
      this.mode = 'D';
      this.d.src = 1;
      this.flash('INPUT 3');
    } else if (inputNumber === 4) {
      this.mode = 'S';
      this.s.pair[0] = 1;
      this.flash('INPUT 4');
    }
    this.saveEEPROM();
    this.notify();
  }

  /** Gives the McCurdy sensitivity in decibels: CAL = +4; inner = -30 + 2 × step; outer = -50 + 2 × step. Why: the McCurdy face sets the level by range and attenuator. */
  public getMcCurdySensitivityDecibels(): number {
    if (this.mcRangeMode === 'cal') return 4;
    if (this.mcRangeMode === 'inner') {
      return -30 + this.mcAttenuatorStep * 2;
    }
    return -50 + this.mcAttenuatorStep * 2;
  }

  /**
   * Sets the sensitivity to 0 decibels (Ctrl-click on the sensitivity knob).
   *
   * Why: the user needs a fast way back to the reference. The result is:
   * - `CARD IN` / `SYST OUT`: the sensitivity goes to 0 decibels.
   * - McCurdy: the attenuator goes to the step that reads 0 decibels on its scale.
   * - `TEST GEN`: the POD-33 goes to its reference level (−18 dBFS = 0 VU, not full scale).
   */
  public sensitivityToZero(): void {
    if (!this.power) return;
    const isMc = typeof document !== 'undefined' && (document.body?.classList.contains('theme-mccurdy') || document.body?.classList.contains('theme-mccurdy-dark'));
    if (isMc) {
      if (this.mcRangeMode === 'cal') this.mcRangeMode = 'outer';
      this.mcAttenuatorStep = this.mcRangeMode === 'inner' ? 15 : 25;
      this.applyMccurdySensitivity();
      return;
    }
    if (this.mode === 'A') this.a.lvl = 60;
    else if (this.mode === 'D') this.d.lvl = 60;
    else if (this.mode === 'S') { this.pod33?.set({ levelDecibels: -18 }); this.flash(this.getDisplayText()); }
    if (this.mode === 'A' || this.mode === 'D') this.flash('SENS ' + this.levelCharacters(60));
    this.saveEEPROM();
    this.notify();
  }

  /** Sets the McCurdy range switch. Why: the range switch on the McCurdy face. */
  public setMccurdyRange(mode: 'outer' | 'inner' | 'cal'): void {
    if (!this.power) return;
    this.mcRangeMode = mode;
    this.applyMccurdySensitivity();
  }

  /** Toggles the McCurdy range between outer and inner (CAL goes to outer). Why: a click on the range switch. */
  public toggleMccurdyRange(): void {
    if (!this.power) return;
    if (this.mcRangeMode === 'outer') {
      this.mcRangeMode = 'inner';
    } else if (this.mcRangeMode === 'inner') {
      this.mcRangeMode = 'outer';
    } else {
      this.mcRangeMode = 'outer';
    }
    this.applyMccurdySensitivity();
  }

  /** Sets the McCurdy attenuator step (0..30). CAL goes to outer. Why: the user turns the attenuator. */
  public setMccurdyAttenuatorStep(step: number): void {
    if (!this.power) return;
    this.mcAttenuatorStep = Math.max(0, Math.min(30, Math.round(step)));
    if (this.mcRangeMode === 'cal') {
      this.mcRangeMode = 'outer';
    }
    this.applyMccurdySensitivity();
  }

  /**
   * Sets the sensitivity in decibels (-60 to +30) for modes A and D, and moves the McCurdy range and attenuator to match.
   *
   * Why: a knob or the API (Application Programming Interface) sets the level directly in decibels.
   */
  public setSensitivityDecibels(decibels: number): void {
    if (!this.power) return;
    const clampedDecibels = Math.max(-60, Math.min(30, decibels));
    const level = Math.max(0, Math.min(90, Math.round(clampedDecibels + 60)));
    this.a.lvl = level;
    this.d.lvl = level;

    if (clampedDecibels > 10 && this.mcRangeMode === 'outer') {
      this.mcRangeMode = 'inner';
    } else if (clampedDecibels < -30 && this.mcRangeMode === 'inner') {
      this.mcRangeMode = 'outer';
    }

    if (this.mcRangeMode === 'inner') {
      const step = (clampedDecibels - (-30)) / 2;
      this.mcAttenuatorStep = Math.max(0, Math.min(30, Math.round(step)));
    } else if (this.mcRangeMode === 'outer') {
      const step = (clampedDecibels - (-50)) / 2;
      this.mcAttenuatorStep = Math.max(0, Math.min(30, Math.round(step)));
    }

    this.flash('SENS ' + this.levelCharacters(level));
    this.saveEEPROM();
    this.notify();
  }

  /** Sets the levels of A and D from the McCurdy range and attenuator, and shows the result. Why: the McCurdy controls set the same levels. */
  public applyMccurdySensitivity(): void {
    const decibels = this.getMcCurdySensitivityDecibels();
    const level = Math.max(0, Math.min(90, Math.round(decibels + 60)));
    this.a.lvl = level;
    this.d.lvl = level;
    if (this.mcRangeMode === 'cal') {
      this.flash('CAL +4dBu');
    } else {
      const modeLabel = this.mcRangeMode === 'outer' ? 'OUT' : 'IN ';
      const decibelsText = (decibels > 0 ? '+' : '') + decibels;
      this.flash(`${modeLabel} ${decibelsText}dB`);
    }
    this.saveEEPROM();
    this.notify();
  }

  /** ▼ key: in SET, HP OUT or TERM LZ; in A and D, 1 decibels less; in S, the POD-33 1 decibels less; McCurdy: one attenuator step down. Why: the ▼ key of the hardware. */
  public pressDown(): void {
    if (!this.power) return;
    const isMc = typeof document !== 'undefined' && (document.body?.classList.contains('theme-mccurdy') || document.body?.classList.contains('theme-mccurdy-dark'));
    if (isMc) {
      if (this.mcAttenuatorStep > 0) {
        this.mcAttenuatorStep--;
      } else if (this.mcRangeMode === 'inner') {
        this.mcRangeMode = 'outer';
        this.mcAttenuatorStep = 20; // -10 decibels (outer)
      }
      this.applyMccurdySensitivity();
      return;
    }

    if (this.mode === 'SET') {
      if (this.set.scr === 'HP') this.hp = 0;
      else this.term = 1;
    } else if (this.mode === 'A') {
      if (this.a.lvl > 0) this.a.lvl--;
      this.flash('SENS ' + this.levelCharacters(this.a.lvl));
    } else if (this.mode === 'D') {
      if (this.d.lvl > 0) this.d.lvl--;
      this.flash('SENS ' + this.levelCharacters(this.d.lvl));
    } else if (this.mode === 'S') {
      this.stepPod33(-1);
    }
    this.saveEEPROM();
    this.notify();
  }

  /** ▲ key: in SET, `HP IN` or `TERM HZ`; in A and D, 1 decibels more; in S, the POD-33 1 decibels more; McCurdy: one attenuator step up. Why: the ▲ key of the hardware. */
  public pressUp(): void {
    if (!this.power) return;
    const isMc = typeof document !== 'undefined' && (document.body?.classList.contains('theme-mccurdy') || document.body?.classList.contains('theme-mccurdy-dark'));
    if (isMc) {
      if (this.mcAttenuatorStep < 30) {
        this.mcAttenuatorStep++;
      } else if (this.mcRangeMode === 'outer') {
        this.mcRangeMode = 'inner';
        this.mcAttenuatorStep = 20; // +10 decibels (inner)
      }
      this.applyMccurdySensitivity();
      return;
    }

    if (this.mode === 'SET') {
      if (this.set.scr === 'HP') this.hp = 1;
      else this.term = 0;
    } else if (this.mode === 'A') {
      if (this.a.lvl < 90) this.a.lvl++;
      this.flash('SENS ' + this.levelCharacters(this.a.lvl));
    } else if (this.mode === 'D') {
      if (this.d.lvl < 90) this.d.lvl++;
      this.flash('SENS ' + this.levelCharacters(this.d.lvl));
    } else if (this.mode === 'S') {
      this.stepPod33(1);
    }
    this.saveEEPROM();
    this.notify();
  }

  /** Turns the meter on or off. Why: the POWER key. */
  public togglePower(): void {
    this.power = !this.power;
    this.notify();
  }

  /** Gives the reference level in decibels of the mode now (+4 in S and SET). Why: the audio engine scales the meters with it. */
  public getActiveReferenceLevel(): number {
    if (this.mode === 'A') return this.levelDecibels(this.a.lvl);
    if (this.mode === 'D') return this.levelDecibels(this.d.lvl);
    return 4;
  }

  /** Toggles `DUAL MTR` / `QUAD MTR` and gives the new state. Why: the user locks the dual-meter view. */
  public toggleLockedExpanded(): boolean {
    this.isLockedExpanded = !this.isLockedExpanded;
    this.flash(this.isLockedExpanded ? 'DUAL MTR' : 'QUAD MTR');
    this.saveEEPROM();
    this.notify();
    return this.isLockedExpanded;
  }

  /** Toggles AUTO ON / AUTO OFF and gives the new state. Why: the user turns the auto range on or off. */
  public toggleAutoRange(): boolean {
    this.autoRange = !this.autoRange;
    this.flash(this.autoRange ? 'AUTO ON ' : 'AUTO OFF');
    this.saveEEPROM();
    this.notify();
    return this.autoRange;
  }

  /** Saves the panel state in localStorage (wbs_xtm4_eeprom). Errors are ignored. Why: the hardware keeps its settings in EEPROM. */
  public saveEEPROM(): void {
    try {
      const state = {
        mode: this.mode === 'SET' ? this.previousMode : this.mode,
        a: this.a,
        d: this.d,
        s: this.s,
        hp: this.hp,
        term: this.term,
        meterStyle: this.style,
        dialLamp: this.dialLamp,
        dialBackground: this.dialBackground,
        ppmLamp: this.ppmLamp,
        ppmDialBackground: this.ppmDialBackground,
        ppmStyle: this.ppmStyle,
        selectedInput: this.getSelectedInput(),
        mcRangeMode: this.mcRangeMode,
        mcAttenuatorStep: this.mcAttenuatorStep,
        toneCalibrationIndex: this.toneCalibrationIndex,
        toneCalLevel: this.toneCalLevels[this.toneCalibrationIndex] ?? 0,
        vfdMetric: this.vfdMetric,
        isLockedExpanded: this.isLockedExpanded,
        autoRange: this.autoRange
      };
      localStorage.setItem('wbs_xtm4_eeprom', JSON.stringify(state));
    } catch (_) {}
  }

  /**
   * Loads the panel state from localStorage (wbs_xtm4_eeprom). Old face names are changed to the new ones.
   *
   * Why: the meter starts as the user left it. Once (the flag wbs_xtm4_tone_cal_dbfs_v3), the tone calibration goes
   * back to -18 dBFS.
   */
  public loadEEPROM(): void {
    try {
      const saved = localStorage.getItem('wbs_xtm4_eeprom');
      if (saved) {
        const savedState = JSON.parse(saved);
        if (savedState.mode) this.mode = this.previousMode = savedState.mode;
        if (savedState.a) this.a = Object.assign(this.a, savedState.a);
        if (savedState.d) this.d = Object.assign(this.d, savedState.d);
        if (savedState.s) this.s = Object.assign(this.s, savedState.s);
        if (savedState.hp !== undefined) this.hp = savedState.hp;
        if (savedState.term !== undefined) this.term = savedState.term;
        if (savedState.meterStyle) {
          if (savedState.meterStyle === 'sifam') this.meterStyle = 'fisam';
          else if (savedState.meterStyle === 'simpson' || savedState.meterStyle === 'pimsom') this.meterStyle = 'pimson';
          else this.meterStyle = savedState.meterStyle;
        }
        if (savedState.selectedInput) this.selectedInput = savedState.selectedInput;
        if (savedState.mcRangeMode) this.mcRangeMode = savedState.mcRangeMode;
        if (typeof savedState.mcAttenuatorStep === 'number') this.mcAttenuatorStep = savedState.mcAttenuatorStep;
        if (savedState.dialLamp) this.dialLamp = savedState.dialLamp;
        if (savedState.dialBg) this.dialBackground = savedState.dialBg;
        if (savedState.ppmLamp) this.ppmLamp = savedState.ppmLamp;
        if (savedState.ppmDialBg) this.ppmDialBackground = savedState.ppmDialBg;
        if (savedState.ppmStyle) this.ppmStyle = savedState.ppmStyle;
        if (typeof savedState.isLockedExpanded === 'boolean') this.isLockedExpanded = savedState.isLockedExpanded;
        if (typeof savedState.autoRange === 'boolean') this.autoRange = savedState.autoRange;
        if (typeof localStorage !== 'undefined' && localStorage.getItem('wbs_xtm4_tone_cal_dbfs_v3') !== 'true') {
          this.toneCalibrationIndex = this.toneCalLevels.indexOf(-18);
          localStorage.setItem('wbs_xtm4_tone_cal_dbfs_v3', 'true');
          this.saveEEPROM();
        } else if (typeof savedState.toneCalLevel === 'number') {
          const toneIndex = this.toneCalLevels.indexOf(savedState.toneCalLevel);
          if (toneIndex >= 0) this.toneCalibrationIndex = toneIndex;
        } else if (savedState.toneCalIdx !== undefined && savedState.toneCalIdx >= 0 && savedState.toneCalIdx < this.toneCalLevels.length) {
          this.toneCalibrationIndex = savedState.toneCalIdx;
        }
        if (savedState.vfdMetric) this.vfdMetric = savedState.vfdMetric;
      }
    } catch (_) {}
  }

  /** Calls onChange. Why: the views draw again after each change. */
  public notify(): void {
    if (this.onChange) this.onChange(this);
  }
}

/** The one XTM-4 model of the page. Why: all views share one front panel. */
export const xtmModel = new XtmModel();
