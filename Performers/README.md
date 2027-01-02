# Performers

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- WWB WWB IMPORT
- IAS IAS IMPORT
- SOUNDBASE SOUNDBASE IMPORT
- PDF PDF IMPORT
- CSV CSV IMPORT
- COLUMNS CSV COLUMNS
- EDITOR PERFORMERS AND GROUPS
- FLOORS FLOORS
- AIR AIR SPACE
- ZONES ZONES
- ANTENNA ANTENNAS
- REPEATED SAME FREQUENCY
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
| 1 | **OPEN FILE** | Opens a show file with .shw at the end, 20 MB at most. It changes nothing in the list. |
| 2 | **Search** | Shows only the rows that have each word that you type. It looks at all data of a row. |
| 3 | **GROUP, STATE and CATEGORY** | Show only the rows of one group, one state or one category. |
| 4 | **Rows of the file** | Shows each row, with what the list has now. Push the box of a row to select it, or the box of a group for all its rows that show. |
| 5 | **SELECT ALL and SELECT NONE** | Select all rows that the filter shows, or none of them. |
| 6 | **PUSH INTO** | Picks where the rows go: the group in the file, or one group that you have. |
| 7 | **PUSH** | Puts the selected rows in the list. The key shows how many rows are selected. |
| 8 | **Status line** | Shows the number of rows of each state. It shows the reason when a file cannot be read. |
| 9 | **RUNNING LIST** | Shows all frequencies as they will be after the push, the lowest first. PUSH marks a new or changed line. |

#### How to bring in a show from Wireless Workbench

1. Save the show in Wireless Workbench.
2. Open IMPORT in the footer group PERFORMERS.
3. Push OPEN FILE on the WWB module and pick the file.
4. Select the rows that you want.
5. Look at RUNNING LIST, then push PUSH.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line tells you to use a different module. | The file is for a different program. | Open the file on the module that the line names. |
| Some rows were not pushed. | They need a new group, and there can be 40 groups. | Pick one group at PUSH INTO, or remove groups in the EDITOR. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |
| The status line shows No channels found in this file. | The file has no channel list. | Export the file again from the program. |

#### Good to know

- NEW is not in the list. CHANGES is in the list with other data. SAME has nothing to change.
- CLASH has a frequency that a different name has. The module does not select it: you decide.
- A performer with the same name and group keeps the microphone flow, the AUX, the picture and the role.

### IAS IAS IMPORT

#### What it is for

IAS IMPORT brings in a report of IAS (Intermodulation Analysis System), a program that calculates frequencies.

#### How it works

The page reads the file in your browser and sends it nowhere. It reads the tables of the report, from the HTML page or from a Word file. A row for an in-ear monitor puts its frequency at IN-EAR, and all other rows at MICROPHONE.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **OPEN FILE** | Opens an .html, .htm or .docx file, 20 MB at most. It changes nothing in the list. |
| 2 | **Search** | Shows only the rows that have each word that you type. It looks at all data of a row. |
| 3 | **GROUP, STATE and CATEGORY** | Show only the rows of one group, one state or one category. |
| 4 | **Rows of the file** | Shows each row, with what the list has now. Push the box of a row to select it, or the box of a group for all its rows that show. |
| 5 | **SELECT ALL and SELECT NONE** | Select all rows that the filter shows, or none of them. |
| 6 | **PUSH INTO** | Picks where the rows go: the group in the file, or one group that you have. |
| 7 | **PUSH** | Puts the selected rows in the list. The key shows how many rows are selected. |
| 8 | **Status line** | Shows the number of rows of each state. It shows the reason when a file cannot be read. |
| 9 | **RUNNING LIST** | Shows all frequencies as they will be after the push, the lowest first. PUSH marks a new or changed line. |

#### How to bring in a coordination report from IAS

1. Save the report in IAS as HTML.
2. Open IMPORT in the footer group PERFORMERS.
3. Push OPEN FILE on the IAS module and pick the file.
4. Select the rows that you want.
5. Look at RUNNING LIST, then push PUSH.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line tells you to use a different module. | The file is for a different program. | Open the file on the module that the line names. |
| Some rows were not pushed. | They need a new group, and there can be 40 groups. | Pick one group at PUSH INTO, or remove groups in the EDITOR. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |
| The status line shows No channels found in this file. | The file has no channel list. | Export the file again from the program. |

#### Good to know

- NEW is not in the list. CHANGES is in the list with other data. SAME has nothing to change.
- CLASH has a frequency that a different name has. The module does not select it: you decide.
- A performer with the same name and group keeps the microphone flow, the AUX, the picture and the role.

### SOUNDBASE SOUNDBASE IMPORT

#### What it is for

SOUNDBASE IMPORT brings in the CSV report of SoundBase, a program for wireless frequencies.

#### How it works

