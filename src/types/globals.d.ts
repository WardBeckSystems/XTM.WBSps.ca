/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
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
