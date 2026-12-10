/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * McCurdy ATS-100 skin positions (light mode).
 */

/** 2-digit red 7-segment RANGE window */
export const MC_WIN = { x: 1540, y: 80, w: 120, h: 56 };

/** Black stepped bezel thickness around each meter window */
export const MC_BEZEL = { bx: 22, by: 18 } as const;

/** INPUT 1 / INPUT 2 legend centres and the left end of the INPUT 2 hairline */
export const MC_LEGENDS = { input1X: 687.5, input2X: 2512.5, input2LineX0: 1912 } as const;