The page reads the file in your browser and sends it nowhere. It takes the name, the group and the frequency of each channel. When you have the report only as a PDF, use the PDF module.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **OPEN FILE** | Opens a .csv file, 20 MB at most. It changes nothing in the list. |
| 2 | **Search** | Shows only the rows that have each word that you type. It looks at all data of a row. |
| 3 | **GROUP, STATE and CATEGORY** | Show only the rows of one group, one state or one category. |
| 4 | **Rows of the file** | Shows each row, with what the list has now. Push the box of a row to select it, or the box of a group for all its rows that show. |
| 5 | **SELECT ALL and SELECT NONE** | Select all rows that the filter shows, or none of them. |
| 6 | **PUSH INTO** | Picks where the rows go: the group in the file, or one group that you have. |
| 7 | **PUSH** | Puts the selected rows in the list. The key shows how many rows are selected. |
| 8 | **Status line** | Shows the number of rows of each state. It shows the reason when a file cannot be read. |
| 9 | **RUNNING LIST** | Shows all frequencies as they will be after the push, the lowest first. PUSH marks a new or changed line. |

#### How to bring in a report from SoundBase

1. Export the report in SoundBase as CSV.
2. Open IMPORT in the footer group PERFORMERS.
3. Push OPEN FILE on the SOUNDBASE module and pick the file.
4. Select the rows that you want.
5. Look at RUNNING LIST, then push PUSH.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line tells you to use a different module. | The file is for a different program. | Open the file on the module that the line names. |
| Some rows were not pushed. | They need a new group, and there can be 40 groups. | Pick one group at PUSH INTO, or remove groups in the EDITOR. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |
| The status line shows No channels found in this file. | The file has no channel list. | Export the file again from the program. |

#### Good to know

- NEW is not in the list. CHANGES is in the list with other data. SAME has nothing to change.
- CLASH has a frequency that a different name has. The module does not select it: you decide.
- A performer with the same name and group keeps the microphone flow, the AUX, the picture and the role.

### PDF PDF IMPORT

#### What it is for

PDF IMPORT reads the frequency report of SoundBase as a PDF (Portable Document Format) file. Use it when you do not have the CSV report.

#### How it works

The page reads the file in your browser and sends it nowhere. It reads the channels from the text of the report. A scan of a printed page has no text, so it gives no rows.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **OPEN FILE** | Opens a .pdf file, 20 MB at most. It changes nothing in the list. |
| 2 | **Search** | Shows only the rows that have each word that you type. It looks at all data of a row. |
| 3 | **GROUP, STATE and CATEGORY** | Show only the rows of one group, one state or one category. |
| 4 | **Rows of the file** | Shows each row, with what the list has now. Push the box of a row to select it, or the box of a group for all its rows that show. |
| 5 | **SELECT ALL and SELECT NONE** | Select all rows that the filter shows, or none of them. |
| 6 | **PUSH INTO** | Picks where the rows go: the group in the file, or one group that you have. |
| 7 | **PUSH** | Puts the selected rows in the list. The key shows how many rows are selected. |
| 8 | **Status line** | Shows the number of rows of each state. It shows the reason when a file cannot be read. |
| 9 | **RUNNING LIST** | Shows all frequencies as they will be after the push, the lowest first. PUSH marks a new or changed line. |

#### How to bring in a PDF report from SoundBase

1. Open the PDF and make sure that you can select its text.
2. Open IMPORT in the footer group PERFORMERS.
3. Push OPEN FILE on the PDF module and pick the file.
4. Select the rows that you want.
5. Look at RUNNING LIST, then push PUSH.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line tells you to use a different module. | The file is for a different program. | Open the file on the module that the line names. |
| Some rows were not pushed. | They need a new group, and there can be 40 groups. | Pick one group at PUSH INTO, or remove groups in the EDITOR. |
| Nothing comes in from a PDF that looks correct. | The PDF is a scan: a picture without text. | Ask for the original table, or type the performers in the EDITOR. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |
| The status line shows No channels found in this file. | The file has no channel list. | Export the file again from the program. |

#### Good to know

- NEW is not in the list. CHANGES is in the list with other data. SAME has nothing to change.
- CLASH has a frequency that a different name has. The module does not select it: you decide.
- A performer with the same name and group keeps the microphone flow, the AUX, the picture and the role.

### CSV CSV IMPORT

#### What it is for

CSV IMPORT brings in a table from a spreadsheet or a different program.

#### How it works

