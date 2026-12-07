/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
// Digital Peak Full Scale (dBFS) from a block's absolute sample peak.
// @ts-ignore: decorator
@inline
export function peakToDbfs(peak: f32): f64 {
  return peak > 1e-6 ? 20.0 * Math.log10(<f64>peak) : -120.0;
}
