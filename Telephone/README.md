# TELEPHONE (M447)

The console face of the four SIP (Session Initiation Protocol) telephone lines (XTM.WBSps.ca#266): INTERCOM ▸
TELEPHONE. The lines run in the Ward-Beck Audio Tap (`apps/telephone`, `/api/telephone`), with or without this page.

A module a line:

- **ACCOUNT**: the exchange (host or host:port), the user and the password; SAVE registers. AUTO ANS answers callers
  by itself. The Tap keeps the password in a file only its user can read and never sends it back.
- **ANSWER** (off air), **HOLD** (silent both ways), **ON AIR** (the caller goes onto the flow `wbs-telephone-<line>`),
  **DROP**.
- A line has one call; up to three more callers ring behind it and the second screen counts them (**+2 WAIT**). The
  next one rings on the line when it is free. That screen also names the codec of the call.
- **PRESETS A to D**: **STORE**, then a letter, keeps the name, the send flows and both chains; the letter alone brings
  them back. No account is in a preset and a recall drops no call. A lit key holds something.
- **NUMBER / DIAL**; during a call DIAL sends the keys as tones.
- **SEND**: up to four flows mixed into what the caller hears. A flow that carries the caller shows **LEFT OUT**
  (mix-minus): the caller never hears their own voice. For a programme that holds the caller, send an AUX whose send
  of the caller is off.
- **CHAIN**: gain, high-pass, noise reduction, leveler and limiter on the caller; echo canceller and limiter on the
  send. Their settings are changed through the API (Application Programming Interface).

Not encrypted (no TLS (Transport Layer Security), no SRTP (Secure Real-time Transport Protocol)): use a trusted
network only. The codecs are Opus, G.722 and G.711, as the far side allows.