The page reads the file in your browser and sends it nowhere. The module finds what each column is from its name. The CSV COLUMNS module shows it, and there you can change it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **OPEN FILE** | Opens a .csv, .txt, .tsv or .xlsx file, 20 MB at most. It changes nothing in the list. |
| 2 | **Search** | Shows only the rows that have each word that you type. It looks at all data of a row. |
| 3 | **GROUP, STATE and CATEGORY** | Show only the rows of one group, one state or one category. |
| 4 | **Rows of the file** | Shows each row, with what the list has now. Push the box of a row to select it, or the box of a group for all its rows that show. |
| 5 | **SELECT ALL and SELECT NONE** | Select all rows that the filter shows, or none of them. |
| 6 | **PUSH INTO** | Picks where the rows go: the group in the file, or one group that you have. |
| 7 | **PUSH** | Puts the selected rows in the list. The key shows how many rows are selected. |
| 8 | **Status line** | Shows the number of rows of each state. It shows the reason when a file cannot be read. |
| 9 | **RUNNING LIST** | Shows all frequencies as they will be after the push, the lowest first. PUSH marks a new or changed line. |

#### How to bring in a table that you made

1. Write one performer on each line, with column names on the first line.
2. Save the table as CSV.
3. Open IMPORT in the footer group PERFORMERS.
4. Push OPEN FILE on the CSV module and pick the file.
5. Look at CSV COLUMNS, and correct what a column is.
6. Select the rows that you want.
7. Look at RUNNING LIST, then push PUSH.

**Result:** Each group has its own bucket in PERFORMERS, with a module for each performer.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The status line tells you to use a different module. | The file is for a different program. | Open the file on the module that the line names. |
| Some rows were not pushed. | They need a new group, and there can be 40 groups. | Pick one group at PUSH INTO, or remove groups in the EDITOR. |
| A name shows two times, the second time with 2 behind it. | The file has two channels with this name in one group. | Give the second channel its own name in the EDITOR, or remove it. |

#### Good to know

- NEW is not in the list. CHANGES is in the list with other data. SAME has nothing to change.
- CLASH has a frequency that a different name has. The module does not select it: you decide.
- A performer with the same name and group keeps the microphone flow, the AUX, the picture and the role.

### COLUMNS CSV COLUMNS

#### What it is for

CSV COLUMNS shows what each column of the open CSV file is. Use it to keep the extra categories of a table.

#### How it works

The module reads the name of each column and picks a use for it. A column with a name that it does not know becomes a CATEGORY, so no data is lost. Each change makes the rows of the CSV module again.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **USE AS** | when a CSV file is open. Picks what the column is. NAME, GROUP, ZONE and FREQUENCY can have one column each. SKIP leaves the column out. |
| 2 | **Column list** | Shows the name of each column and the first text in it. |
| 3 | **Extra categories** | Names the columns that stay with each performer as more data. |

#### How to keep an extra category

1. Open the file on the CSV module.
2. Find the column in the list.
3. Pick CATEGORY at USE AS.
4. Look at CATEGORIES on the CSV module.

**Result:** Each performer has the category in OVERFLOW after the push.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The CSV module shows no rows. | No column is the NAME or the FREQUENCY. | Pick NAME or FREQUENCY for the correct column. |

#### Good to know

- ZONE gives the group of a row that has no group. It also stays as a category.

### EDITOR PERFORMERS AND GROUPS

#### What it is for

The EDITOR shows all performers and groups in one table. Use it to prepare a show before the equipment arrives, and to correct an import.

#### How it works

Each group gets a bucket in the footer group PERFORMERS, and each performer gets a module in it. This browser keeps the list, so a different computer does not have it. The Audio Tap is necessary only for the list of microphone flows. A change is kept at once.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **New group** | Makes a group. Type a name of 40 letters at most, then push Enter. There can be 40 groups. |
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

### FLOORS FLOORS

#### What it is for

FLOORS makes the building of the AIR SPACE: which venues there are, and where they are.

#### How it works

Each line is one venue. Venues with the same floor number are on one floor. A higher number is a higher floor. This browser keeps the building.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **NAME** | Changes the name of the venue. |
| 2 | **VENUE** | Picks the map that the venue has. |
| 3 | **FLOOR** | Sets the floor, from the lowest number up. |
| 4 | **ACROSS and AHEAD** | Move the venue on its floor. 1 is one venue further. |
| 5 | **Remove key** | Removes the venue at once. What was in it is not placed then. |
| 6 | **ADD VENUE** | Adds a venue on a new floor at the top. |

#### How to put two venues on one floor

1. Push ADD VENUE.
2. Type the same number at FLOOR for the two venues.
3. Type 1 at ACROSS for one of them.

**Result:** The two venues are beside each other in the drawing.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| Two venues are drawn in one place. | They have the same FLOOR, ACROSS and AHEAD. | Change ACROSS or AHEAD of one of them. |

### AIR AIR SPACE

#### What it is for

AIR SPACE shows where each frequency is in the building. It draws the performers and the antennas over the venues.

#### How it works

