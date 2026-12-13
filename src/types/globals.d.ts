/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ambient globals that the app reads and writes on `window`, and the constants that Vite injects.
 * This file holds types only.
 *
 * Why: TypeScript must know these names. Each file that uses them gets the types from this one place.
 */

export {};

declare global {
  /** The semver version of the application. vite.config.ts injects it from package.json. */
  const __APP_VERSION__: string;
  /** The build stamp (version and build number). vite.config.ts injects it. */
  const __BUILD_STAMP__: string;

  /** The app's additions to `window`. Why: these values go between the page bootstrap and the modules. */
  interface Window {
    /** True after the first user gesture unlocks audio playback. */
    audioReady?: boolean;
    /** The shared AudioContext, when a module publishes one. */
    audioContext?: AudioContext;
    /** The entry point of the application, for the page bootstrap. main.ts sets it. */
    initApp?: () => Promise<void>;
  }
}
