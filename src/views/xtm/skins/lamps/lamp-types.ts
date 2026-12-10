/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** One VU dial lamp colour (model.dialLamp). */
export interface LampVariant {
  /** dialLamp value */
  readonly id: string;
  /** gradient id referenced by the powered face */
  readonly gradientId: string;
  /** <radialGradient> markup emitted once in the shell <defs> */
  readonly gradient: string;
  /** warm incandescent bloom ellipse behind the VU scale */
  readonly bloom: boolean;
  /** Bloom location: 'top' (default) or 'bottom' */
  readonly bloomPos?: 'top' | 'bottom';
}
