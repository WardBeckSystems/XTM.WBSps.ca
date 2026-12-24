/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The positions of the XTM-4 front panel: the WBS (Ward-Beck Systems) skin and the meter geometry that all skins share.
 * All values are SVG (Scalable Vector Graphics) user units in the 3200 × 430 viewBox.
 *
 * Why: the shell, the skins, the runtime and the meter faces must put each part at the same place. One file of
 * numbers keeps them aligned.
 * Used by: views/xtm-view.ts, app.ts, views/xtm/shell/*, views/xtm/skins/*, views/xtm/runtime/*,
 * views/xtm/meter/*, and the faces of Phase, PPM (Peak Programme Meter) and VU (Volume Unit).
 */

/** The width of the canvas (viewBox). Why: all positions are relative to this width. */
export const VIEW_WIDTH = 3200;
/** The height of the canvas (viewBox). Why: all positions are relative to this height. */
export const VIEW_HEIGHT = 430;

/** The width of a meter window (broadcast aspect ratio, window mask). Why: the faces and the masks use it. */
export const METER_WIDTH = 580;
/** The height of a meter window. Why: the faces and the masks use it. */
export const METER_HEIGHT = 290;

/** The centre X of each of the 4 meters. Why: the shell puts one meter at each position. */
export const METER_CENTRES_LEFT: readonly number[] = [373, 1002, 2198, 2827];
/** The centre Y of the meter windows. */
export const METER_CENTRE_TOP = 210;
/** The Y of the needle pivot. Why: the needles turn around this point. */
export const PIVOT_TOP = 410;
/** The radius of the scale arc. Why: the faces draw the scale and the needles on this radius. */
export const SCALE_RADIUS = 265;

/** The VFD (Vacuum Fluorescent Display) window of the centre console. Why: the VFD and its dot matrix go into this box. */
export const DISPLAY_WINDOW: { readonly left: number; readonly top: number; readonly width: number; readonly height: number } = {
  left: 1380,
  top: 80,
  width: 440,
  height: 98
};

/** The X of each button of the centre console (the key order is the draw order). Why: the skins and the runtime find the buttons by name. */
export const BUTTON_LEFT: Record<string, number> = {
  MODE: 1385,
  SOURCE: 1499,
  DOWN: 1613,
  UP: 1727
};

/** The width of a centre-console button. */
export const BUTTON_WIDTH = 94;
/** The height of a centre-console button. */
export const BUTTON_HEIGHT = 135;
/** The top Y of the centre-console buttons. */
export const BY = 224;

/** The row of phase LEDs (8 lamps, 0° to 180°). Why: the Phase face draws the LEDs at these positions. */
export const PHASE_LED = { x0: 1438, pitch: 46, cy: 42, count: 8 } as const;

/** The dot pitch of the VFD (5 × 7 matrix, 8 characters). Why: runtime/vfd.ts draws the dots with this pitch. */
export const VFD_PITCH = 8.2;