Each mark is one performer. A red mark has a frequency that a different performer also has. The same performers and antennas show on the PLACEMENT map of that venue. A name that has no room is left out: come nearer to read it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Drawing** | Push a group to pick it. Drag a group or an antenna to move it. Drag the empty space to turn the building. Turn the wheel to come nearer. |
| 2 | **Status line** | Shows how many performers have a place. |

#### How to give one performer a different place

1. Push the group in the drawing.
2. Drag the mark of the performer.

**Result:** The performer stays there when you move the group.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The building is turned away or too near. | The view was changed. | Push two times on the drawing to get the first view. |

### ZONES ZONES

#### What it is for

ZONES puts the groups and the performers in the venues.

#### How it works

Each line is a group. The picked group also shows its performers. A performer is at the place of the group until you pick a venue for that performer.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Search** | Finds a group, a performer or a frequency. |
| 2 | **Group key** | when there is a group. Picks the group, and shows its performers and their frequencies in the drawing. |
| 3 | **VENUE** | when there is a group. Picks the venue of the group or of the performer. |
| 4 | **PLACE ALL** | Puts each group without a place in a venue. |

#### How to place all groups after an import

1. Push PLACE ALL.
2. Pick the map of each floor at VENUE on the FLOORS module.
3. Drag the groups to their places.

**Result:** Each group has a place on a floor.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| A group is on the wrong floor after PLACE ALL. | The name starts with a number that is not its floor. | Pick the correct venue for the group. |

#### Good to know

- PLACE ALL reads the number at the start of a group name as its floor: 04.NEWS goes to floor 4. Other groups go to the lowest floor.

### ANTENNA ANTENNAS

#### What it is for

ANTENNAS lists the antennas of the wireless equipment.

#### How it works

An antenna shows in the AIR SPACE and on the ANTENNA layer of the PLACEMENT map. It is a note of the place only.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **NEW ANTENNA** | Adds an antenna to the lowest venue. Type a name, then push Enter. |
| 2 | **Venue list** | when there is an antenna. Picks the venue of the antenna. |
| 3 | **Remove key** | when there is an antenna. Removes the antenna at once. |

#### How to add an antenna

1. Type the name at NEW ANTENNA and push Enter.
2. Pick its venue.
3. Drag it to its place in the drawing.

**Result:** The antenna shows at that place.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| An antenna does not show. | Its venue was removed. | Pick a venue for it again. |

### REPEATED SAME FREQUENCY

#### What it is for

SAME FREQUENCY lists each frequency that more than one performer has.

#### How it works

The module compares the frequencies of all performers. It does not calculate intermodulation. Use a coordination program for that.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **List** | Shows the frequency and who has it. |

#### How to correct a repeated frequency

1. Read the two names in the list.
2. Open the EDITOR.
3. Type the correct frequency for one of them.

**Result:** The line goes away.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The same frequency is correct in two places. | Two rooms far from each other can use one frequency. | Look at the two places in the AIR SPACE and decide. |

### GROUP GROUP

#### What it is for

The GROUP module is the first module in the bucket of a group. It names the group and adds performers. Its foot shows the name of the group.

#### How it works

The modules to the right are the performers of this group. The EDITOR shows the same data, and a change in one place shows in the other. This browser keeps it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **GROUP NAME** | Changes the name of the group and of its bucket, 40 letters at most. |
| 2 | **NEW PERFORMER** | Adds a performer. Type a name, then push Enter. |
| 3 | **GROUPS** | Lists all groups, with the number of performers. Push one to open it. |
| 4 | **REMOVE GROUP** | Removes the group, its performers and its bucket. The page asks first. |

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

The module keeps notes about the person. It moves no sound. Set the levels and the routes on the console itself. This browser keeps the data and the picture.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Picture** | Opens a picture file. The module keeps the middle square of it, made small. |
| 2 | **NAME** | Changes the name. |
| 3 | **GROUP NAME** | Shows the group. Pick a different one to move the performer there. |
| 4 | **ROLE** | Notes what the person does: team member, presenter, performer or participant. |
| 5 | **VENUE** | Puts the performer in a venue of the AIR SPACE. WITH THE GROUP keeps the performer at the place of the group. |
| 6 | **FREQUENCY MHz** | Takes the frequency of the microphone. |
| 7 | **MICROPHONE** | Picks the audio flow of the microphone, or NONE. |
| 8 | **IN-EAR FROM** | Notes the AUX that feeds the in-ear monitor: NONE or AUX 1 to AUX 8. |
| 9 | **IN-EAR MHz** | Takes the frequency of the in-ear monitor. |
| 10 | **OVERFLOW** | Shows all data of the imported file that the console has no field for. |
| 11 | **REMOVE** | Removes the performer at once, without a question. |

#### How to note the equipment of a performer

1. Open the group in the footer group PERFORMERS.
2. Push the picture and pick a picture file.
3. Pick the role.
4. Pick the flow at MICROPHONE.
5. Read the frequencies and compare them with the equipment.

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
