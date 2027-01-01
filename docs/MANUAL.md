# The manual of the modules in this repository

The other modules have their manual in the README of their own repository.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- M5210 Quotes
- M5211 Theme
- M5212 Downloads
- M5214 OBS Plugin
- M8467 Audio Tap
- M8468 Tap Modules
- M5213 Line and Test Mode
- M748C Console Memory
- M5215 VU Meter Settings
- M5216 PPM Settings
- M5217 Bargraph Settings
- M5218 Footer Buckets
- M5219 Meter Bridge
- M490U Audio Input
- M490Y System Audio
- M437S Loudness Chart Settings
- M437S Loudness Settings Panel
- M458N Nielsen Watermark Reader
- M458N Nielsen Decoder
- M5200 Computer
- M5205 Logic Control
- M5205 Logic Blocks
- M5205 Logic Log
- M319 Clock
- M123 NTP Changeover
- M123R NTP Receiver
- M319R PTP Receiver
- M319N PTP Nodes
- M749L Tap Log
- M752B Tempo
- M5353 Streams Found
- M9875 Streams Announced
- M9875 Streams Wrapped
- M9875 Wrap
- M9875 SDP
- M5206 Own Controls Module
- X702 Tap API Check
- X703 SAP Check
- X704 PTP Check
- X705 SIP Check
- X701 MXL Check
- X9600 CBC Test Generator
- X9602 CBC File Player
- X9601 CBC WebRTC Receiver
- X9699 CBC MXL Info
- M490S Sound Cards
- M498P PipeWire Graph
- X706 MXL Domain
- X706 MXL Shared Memory
- M498N Network AoIP
- SNAPSHOTS Snapshots
- RECALL Recall Scope
- CUES Cue List
- AU100 Audience Loader
- AU200 Audience Loops
- AU300 Audience Laughs
- AU400 Audience Hoots
- LB100 Laff Keys
- LB200 Laff Speed
- LB300 Laff Clutch
- On Air Screen

### M5210 Quotes

#### What it is for

The M5210 shows quotes about the console, the names of its supporters and the version that runs. Use it to see if an update is ready.

#### How it works

The console holds the quotes. A new quote comes each 12 s while the module shows. When a translation exists in the language of the console, the module shows it. The names in WALL OF FAME come from the internet. The version screen compares the version of this page with the newest one.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Quote** | Shows one quote and the name of the person who said it. |
| 2 | **‹ and ›** | Go to the quote before and to the next quote. |
| 3 | **Counter** | Shows the number of the quote and how many quotes there are. |
| 4 | **WALL OF FAME** | Lists the supporters of the project. Scroll it to see all names. |
| 5 | **Version screen** | Shows the version of the console. It shows UPDATE in yellow when a newer version exists. A click then loads the new version. |

#### How to bring the console up to date

1. Look at the version screen at the bottom.
2. Wait until your work can stop for a moment.
3. Click the screen when it shows UPDATE in yellow.

**Result:** The page loads again and the screen shows the new version.

#### How to find a quote again

1. Push › to go forward.
2. Push ‹ to go back when you went too far.
3. Read the counter to remember the number.

**Result:** The quote stays until the next change, 12 s later at most.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| WALL OF FAME is not there. | The computer has no connection to the internet. | Connect the computer, then load the page again. |
| The quote changes before you finish. | The module goes to the next quote each 12 s. | Push ‹ to see it again. |

### M5211 Theme

#### What it is for

The M5211 sets how the console looks: its theme, its language, its tape and its magnifier. Use it when you set up a screen for a room or for a person.

#### How it works

Each choice belongs to this browser only. THEME and LANGUAGE wait for SELECT, so you can look through the lists first. TAPE and MAGNIFIER work at once. The sound does not change. The browser keeps the choices only when the M748C has permission to keep data.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **THEME** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It has 13 looks and starts at Ward-Beck.ca. |
| 2 | **SELECT for THEME** | Puts the theme on the screen to use. The key is lit while your choice waits. |
| 3 | **LANGUAGE** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It starts at English. The language shows in every theme. |
| 4 | **SELECT for LANGUAGE** | Puts the language on the screen to use. The key is lit while your choice waits. |
| 5 | **HANDWRITTEN, MYDO and SISTER** | Select how all tape labels look. HANDWRITTEN is lit at the start. |
| 6 | **ZOOM** | Puts the magnifier on or off. When it is on, a control or a meter grows under the pointer. It is off at the start. |

#### How to change the look of the console

1. Push NEXT under THEME until the screen shows the look that you want.
2. Push SELECT while it is lit.

**Result:** The whole console takes the new look.

#### How to change the language

1. Click the LANGUAGE screen to open the whole list.
2. Pick your language.
3. Push the lit SELECT key.

**Result:** The words of the console change to your language.

#### How to make small controls easier to read

1. Push ZOOM.
2. Rest the pointer on a control or a meter.

**Result:** The control grows while the pointer rests on it.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| You picked a theme, but the console looks the same. | The choice waits for SELECT. | Push the lit SELECT key. |
| The console has its first look again after a restart. | This browser may not keep data. | Give permission at the M748C Console Memory, then set the theme again. |
| Controls grow when the pointer goes over them. | The magnifier is on. | Push ZOOM to put it off. |

### M5212 Downloads

#### What it is for

The M5212 gives you the Ward-Beck Audio Tap and the plug-ins for your computer. Use it when a module shows NO TAP, or when you want the modules in an audio workstation.

#### How it works

The module finds out which system your computer has and shows the installer for that system. It also asks for an Audio Tap on this computer. When one answers, a green screen shows its version and the installers go away. When the Tap is too old, the screen turns red and the installers come back.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **AUDIO TAP screen** | Shows AUDIO TAP when no Tap answers. With a Tap it shows TAP and the version, in green. Red means that the Tap is too old. |
| 2 | **LINUX, MACOS, WINDOWS or DOCKER** | Downloads the Tap for the system of this computer. It shows all of them when the system is not known. It also opens the card INSTALL ON. |
| 3 | **INSTALL ON card** | After a push on a download key. Shows the steps and the commands for your system. COPY copies the commands and CLOSE closes the card. |
| 4 | **OPEN :8467** | Opens the page of the Tap on this computer. With a Tap the key reads OPEN THE TAP. |
| 5 | **ALL RELEASES** | Opens the page with each version and its notes. |
| 6 | **VST3 CLAP AAX screen** | Names the three plug-in formats. AAX is the format of Pro Tools. |
| 7 | **Plug-in download** | Downloads all plug-ins for the system of this computer in one zip file. |
| 8 | **ALL PLUG-INS** | Opens the list of all plug-ins and what is in each zip file. |
| 9 | **UNINSTALL** | Shows how to remove the Tap and the plug-ins from this computer. |
| 10 | **Plug-in list** | Only with a Tap that has plug-ins connected. Names the plug-ins that are open now in an audio workstation. The list is read each 30 s. |
| 11 | **SITES** | Links to WBSps.ca, Ward-Beck.ca, Ward-Beck.com and GitHub. |

#### How to install the Audio Tap on Linux

1. Push LINUX and save the file.
2. Unpack the file.
3. Copy the command on the card with COPY and run it in a terminal.
4. Answer LISTEN, LOCAL, FULL or LAB when the installer asks.
5. Type your password when the installer asks for it.

**Result:** The screen of this module turns green and shows the version of the Tap.

#### How to run the Audio Tap on Windows

1. Push WINDOWS and save the file.
2. Unpack the file.
3. Start WARD-BECK-TAP.bat in the folder.
4. Type Q in its window when you want to stop the Tap.

**Result:** The Tap runs without an installation and this module turns green.

#### How to get the plug-ins

1. Push the download key under VST3 CLAP AAX.
2. Unpack the file.
3. Follow the notes in the zip file.
4. Scan for new plug-ins in your workstation.

**Result:** The workstation lists the Ward-Beck plug-ins.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The Tap runs, but the screen still shows AUDIO TAP. | The browser cannot reach port 8467 on this computer. | Push OPEN :8467. When no page opens, start the Tap again. |
| The screen is red and shows REPLACE THE TAP. | The Tap is older than this console needs. | Download the new Tap with the key and install it over the old one. |
| Keys for four systems show. | The browser does not tell which system this is. | Push the key of your own system. |

### M5214 OBS Plugin

#### What it is for

The M5214 gives you the plug-in that joins OBS Studio (Open Broadcaster Software) to the Audio Tap. Use it when OBS must take part in the flows of the console.

#### How it works

The plug-in runs inside OBS, and the Audio Tap runs beside it on the same computer. This module only downloads the file. The plug-in is for Linux on an x86\_64 processor.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **OBS TAP screen** | Names the plug-in. |
| 2 | **LINUX** | Downloads the plug-in as one archive. |
| 3 | **ALL RELEASES** | Opens the page with each version of the plug-in. |

#### How to install the plug-in

1. Close OBS Studio.
2. Push LINUX and save the file.
3. Unpack the file.
4. Run ./install.sh in the unpacked folder.
5. Start the Audio Tap, then start OBS Studio.

**Result:** OBS Studio starts with the plug-in.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The module says that the plug-in is for Linux only. | This computer has a different system. | Use a Linux computer with an x86\_64 processor for OBS. |
| OBS does not have the plug-in after the installation. | OBS was open while you installed it. | Close OBS and start it again. |

### M8467 Audio Tap

#### What it is for

The M8467 shows how the Audio Tap on this computer is set up. SOUND SERVER shows who uses the sound of the computer. PROFILE sets what the Tap may do on the network.

#### How it works

The module asks the Tap each 5 s. The sound server of the computer has a limit of clients, and new sound stops when the limit is reached. A profile is a set of permissions: LISTEN only receives, LOCAL stays on this computer, and FULL and LAB go on the network. LISTEN and LOCAL announce no stream. Only the computer that runs the Tap can change the profile.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **M8467** | Opens a card that lists who holds the clients. The card also has the command that cleans up clients that were left behind. |
| 2 | **Sound server screen** | Shows how many clients are connected and the limit, such as CLIENTS 23/64. |
| 3 | **CONNECTED** | Lights green while the Tap is connected to the sound server. |
| 4 | **NEAR LIMIT** | Lights yellow when 85 % of the clients are in use. |
| 5 | **OTHER TAPS** | Lights yellow when a second Tap uses the same sound server. |
| 6 | **Profile screen** | Shows the profile in use and the version of the Tap. |
| 7 | **RECEIVE, TRANSMIT and ANNOUNCE** | Light green for what the profile permits: take streams, send streams, and tell the network about them. |
| 8 | **LOOPBACK** | Lights yellow when the Tap answers only to this computer. |
| 9 | **TEST MODE** | Lights green when the test transmitters may go on the network. |
| 10 | **LISTEN, LOCAL, FULL and LAB** | Select the profile. The key of the profile in use is lit. |

#### How to change what the Tap may send

1. Open the console on the computer that runs the Tap.
2. Read the lamps to see what is permitted now.
3. Push LISTEN, LOCAL, FULL or LAB.
4. Confirm the change on the page of the Tap if it asks.

**Result:** The new key is lit and the lamps show its permissions.

#### How to find out why new sound does not start

1. Look at NEAR LIMIT.
2. Click M8467 to open the card.
3. Find the program that holds the most clients.
4. Close that program, or push Copy and run the command in a terminal.
5. Push Read again on the card.

**Result:** The first number on the screen goes down and NEAR LIMIT goes dark.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The alarm NO SOUND shows. | The sound server of the computer does not answer the Tap. | Start the sound of the computer again, then start the Tap again. |
| The alarm REFUSED shows after a push on a profile key. | You use a browser on a different computer. | Go to the computer that runs the Tap and push the key there. |
| The alarm RESTART TAP shows. | The new profile works only after a start of the Tap. | Stop the Tap and start it again. |
| Both screens show NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

#### Good to know

- Hold the number M8467 to open the circuit board of the module.

### M8468 Tap Modules

#### What it is for

The M8468 selects which modules the Audio Tap runs. Use it to save memory and processor time when you do not need all buckets.

#### How it works

The Tap runs each module as a part of a process. The left list has the buckets of the console, and the right list has the modules of the bucket that you pick. A module that another module needs stays on, and the list says who needs it. Nothing changes until you push APPLY. The keys at the foot of the console follow about 8 s later.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Buckets** | Lists the buckets. Push a name to see its modules. Push the small key beside it to put the whole bucket in or out. |
| 2 | **Modules** | Lists the modules of the bucket. The small key puts one module in or out. A lit module with a needed by text cannot go out. |
| 3 | **Cost line** | Shows the number of processes, the memory in MB and the processor time of your selection, asleep and awake. 100 % is one processor core. |
| 4 | **APPLY** | Sends your selection to the Tap. The key works only after a change. |
| 5 | **Message line** | Tells what the Tap answered: SENDING, SAVED or NOT CHANGED. |

#### How to take out a bucket that you do not use

1. Find the bucket in the left list.
2. Push the small key beside its name.
3. Compare the cost line with what it was.
4. Push APPLY.
5. Wait until the message line shows SAVED.

**Result:** The modules stop, and the keys of the bucket leave the foot of the console.

#### How to put one module back

1. Push the name of its bucket in the left list.
2. Push the small key of the module in the right list.
3. Push APPLY.

**Result:** The module runs, together with the modules that it needs.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A module stays lit when you push its key. | Another module needs it. | Read the needed by text and take that module out first. |
| The message NOT CHANGED shows. | Only the computer that runs the Tap may change its modules. | Open the console on that computer and push APPLY there. |
| The message asks you to restart the Tap. | This Tap reads its list of modules only at the start. | Stop the Tap and start it again. |
| The lists are empty and the text No Audio Tap answers shows. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

#### Good to know

- At least one module must stay in.
- When WBS\_MODULES is set in the environment of the Tap, that list is used and this module cannot change it.

### M5213 Line and Test Mode

#### What it is for

The M5213 has the four safety and operation keys of the console: SOFT START, SHORTCUTS, RACK REPORT and TEST MODE. Use it before you go on air, and before you send test signals.

#### How it works

