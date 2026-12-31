# TELEPHONE (M447)

The console face of the four SIP (Session Initiation Protocol) telephone lines (XTM.WBSps.ca#266): INTERCOM ▸
TELEPHONE. The lines run in the Ward-Beck Audio Tap (`apps/telephone`, `/api/telephone`), with or without this page.

A module a line:

- **ACCOUNT**: the exchange (host or host:port), the user and the password; SAVE registers. AUTO ANS answers callers
  by itself. SECURE encrypts the line: SIP over TLS (port 5061 when no port is given) with the certificate of the
  exchange checked, and SRTP audio; a secure line makes and takes no plain call. The key is dark and off with an
  Audio Tap of before the secure lines. The Tap keeps the password in a file only its user can read and never sends it back.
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

A line is plain until SECURE is lit (TLS (Transport Layer Security) and SRTP (Secure Real-time Transport Protocol)): use a plain
line on a trusted network only. A secure line is encrypted as far as the exchange. The codecs are Opus, G.722 and G.711, as the far side allows.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

### M447 Telephone

#### What it is for

The M447 is one telephone line for the studio. It takes and makes a call, puts the caller on air and sends the programme back to the caller. The bucket has four lines.

#### How it works

Each line registers with a telephone exchange by SIP (Session Initiation Protocol). The Audio Tap keeps the line, also when no page is open. ANSWER opens the call off air. ON AIR puts the caller in the flow wbs-telephone-1 to wbs-telephone-4, one for each line. The caller hears the flows that you pick at SEND, without their own voice. This is called mix-minus.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Line lamp** | Shows the state of the line. It winks when a caller waits. |
| 2 | **Line name** | Names the line. It starts as LINE 1 to LINE 4. |
| 3 | **Line screen** | Shows NO ACCOUNT, REGISTERING or READY. During a call it shows RING, DIAL, OFF, AIR or HELD with the caller. |
| 4 | **Information screen** | Shows the coding of the call and how many more callers wait, such as +2 WAIT. |
| 5 | **CALLER and SEND meters** | Show the level from the caller and to the caller, from −42 to 0 dBFS. |
| 6 | **ANSWER** | Takes the call off air. You can speak with the caller through the SEND flows. |
| 7 | **HOLD** | Cuts the line in both directions. The call stays. |
| 8 | **ON AIR** | Puts the caller in the flow of the line. Push it again to take the caller off air. |
| 9 | **DROP** | Ends the call. |
| 10 | **NUMBER** | Takes the number or the address to call. |
| 11 | **DIAL** | Calls the number. During a call it sends the digits as tones, for a voice menu. |
| 12 | **A, B, C and D** | Recall a preset: the name, the SEND flows and the chains. |
| 13 | **STORE** | Keeps the settings now. Push STORE, then A, B, C or D. |
| 14 | **SEND (MIX-MINUS)** | Four screens pick the flows that the caller hears. LEFT OUT shows a flow that carries the own voice of the caller. REFUSED shows a flow with more than 64 channels. |
| 15 | **CHAIN** | Only when the Audio Tap runs. GAIN sets the level, HPF removes low rumble and NOISE lowers noise. LEVEL keeps the voice even, LIMIT stops peaks, and ECHO removes the echo on the send side. |
| 16 | **EXCHANGE** | In ACCOUNT, which starts closed. Takes the address of the telephone exchange. |
| 17 | **USER and PASSWORD** | In ACCOUNT, which starts closed. Take the name and the password of the line. The password is not shown again. |
| 18 | **SAVE** | In ACCOUNT, which starts closed. Registers the line with this account. |
| 19 | **AUTO ANS** | In ACCOUNT, which starts closed. Answers each caller by itself, off air. |
| 20 | **SECURE** | In ACCOUNT, which starts closed. Encrypts the line: the signalling goes over TLS (port 5061 when EXCHANGE names no port) with the certificate of the exchange checked, and the audio is SRTP. A lit line makes and takes no plain call. |

#### How to connect a line to the exchange

1. Go to the footer group INTERCOM and open TELEPHONE.
2. Open ACCOUNT.
3. Type EXCHANGE, USER and PASSWORD.
4. Push SAVE.
5. Wait for the line screen.

**Result:** The screen shows REGISTERING, then READY.

#### How to put a caller on air

1. Pick the programme flow at the first SEND screen.
2. Push ANSWER when the lamp winks.
3. Speak with the caller and look at CALLER.
4. Pick the flow of the line at a fader.
5. Push ON AIR and open the fader.
6. Push DROP at the end of the call.

**Result:** The audience hears the caller, and the caller hears the programme without their own voice.

#### How to call a guest

1. Type the number at NUMBER.
2. Push DIAL.
3. Wait until the screen shows OFF with the number.
4. Push ON AIR at the correct moment.

**Result:** The guest is in the flow of the line.

#### How to keep the settings of a programme

1. Set the name, the SEND flows and CHAIN.
2. Push STORE.
3. Push A.

**Result:** A push on A brings these settings back at the next programme.

#### How to encrypt a line

1. Open ACCOUNT.
2. Type the name of the exchange in EXCHANGE, as its certificate has it.
3. Push SECURE.
4. Wait for the line screen.

**Result:** The key is lit and the screen shows READY. The signalling and the audio of the line are encrypted as far as the exchange.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen stays at REGISTERING. | The address, the user or the password is wrong, or the network blocks the exchange. | Correct ACCOUNT and push SAVE. Then ask the network department to permit SIP. |
| SECURE is lit and the screen shows a certificate fault. | The certificate of the exchange has another name, is out of date, or is from an authority that the Audio Tap does not trust. | Type the name that the certificate has. For a private authority, read the part on secure lines in the README of the Tap telephone. |
| The caller hears nothing. | No SEND flow is picked, or the only flow shows LEFT OUT. | Pick a flow without the caller in it. |
| CALLER moves, but the fader has no sound. | ON AIR is off, so the flow of the line is silent. | Push ON AIR. |
| A screen shows NO TAP. | The Audio Tap does not run on this computer. It does all the work of this module. | Start the Ward-Beck Audio Tap. |

#### Good to know

- A line is not encrypted until SECURE is lit. A secure line is encrypted as far as the exchange, not to the caller.
- Each line has one call. Three more callers can ring behind it.
<!-- /made:manual -->
