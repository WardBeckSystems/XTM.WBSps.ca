/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// Digital Peak Full Scale (dBFS) from a block's absolute sample peak.
// @ts-ignore: decorator
@inline
export function peakToDbfs(peak: f32): f64 {
  return peak > 1e-6 ? 20.0 * Math.log10(<f64>peak) : -120.0;
}