SOFT START, SHORTCUTS and RACK REPORT belong to this browser. TEST MODE belongs to the Audio Tap, so it is the same for each window. While TEST MODE is out, the Tap holds the test signals back from the network, but it keeps their settings. The senders of timecode and of clock keep sending.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **SOFT START** | Protects ears and loudspeakers. Each feed fades up from −40 dB in 3 s, and a limiter then holds it under CEILING. It is in at the start. |
| 2 | **SHORTCUTS** | Lets single keys of the keyboard work the meters: M, S, D, U, H, P, T and the arrows. It is in at the start. |
| 3 | **RACK REPORT** | Tells the Tap which rack is on the screen and its alarms, so that a monitoring system can read them. It is in at the start. |
| 4 | **TEST MODE** | Lets the test transmitters go on the network. Lit means that tones and other test streams can be on air. While a show is ON AIR, turning it on takes two presses: the first press makes the key say PRESS AGAIN, and the second press within 3 seconds turns it on. |

#### How to make the console safe for air

1. Look at TEST MODE.
2. Push TEST MODE if it is lit.
3. Make sure that SOFT START is in.

**Result:** TEST MODE is dark and the Tap holds all test streams back.

#### How to send a test signal on the network

1. Open the console on the computer that runs the Tap.
2. Push TEST MODE until it is lit.
3. Go to the test module and start its tone.
4. Push TEST MODE again when the test is done.

**Result:** The other end receives the tone only while TEST MODE is lit.

#### How to type without surprises on the meters

1. Push SHORTCUTS until it is out.
2. Do your work on the keyboard.
3. Push SHORTCUTS again.

**Result:** The meters do not react to single keys while SHORTCUTS is out.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A tone runs in its module, but nobody receives it. | TEST MODE is out. | Push TEST MODE on the computer that runs the Tap. |
| TEST MODE does not react. | No Tap runs here, or the browser is on a different computer. | Start the Tap, then use the console on that computer. |
| A feed starts very quietly. | SOFT START fades it up in 3 s. | Wait 3 s, or put SOFT START out. |

#### Good to know

- The three keys SOFT START, SHORTCUTS and RACK REPORT stay as they are after a restart when the browser may keep data.

### M748C Console Memory

#### What it is for

The M748C controls what this browser remembers, and saves the whole console in one file. Use it to make a backup or to move your set-up to another computer.

#### How it works

Without permission the browser forgets each setting when you close the page. With permission it keeps them on this computer. A .WBS file holds the settings of the console, of the Audio Tap and of the intercom. Some data stays in this browser only; the list ONLY HERE names it with its size.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **LOCAL COOKIE screen** | Shows the permission: NOT ASKED, ALLOWED or SESSION ONLY. |
| 2 | **CHANGE** | Takes the permission back, so that the console asks again. |
| 3 | **EXPORT** | Saves the whole console as one .WBS file. |
| 4 | **IMPORT** | Loads a .WBS file and puts its settings in place of yours. |
| 5 | **ONLY HERE** | Lists what only this browser has, the largest first. A line with \* is not in the .WBS file. |

#### How to make a backup of the console

1. Start the Audio Tap, so that its settings are in the file too.
2. Push EXPORT.
3. Keep the file in a safe place.
4. Read ONLY HERE for lines with \* and export those in their own modules.

**Result:** You have one .WBS file with the date of today.

#### How to move the console to another computer

1. Copy the .WBS file to the other computer.
2. Open the console there.
3. Push IMPORT and pick the file.

**Result:** The other console has your names, routes, looks and layouts.

#### How to let the browser keep your settings

1. Push CHANGE.
2. Push the key under the coffee cup at the foot of the console.
3. Push ALLOW MEMORY on its card.

**Result:** The LOCAL COOKIE screen shows ALLOWED.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| All settings are gone after you close the browser. | The permission is NOT ASKED or SESSION ONLY. | Push ALLOW MEMORY on the card of the key under the coffee cup. |
| A recording or a cart is missing on the other computer. | It stands in ONLY HERE with \*, so it is not in the .WBS file. | Export it from its own module on the first computer. |
| Lines of ONLY HERE disappear. | Someone cleared the data of this browser. | Push IMPORT and load your last .WBS file. |

#### Good to know

- IMPORT replaces your settings. Push EXPORT first if you want to go back.

### M5215 VU Meter Settings

#### What it is for

The M5215 sets how all VU meters of the console look and move. Use it to match the meters to those that your operators know.

#### How it works

Each choice works at once on all VU meters in this browser. The live meter at the top shows the result. Ballistics change only the needle, not the sound. The lamp is kept for each theme.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Sample meter** | Shows a VU meter with your settings. |
| 2 | **MOVEMENT** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It selects the make of the meter: Pimson, Fisam, M405, McCurdy or MXL Square. Your choice shows in every theme. THEME OWN lets each theme show its own meter, and is the start value. |
| 3 | **BALLISTICS** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It sets how fast the needle goes up and down. STANDARD, 300 ms, is the start value. |
| 4 | **LAMP** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It sets the colour of the light behind the dial, with 11 choices. |
| 5 | **DIAL** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It sets the face of the dial. AUTO follows the lamp and is the start value. |
| 6 | **NEEDLE** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It selects LANCE, KNIFE or BLADE. AUTO takes the needle of the movement. |
| 7 | **COLOUR** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It sets the needle to black, white, orange or red. AUTO takes the colour of the movement. |
| 8 | **GREEN NEEDLE** | Adds a green needle to each meter. It shows the channel as a percentage of the stronger channel. It is out at the start. |

#### How to set the meters for a control room

1. Push NEXT at MOVEMENT until you see the make that you know.
2. Set BALLISTICS to STANDARD.
3. Pick a LAMP that suits the light of the room.
4. Play programme sound and look at the sample meter.

**Result:** All VU meters of the console look and move like the sample.

#### How to see an imbalance of left and right

1. Push GREEN NEEDLE until it is lit.
2. Play the stereo sound.
3. Compare the green needles of the two meters.

**Result:** The weaker channel shows less than 100 % on its green needle.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The needle is too slow for speech peaks. | BALLISTICS is at SLOW or VINTAGE. | Set BALLISTICS to STANDARD, or use a PPM (Peak Programme Meter). |
| The lamp changed after you took another theme. | Each theme keeps its own lamp. | Set LAMP again in the new theme. |
| The meter changed after you pushed a logo. | MOVEMENT is at THEME OWN. | Select a make at MOVEMENT. It then stays in every theme. |
| The sample meter does not move. | The console has no input. | Pick an input at the M490U Audio Input. |

### M5216 PPM Settings

#### What it is for

The M5216 sets how all PPM (Peak Programme Meter) faces look, which scale they have and how fast they are. Use it to match the standard of your station.

#### How it works

Each choice works at once on all PPM faces in this browser. SCALE sets the lettering, the attack and the fall together. PEAK TRIM moves the reading of the needle; it does not change the sound.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Sample meter** | Shows a PPM with your settings. |
| 2 | **LAMP** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It sets the light of the meter. UNLIT is the start value. |
| 3 | **DIAL** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It sets the face. AUTO is the black face and is the start value. |
| 4 | **SCALE** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It selects SCALE 2, SCALE 3, TYPE I DIN, NORDIC N9 or FAST. SCALE 2, with −8 as reference, is the start value. |
| 5 | **PEAK TRIM** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It moves the reading by −6, −3, 0 or +3 dB. It starts at 0 dB. |
| 6 | **NEEDLE** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It selects LANCE, KNIFE or BLADE. AUTO takes the needle of the movement. |
| 7 | **COLOUR** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It sets the needle to black, white, orange or red. AUTO takes the colour of the movement. |

#### How to use the scale of your station

1. Push NEXT at SCALE until the screen shows your standard.
2. Set PEAK TRIM to 0 dB.
3. Send the line-up tone of your station.
4. Look at the needle of the sample meter.

**Result:** The needle stands at the line-up mark of your scale.

#### How to make a dark studio face

1. Set LAMP to a night lamp.
2. Leave DIAL at AUTO.
3. Set COLOUR to white or orange.

**Result:** The needles are easy to see on the black faces.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| All PPM faces read 3 dB too high. | PEAK TRIM is at +3 dB. | Set PEAK TRIM to 0 dB. |
| Short peaks do not show in full. | TYPE I DIN and the Nordic scale need some milliseconds to go up. | Set SCALE to FAST, which has an attack of 1 ms. |
| The sample meter does not move. | The console has no input. | Pick an input at the M490U Audio Input. |

### M5217 Bargraph Settings

#### What it is for

The M5217 sets all bar meters and LED displays of the console: scale, fall, colours and numbers. It can also send each lamp of the meters to stage lights.

#### How it works

Each choice works at once on all bar meters in this browser. For the lights, the Audio Tap changes each meter lamp into a DMX (Digital Multiplex) fixture. It sends them with sACN (streaming Architecture for Control Networks). You set the universes on the page of the Tap or on the circuit board of the POD-22.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Sample meter** | Shows a bar meter with your settings. |
| 2 | **SCALE** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It selects LOG R128, VU, PEAK dBFS or TRUE PK dBTP. LOG R128 is the start value. |
| 3 | **DECAY** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It sets how fast the bar falls. TYPE 2, −24 dB in 3 s, is the start value. |
| 4 | **COLOURS** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It selects the colours of the bars. AUTO follows the theme. |
| 5 | **LED METRIC** | BACK and NEXT step through the list. A click on the red screen opens the whole list. It selects the value that the LED displays show. LUFS (Loudness Units relative to Full Scale), integrated, is the start value. |
| 6 | **-100 … +22** | Makes the scale of the bars longer: from −100 to +22 dB. It is out at the start. |
| 7 | **HOLD 1.5 S** | Holds a dot at the highest peak for 1.5 s. It is in at the start. |
| 8 | **SACN DMX OUTPUT** | Starts and stops the light output. Its lamp blinks with the packets. It is out at the start. |
| 9 | **sACN readout** | Shows OFF, the packets each second, NO TAP or SACN FAULT. |

#### How to set the bars for loudness work

1. Set SCALE to LOG R128.
2. Set LED METRIC to LUFS.
3. Make sure that HOLD 1.5 S is in.
4. Play programme sound.

**Result:** The bars show the level, and the LED displays show the integrated loudness.

#### How to show the meters on stage lights

1. Start the Audio Tap.
2. Set the universes on the page of the Tap.
3. Set your light desk to receive the same universes.
4. Push SACN DMX OUTPUT.

**Result:** The readout counts packets, and the fixtures move with the meters.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The readout shows NO TAP. | The Audio Tap sends the light data, and it does not run. | Start the Ward-Beck Audio Tap. |
| The readout counts packets, but the lights stay dark. | The light desk listens to a different universe. | Compare the universe on the page of the Tap with that of the desk. |
| The bar shows short peaks for too long. | DECAY is at TYPE 2. | Set DECAY to TYPE 1 or to INSTANT. |

### M5218 Footer Buckets

#### What it is for

The M5218 selects which buckets have a key at the foot of the console. Use it when you work with a few buckets and want short rows of keys.

#### How it works

The module shows only on a console of a member, with the coffee cup filled. Each bucket has one key here. Your selection changes the foot of the console only; the menus at the side keep all buckets. SAVE TO CONSOLE writes the selection and the whole console to the console that is in use in the Audio Tap.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Bucket keys** | Put one bucket on the foot of the console or take it away. A lit key is on the foot. |
| 2 | **ALL** | Puts all buckets on the foot. |
| 3 | **NONE** | Takes all buckets away. |
| 4 | **SAVE TO CONSOLE** | Saves the selection with the console in the Tap. The text beside it tells the result. |

#### How to make a short row of buckets

1. Push NONE.
2. Push the key of each bucket that you need.
3. Push SAVE TO CONSOLE.

**Result:** The foot of the console has only your buckets, and the text shows SAVED TO and the name.

#### How to get all buckets back

1. Push ALL.
2. Push SAVE TO CONSOLE.

**Result:** Each bucket has its key at the foot again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The text NO CONSOLE YET shows. | The Tap has no console with a name. | Fill the cup and name a console, then push SAVE TO CONSOLE again. |
| The text NOT SAVED shows. | The Tap did not accept the save, or it does not run. | Read the reason in the text, then start the Tap and push the key again. |
| The module is not in SETTINGS. | The coffee cup of this console is empty. | Fill the cup to become a member. |

### M5219 Meter Bridge

#### What it is for

The M5219 puts meters, keys and clocks in a strip above the two rows of a monitor. Use it to keep the same few things in view on each screen.

#### How it works

You build the bridge in the PRESERVATIONALISTS builder. It has 12 columns, and each part takes some of them. The parts run live when the monitor shows its console. Each monitor has its own bridge, and the bridge is saved with the layout. A bridge never changes the sound by itself: INPUT 1 to 4 only picks what its meters show.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **+ BRIDGE and − BRIDGE** | Adds a bridge to a monitor, or takes it away. − BRIDGE takes two presses. No module of the rows is lost. |
| 2 | **+ on a free column** | Opens BRIDGE PARTS. The part that you pick goes to that column. |
| 3 | **Part** | Opens the width and the settings of the part, the height of the bridge and TAKE OUT. Drag the part to move it, also to another monitor. |
| 4 | **×** | Takes the part out. |

#### How to add a meter bridge to a monitor

1. Push + BRIDGE above the monitor.
2. Push a + on the bridge.
3. Pick a part from BRIDGE PARTS.
4. Push the part and set it.
5. Push SHOW on that monitor.

**Result:** The part runs above the two rows of the monitor.

#### How to choose what the meters of a bridge show

1. Put the part with INPUT 1 to 4 on the bridge.
2. Push that part and pick a flow for each input.
3. Set the meters to follow the source of the bridge.
4. Push SHOW.
5. Push INPUT 1, 2, 3 or 4.

**Result:** The meters of this bridge show the flow of that input. The sound does not change.

#### How to take a bridge away

1. Push − BRIDGE above the monitor.
2. Push it again while it says REMOVE?.

**Result:** The bridge and its parts go. The modules of the rows stay.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A part says NO TAP. | The Audio Tap does not run or does not answer. | Start the Audio Tap. |
| A part does not go on the bridge. | There are too few free columns. The status line says how many the part needs. | Make another part narrower or take one out. |
| A cell says NOT IN THIS VERSION. | The layout comes from a newer console. | Load the page again to get the newest version, or take the part out. |

#### Good to know

- An older page shows the layout without its bridge, and drops the bridge at the next change.

### M490U Audio Input

#### What it is for

The M490U selects the sound that the meters of the console measure. Use it first when you open the console.

