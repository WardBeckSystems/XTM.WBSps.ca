/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The positions of the McCurdy ATS-100 skin (light mode), in SVG (Scalable Vector Graphics) user units of the 3200 × 430 viewBox.
 *
 * Why: the McCurdy panel, its centre and its RANGE window must use the same numbers. wbs-layout.ts holds the
 * positions that all skins share; this file holds only the McCurdy positions.
 * Used by: views/xtm-view.ts, app.ts, views/xtm/skins/mccurdy/panel.ts, center.ts and range.ts.
 */

/** The 2-digit red 7-segment RANGE window. Why: range.ts draws it and center.ts leaves space for it. */
export const MCCURDY_WINDOW = { left: 1540, top: 80, width: 120, height: 56 };

/** The thickness of the black stepped bezel around each meter window. Why: panel.ts cuts the windows with it. */
export const MC_BEZEL = { bx: 22, by: 18 } as const;

/**
 * The centres of the INPUT 1 and INPUT 2 legends, and the left end of the INPUT 2 hairline.
 * Why: the panel draws the legends above the meter pairs.
 */
export const MC_LEGENDS = { input1X: 687.5, input2X: 2512.5, input2LineX0: 1912 } as const;
