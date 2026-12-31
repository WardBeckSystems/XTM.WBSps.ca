# Performers

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- WWB WWB IMPORT
- IAS IAS IMPORT
- SOUNDBASE SOUNDBASE IMPORT
- PDF PDF IMPORT
- CSV CSV IMPORT
- EDITOR PERFORMERS AND GROUPS
- GROUP GROUP
- PERF PERFORMER
- M495 STEREO MONITOR

### WWB WWB IMPORT

#### What it is for

WWB IMPORT brings the wireless channels of Shure Wireless Workbench into the console.

#### How it works

The page reads the file in your browser and sends it nowhere. It takes the name, the group and the frequency of each channel. A channel for an in-ear monitor puts its frequency at IN-EAR.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IMPORT** | Opens a file. It takes a show file with .shw at the end, 20 MB at most. |
| 2 | **Status line** | Shows how many rows came in, such as 24 of 26 rows imported. It shows the reason when nothing came in. |

#### How to bring in a show from Wireless Workbench

1. Save the show in Wireless Workbench.
2. Open IMPORT in the footer group PERFORMERS.
3. Push IMPORT on the WWB module and pick the file.
4. Read the status line.
5. Open the EDITOR and look at the list.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line shows No channels found in this file. | The file has no channel list, or it comes from a different program. | Export the file again, or use the module for that program. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |

#### Good to know

- A performer with the same name and group keeps the microphone flow and the AUX that you picked.

### IAS IAS IMPORT

#### What it is for

IAS IMPORT brings in a report of IAS (Intermodulation Analysis System), a program that calculates frequencies.

#### How it works

The page reads the file in your browser and sends it nowhere. It reads the tables of the report. A row for an in-ear monitor puts its frequency at IN-EAR, and all other rows at MICROPHONE.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IMPORT** | Opens a file. It takes an .html or .htm file, 20 MB at most. |
| 2 | **Status line** | Shows how many rows came in, such as 24 of 26 rows imported. It shows the reason when nothing came in. |

#### How to bring in a coordination report from IAS

1. Save the report in IAS as HTML.
2. Open IMPORT in the footer group PERFORMERS.
3. Push IMPORT on the IAS module and pick the file.
4. Read the status line.
5. Open the EDITOR and look at the list.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line shows No channels found in this file. | The file has no channel list, or it comes from a different program. | Export the file again, or use the module for that program. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |

#### Good to know

- A performer with the same name and group keeps the microphone flow and the AUX that you picked.

### SOUNDBASE SOUNDBASE IMPORT

#### What it is for

SOUNDBASE IMPORT brings in the CSV report of SoundBase, a program for wireless frequencies.

#### How it works

The page reads the file in your browser and sends it nowhere. It takes the name, the group and the frequency of each channel. When you have the report only as a PDF, use the PDF module.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IMPORT** | Opens a file. It takes a .csv file, 20 MB at most. |
| 2 | **Status line** | Shows how many rows came in, such as 24 of 26 rows imported. It shows the reason when nothing came in. |

#### How to bring in a report from SoundBase

1. Export the report in SoundBase as CSV.
2. Open IMPORT in the footer group PERFORMERS.
3. Push IMPORT on the SOUNDBASE module and pick the file.
4. Read the status line.
5. Open the EDITOR and look at the list.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line shows No channels found in this file. | The file has no channel list, or it comes from a different program. | Export the file again, or use the module for that program. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |

#### Good to know

- A performer with the same name and group keeps the microphone flow and the AUX that you picked.

### PDF PDF IMPORT

#### What it is for

PDF IMPORT reads the frequency report of SoundBase as a PDF (Portable Document Format) file. Use it when you do not have the CSV report.

#### How it works

The page reads the file in your browser and sends it nowhere. It reads the channels from the text of the report. A scan of a printed page has no text, so it gives no rows.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IMPORT** | Opens a file. It takes a .pdf file, 20 MB at most. |
| 2 | **Status line** | Shows how many rows came in, such as 24 of 26 rows imported. It shows the reason when nothing came in. |

#### How to bring in a PDF report from SoundBase

1. Open the PDF and make sure that you can select its text.
2. Open IMPORT in the footer group PERFORMERS.
3. Push IMPORT on the PDF module and pick the file.
4. Read the status line.
5. Open the EDITOR and look at the list.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| Nothing comes in from a PDF that looks correct. | The PDF is a scan: a picture without text. | Ask for the original table, or type the performers in the EDITOR. |
| The status line shows No channels found in this file. | The file has no channel list, or it comes from a different program. | Export the file again, or use the module for that program. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |

#### Good to know

- A performer with the same name and group keeps the microphone flow and the AUX that you picked.

### CSV CSV IMPORT

#### What it is for

CSV IMPORT brings in a table from a spreadsheet or a different program.

#### How it works

The page reads the file in your browser and sends it nowhere. It reads a frequency report, or a plain list. A list needs a NAME column and a GROUP or FREQUENCY column. A TYPE column with in-ear or IEM puts the frequency at IN-EAR. A row without a group goes to the group PERFORMERS.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IMPORT** | Opens a file. It takes a .csv, .txt or .tsv file, 20 MB at most. |
| 2 | **Status line** | Shows how many rows came in, such as 24 of 26 rows imported. It shows the reason when nothing came in. |

#### How to bring in a table that you made

1. Write one performer on each line, with column names on the first line.
2. Save the table as CSV.
3. Open IMPORT in the footer group PERFORMERS.
4. Push IMPORT on the CSV module and pick the file.
5. Read the status line.
6. Open the EDITOR and look at the list.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line shows No column names found. | The list has no NAME column, or it has no GROUP and no FREQUENCY column. | Write these names in the line above the first performer, then import again. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |

#### Good to know

- A performer with the same name and group keeps the microphone flow and the AUX that you picked.

### EDITOR PERFORMERS AND GROUPS

#### What it is for

The EDITOR shows all performers and groups in one table. Use it to prepare a show before the equipment arrives, and to correct an import.

#### How it works

Each group gets a bucket in the footer group PERFORMERS, and each performer gets a module in it. This browser keeps the list, so a different computer does not have it. The Audio Tap is necessary only for the list of microphone flows. A change is kept at once.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **New group** | Makes a group. Type a name of 24 letters at most, then push Enter. There can be 40 groups. |
| 2 | **Group name** | Changes the name of the group. The page writes it in capitals. |
| 3 | **REMOVE GROUP** | Removes the group and its performers. The page asks first. |
| 4 | **PERFORMER** | Changes the name of the performer. |
| 5 | **GROUP** | Moves the performer to a different group. |
| 6 | **MICROPHONE** | Picks the audio flow of the microphone. The field beside it takes its frequency in MHz. |
| 7 | **IN-EAR FROM** | Notes which AUX feeds the in-ear monitor: NONE or AUX 1 to AUX 8. |
| 8 | **IN-EAR MHz** | Takes the frequency of the in-ear monitor. |
| 9 | **REMOVE** | Removes the performer at once, without a question. |
| 10 | **New performer** | Adds a performer to the group. Type a name of 40 letters at most, then push Enter. |

#### How to make a group with its performers

1. Type the name of the group at New group and push Enter.
2. Type the first name at New performer under it and push Enter.
3. Do the same for each performer.
4. Type the frequencies.

**Result:** The group has a bucket in PERFORMERS, with one module for each name.

#### How to move a performer to a different group

1. Find the line of the performer.
2. Pick the new group at GROUP.

**Result:** The performer is at the end of the other group, with the same data.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| MICROPHONE has only NONE. | The Audio Tap does not run, or it has no audio flow. | Start the Audio Tap, then open the page again. You can type all other data without it. |
| You picked an AUX, but the performer hears nothing. | IN-EAR FROM is a note. It makes no route. | Make the route in the ROUTER, from that AUX to the transmitter of the in-ear monitor. |
| The list is empty on a different computer. | Each browser keeps its own list. | Import the same file there. |

### GROUP GROUP

#### What it is for

The GROUP module is the first module in the bucket of a group. It names the group and adds performers. Its foot shows the name of the group.

#### How it works

The modules to the right are the performers of this group. The EDITOR shows the same data, and a change in one place shows in the other. This browser keeps it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **GROUP NAME** | Changes the name of the group and of its bucket, 24 letters at most. |
| 2 | **NEW PERFORMER** | Adds a performer. Type a name, then push Enter. |
| 3 | **REMOVE GROUP** | Removes the group, its performers and its bucket. The page asks first. |

#### How to add a late guest

1. Open the group in the footer group PERFORMERS.
2. Type the name at NEW PERFORMER.
3. Push Enter.
4. Pick the microphone on the new module.

**Result:** The guest has a module at the end of the group.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The bucket went away. | Somebody removed the group in this browser. | Make the group again in the EDITOR, or import the file again. |
| A new name does not appear. | The field was left empty, or Enter was not pushed. | Type the name and push Enter. |

### PERF PERFORMER

#### What it is for

A PERF module is the card of one performer. Its foot shows the name. It tells which microphone and which in-ear feed belong to this person.

#### How it works

The module keeps notes: the flow of the microphone, the AUX of the in-ear monitor and the two frequencies. It moves no sound. Set the levels and the routes on the console itself. Change the frequencies in the EDITOR.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **MICROPHONE** | Picks the audio flow of the microphone, or NONE. |
| 2 | **Microphone frequency** | Shows the frequency under the list. |
| 3 | **IN-EAR FROM** | Notes the AUX that feeds the in-ear monitor: NONE or AUX 1 to AUX 8. |
| 4 | **In-ear frequency** | Shows the frequency under the list. |
| 5 | **REMOVE** | Removes the performer at once, without a question. |

#### How to note the equipment of a performer

1. Open the group in the footer group PERFORMERS.
2. Pick the flow at MICROPHONE.
3. Pick the AUX at IN-EAR FROM.
4. Read the frequencies and compare them with the equipment.

**Result:** The card has all the data that you need when the performer arrives.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| MICROPHONE has only NONE. | The Audio Tap does not run, or it has no audio flow. | Start the Audio Tap, then open the page again. You can type all other data without it. |
| You picked an AUX, but the performer hears nothing. | IN-EAR FROM is a note. It makes no route. | Make the route in the ROUTER, from that AUX to the transmitter of the in-ear monitor. |
| A performer went away after one click. | REMOVE does not ask. | Add the name again on the GROUP module. |

### M495 STEREO MONITOR

#### What it is for

This module will be the monitor of the group. Now it is only a display: it is NOT CONNECTED and gives no sound.

#### How it works

The module lists each AUX that a performer of the group has at IN-EAR FROM. The Audio Tap has no monitor engine for performers yet, so there is nothing to operate.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **AUX list** | Shows the AUX numbers of the group, such as AUX 1 · AUX 3. It shows NO AUX TIED when no performer has one. |

#### How to see which AUX the group uses

1. Pick an AUX at IN-EAR FROM on each PERF module.
2. Read the list on this module.

**Result:** The list shows each AUX one time.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| You hear no sound from this module. | It is not connected to a monitor engine. | Use the MONITORING buckets to listen to an AUX. |
<!-- /made:manual -->