#### How it works

The list has the sound cards of this computer. With an Audio Tap it also has the sound of the whole computer and the flows of the network. A pick starts the input at once and sends it to the meters. For a sound card the browser asks for permission to use the microphone. The list renews itself when you connect a device.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Audio input screen** | Shows the input in use. A click opens the whole list. It starts at Default Soundcard Input. |
| 2 | **BACK and NEXT** | Take the input before or the next input in the list. |
| 3 | **Source text** | Tells what the meters get: the name of the source, an error, or Audio Stopped. |

#### How to meter a sound card

1. Connect the sound card to the computer.
2. Click the screen and pick the card.
3. Permit the microphone when the browser asks.
4. Send sound to the card.

**Result:** The Source text names the card and the meters move.

#### How to meter a flow of the network

1. Start the Audio Tap.
2. Click the screen to open the list.
3. Pick the flow by its name.

**Result:** The meters show the level of that flow.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows MIC BLOCKED. | The browser may not use the microphone on this page. | Permit the microphone in the site settings of the browser, then pick the input again. |
| The Source text shows Source Error. | The device or the flow went away. | Connect it again, or pick another input. |
| The list has no flows of the network. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

### M490Y System Audio

#### What it is for

The M490Y takes the sound that this computer plays and sends it to the meters. Use it to measure a player, a web page or another program.

#### How it works

BRIDGE works at once. With an Audio Tap on Linux it takes the output of the computer. Without a Tap it looks for a loopback or monitor device. When there is none, a guide opens and explains how to make one. The three lines select what the meters take when their input is the computer audio output. TAB AUDIO and SCREEN AUDIO use the share function of the browser.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **TAB AUDIO** | Takes the sound of one browser tab. The browser shows a banner while you share. |
| 2 | **OS AUDIO BRIDGE** | Takes the sound of the whole computer without a banner. It is the start value. |
| 3 | **SCREEN AUDIO** | Takes the sound of the whole screen. You can hide the banner of the browser. |
| 4 | **BRIDGE** | Connects the sound of the computer to the meters. |

#### How to measure all sound of the computer

1. Start the Audio Tap.
2. Push the line OS AUDIO BRIDGE.
3. Push BRIDGE.
4. Start the player that you want to measure.

**Result:** The meters move with the player and no banner shows.

#### How to measure one browser tab

1. Push the line TAB AUDIO.
2. Select the computer audio output as the input of the meters.
3. Pick the tab in the window of the browser.
4. Permit the audio of the tab in that window.

**Result:** The meters show only the sound of that tab.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| BRIDGE opens a guide and the meters stay still. | This computer has no Tap and no loopback device. | Start the Audio Tap, or follow the guide to add a loopback device. |
| The tab is shared, but the meters do not move. | The audio of the tab was not permitted in the share window. | Share again and permit the audio. |

### M437S Loudness Chart Settings

#### What it is for

This panel sets the loudness chart of the M437: its time scale, its length, its speed and its markings. It also saves the readings to a file. Open it when you must examine a programme or prove its loudness.

#### How it works

The panel lies over the M437 and changes only the drawing and the log, not the sound. The chart keeps a history of the loudness; a change of the speed or CLEAR empties it. The log runs beside the chart and keeps one record each second, for 2 hours at most.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **TIME SCALE** | Selects the time axis: Log, Super transient log, Linear or Samples. Log is the start value. |
| 2 | **LOG WARP** | Sets how much room the newest sound gets on the log scales. STANDARD is the start value. The list is dim on the other scales. |
| 3 | **LENGTH** | Sets how much time the chart shows, in 12 steps from 10 s to 5 min. |
| 4 | **CLEAR** | Empties the history of the chart. |
| 5 | **SPEED** | Sets how many frames each second the chart records: 60, 120, 240, 480 or 960. It starts at 240. A change empties the history. |
| 6 | **FADE** | Fades old sound. The key puts it in at 50 %, and the knob sets it from 10 to 100 %. It is out at the start. |
| 7 | **STANDARD** | Selects the target lines. A/85 has −24 LKFS (Loudness, K-weighted, relative to Full Scale) and −2 dBTP. R128 has −23 LUFS and −1 dBTP. |
| 8 | **PHASE PLOT** | Shows or hides the phase plot. It is in at the start. |
| 9 | **CEILING** | Shows or hides the red line at 0 dBFS. It is in at the start. |
| 10 | **FLOATING** | Lets the readout follow the pointer. It is in at the start. |
| 11 | **CROSSHAIR** | Shows or hides the lines at the pointer. It is in at the start. |
| 12 | **EXPORT CSV** | Saves the log as a table, one line for each second. |
| 13 | **TRANSIENT LOG** | Saves the list of fast jumps of 3.5 dB or more and of peaks from −9 dBFS. It holds 5000 lines at most. |
| 14 | **HOURLY** | Saves the log by itself each hour. It is out at the start. |

#### How to prove the loudness of a programme

1. Select A/85 or R128 at STANDARD.
2. Push CLEAR just before the programme starts.
3. Play the programme to its end.
4. Push EXPORT CSV and keep the file.

**Result:** You have a table with one record for each second of the programme.

#### How to look at one loud moment

1. Set TIME SCALE to Linear.
2. Turn LENGTH down until the moment fills the chart.
3. Rest the pointer on the moment and read the values.

**Result:** The readout shows the level and the time of the moment.

#### How to record a whole shift

1. Push HOURLY until it is lit.
2. Permit the downloads when the browser asks.
3. Leave the page open.

**Result:** The browser saves a file each hour.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| EXPORT CSV gives a message and no file. | The log is empty, because no sound came in. | Pick an input, play sound for some seconds and push the key again. |
| The chart is empty after you turned SPEED. | A change of the speed clears the history. | Let the chart fill again. |
| LOG WARP does not react. | TIME SCALE is at Linear or Samples. | Select Log or Super transient log first. |

### M437S Loudness Settings Panel

#### What it is for

This is the frame of the settings of the M437 loudness scope. It opens over the scope when you need a setting, and it closes again so that the chart is free.

#### How it works

The panel is not on the face at the start. A touch on M437, at the top right of the scope, opens it. A hold of 0.6 s on the LOUDNESS key opens it too. The scope continues to measure while the panel is open. The panel closes by itself when you go to another view.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **✕ CLOSE** | Closes the panel. The Escape key of the keyboard does the same. |
| 2 | **Panel** | After a touch on M437. Holds the settings of the chart. |

#### How to open and close the settings

1. Touch M437 at the top right of the scope.
2. Change the settings that you need.
3. Push ✕ CLOSE.

**Result:** The panel is gone and the chart has the new settings.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The panel closes while you work. | You went to another view, or you pushed Escape. | Go back to LOUDNESS and touch M437 again. |
| A touch on the LOUDNESS key does not open the panel. | The touch was too short. | Hold the key for 0.6 s, or touch M437. |

### M458N Nielsen Watermark Reader

#### What it is for

This M458N looks for Nielsen watermarks in your programme. Use it to make sure that the code for the audience measurement is really on air.

#### How it works

The Audio Tap reads the sound and looks for the codes. For a flow it needs the licensed Nielsen decoder. For an HLS (HTTP Live Streaming) address it reads the ID3 tags of the stream, and that works without the decoder. Each code that it finds also gets a mark on the loudness scope.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Code lamp** | Lights green for 15 s after a code. |
| 2 | **Decoder line** | Shows the name of the decoder, or that only ID3 tags can be read. |
| 3 | **Flow list** | Selects a flow of the Tap. |
| 4 | **WATCH for the flow** | Starts the search in the selected flow. |
| 5 | **HLS address** | Takes the address of the playlist of a web stream. |
| 6 | **WATCH for the stream** | Starts the search in the web stream. |
| 7 | **Watch list** | Has one line for each source: FLOW or HLS, its name, its state and the codes found. ✕ stops the watch. |

#### How to check a web stream

1. Copy the address of the HLS playlist.
2. Paste it in the address field.
3. Push WATCH beside the field.
4. Look at the count in the watch list.

**Result:** The lamp lights green and the count goes up when a code comes.

#### How to check a programme flow

1. Read the decoder line and make sure that it names a PCM decoder.
2. Pick the flow in the list.
3. Push WATCH beside the list.
4. Open LOUDNESS and look for the marks.

**Result:** The scope shows a mark at each code.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The decoder line shows ID3 only. | The licensed Nielsen decoder is not installed on the computer of the Tap. | Watch the HLS stream, or install your licensed decoder. |
| The state is good, but the count stays 0. | The programme has no watermark at this point. | Watch the signal directly after the encoder and compare. |
| The decoder line shows Tap not answering. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

### M458N Nielsen Decoder

#### What it is for

The bucket has eight of these decoders, ND-1 to ND-8. Each one watches one source for Nielsen codes, so you can guard all your programmes on one screen.

#### How it works

A decoder takes channels 1 and 2 of its source. The Audio Tap does the search with the licensed Nielsen decoder. The meter shows that sound comes in; CODE shows that a watermark is in it. The browser keeps the choice of each input.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Input screen** | Selects the source. NONE stops the decoder and is the start value. |
| 2 | **VU meter** | Shows the peak level of the source. 0 VU is −20 dBFS. |
| 3 | **CODE** | Shows the last code. It is green while the code is less than 30 s old, and then red. |
| 4 | **FOUND** | Counts the codes since the watch started. |
| 5 | **State screen** | Shows what the decoder does: IDLE, STARTING, NO DECODER, NO AUDIO, FLOW GONE or NO TAP. |

#### How to guard a programme

1. Click the input screen of a free decoder.
2. Pick the programme.
3. Wait until the VU meter moves.
4. Watch CODE for some minutes.

**Result:** CODE shows a green code and FOUND goes up.

#### How to find where a code gets lost

1. Set one decoder to the output of the encoder.
2. Set the next decoder to the signal further down the chain.
3. Compare CODE on the two modules.

**Result:** The code gets lost between the decoder with a green code and the one without.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The state shows NO DECODER in yellow. | The licensed Nielsen decoder is not installed. | Install your licensed decoder on the computer of the Tap. |
| The state shows FLOW GONE. | The source stopped or has a new name. | Start the source again, or pick it again in the list. |
| The meter moves, but CODE shows only a dash. | Channels 1 and 2 carry no watermark. | Check the encoder, and check that the programme is on channels 1 and 2. |
| The state shows NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

### M5200 Computer

#### What it is for

The M5200 selects the logic program that you see and change on the other LOGIC modules. Use it to go from one automation to the next.

#### How it works

The programs run in the Audio Tap, so they continue when you close the browser. The screens show five programs at a time. The wheel turns through all of them, one page for each click of the wheel. A ring shows the mode of a program: green for ARMED, yellow for SIMULATE.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Program screens** | Show the names of five programs. A push opens the program, and its name turns green. |
| 2 | **Wheel** | Turns to the next five programs. Drag it, use the mouse wheel or the arrow keys. The lamps around it show the place in the list. |

#### How to open a program

1. Turn the wheel until you see the name.
2. Push its screen.
3. Look at LOGIC BLOCKS.

**Result:** The name is green and the canvas shows the blocks of that program.

#### How to see which programs are live

1. Turn the wheel through the pages.
2. Look for a green ring around a name.

**Result:** Each name with a green ring is ARMED and can write to your equipment.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| Only empty screens show. | This page of the list has no program. | Turn the wheel back, or push NEW on LOGIC CONTROL. |
| A program shows a green ring, but nothing happens. | Its event did not come, or the Tap does not run. | Read LOGIC LOG, and start the Ward-Beck Audio Tap if it shows NO TAP. |

#### Good to know

- A screen has room for eight letters. Give the programs short names.

### M5205 Logic Control

#### What it is for

LOGIC CONTROL makes logic programs and decides if they may act. Use it to test a program safely and to stop all programs at once.

#### How it works

A program has one of three modes. OFF does nothing. SIMULATE runs on the live values and writes what it would do in the log. ARMED writes for real: tallies, commands to the Tap, IS-12 values and MIDI. An ARMED program stays ARMED after a restart of the Tap.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **NEW** | Makes an empty program. |
| 2 | **NAME** | Changes the name of the open program. |
| 3 | **GENERATE** | Makes example programs from the tallies that the Tap has now. All of them start at OFF. |
| 4 | **DELETE** | Removes the open program. It asks first. |
| 5 | **OFF, SIMULATE and ARMED** | Set the mode of the open program. The key of the mode is lit. |
| 6 | **PANIC** | Sets all programs to OFF. |
| 7 | **MIDI LEARN** | Waits for one move on a MIDI controller and makes a block for it. The key shows MOVE while it waits. |
| 8 | **OUT** | Makes a program that sends a MIDI note for each tally of a group. It takes 128 tallies at most. |

#### How to test a program before it acts

1. Open the program at the M5200.
2. Push SIMULATE.
3. Make the event happen, such as a tally that goes on.
4. Read the lines with would in LOGIC LOG.
5. Push ARMED when the lines are right.

**Result:** The program does for real what the log showed.

#### How to make a program from a MIDI button

1. Push NEW, then NAME, and type a short name.
2. Push MIDI LEARN.
3. Press the button on the MIDI controller.
4. Add blocks for the action on LOGIC BLOCKS.

**Result:** The canvas has a block for that button, with your action under it.

#### How to stop everything at once

1. Push PANIC.
2. Read the rings at the M5200.

**Result:** No program has a ring and nothing writes any more.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The program runs in the log, but the equipment does not react. | The mode is SIMULATE. | Push ARMED. |
| MIDI LEARN keeps showing MOVE. | The controller is not connected to the computer of the Tap. | Connect it to that computer and move the control again. |
| GENERATE makes no program for a tally. | The Tap does not have that tally now. | Switch the tally one time, then push GENERATE again. |

### M5205 Logic Blocks

#### What it is for

LOGIC BLOCKS is the canvas where you build a logic program. You put blocks together: when this event comes, do that.

#### How it works

Each stack of blocks starts with an event. When the event comes, the Audio Tap goes through the stack from top to bottom, for 1,000 steps at most. A block glows for a moment when it works. The canvas saves your change 0.4 s after you make it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Palette** | Holds the blocks in groups: EVENTS, LOGIC, CONTROL, NUMBERS, OUT, TOUCH PANEL, TALLIES, IS-07 IN, IS-12, PARAMETERS and MIDI. Push a group to open it. |
| 2 | **Canvas** | Holds the program. Drag blocks to move them, and drag the empty space to move the view. |
| 3 | **Trash** | Removes a block that you drag onto it. A click shows the blocks that you removed. |
| 4 | **Zoom** | Makes the blocks smaller or larger, or sets the view back. |

