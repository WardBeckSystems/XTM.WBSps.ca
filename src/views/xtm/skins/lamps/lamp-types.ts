/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The type of a VU dial lamp.
 *
 * Why: each lamp file and the registry (index.ts) use the same shape. The type is in its own file, so that the
 * lamp files do not import the registry.
 * Used by: skins/lamps/*.ts.
 */

/** One VU (Volume Unit) dial lamp colour (model.dialLamp). Why: the faces and the shell `<defs>` read a lamp from this shape. */
export interface LampVariant {
  /** The dialLamp value. */
  readonly id: string;
  /** The gradient id that the powered face refers to. */
  readonly gradientId: string;
  /** The <radialGradient> markup. The shell `<defs>` holds it one time. */
  readonly gradient: string;
  /** True = a warm bloom ellipse of a filament lamp behind the VU scale. */
  readonly bloom: boolean;
  /** The bloom position: 'top' (default) or 'bottom'. */
  readonly bloomPos?: 'top' | 'bottom';
}
