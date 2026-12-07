/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/** Ambient globals the app reads/writes on `window` (type information only). */

export {};

declare global {
  /** Application semver version, injected by vite.config.ts from package.json. */
  const __APP_VERSION__: string;
  /** Build / version stamp, injected by vite.config.ts. */
  const __BUILD_STAMP__: string;

  interface Window {
    /** Set once the first user gesture has unlocked audio playback. */
    audioReady?: boolean;
    /** Shared AudioContext, when one has been published globally. */
    audioContext?: AudioContext;
    /** Application entry point exposed for the page bootstrap. */
    initApp?: () => Promise<void>;
  }
}