#### How to build a first program

1. Push NEW on LOGIC CONTROL.
2. Open EVENTS and drag an event block onto the canvas.
3. Open OUT and drag an action under the event until the two join.
4. Set the lists and the numbers in the blocks.
5. Push SIMULATE on LOGIC CONTROL and make the event happen.

**Result:** The blocks glow when the event comes, and LOGIC LOG shows what would be written.

#### How to remove a part of a program

1. Drag the first block of the part away from its stack.
2. Drag it onto the trash.

**Result:** The part is gone, and the rest of the program is saved.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A block does not glow when its event comes. | The program is OFF, or the block has no event above it. | Set the mode to SIMULATE and join the block to an event. |
| Two blocks do not join. | Their shapes do not fit: one gives a value and the other gives a command. | Put a value block into a hole of the same shape. |
| The canvas changes, but nothing runs. | The programs run in the Audio Tap, and it does not run. | Start the Ward-Beck Audio Tap. |

### M5205 Logic Log

#### What it is for

LOGIC LOG shows what the logic programs do, line by line. Use it to test a program and to find out why something switched.

#### How it works

The Audio Tap writes one line for each event that fires and for each value that it writes. The newest line is at the top, and the list keeps 60 lines. The line of a program in SIMULATE says would, because nothing was written.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Status line** | Shows if the engine runs in the Tap and how many tallies, IS-07 inputs, IS-12 devices and MIDI ports it has. |
| 2 | **Log** | Lists the time, the program and what it did. |

#### How to find out who switched something

1. Remember the time of the switch.
2. Look for that time in the log.
3. Read the name of the program in the same line.
4. Open that program at the M5200.

**Result:** You see the program and the block that did it.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line shows NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |
| The log stays empty. | All programs are OFF, or no event came. | Set a program to SIMULATE and make its event happen. |
| The status line says that this Tap has no LOGIC engine yet. | The Tap is too old. | Install the new Tap from the M5212 Downloads. |

### M319 Clock

#### What it is for

The M319 Clock tells which clock the console follows. Look here first when streams click, drift or lose lock.

#### How it works

The console has one clock: the clock of the computer. The time service of the computer steers it from a PTP (Precision Time Protocol) grandmaster, from an NTP (Network Time Protocol) server, or from nothing. The Audio Tap reads the time service each 2 s and works out which source is in use; it sets no clock itself. CLOCK MASTER names PTP only when the computer follows it. A grandmaster that is only heard shows as PTP heard, not followed. The footer shows the same in short: CLOCK PTP, CLOCK NETWORK TIME or CLOCK INTERNAL, and it turns red when the clock fell below its first source. The first source is the best one that was in use for a minute, or the one that you chose with FIRST. With an older Audio Tap there is no list and no footer line, and CLOCK MASTER says PTP heard. The other two lines are fixed texts; they do not measure.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **CLOCK MASTER** | Shows the clock that the computer follows: the PTP domain and the identity of the grandmaster, system clock (NTP), or INTERNAL when it follows nothing. |
| 2 | **CLOCK SOURCES** | Lists the sources in order. The one in use is lit. Each shows IN USE, READY, LOST or NOT USED. INTERNAL is always last. |
| 3 | **FIRST** | Makes this source the one that should be in use. A lower source is then an alarm. Use it when PTP was removed on purpose. |
| 4 | **RETURN** | Returns to the first source. It shows only when the clock list is installed on the computer of the Audio Tap and a source is held. The change of clock can be heard. |
| 5 | **SAMPLING CLOCK** | Names the sample rate of the console, 48,000 Hz. This text does not change. |
| 6 | **SHM DOMAIN** | Names the folder of the shared memory of the flows. This text does not change. |

#### How to check which clock is in use

1. Read CLOCK MASTER.
2. Compare the domain and the identity with your grandmaster.
3. Look at the PTP receiver beside it for the offset.

**Result:** You know if the console follows PTP or the clock of the computer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| CLOCK MASTER shows a dash. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |
| CLOCK MASTER shows system clock (NTP), but the plant has PTP. | The PTP packets do not arrive at this computer, or its time service does not follow PTP. | Check the network port and the multicast settings of the switch. If the screen says PTP heard, not followed, set up the time service of the computer to follow PTP. |
| The footer shows CLOCK NETWORK TIME or CLOCK INTERNAL in red. | The first source is lost. The row of that source says LOST, and the red line says why. | Bring the source back. If you removed it on purpose, press FIRST on the source in use. |
| RETURN answers NOT DONE. | The source to return to is not ready. | Wait until its row says READY, then press RETURN again. |
| CLOCK MASTER shows the wrong grandmaster. | Another device won the election in this domain. | Correct the priority of your grandmaster, or remove the other device. |

### M123 NTP Changeover

#### What it is for

The M123 shows which NTP (Network Time Protocol) servers this computer uses and in which order. Use it to make sure that the time of day is right and has a reserve.

#### How it works

The time service of the computer asks the servers and sets the clock. The Audio Tap reads that service each 10 s and shows its settings here. The module does not change the computer by itself: a yellow key gives you the commands, and you run them with your password.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **SYNC** | Lights when the clock of the computer is synchronized. |
| 2 | **NRC** | Lights when a server of the NRC (National Research Council Canada) is in use. |
| 3 | **Service screen** | Shows the name of the time service of the computer. |
| 4 | **Server rows** | List the servers in the order of use, NTP 1 first and FALLBACK last. The server in use is lit. |
| 5 | **POLL MIN and POLL MAX** | Show the shortest and the longest time between two questions, in seconds. |
| 6 | **ROOT DIST. MAX** | Shows the largest error, in seconds, that the service accepts from a server. |
| 7 | **ZONE** | Shows the time zone of the computer. |
| 8 | **FILE** | Shows the settings file of the time service. |
| 9 | **USE NRC or POLL 45 s** | Only when the settings can be better. Opens a card with commands that you can copy. They set the NRC servers, or a shorter time between questions. |

#### How to check the time before a broadcast

1. Look at SYNC.
2. Read which server row is lit.
3. Compare it with the server that your plant uses.

**Result:** SYNC is lit and the time comes from the right server.

#### How to use the servers of the NRC

1. Push USE NRC.
2. Push Copy on the card.
3. Paste the commands in a terminal of this computer.
4. Type your password.

**Result:** The card closes by itself and NRC lights.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| SYNC is dark. | The computer cannot reach a time server. | Check the network, and check that UDP port 123 is open. |
| FALLBACK is lit. | The first servers do not answer. | Check the names of NTP 1 and NTP 2 in the settings file. |
| The module is not there. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

### M123R NTP Receiver

#### What it is for

Each NTP server has one M123R. It shows how good the time from that server is. Use it to compare the server in use with the reserves.

#### How it works

For the server in use, the values come from the time service of the computer. For a standby server, the Audio Tap asks the server itself, so you know its state before you need it. A short module hides the lower rows.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IN USE** | Lights when the computer takes its time from this server. |
| 2 | **Server screen** | Shows the name of the server. |
| 3 | **ADDRESS and STRATUM** | Show the IP address and the distance from the reference clock. Stratum 1 is directly at the reference. |
| 4 | **OFFSET, DELAY and JITTER** | Show the time error, the travel time of the packets and their variation, in milliseconds. |
| 5 | **POLL** | Shows the time between two questions, in seconds. |
| 6 | **ROOT DIST.** | Shows the largest possible error to the reference clock, in milliseconds. |
| 7 | **FREQUENCY** | Shows the correction of the clock of this computer, in ppm (parts per million). |
| 8 | **LEAP and RECEIVED** | Show the leap second warning and when the last answer came. |
| 9 | **STATE and REF ID** | Only on a standby server. Show standby and the source of the server. |

#### How to compare two servers

1. Find the module with IN USE lit.
2. Read its OFFSET and DELAY.
3. Read the same rows on a standby module.
4. Prefer the server with the shorter delay and the lower stratum.

**Result:** You know which server should be first in your settings.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| OFFSET is large and stays large. | The path to the server is slow in one direction, or the clock just started. | Wait some minutes, then use a server that is nearer. |
| A standby server shows no values. | It does not answer. | Check its name and the network, or take another reserve. |
| Some rows are missing. | The module is too short to show them all. | Make the window higher. |

### M319R PTP Receiver

#### What it is for

Each PTP (Precision Time Protocol) clock that the network carries has one M319R. Use it to see who the grandmaster is and how steady its time is.

#### How it works

The Audio Tap listens to the announcements of all clocks in the domain. It compares PTP with the NTP time of this computer and draws the difference. A clock that goes away stays on the screen, but its lamps go dark. When the network has no PTP, no M319R shows.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **GM** | Lights on the clock that is the grandmaster now. |
| 2 | **HEARD** | Lights while announcements of this clock arrive. |
| 3 | **Identity screens** | Show the clock identity, in two parts. |
| 4 | **VENDOR, PTP, NETWORK and PORT** | Show the maker, the version of PTP, the network and the port of the clock. |
| 5 | **P1 / P2, CLASS and ACCURACY** | Show the values that decide which clock becomes the grandmaster. The lowest value wins. |
| 6 | **SOURCE** | Shows where the clock gets its time, such as GPS (Global Positioning System). |
| 7 | **HEALTH and SEEN** | Show the state of the clock and when it was heard last. |
| 8 | **PTP − NTP** | Shows the difference between PTP and the clock of this computer, and its spread. |
| 9 | **Plot** | Draws the difference for the last 10 minutes. |
| 10 | **Histogram** | Shows how often each difference came. A narrow hill means a steady clock. |

#### How to make sure that the right clock is grandmaster

1. Find the module with GM lit.
2. Compare its identity with the label of your clock.
3. Read P1 / P2 and CLASS of the other modules.
4. Give your clock the lowest P1 if another one wins.

**Result:** GM is lit on your own clock.

#### How to look for an unsteady clock

1. Let the module run for 10 minutes.
2. Look for steps in the plot.
3. Look at the width of the histogram.

**Result:** A flat line and one narrow hill show a steady clock.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| No M319R shows. | No PTP arrives at this computer. | Check the PTP domain and the multicast settings of the network. |
| HEARD is dark and SEEN shows gone. | This clock stopped, or its cable is out. | Check the clock and its network port. |
| PTP − NTP is large but steady. | The two clocks have different sources. | Check SYNC on the M123, and check the source of the grandmaster. |

### M319N PTP Nodes

#### What it is for

The M319N shows if the devices of your network are locked to PTP (Precision Time Protocol). It also shows which flows drift. Use it to find the one device that makes clicks.

#### How it works

The Audio Tap asks each NMOS (Networked Media Open Specifications) node for the state of its clock. It also counts the slips of each flow: the moments when a sender runs too fast or too slow. The module shows only when the network has PTP or when a flow slipped.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **NO LOCK alarm** | Shows how many nodes are not locked. It is dark when all are well. |
| 2 | **Node rows** | Show LOCKED, NOT LOCKED, LOCK LOST, NO ANSWER or NO PTP, with the name and the offset of the node. Green is good and red is an alarm. |
| 3 | **Flow rows** | Show the slips, the name and the drift of a flow, in PPM (parts per million). The list has 16 rows; the last line counts the rest. |

#### How to find the source of clicks

1. Look at the flow rows for the flow that clicks.
2. Read its SLIPS and its drift.
3. Find the node that sends it.
4. Set that node to the PTP domain of the plant.

**Result:** The node shows LOCKED and SLIPS stops counting.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A node shows NO ANSWER. | The node is off, or its NMOS address changed. | Check the power and the network of the node. |
| A node shows NO PTP. | The node runs on its own clock. | Turn PTP on in the settings of the node. |
| All nodes show LOCK LOST at once. | The grandmaster went away. | Look at the PTP receiver, then restore the grandmaster. |

### M749L Tap Log

#### What it is for

The M749L shows the log of the Audio Tap as it grows. Use it when something fails, and to send a full report to the person who helps you.

#### How it works

The module reads new lines from the Tap each 2 s and keeps 1500 lines. The filter only hides lines on the screen; the file of the Tap keeps all of them. While you select text, the log holds still.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Filter** | Shows only the lines that have your word. |
| 2 | **warnings only** | Shows only the lines with a warning or an error. |
| 3 | **copy** | Copies the lines that you see to the clipboard. |
| 4 | **diagnostics** | Downloads one file with the full report and the log of the Tap. |
| 5 | **Status** | Shows the name of the log file, or offline. |
| 6 | **Log** | Shows the time, the part of the Tap and the message. New lines come at the end. |

#### How to find the reason of a failure

1. Push warnings only to hide the normal lines.
2. Look for the time of the failure.
3. Type the name of the module in the filter to see its lines only.

**Result:** The message tells which part failed and why.

#### How to send a report

1. Make the problem happen again.
2. Push diagnostics and save the file.
3. Read the file for names or addresses that must stay private.
4. Send it to the person who helps you.

**Result:** One file has the state of the Tap and its log.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The log shows offline: no log to show. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |
| The log is empty, but the status is good. | The filter hides all lines, or warnings only is in and there is no warning. | Clear the filter and put warnings only out. |
| New lines do not come. | You selected text, and the log holds still. | Click an empty place to end the selection. |

### M752B Tempo

#### What it is for

The M752B measures the tempo of music, in BPM (beats per minute). Use it to match two songs or to set an effect to the beat.

#### How it works

The Audio Tap listens to one flow and makes one reading each second. It finds tempos from 60 to 200 BPM and prefers values near 120. Music at half or double that speed can thus show the double or the half.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Flow list** | Selects the flow that is measured. OFF stops the measurement and is the start value. |
| 2 | **Beat lamp** | Flashes on each beat. |
| 3 | **Tempo screen** | Shows the tempo. It shows --- when there is no clear beat. Rest the pointer on it to see the confidence. |
| 4 | **LAST 5 s** | Tells that the tempo is measured over the last 5 s of the sound. |

#### How to find the tempo of a song

1. Pick the flow of the player in the list.
2. Play the song from a part with drums.
3. Wait until the number stays the same.
4. Tap your foot with the lamp to check it.

