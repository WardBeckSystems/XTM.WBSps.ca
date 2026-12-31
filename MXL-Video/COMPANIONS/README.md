# COMPANIONS (under NMOS)

The connection plugins written for [Bitfocus Companion](https://github.com/bitfocus/companion), run by the Ward-Beck Audio
Tap with no Companion (`apps/x-companions`, `POST /api/companions`). Needs Node 22 or later on the Tap's computer.

1. SEARCH, then press a plugin.
2. IMPORT: downloads it from Bitfocus, checks its SHA-256, unpacks it.
3. START, then set its SETTINGS.
4. Pick an ACTION, set its OPTIONS, push RUN.

CAPTURE ALL (or `install.sh --companions`) downloads every plugin to this computer and writes `CREDITS.md`.

Index and credits: `docs/companions/INDEX.md`. The audit and business case: `docs/companions/BUSINESS-CASE.md`.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- X790 Companion Library
- X791 Companion
- X792 Companion Actions

### X790 Companion Library

#### What it is for

The X790 finds a plugin for a device in the library of Bitfocus Companion connection plugins. Use it first when you want the console to control a device that is not from Ward-Beck.

#### How it works

The list comes from the catalogue of Bitfocus. The plugin that you pick here goes to the X791, where you import and start it. The program Companion itself is not necessary. CAPTURE ALL downloads the full library, so that it is there without the internet.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **SEARCH** | Shows the words that you look for, or ALL. Push it to type a maker or a device. |
| 2 | **PLUGINS** | Eight plugins for each page. Yellow is picked, green is imported, red is each other plugin. Push one to pick it. |
| 3 | **Count screen** | Shows how many plugins the search found, or NO CATALOGUE. |
| 4 | **BACK and NEXT** | Turn the page. |
| 5 | **LIBRARY** | Shows how many plugins this computer has. During a capture it shows the number done and the total. |
| 6 | **CAPTURE ALL** | Downloads each plugin of the catalogue. The key is green while it works. |

#### How to find the plugin of a device

1. Push the SEARCH screen.
2. Type the maker or the model of the device.
3. Read the count screen.
4. Push NEXT if the plugin is not on the first page.
5. Push the plugin to pick it.

**Result:** The name of the plugin is yellow, and the X791 shows it.

#### How to keep the full library on this computer

1. Make sure that the computer has internet.
2. Push CAPTURE ALL.
3. Watch the LIBRARY screen count.
4. Leave the Audio Tap on until the key is dark.

**Result:** The LIBRARY screen shows how many plugins are captured.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The count screen shows NO CATALOGUE. | The console cannot read the catalogue. | Look at the internet connection and open the page again. |
| LIBRARY shows NO TAP. | The Audio Tap does not run on this computer. You can search, but you cannot import. | Start the Ward-Beck Audio Tap. |
| LIBRARY shows NEW TAP. | The Audio Tap that runs is too old for the plugins. | Install a newer Ward-Beck Audio Tap. |
| The search finds nothing. | The word is not in the name of a plugin. | Search for the maker only, or for a shorter word. |

### X791 Companion

#### What it is for

The X791 imports one plugin, connects it to the device and shows if the connection is good. Use it after you pick a plugin on the X790.

#### How it works

IMPORT downloads the plugin, makes sure that it is correct, and unpacks it. START runs it with the settings on the face. The plugin then speaks to the device in the language of that device. The Tap runs the plugin with Node, a program that runs JavaScript.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Name** | Shows the plugin that you picked, or PICK A PLUGIN. |
| 2 | **About** | Shows the licence and the version of the plugin. |
| 3 | **State** | Shows NOT IMPORTED, IMPORTED, OK in green, or REFUSED with the cause. |
| 4 | **IMPORT** | Downloads and unpacks the plugin. |
| 5 | **START** | Runs the plugin and connects to the device. The key is green. |
| 6 | **STOP** | Stops the plugin. The key is red. |
| 7 | **SETTINGS** | Five settings for each page, such as the address of the device. Push a line to type a value or to step through its choices. A password shows as \*\*\*\*\*\*\*\*. |
| 8 | **BACK and NEXT** | Turn the page of the settings. |

#### How to connect to a device

1. Pick the plugin on the X790.
2. Push IMPORT and wait for IMPORTED.
3. Push the line for the address and type the address of the device.
4. Set the other lines that the device needs.
5. Push START.

**Result:** The state screen shows OK in green, and the X792 shows the actions.

#### How to change a setting of a plugin that runs

1. Push STOP.
2. Push the line in SETTINGS and set the new value.
3. Push START.
4. Wait until the state screen shows OK.

**Result:** The plugin runs with the new setting.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The state screen shows REFUSED. | The import failed for the cause that the screen shows. | Read the cause. Look at the internet connection, then push IMPORT again. |
| The state screen shows NODE IS NOT INSTALLED. | The Tap cannot find Node on this computer. | Install Node 22 or newer, then push IMPORT again. |
| The plugin runs, but the state is not OK. | The device does not answer. Its address or its password can be wrong, or the device can be off. | Correct the lines in SETTINGS and make sure that the device is on the network. |

#### Good to know

- Each plugin has its own settings. The plugin makes the list, not the console.

### X792 Companion Actions

#### What it is for

The X792 sends an action to the device of the plugin that the X791 runs. Use it to operate the device by hand and to read what it reports.

#### How it works

The plugin gives the list of its actions when it runs. Each action can have options, such as an input number. RUN sends the picked action with its options. The VALUES are what the device reports to the plugin.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **ACTIONS** | Five actions for each page. The picked one is green. Push one to pick it. |
| 2 | **BACK and NEXT** | Turn the page of the actions. |
| 3 | **OPTIONS** | Three options of the picked action. Push a line to type a value or to step through its choices. |
| 4 | **RUN** | Sends the action to the device. The key is green. |
| 5 | **VALUES** | Two values that the device reports. |

#### How to send an action to the device

1. Start the plugin on the X791 and wait for OK.
2. Push NEXT until you see the action.
3. Push the action.
4. Push each line in OPTIONS and set it.
5. Push RUN.

**Result:** The device does the action.

#### How to make sure that the device did it

1. Read the lines in VALUES before you push RUN.
2. Push RUN.
3. Read VALUES again.

**Result:** VALUES agrees with the action that you sent.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The ACTIONS part is empty. | The plugin does not run. | Go to the X791 and push START. |
| RUN has no result. | The device is not connected, or an option is wrong. | Make sure that the X791 shows OK. Then correct the lines in OPTIONS. |
| VALUES is empty. | This plugin or this device reports no values. | Look at the device itself to see the result. |
<!-- /made:manual -->
