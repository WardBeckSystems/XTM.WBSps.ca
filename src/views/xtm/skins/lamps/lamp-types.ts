/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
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