**Result:** The screen shows the tempo and the lamp flashes with the beat.

#### How to match two songs

1. Measure the first song and write the number down.
2. Measure the second song.
3. Set the speed of the second player until the numbers agree.

**Result:** Both songs have the same tempo.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen stays at ---. | The flow is silent, or it has speech and no beat. | Pick a flow with music, and check that it plays. |
| The number is two times what you count. | The measurement prefers values near 120 BPM. | Divide the number by 2. |
| The module says that it needs the Ward-Beck Audio Tap. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

### M5353 Streams Found

#### What it is for

The M5353 lists the audio streams that other devices announce on your network. Use it to receive a stream, or to make it visible to equipment that uses a different protocol.

#### How it works

The Audio Tap hears SAP (Session Announcement Protocol), RAVENNA, NMOS (Networked Media Open Specifications) and Dante. Each row is one stream. Some devices know only one of these protocols; the arrow key announces the same stream on the other side. One module has 8 rows, and more modules come when there are more streams.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Protocol** | Shows how the stream was found: SAP, RAV, NMOS or DANTE. |
| 2 | **Name** | Shows the name of the stream. A click on the row shows its SDP (Session Description Protocol) text on the SDP module. |
| 3 | **W and A** | W means that the row waits for the end of a SAP announcement, 35 s at most. A means that this Tap announces the stream. |
| 4 | **→** | Announces the stream on the other protocol. It shows only when the stream is not there yet. |
| 5 | **RX** | Sends the stream to one of the receivers RX 1 to RX 16. It is lit, with the number, when a receiver has it. |
| 6 | **Format and square** | Show the format of the sound. The square is lit when the stream has a multicast address. |

#### How to receive a stream

1. Find the name of the stream in the list.
2. Push RX in its row.
3. Pick a free receiver.
4. Go to that receiver and look at its meter.

**Result:** RX is lit with the number and the receiver has sound.

#### How to show a RAVENNA stream to a Dante device

1. Set the Dante device to AES67.
2. Find the row with RAV.
3. Push → in that row.
4. Look for the stream in the list of the Dante device.

**Result:** The stream is announced with SAP and the other device can take it.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A stream that you know is not in the list. | It is on a different network, or the switch stops the multicast. | Check the network port of this computer and the multicast settings of the switch. |
| → gives a yellow alarm. | TEST MODE is out, so the Tap refuses new announcements. | Push TEST MODE at the M5213 on the computer of the Tap. |
| A stream that stopped is still in the list. | The Tap waits for the end of its SAP announcement. | Wait 35 s. |
| The module has no rows. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

### M9875 Streams Announced

#### What it is for

This M9875 lists the streams that this Audio Tap announces on the network. Use it to make sure that others can find your outputs.

#### How it works

Each module has one family of outputs: the master bus, the 8-channel streams, POD16, the streams that you created, and the tones. The Tap announces each stream with SAP (Session Announcement Protocol) and with RAVENNA. The streams that send now stand first. The lamps report; they are not keys.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **M9875** | Opens the guide of the RAVENNA-2-SAP converter. |
| 2 | **Stream rows** | Show the name of each stream. A click on a row shows its SDP (Session Description Protocol) text on the SDP module. |
| 3 | **SAP** | Lights when the stream is announced with SAP. Dante devices in AES67 mode use it. |
| 4 | **RAV** | Lights when the stream is announced for RAVENNA. |
| 5 | **×n** | Only when a stream has a double. Shows that more devices announce the same stream. |
| 6 | **GST** | Only on a stream with a twin. Marks a stream that also has a twin from GStreamer. |

#### How to check that your programme is visible

1. Start the output in its own module.
2. Find its name here.
3. Look at SAP and RAV.
4. Click the row and compare the address with the receiver.

**Result:** Both lamps are lit and the receiver finds the stream.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The stream runs, but SAP and RAV are dark. | The Tap has the profile LISTEN or LOCAL, which announce nothing. | Push FULL at the M8467 on the computer of the Tap. |
| A tone is in the list, but it does not send. | TEST MODE is out. | Push TEST MODE at the M5213. |
| SAP stays dark on all rows. | Another program on this computer uses port 9875. | Stop that program, then start the Tap again. |

### M9875 Streams Wrapped

#### What it is for

This M9875 lists the streams of other devices that the Audio Tap announces for them. Use it to see and to stop each of these announcements.

#### How it works

A wrapped stream is not copied: the sound still goes directly from its sender to the receiver. The Tap only tells the network about it on a second protocol. It does not announce a stream that is already there, so no doubles come. After a start the saved wraps wait 35 s, so that the Tap can hear the network first.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **M9875** | Opens the guide of the RAVENNA-2-SAP converter. |
| 2 | **Stream rows** | Show the name of each wrapped stream. A click on a row shows its SDP (Session Description Protocol) text. |
| 3 | **SAP, RAV and NMOS** | Announce the stream on that protocol or stop it. Lit means that it is on the network. A dashed key waits, because the stream is already there. |
| 4 | **×** | Removes the wrap. The stream itself continues. |
| 5 | **auto** | Only on an automatic wrap. Marks a wrap that an AUTO key made. |

#### How to stop one announcement

1. Find the name of the stream.
2. Push the lit key of the protocol that you do not want.
3. Push × if you do not need the wrap at all.

**Result:** The other devices lose the stream from their lists.

#### How to give a stream to an NMOS controller

1. Wrap the stream first.
2. Push NMOS in its row.
3. Look for the node on port 9012 in your controller.

**Result:** The controller shows the stream as a sender that it can read.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A key is dashed. | The stream is already announced on that protocol by another device. | Leave it. The Tap starts when the other announcement stops. |
| A wrap comes back after you removed it. | An AUTO key makes it again. | Put the AUTO key out on the WRAP module, then push × again. |
| Nothing is announced in the first half minute. | The saved wraps wait 35 s after a start. | Wait until the 35 s are over. |

### M9875 Wrap

#### What it is for

This M9875 makes new wraps: it takes a stream that one protocol knows and announces it on another one. Use it when RAVENNA and Dante equipment must see each other.

#### How it works

The AUTO keys do the work for all streams, also for those that come later. For one stream, you paste its SDP (Session Description Protocol) text or its address. Import and Export use a file, so that you can move your list to another Tap. The sound does not go through the Tap.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **M9875** | Opens the guide of the RAVENNA-2-SAP converter. |
| 2 | **RAV→SAP** | Announces each RAVENNA stream with SAP (Session Announcement Protocol). |
| 3 | **SAP→RAV** | Announces each SAP stream for RAVENNA. |
| 4 | **NEW→BOTH** | Announces each new wrap on both protocols. |
| 5 | **Text box** | Takes an SDP text or an rtsp address. |
| 6 | **Wrap** | Announces the stream in the text box. |
| 7 | **Import** | Loads a list of wraps from an .r2s file. |
| 8 | **Export** | Saves your list as wrapped.r2s. |

#### How to join a RAVENNA and a Dante network

1. Set the Dante devices to AES67.
2. Push RAV→SAP until it is lit.
3. Push SAP→RAV until it is lit.
4. Look at the STREAMS WRAPPED module.

**Result:** Each stream is visible on both sides.

#### How to announce one stream by hand

1. Copy the SDP text from the page of the sender.
2. Paste it in the text box.
3. Push Wrap.

**Result:** The stream comes into the list of wrapped streams.

#### How to move the list to another Tap

1. Push Export and keep the file.
2. Open the console of the other Tap.
3. Push Import and pick the file.

**Result:** The other Tap has the same wraps.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| Wrap gives a yellow alarm. | TEST MODE is out, and the Tap refuses a new wrap. | Push TEST MODE at the M5213 on the computer of the Tap. |
| The wrap is refused, but TEST MODE is lit. | The text is not a complete SDP text or a correct address. | Copy the whole text again, from v=0 to the last line. |
| The keys do nothing. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

### M9875 SDP

#### What it is for

This M9875 shows the SDP (Session Description Protocol) text of the stream that you picked. Use it to read the address and the format, or to open the stream in a player.

#### How it works

Each stream has an SDP text: the multicast address, the port, the number of channels, the sample rate and the clock. The module shows it after you click a row in one of the stream lists. Before that it is not on the screen.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Name** | Shows the name of the picked stream. |
| 2 | **.sdp** | Only for a found stream. Downloads the text as a file for VLC or ffplay. |
| 3 | **SDP text** | Shows the whole text. Select it to copy it. |

#### How to listen to a stream in a player

1. Click the row of the stream on STREAMS FOUND.
2. Push .sdp and save the file.
3. Open the file in VLC.

**Result:** The player plays the stream directly from the network.

#### How to compare a sender and a receiver

1. Click the row of the stream.
2. Find the line that starts with c= and read the address.
3. Find the line that starts with m= and read the port.
4. Compare both with the receiver.

**Result:** The receiver has the same address and the same port.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The module is not on the screen. | No stream is picked. | Click a row in a list of streams. |
| The player opens the file, but stays silent. | The multicast of the stream does not arrive at this computer. | Check the network port and the multicast settings of the switch. |

### M5206 Own Controls Module

#### What it is for

The M5206 has eight free knobs and eight free keys. Use it to put the few controls of this show in one place, copied from any face.

#### How it works

A place holds a copy of one control. The copy shows the value of its source and changes it. The source stays where it is and works as before. The choices stay in this browser, and the console file carries them. A knob takes a level or a choice. A key takes a switch or an action. A control that is on only while held, such as a talk key, is a held key here too.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Free place (+)** | Starts the copy. Push it, then touch a control on any face. The place blinks yellow while it waits. Push it again, or Escape, to end. |
| 2 | **Knob** | Changes the copied level or choice. It turns from where it is and never jumps. A frequency turns in equal musical steps. |
| 3 | **Key** | Turns the copied switch on or off, or starts the copied action. It is lit while the switch is on. |
| 4 | **Window** | Shows the name of the copy and its value now. OFFLINE shows when the source is gone or no Audio Tap answers. |
| 5 | **EDIT** | Changes what a touch on a used place does. It opens a list: RENAME, PICK AGAIN, FROM LIST and CLEAR. |

#### How to copy a control to a free knob

1. Open the OWN CONTROLS bucket.
2. Push a free knob.
3. Go to the face that has the control. The bank keys and the view keys still work.
4. Touch the control.
5. Make sure that the window of the knob shows its name.

**Result:** The knob now changes that control. The control on its own face did not move when you touched it.

#### How to give a copy your own name

1. Push EDIT.
2. Touch the place.
3. Touch RENAME and type the name.
4. Push EDIT again.

**Result:** The window shows your name. An empty name shows the name of the source again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The foot line says that the control does not name its parameter. | The face of that control does not say which parameter it is, so no copy is made from a guess. | Push EDIT, touch the place, and pick the control with FROM LIST. |
| A place is dim and its window shows OFFLINE. | The module of the source is gone, or no Audio Tap answers. | Start the Audio Tap or the module. The copy works again by itself. |
| The foot of the module says UPDATE THIS AUDIO TAP. | The Audio Tap is too old to have a list of parameters. | Install the Audio Tap of today. |

#### Good to know

- A copied fader level turns evenly in decibels. It does not have the taper of the fader.
- The windows of one browser share the choices.

### X702 Tap API Check

#### What it is for

This module tells if the Audio Tap answers this page. Look at it first when no other module has sound or data.

#### How it works

The module asks the Audio Tap for its status every 5 s while you see it. The Tap is the program that gives audio, network streams and clocks to the XTM. It answers on port 8467 of the same computer. Only one Tap on a computer can have this port.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Result screen** | Shows CHECKING at the start, then the number of sources that the Tap has, such as 6 SOURCES. A fault shows as a yellow dot alarm. |
| 2 | **OK** | Lights green when the Tap answers. |
| 3 | **LOG** | Opens a sheet with the last lines of the Tap log, 200 at most. The sheet reads them again every 2 s. |
| 4 | **API** | Opens the answer that this module reads, in a new window. API is Application Programming Interface. |
| 5 | **RESTART** | Stops the audio routing of the Tap and builds it again. The page asks first, because the sound stops for a moment. |
| 6 | **SETUP** | Opens a sheet with the setup and its commands. A click on a command copies it. Push SETUP again, CLOSE or Escape to close. |

#### How to find out if the Tap runs

1. Go to the footer group MXL and open CBC.
2. Wait 5 s.
3. Look at the OK lamp and the result screen.

**Result:** OK is green and the screen gives the number of sources.

#### How to start the Tap when it does not answer

1. Push SETUP.
2. Click the command for your type of install to copy it.
3. Paste the command in a terminal and push Enter.
4. Wait until OK lights.

**Result:** The screen changes from the alarm to the number of sources.

#### How to repair the audio routing

1. Tell the people who listen that the sound stops for a moment.
2. Push RESTART and confirm.
3. Wait until OK lights again.

**Result:** The Tap makes its routes again and the sound comes back.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows FAULT: NO ANSWER. | The Tap does not run, or the browser does not let this page reach it. | Start the Tap with SETUP. Permit the page to reach devices on your network when the browser asks. |
| A second Tap does not start. | One Tap already has port 8467. | Stop the first Tap, or use the one that runs. |

### X703 SAP Check

#### What it is for

This module tells if the Tap hears stream announcements on the network. Use it when an AES67 stream is not in the lists of the XTM.

#### How it works

Senders announce their streams with SAP (Session Announcement Protocol). The Tap listens on the multicast addresses 239.255.255.255 and 224.2.127.254, port 9875. The module reads what it heard every 5 s. It sends nothing on the network.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Result screen** | Shows the number of announcements that the Tap knows, such as 4 HEARD. A fault shows as a yellow dot alarm. |
| 2 | **OK** | Lights green when the Tap hears one announcement or more. |
| 3 | **QUIET** | Lights yellow when the Tap listens and hears nothing. |
| 4 | **LOG** | Opens a sheet with the lines of the Tap log about SAP. It shows the whole log when no line is about SAP. |
| 5 | **API** | Opens the answer that this module reads, in a new window. API is Application Programming Interface. |
| 6 | **SETUP** | Opens a sheet with the setup and its commands. A click on a command copies it. Push SETUP again, CLOSE or Escape to close. |

#### How to find out why a stream is not in the list

