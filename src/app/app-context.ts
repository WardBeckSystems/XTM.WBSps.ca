/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The application context: the model, the audio engine and the views, in one object.
 *
 * Why it is a separate file: each feature file of src/app gets this object from src/app.ts. Thus no feature file
 * imports src/app.ts. Used by: most files of src/app, src/time/time-module.ts, src/views/data-stream-view.ts and the
 * settings files of the VU (Volume Unit), PPM (Peak Programme Meter) and Loudness module repositories.
 */

import { xtmModel } from '../models/xtm-model';
import { audio as audioEngine } from '../audio/audio-engine';
import type { XtmView } from '../views/xtm-view';
import type { Pod22View } from '../../SUB MODULE - POD22.WBSps.ca/web/pod22-view';
import type { DbfsView } from '../../SUB MODULE - Loudness.WBSps.ca/web/dbfs-view';
import type { DataStreamView } from '../views/data-stream-view';
import type { WebRouter } from '../../SUB MODULE - WebRouter/src';
import { configurationManager } from '../config/config-manager';

/** The type of the XTM (Ward-Beck XTM console) model. Why: the feature files type their `model` argument without the import of the instance. */
export type AppModel = typeof xtmModel;
/** The type of the audio engine. Why: the same reason as AppModel. */
export type AppAudio = typeof audioEngine;

/**
 * The model, the audio engine and the views of the page.
 *
 * Why: src/app.ts makes the views. Each feature file gets them from this object.
 */
export interface AppContext {
  model: AppModel;
  audio: AppAudio;
  view: XtmView;
  podView: Pod22View;
  dbfsView: DbfsView | null;
  dataView?: DataStreamView | null;
  webRouter?: WebRouter | null;
}

/**
 * Saves the current configuration. It does nothing when the scope view (dbfsView) is not there.
 *
 * Why: the configuration manager needs the scope view. A page without the scope view has nothing to save.
 */
export function saveApplicationConfiguration(context: AppContext, model: AppModel = context.model): void {
  if (context.dbfsView) configurationManager.saveConfiguration(model, context.audio, context.podView, context.dbfsView);
}
