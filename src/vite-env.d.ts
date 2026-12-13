/**
 * Loads the Vite client types (import.meta.env, import.meta.glob, asset imports).
 *
 * Why: the TypeScript check (npx tsc --noEmit -p .) must know the Vite additions to import.meta. Vite reads no
 * code from this file.
 */
/// <reference types="vite/client" />