1. Look at the result screen.
2. Push LOG when QUIET is lit, and look for an error.
3. Push SETUP and read the network conditions.
4. Set AOIP\_IFACE to the audio network interface when the computer has more than one.

**Result:** OK lights and the screen counts the stream.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| QUIET is lit but other devices see streams. | The computer is not on the audio VLAN (virtual network), or the switch does not send the multicast to it. | Connect the audio VLAN. Make sure that the switch with IGMP snooping (multicast filter) also has a querier. |
| The screen shows NOT LISTENING. | The Tap could not open the SAP address. | Read the tooltip of the screen for the reason, then push SETUP. |
| The screen shows TAP NOT ANSWERING. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap, then wait 5 s for the next question. |

### X704 PTP Check

#### What it is for

This module tells if the Tap knows the PTP clocks of the network. PTP (Precision Time Protocol) gives AES67 and ST 2110 devices one common time.

#### How it works

The Tap reads the clocks from a topic of an MQTT broker (message server). The broker address is in MQTT\_HOST and MQTT\_PORT. The module reads the list every 5 s. It sends no PTP message, so it does not change which clock is the master.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Result screen** | Shows the number of clocks and grandmasters, such as 3 CLOCKS 1 GM. GM is a grandmaster, the clock that leads the network. |
| 2 | **OK** | Lights green when the Tap knows one clock or more. |
| 3 | **QUIET** | Lights yellow when the Tap listens and has no clock. |
| 4 | **LOG** | Opens a sheet with the lines of the Tap log about PTP. |
| 5 | **API** | Opens the answer that this module reads, in a new window. API is Application Programming Interface. |
| 6 | **FIX** | Opens the commands that correct the fault. The key is lit only when the Tap gives a correction. |
| 7 | **SETUP** | Opens a sheet with the setup and its commands. A click on a command copies it. Push SETUP again, CLOSE or Escape to close. |

#### How to make sure that the network has one leader

1. Look at the result screen.
2. Read the number before GM.
3. Push API to see each clock when the number is not the one you expect.

**Result:** You know how many grandmasters the Tap sees.

#### How to correct a PTP fault

1. Push FIX when it is lit.
2. Click a command to copy it.
3. Paste it in a terminal and push Enter.
4. Wait for the next 5 s check.

**Result:** The FIX key goes out and OK lights.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| QUIET stays lit. | The MQTT broker has no clock message, or the Tap uses the wrong broker. | Set MQTT\_HOST and MQTT\_PORT as SETUP shows, then start the Tap again. |
| FIX is dark. | The Tap has no correction for this state. | Push SETUP and compare each step with your system. |
| The screen shows TAP NOT ANSWERING. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap, then wait 5 s for the next question. |

### X705 SIP Check

#### What it is for

This module tells if the Tap hears SIP announcements from senders on the network. SIP is Session Initiation Protocol.

#### How it works

Some audio devices announce themselves with SIP messages to the multicast address 224.0.1.75, port 5060. The Tap only receives them. It makes no call here; the TELEPHONE bucket makes calls. The module reads the list every 5 s.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Result screen** | Shows the number of senders that the Tap heard, such as 2 SENDERS. A fault shows as a yellow dot alarm. |
| 2 | **OK** | Lights green when the Tap hears one sender or more. |
| 3 | **QUIET** | Lights yellow when the Tap listens and hears nothing. This is normal when no device on the network uses SIP announcements. |
| 4 | **LOG** | Opens a sheet with the lines of the Tap log about SIP. |
| 5 | **API** | Opens the answer that this module reads, in a new window. API is Application Programming Interface. |
| 6 | **SETUP** | Opens a sheet with the setup and its commands. A click on a command copies it. Push SETUP again, CLOSE or Escape to close. |

#### How to make sure that a SIP device is on the network

1. Switch on the device.
2. Wait until the device sends its announcement.
3. Look at the number on the result screen.
4. Push API to see the name of the sender.

**Result:** The number goes up by one and OK lights.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The device is on, but QUIET stays lit. | The device does not use multicast SIP, or the multicast does not reach this computer. | Read the setup of the device. Then make sure that both are on the same audio network. |
| The screen shows NOT LISTENING. | A different program has the port, or the Tap has no network. | Push LOG and read the reason. |
| The screen shows TAP NOT ANSWERING. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap, then wait 5 s for the next question. |

### X701 MXL Check

#### What it is for

This module tells if the Tap finds MXL domains on this computer. Use it before you start the CBC test set, and when flows are absent.

#### How it works

MXL (Media eXchange Layer) moves sound and picture between programs through the memory of the computer. A domain is a folder in /dev/shm/mxl, and each domain holds flows. The Tap searches this folder. The computer empties it at each start, so the folder must be made again.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Result screen** | Shows the number of domains and flows, such as 2 DOMAINS 31 FLOWS. A fault shows as a yellow dot alarm. |
| 2 | **OK** | Lights green when the Tap finds a domain. |
| 3 | **QUIET** | Lights yellow when the Tap finds no domain. |
| 4 | **LOG** | Opens a sheet with the lines of the Tap log about MXL. |
| 5 | **API** | Opens the answer that this module reads, in a new window. API is Application Programming Interface. |
| 6 | **SETUP** | Opens a sheet with the setup and its commands. A click on a command copies it. Push SETUP again, CLOSE or Escape to close. |

#### How to make the MXL folder after a computer start

1. Push SETUP.
2. Click the command that makes the folder /dev/shm/mxl.
3. Paste it in a terminal and push Enter.
4. Wait 5 s.

**Result:** The module finds the folder, and OK lights when a program writes a domain.

#### How to see if the CBC test set writes its flows

1. Note the number of flows.
2. Push POWER on the TEST GENERATOR module, then RUN.
3. Look at the number again.

**Result:** The number of flows is higher. The test set writes in /dev/shm/mxl/domain\_1.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The domains were there yesterday, and QUIET is lit today. | The computer started again and emptied the shared memory. | Make the folder again with SETUP, then start the programs that write flows. |
| The screen shows TAP NOT ANSWERING. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap, then wait 5 s for the next question. |

### X9600 CBC Test Generator

#### What it is for

The CBC Test Generator makes a tone and a test picture in MXL (Media eXchange Layer). Use it to test a receiver when you have no real source. Its POWER key also starts the other three applications of the CBC test set.

#### How it works

The applications run in Docker containers on this computer. The Audio Tap starts them and sends your settings to them. The generator writes one picture flow and two audio flows in the MXL domain of the test set. Any MXL receiver on this computer can take these flows.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **UP** | Lights green when the application answers. All other keys need it. |
| 2 | **RUN lamp** | Lights while the application sends the tone and the picture. |
| 3 | **POWER** | Starts all four applications of the test set. Push it again to stop them. |
| 4 | **RUN** | Starts the tone and the picture. Push it again to stop them. |
| 5 | **PANIC OFF** | Stops the generator and the FILE PLAYER at the same time. |
| 6 | **TONE** | Selects the test tone. BACK and NEXT step through the list, and the screen shows the name. |
| 7 | **PICTURE** | Selects the test picture. BACK and NEXT step through the list, and the screen shows the name. |
| 8 | **LEVEL dBFS** | Set the level of the tone: −20, −18, −12 or 0 dBFS. The lit key is the level now. |
| 9 | **Note screen** | Shows the picture format while the generator is ready. It shows PRESS POWER, NO TAP or POWER FAILED when it is not. |
| 10 | **VIDEO, AUD 1 and AUD 2** | Copy the flow number of the picture or of one tone. Paste it in a receiver that asks for a flow. |
| 11 | **OPEN** | Opens the own page of the application in a new window. The key is off until UP lights. |

#### How to send a line-up tone into MXL

1. Push POWER and wait until UP lights.
2. Step TONE with NEXT to the tone that you want.
3. Push −20 or −18, the line-up level of your plant.
4. Push RUN.

**Result:** The RUN lamp lights, and the flows are in the domain.

#### How to give the test flow to a receiver

1. Push RUN until its lamp lights.
2. Push AUD 1 to copy the flow number.
3. Go to the receiver.
4. Paste the number, or pick the flow by its name.

**Result:** The meters of the receiver show the level that you selected.

#### How to stop all test signals quickly

1. Push PANIC OFF.
2. Look at the RUN lamps of this module and the FILE PLAYER.

**Result:** Both lamps are dark and no test signal stays in the domain.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| UP is dark and the keys do nothing. | The four applications of the test set do not run. | Push POWER on the TEST GENERATOR module and wait. The first start takes longer, because the computer downloads the applications. |
| The note screen shows POWER FAILED. | Docker is absent, or this type of computer cannot run the applications. They need an amd64 Linux computer. | Read the tooltip of the screen for the reason and correct it. Then push POWER again. |
| The tone is too loud at the receiver. | LEVEL is at 0 dBFS, full scale. | Push −20 or −18. |

### X9602 CBC File Player

#### What it is for

The CBC File Player plays a media file into MXL (Media eXchange Layer). Use it to test a chain with real programme sound and pictures.

#### How it works

You select an MXL domain and a file. The application reads the file, tells what is in it, then writes its picture and sound as flows in the domain. The files are in the media folder of the test set. The Audio Tap sends your keys to the application.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **UP** | Lights green when the application answers. All other keys need it. |
| 2 | **RUN** | Lights while the application plays a file. |
| 3 | **DOMAIN** | Selects the domain to play into, with BACK and NEXT. It is off while a file plays. |
| 4 | **FILE** | Selects the file, with BACK and NEXT. It shows NO FILES when the folder is empty. It is off while a file plays. |
| 5 | **MEDIA** | Shows READING, then the coding and the channels of the file. It shows PLAYING and the file name while the file plays. |
| 6 | **REFRESH** | Reads the domains and the files again. |
| 7 | **START** | Plays the selected file into the selected domain. |
| 8 | **STOP** | Ends the file. |
| 9 | **OPEN** | Opens the own page of the application in a new window. The key is off until UP lights. |

#### How to play a file into a domain

1. Wait until UP lights.
2. Step DOMAIN to the domain of your receiver.
3. Step FILE to the file.
4. Read the MEDIA screen: it must show a coding.
5. Push START.

**Result:** The RUN lamp lights, and MEDIA shows PLAYING with the name of the file.

#### How to add your own file

1. Copy the file into the media folder of the test set.
2. Push REFRESH.
3. Step FILE to your file.

**Result:** The FILE screen shows your file, and MEDIA tells what is in it.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| UP is dark and the keys do nothing. | The four applications of the test set do not run. | Push POWER on the TEST GENERATOR module and wait. The first start takes longer, because the computer downloads the applications. |
| MEDIA shows an alarm that it cannot read the file. | The file is damaged or its coding is not known. | Convert the file to a usual type, such as MP4, MXF or WAV. |
| FILE shows NO FILES. | The media folder has no file of a known type. | Put a file in the folder and push REFRESH. |
| BACK and NEXT do nothing. | A file plays, so the selection is locked. | Push STOP first. |

#### Good to know

- File types that the list shows: TS, MTS, M2TS, MP4, M4V, MOV, MKV, MXF, WEBM, AVI, MPG, MPEG, WAV, MP3, M4A, AAC, FLAC and OGG.

### X9601 CBC WebRTC Receiver

#### What it is for

The CBC WebRTC Receiver shows MXL flows on a web page. WebRTC (Web Real-Time Communication) is the live sound and picture of a browser. Use it to see and hear a flow without other equipment.

#### How it works

You select a domain, then one picture flow and one audio flow in it. The application reads these flows from MXL (Media eXchange Layer) and sends them to its own web page. This module does not show the picture. OPEN shows it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **UP** | Lights green when the application answers. All other keys need it. |
| 2 | **RUN** | Lights while the application sends flows to its page. |
| 3 | **DOMAIN** | Selects the domain, with BACK and NEXT. A fault of the application also shows here. |
| 4 | **VIDEO** | Selects the picture flow of the domain. NONE is first: no picture. |
| 5 | **AUDIO** | Selects the audio flow of the domain. NONE is first: no sound. |
| 6 | **ANC** | Only when the domain has ancillary flows. Selects the ancillary data flow, such as captions and cues. |
| 7 | **SCAN** | Searches for the domains again. |
| 8 | **REFRESH** | Reads the flows of the selected domain again. |
| 9 | **START** | Starts the selected flows. It needs one flow or more. |
| 10 | **STOP** | Stops the flows. |
| 11 | **OPEN** | Opens the own page of the application in a new window. The key is off until UP lights. |

#### How to see and hear the test generator

1. Push RUN on the TEST GENERATOR module.
2. Push SCAN here.
3. Step DOMAIN to the domain of the test set.
4. Step VIDEO and AUDIO to the generator flows.
5. Push START, then OPEN.

**Result:** A new window shows the test picture, and you hear the tone.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| UP is dark and the keys do nothing. | The four applications of the test set do not run. | Push POWER on the TEST GENERATOR module and wait. The first start takes longer, because the computer downloads the applications. |
| START does nothing. | VIDEO and AUDIO both show NONE. | Select one flow or more, then push START. |
| A new flow is not in the list. | The list is older than the flow. | Push REFRESH. Push SCAN when the domain is new too. |

### X9699 CBC MXL Info

#### What it is for

CBC MXL Info opens a page that lists the MXL domains and flows of the test set. Use it to compare what the test set sees with what the XTM shows.

#### How it works

MXL (Media eXchange Layer) keeps its flows in the memory of the computer. This application reads them and shows them on its own page. The screen here counts the domains that the WEBRTC RECEIVER application found.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **UP** | Lights green when the application answers. All other keys need it. |
| 2 | **MXL** | Shows the number of domains, such as 2 DOMAINS. |
| 3 | **OPEN** | Opens the own page of the application in a new window. The key is off until UP lights. |

#### How to read the data of a flow

1. Wait until UP lights.
2. Push OPEN.
3. Select the domain on the new page.
4. Select the flow.

**Result:** The page shows what the application reads about the flow.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| UP is dark and the keys do nothing. | The four applications of the test set do not run. | Push POWER on the TEST GENERATOR module and wait. The first start takes longer, because the computer downloads the applications. |
| The number of domains is lower than you expect. | The WEBRTC RECEIVER application has not searched again. | Push SCAN on the WEBRTC RECEIVER module. |

### M490S Sound Cards

#### What it is for

This module lists the sound cards of the computer. Use it to see if the computer finds your interface, and to meter an input of the card.

#### How it works

ALSA (Advanced Linux Sound Architecture) is the part of Linux that operates sound cards. The Audio Tap reads its list every 4 s. A line goes from each card to the PipeWire graph, the sound server of the computer. The drawing goes from left to right: hardware, PipeWire, MXL, network.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Sound card** | Shows the name of one sound card and the number of its audio devices. A lit dot shows a card that is there. The card comes to the front and a list opens under it. Click outside the list, or push Escape, to close it. |
| 2 | **METER** | In the list that opens when you click a card. Sends the sound of this card to the test point. The AUDIO FLUX CAPACITOR meter then shows it. Push it again to take it off. |
| 3 | **Lines** | Show where the sound can go. A bright line is active. |
| 4 | **TP and Fix…** | On the top line, when you use METER. Show which card the test point has, and why it has no sound. Fix… opens the commands that correct it. |

#### How to meter the input of a sound card

1. Go to the footer group MXL and open DMF.
2. Click the sound card.
3. Push METER.
4. Look at the AUDIO FLUX CAPACITOR meter.
5. Push METER again when you are done.

**Result:** The card shows METER, and the meter moves with the sound of the input.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| Your interface has no card here. | Linux does not find the interface. | Connect it to a different USB port, or read its driver instructions. |
| METER is on, but a prompt with commands opens. | The Tap cannot read the card, for example because a permission is missing. | Copy the command, run it in a terminal and wait. The prompt closes when sound arrives. |
| A card is grey and a click does nothing. | The item was there before and is not there now. The card stays as a place holder. | Start the program or connect the device again. The card becomes active by itself. |
| The top line shows TAP offline. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. The drawing asks again every 4 s. |

### M498P PipeWire Graph

#### What it is for

This module lists the streams of the sound server of the computer. Use it to find which program plays or records.

#### How it works

PipeWire is the program in Linux that joins the sound of all applications and sound cards. The Audio Tap reads its streams every 4 s. The first card is the graph itself: all other cards connect to it. Streams with the same first word are together.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **PipeWire graph** | Shows the state of the sound server: its buffer size, its sample rate and its delay in ms. The dot lights while the server runs. |
| 2 | **Stream** | Shows the name of one stream. The card comes to the front and a list opens under it. Click outside the list, or push Escape, to close it. |
| 3 | **METER** | In the list that opens when you click a card. Sends the sound of this card to the test point. The AUDIO FLUX CAPACITOR meter then shows it. Push it again to take it off. |
| 4 | **Lines** | Show the way from the sound cards to the graph, and from the graph to the streams and MXL. |

#### How to find out if a program sends sound

1. Start the program and play a sound.
2. Look for a new card with its name.
3. Click the card.
4. Push METER.

**Result:** The AUDIO FLUX CAPACITOR meter moves with the sound of the program.

#### How to read the delay of the sound server

1. Look at the PipeWire graph card.
2. Read the buffer size, the sample rate and the ms value.

**Result:** You know the time that one buffer of the sound server takes.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The graph card shows not reported. | PipeWire does not run, or the computer uses a different sound server. | Start PipeWire, or read the Linux page of the Audio Tap manual. |
| A card is grey and a click does nothing. | The item was there before and is not there now. The card stays as a place holder. | Start the program or connect the device again. The card becomes active by itself. |
| The top line shows TAP offline. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. The drawing asks again every 4 s. |

### X706 MXL Domain

#### What it is for

This module tells what one MXL domain holds. The drawing has one such module for each domain, so you can see at once which domain works.

#### How it works

MXL (Media eXchange Layer) moves sound and picture between programs through the memory of the computer. A domain is a group of flows in one folder. The card at the top names the domain, and the four numbers count its contents. The flows themselves are in the MXL SHARED MEMORY modules to the right.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Domain card** | Shows the name of the domain, and its folder or its number of flows. The dot lights when the domain has flows. |
| 2 | **FLOWS** | Counts the flows of the domain, with those that went away. |
| 3 | **WRITING** | Counts the flows that a program writes now. |
| 4 | **APPS** | Counts the programs that work in the domain. |
| 5 | **GONE** | Counts the flows and programs that were there before and are not there now. |

#### How to see if a program writes its flows

1. Note the WRITING number of the domain.
2. Start the program.
3. Wait two checks, 8 s.
4. Read WRITING again.

**Result:** WRITING is higher. The new flows are green in the MXL SHARED MEMORY module.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| FLOWS is high, but WRITING is 0. | The programs that made the flows do not run now. | Start the programs again. |
| GONE goes up. | A program stopped and its flows went away. | Find the program by the names of the grey cards. |
| The top line shows TAP offline. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. The drawing asks again every 4 s. |

### X706 MXL Shared Memory

#### What it is for

This module lists the flows and the programs of the MXL domains. Use it to find a flow, to meter it, and to send it to a receiver.

#### How it works

MXL (Media eXchange Layer) keeps each flow in the memory of the computer, where all programs can read it. The Audio Tap reads the list every 4 s. Flows with the same first word are together. When the list is longer than one rack, the rest is on a second tab.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Flow** | Shows the name of one flow. A green card is written now. A second line shows the format or the age when it is different from the others. The card comes to the front and a list opens under it. Click outside the list, or push Escape, to close it. |
| 2 | **METER** | In the list that opens when you click a card. Sends the sound of this card to the test point. The AUDIO FLUX CAPACITOR meter then shows it. Push it again to take it off. |
| 3 | **RX keys** | In the list that opens when you click a card. Send this flow to a receiver of the router. A lit key already has the flow. Push it again to take the flow off. |
| 4 | **METER and ROUTED marks** | On a card that is in use. METER shows that the test point has this flow. ROUTED shows that a receiver of the router has it. |
| 5 | **Lines** | Show which domain holds the flow. |

#### How to send a flow to a receiver

1. Find the flow by its name.
2. Click its card.
3. Push the key of the receiver, such as MTR 1 RX.
4. Click outside the list.

**Result:** The card shows ROUTED, and the receiver has the flow.

#### How to meter a flow without a change to the routes

1. Click the card of the flow.
2. Push METER.
3. Look at the AUDIO FLUX CAPACITOR meter.
4. Push METER again when you are done.

**Result:** You see the level, and the routes stay as they were.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A click on a flow gives no receiver keys. | The flow has no sound: it is a picture or data. Or the card is a program. | Pick an audio flow. |
| A receiver is not in the list. | The flow is the output of this receiver, or the list does not hold it, such as RX 1 to RX 8. | Set that receiver in INPUTS, on its own page. |
| A card is grey and a click does nothing. | The item was there before and is not there now. The card stays as a place holder. | Start the program or connect the device again. The card becomes active by itself. |
| The top line shows TAP offline. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. The drawing asks again every 4 s. |

#### Good to know

- The tooltip of a card shows the flow number, the folder and the time when the flow started.

### M498N Network AoIP

#### What it is for

This module lists the audio streams and devices on the network. AoIP is Audio over Internet Protocol. Use it to meter a stream or to send it to a receiver.

#### How it works

The Audio Tap hears announcements by SAP (Session Announcement Protocol) and SIP (Session Initiation Protocol). It also finds Dante, RAVENNA and NMOS (Networked Media Open Specifications) devices by their names on the network. The module shows them all, and reads them again every 4 s.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Stream or device** | Shows the name, the type and the address. A SAP stream also shows its port, channels and coding. A lit dot shows that the Tap heard it. The card comes to the front and a list opens under it. Click outside the list, or push Escape, to close it. |
| 2 | **METER** | In the list that opens when you click a card. Sends the sound of this card to the test point. The AUDIO FLUX CAPACITOR meter then shows it. Push it again to take it off. |
| 3 | **RX keys** | In the list that opens when you click a card. Send this flow to a receiver of the router. A lit key already has the flow. Push it again to take the flow off. |
| 4 | **SAP** | On the card of an announced stream. Marks a stream that the Tap heard by its announcement. |
| 5 | **Lines** | Show the connection between the network and MXL. |
| 6 | **Error lines** | Under the drawing, when the Tap gives an error. Show why the Tap cannot listen for SAP or SIP. |

#### How to listen to a network stream with the console

1. Find the stream by its name.
2. Click its card.
3. Push the key of a receiver.
4. Go to that receiver and open its fader or level.

**Result:** The card shows ROUTED, and the meters of the receiver move.

#### How to see if a stream has sound

1. Click the card of the stream.
2. Push METER.
3. Look at the AUDIO FLUX CAPACITOR meter.

**Result:** The meter moves when the stream has sound.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The list is empty. | No announcement reaches this computer, or the Tap has the profile Local only. | Connect the audio network, and select a different install profile of the Tap. |
| METER stays still on a stream with a lit dot. | The announcement arrives, but the audio packets do not. | Read the reason on the top line. Then make sure that the switch sends the multicast to this computer. |
| A card is grey and a click does nothing. | The item was there before and is not there now. The card stays as a place holder. | Start the program or connect the device again. The card becomes active by itself. |
| The top line shows TAP offline. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. The drawing asks again every 4 s. |

#### Good to know

- The tooltip of a SAP stream gives the origin address and the PTP (Precision Time Protocol) grandmaster.

### SNAPSHOTS Snapshots

#### What it is for

This module keeps the settings of the whole console under a number and a name. Use it to set the console for a programme with one key.

#### How it works

The Audio Tap keeps the snapshots, so all pages see the same list. STORE NEW always keeps every part: faders, mutes, routes, EQ, buses and monitor. RECALL writes back the parts that the RECALL SCOPE module permits. A snapshot also keeps the monitor and meter routes of this page and the layout of its buckets.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **NAME** | Takes the name of the new snapshot, 48 letters at most. |
| 2 | **STORE NEW** | Keeps the console as it is now, under the next free number. |
| 3 | **UNDO RECALL** | Sets back what the last RECALL changed. It works one time. The key is off when there is nothing to undo. |
| 4 | **Number and name** | On the line of each snapshot. Show the snapshot. Click the name to change it. |
| 5 | **RECALL** | On the line of each snapshot. Writes the snapshot to the console. Push it two times within 3 s. It stays lit on the snapshot that was recalled last. |
| 6 | **STORE** | On the line of each snapshot. Writes the console as it is now over this snapshot. Push it two times within 3 s. |
| 7 | **ALL and PART** | On the line of each snapshot. ALL recalls all parts. PART keeps the lit SCOPE keys as the scope of this snapshot. |
| 8 | **CUE +** | On the line of each snapshot. Adds the snapshot to the end of the CUE LIST, with the FADE time of RECALL SCOPE. |
| 9 | **DEL** | On the line of each snapshot. Removes the snapshot and its cues. Push it two times within 3 s. |
| 10 | **Status line** | Shows what the module did last, such as snapshot 3 recalled: 12 changes. It also asks you to push again to confirm. |

#### How to keep the console for a programme

1. Set the console as the programme needs it.
2. Type a name in NAME.
3. Push STORE NEW.

**Result:** A new line shows the next number and your name.

#### How to recall a snapshot

1. Look at the SCOPE and SAFE keys of RECALL SCOPE.
2. Push RECALL on the line of the snapshot.
3. Push it again within 3 s.

**Result:** RECALL is lit on that line, and the foot gives the number of changes.

#### How to go back after a wrong recall

1. Push UNDO RECALL.
2. Look at the faders and routes.

**Result:** The console is as it was just before the recall.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The foot of SNAPSHOTS shows no Audio Tap. | The Audio Tap does not run on this computer. It keeps all snapshots. | Start the Ward-Beck Audio Tap. |
| RECALL does nothing. | You pushed it one time, or more than 3 s passed. | Push it two times within 3 s. |
| Some settings do not change after RECALL. | A SAFE key is lit, a SCOPE key is out, or the snapshot has PART. | Look at the RECALL SCOPE module, then recall again. |
| The foot shows this Audio Tap has no snapshots: update it. | The Tap is older than this function. | Install the newest Audio Tap. |

### RECALL Recall Scope

#### What it is for

This module decides which parts of the console a recall can change. Use it to protect what is on air while you prepare the rest.

#### How it works

A recall goes through two filters. SCOPE says which parts it writes. SAFE says which parts no recall can write, and SAFE is stronger than SCOPE. FADE sets how long the faders move; all other settings change at once. The filters do not change what a snapshot stores.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **SCOPE FADERS to MONITOR** | Select what RECALL writes: FADERS, MUTES, ROUTES, EQ, BUSES and MONITOR. All six are lit at the start. One key or more always stays lit. |
| 2 | **SAFE FADERS to MONITOR** | Protect a part from every recall, also from the cues. All six are out at the start. |
| 3 | **SAFE PATHS** | Protects single settings. Type their names with commas between them, such as faders/1, headphones. |
| 4 | **FADE s** | Sets the time that the faders take to reach the snapshot, from 0 to 600 s in steps of 0.5 s. It starts at 0 s. |

#### How to protect one fader that is on air

1. Click SAFE PATHS.
2. Type faders/ and the number of the fader.
3. Push Enter.
4. Recall the snapshot.

**Result:** All other faders move, and this fader stays.

#### How to recall only the routes

1. Push the lit SCOPE keys until only ROUTES is lit.
2. Push RECALL two times on the snapshot.
3. Light all SCOPE keys again.

**Result:** The routes change, and the faders and mutes stay as they are.

#### How to change slowly from one scene to the next

1. Type 5 at FADE s.
2. Push RECALL two times on the snapshot.

**Result:** The faders move to their new levels in 5 s.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A recall changes nothing. | The part is lit at SAFE. | Push the SAFE key until it is out. |
| The mutes and routes change at once, but FADE is 5 s. | Only faders use the time. | Use a fader move, not a mute, for a soft change. |
| The foot of SNAPSHOTS shows no Audio Tap. | The Audio Tap does not run on this computer. It keeps all snapshots. | Start the Ward-Beck Audio Tap. |

### CUES Cue List

#### What it is for

The CUE LIST puts snapshots in the order of the programme. One key, GO, then does the next step.

#### How it works

Each cue is a snapshot with its own fade time. CUE + on the SNAPSHOTS module adds one to the end. GO recalls the next cue, and BACK recalls the cue before. SCOPE and SAFE of the RECALL SCOPE module also apply here. The Audio Tap keeps the list.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Cue number** | On the line of each cue. Recalls this cue at once, without the ones between. The mark shows the cue that was recalled last. |
| 2 | **Fade time** | On the line of each cue. Sets the fader time of this cue, from 0 to 600 s. |
| 3 | **▲** | On the line of each cue. Moves the cue one place up. |
| 4 | **✕** | On the line of each cue. Takes the cue out of the list. The snapshot stays. |
| 5 | **BACK** | Recalls the cue before the current one. |
| 6 | **GO** | Recalls the next cue. The first push recalls cue 1. |

#### How to make a cue list

1. Set FADE s on RECALL SCOPE to the time of the first cue.
2. Push CUE + on the line of the first snapshot.
3. Do the same for each other snapshot, in the order of the programme.
4. Push ▲ to correct the order.

**Result:** The CUE LIST shows the snapshots in order, each with its time.

#### How to run the programme

1. Push the number of the first cue.
2. Push GO at each change.
3. Push BACK when you went too far.

**Result:** The mark moves down the list, and the console follows.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The list shows empty: CUE + adds a snapshot. | No snapshot is in the list. | Push CUE + on a snapshot line. |
| GO changes less than you expect. | SAFE or SCOPE holds some parts back. | Look at the keys of RECALL SCOPE. |
| The foot of SNAPSHOTS shows no Audio Tap. | The Audio Tap does not run on this computer. It keeps all snapshots. | Start the Ward-Beck Audio Tap. |

### AU100 Audience Loader

#### What it is for

The Audience Loader picks the audience for all players of this rack and sets how large it sounds. Do this first.

#### How it works

The sounds are your own files. Each audience is a folder in Music/Audience on the computer of the Tap, with folders for loops, laughs and hoots. A file .sweet.wbs.json in it keeps which key plays which sound, and the size. SIZE plays each sound as 1, 2, 4 or 8 voices with small time differences.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **AUDIENCE** | Shows the audience in use. Click it to pick a different one. |
| 2 | **SMALL, MEDIUM, LARGE and ARENA** | Set the size: 1, 2, 4 or 8 voices for each sound. MEDIUM is the start. |
| 3 | **RESCAN** | Reads the folders and the .sweet.wbs.json files again. |

#### How to make a new audience

1. Make a folder with the name of the audience in Music/Audience.
2. Make the folders loops, laughs and hoots in it.
3. Copy your sound files into them.
4. Push RESCAN.
5. Click AUDIENCE and pick the new name.

**Result:** The screens of the players show your files.

#### How to make the audience larger

1. Play a laugh.
2. Push LARGE or ARENA.
3. Play the laugh again.

**Result:** The laugh sounds like more people.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| AUDIENCE has nothing to pick. | The Music/Audience folder has no audience. | Point at RESCAN: the tooltip gives the folder. Put the audience there and push RESCAN. |
| The screens are empty and PLAY is off. | The Audio Tap does not run, or no audience is picked. | Start the Audio Tap, then pick an audience on the AUDIENCE LOADER. |

### AU200 Audience Loops

#### What it is for

Audience Loops plays a background sound without end, such as the murmur of a hall. Five of these modules can play at the same time.

#### How it works

Each module has one key and one file. The Audio Tap plays it from start to end and starts again, until you push PLAY again. Each module has its own stereo flow, wbs-crowd-1 to wbs-crowd-5, so each can have its own fader.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Audio flux capacitor** | Shows the sound of this loop, left and right. |
| 2 | **File screen** | Shows the sound of the key. It is green while the sound plays and shows LOADING while the file loads. Click it to pick a file, or — EMPTY —. |
| 3 | **PLAY** | Starts the loop. Push it again to stop it. The key is off until the file is ready. |

#### How to put a room sound under a programme

1. Click the file screen and pick a loop.
2. Push PLAY.
3. Pick the flow wbs-crowd-1 at a fader for the first module.
4. Open the fader slowly.

**Result:** The loop plays under the programme until you push PLAY again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screens are empty and PLAY is off. | The Audio Tap does not run, or no audience is picked. | Start the Audio Tap, then pick an audience on the AUDIENCE LOADER. |
| The flux capacitor moves, but you hear nothing. | No fader or receiver has the flow of this module. | Pick the flow of this player at a fader or a receiver. |

### AU300 Audience Laughs

#### What it is for

Audience Laughs has four keys for laughs of different sizes. Use it to answer a joke at the correct moment.

#### How it works

Each key plays its file one time. A push while it plays stops it. The two modules each have their own stereo flow: wbs-crowd-6 and wbs-crowd-7. The files are from the laughs folder of the audience.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Audio flux capacitor** | Shows the sound of the four keys, left and right. |
| 2 | **File screen** | Shows the sound of the key. It is green while the sound plays and shows LOADING while the file loads. Click it to pick a file, or — EMPTY —. |
| 3 | **PLAY** | Plays the laugh one time. Push it again to stop it. |

#### How to set four laughs for a show

1. Click the first file screen.
2. Pick a small laugh.
3. Pick larger laughs at the next screens.
4. Push each PLAY key to hear it.

**Result:** The keys go from small to large, and the audience keeps them.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screens are empty and PLAY is off. | The Audio Tap does not run, or no audience is picked. | Start the Audio Tap, then pick an audience on the AUDIENCE LOADER. |
| The laugh stops too early. | You pushed PLAY a second time. | Push the key one time only. |
| You see the sound, but you do not hear it. | No fader has the flow of this module. | Pick the flow of this player at a fader or a receiver. |

### AU400 Audience Hoots

#### What it is for

Audience Hoots has four keys for shouts, whistles and cheers. Use it on top of the laughs and the loops.

#### How it works

Each key plays its file one time, from the hoots folder of the audience. The two modules have the stereo flows wbs-crowd-8 and wbs-crowd-9. More than one key can play at the same time.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Audio flux capacitor** | Shows the sound of the four keys, left and right. |
| 2 | **File screen** | Shows the sound of the key. It is green while the sound plays and shows LOADING while the file loads. Click it to pick a file, or — EMPTY —. |
| 3 | **PLAY** | Plays the shout one time. Push it again to stop it. |

#### How to greet a guest with cheers

1. Pick a cheer and a whistle at two file screens.
2. Push the PLAY key of the cheer as the guest comes in.
3. Push the PLAY key of the whistle a moment later.

**Result:** The two sounds are together in the flow of the module.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screens are empty and PLAY is off. | The Audio Tap does not run, or no audience is picked. | Start the Audio Tap, then pick an audience on the AUDIENCE LOADER. |
| A file screen is empty after you moved a file. | The player does not find the file. | Put the file back, or click the screen and pick it again. |

### LB100 Laff Keys

#### What it is for

Laff Keys has four coloured keys, each with its own laugh. Eight modules give 32 keys. You play them like the keys of an instrument.

#### How it works

A key sounds only while you hold it. When you let go, the sound fades out in 250 ms. Each push starts the sound from its beginning. All 32 keys go into one stereo flow, wbs-laff, that the Audio Tap makes. SPEED and CLUTCH work on all keys together.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Sound screen** | Shows the file of the key below it. Click it to pick a file, or — EMPTY —. |
| 2 | **Red, orange, amber and black keys** | Play their sound while you hold them. Hold more than one key to mix laughs. |

#### How to put a laugh on a key

1. Copy the sound file into Music/Laff Box.
2. Push RESCAN on the SPEED module.
3. Click the screen above the key.
4. Pick the file.

**Result:** The screen shows the name of the file.

#### How to sweeten a joke

1. Pick the flow wbs-laff at a fader and open the fader.
2. Hold a small laugh.
3. Hold a larger laugh with it.
4. Let go of the keys one after the other.

**Result:** The laugh grows, then dies away.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The laugh stops after a short moment. | You pushed the key and let it go. | Hold the key for as long as the laugh must sound. |
| A key makes no sound, but it has a file. | CLUTCH is OUT, or no fader has the flow wbs-laff. | Push the CLUTCH key until ENGAGED shows, and pick wbs-laff at a fader. |
| No key sounds and the screens are empty. | The Audio Tap does not run, or the Laff Box folder is empty. | Start the Audio Tap. Put your sounds in Music/Laff Box, then push RESCAN on the SPEED module. |

### LB200 Laff Speed

#### What it is for

Laff Speed turns the whole Laff Box faster or slower. Use it to make old laughs sound new.

#### How it works

SPEED works like the motor of a tape machine: a faster speed also makes the pitch higher. It works on all 32 keys. The Audio Tap keeps the value with the sounds.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Audio flux capacitor** | Shows the sound of the flow wbs-laff, left and right. |
| 2 | **SPEED** | Sets the speed from 50 to 200 % in steps of 1 %. It starts at 100 %, the normal speed. |
| 3 | **RESCAN** | Reads the Music/Laff Box folder and its .sweet.wbs.json file again. |

#### How to make the crowd sound younger

1. Hold a key.
2. Turn SPEED slowly to 115 %.
3. Listen, then let go of the key.

**Result:** The laugh is faster and higher.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| All laughs sound too low or too high. | SPEED is not at 100 %. | Turn SPEED to 100 %. |
| No key sounds and the screens are empty. | The Audio Tap does not run, or the Laff Box folder is empty. | Start the Audio Tap. Put your sounds in Music/Laff Box, then push RESCAN on the SPEED module. |

### LB300 Laff Clutch

#### What it is for

Laff Clutch connects or releases the motor of the Laff Box. Use it to stop all laughs together, with a falling pitch.

#### How it works

With the clutch engaged, the machine turns at the speed of the SPEED knob. When you let it out, all sounds run down to a stop and keep their place. When you engage it again, they run up from that place.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Red key** | Engages or releases the clutch. It starts engaged. |
| 2 | **ENGAGED or OUT** | The word under the key shows the state of the clutch. |

#### How to end the laughs with a run-down

1. Hold a key on a LAFF KEYS module.
2. Push the red key while the laugh sounds.
3. Let go of the laugh.
4. Push the red key again before the next laugh.

**Result:** The laugh falls in pitch and stops. The word then shows ENGAGED again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| No Laff key makes a sound. | The word under the red key is OUT. | Push the red key until ENGAGED shows. |
| No key sounds and the screens are empty. | The Audio Tap does not run, or the Laff Box folder is empty. | Start the Audio Tap. Put your sounds in Music/Laff Box, then push RESCAN on the SPEED module. |

### On Air Screen

#### What it is for

The On Air Screen is a large sign for the studio. It shows the station name, the time, the ON AIR, MIC and PHONE lamps and the warnings. Put it on a screen that everybody in the studio can see.

#### How it works

Each part of the screen is a tile, and you can move, size and change each one. A lamp lights only when the Audio Tap says that its source is on. The clock shows the time of this computer. This browser keeps the layout, so each studio screen can be different.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **STATION NAME** | Shows words that you type. |
| 2 | **TIME** | Shows the time of this computer. |
| 3 | **ON AIR** | Lights red when any on-air source is on. It then counts the time since it came on. |
| 4 | **MIC** | Lights amber when a microphone is open: its channel has a source and its signal reaches the master. The Audio Tap works this out from CHANNEL ON, the fader, the assigns, the sub-group and the GCA. |
| 5 | **PHONE** | Lights green when any telephone line is in use. |
| 6 | **WARNING** | Shows the alarms of the console. A touch stops the blinking. |
| 7 | **HOLD TO EDIT** | Opens the edit keys. Hold it, or push Enter on it, so that a short touch on air changes nothing. |
| 8 | **OWN WINDOW** | Shows this screen alone in a window. Move that window to the studio display. |
| 9 | **+ LAMP, + CLOCK, + TEXT and + WARNING** | While you edit the screen. Add a tile of that type. |
| 10 | **NAME** | While you edit the screen. Changes the name of the picked tile. |
| 11 | **DRIVEN BY** | While you edit the screen, with a lamp picked. Selects what lights the lamp: a tally, a venue, a caller, an announcer, a channel, a line, an alarm or a detector. A VENUE lamp is lit while a show of that venue is ON AIR, also with all microphones closed. It is amber while the show is in REHEARSE. |
| 12 | **A TOUCH** | While you edit the screen, with a lamp picked. Selects what a touch on the tile does: NOTHING, OPEN ITS VIEW, RESTART TIMER, or switch its microphone or channel. |
| 13 | **COLOUR** | While you edit the screen, with a lamp picked. Sets the lamp to RED, AMBER, GREEN or WHITE. |
| 14 | **WIDTH** | While you edit the screen. Sets the width of the screen: 4, 6 or 10 modules. It starts at 6 WIDE. |
| 15 | **REMOVE** | While you edit the screen. Takes the picked tile away. |
| 16 | **STANDARD** | While you edit the screen. Brings back the standard screen. |
| 17 | **DONE** | While you edit the screen. Ends the edit. Escape does the same. |

#### How to put the screen on the studio display

1. Go to the footer group LOGIC and open ON AIR.
2. Push OWN WINDOW.
3. Move the new window to the studio display.
4. Set the browser to full screen.

**Result:** The studio sees only the clock, the lamps and the warnings.

#### How to add a lamp for one microphone

1. Hold HOLD TO EDIT until the edit keys show.
2. Push + LAMP.
3. Pick ANNOUNCER or CHANNEL with its number at DRIVEN BY.
4. Type a name at NAME.
5. Drag the tile to its place.
6. Push DONE.

**Result:** The new lamp lights when that microphone is open.

#### How to move and size a tile

1. Hold HOLD TO EDIT.
2. Drag the tile to its new place.
3. Drag its corner to change the size.
4. Push DONE.

**Result:** The tile stays there, also when you open the page again.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| NO ANSWER FROM THE AUDIO TAP shows, and all lamps are dark. | The Tap does not run or does not answer, so the state is not known. | Start the Audio Tap. Do not use dark lamps as a sign that you are off air. |
| A lamp shows NO SOURCE. | The item in DRIVEN BY does not exist now. | Edit the screen and pick a different source at DRIVEN BY. |
| MIC does not light when a microphone is open. | The channel has no microphone picked in this browser. | Pick the microphone on the channel in this browser, or use a lamp with CHANNEL at DRIVEN BY. |
| The edit keys went away. | The edit ends by itself after a quiet time, or when you leave the view. | Hold HOLD TO EDIT again. |

#### Good to know

- With the keyboard, the arrows move the picked tile. Shift with the arrows sizes it, and Delete removes it.
<!-- /made:manual -->
