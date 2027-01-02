// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The PDF (Portable Document Format) frequency report of SoundBase.
//!
//! The report has, for each group, a heading such as "Band Ears (8 frequencies)", a line of column names
//! (Model, Band, Name, Preset, Spacing, Frequency) and one table row for each frequency. A cell can take two
//! lines, above and below the middle of its row, and a table goes on to the next page with no column names
//! again. So each row is anchored on its frequency: every other word of the table joins the nearest frequency
//! on its page, in the column whose name starts at or to the left of the word. Table words have the text size
//! of the column names; the running title has another size.

use std::panic::{catch_unwind, AssertUnwindSafe};

use pdf_extract::{Document, MediaBox, OutputDev, OutputError, Transform};

use crate::{frequency_in, row, Row};

/// The column names that the report uses, in lower case.
const COLUMN_NAMES: [&str; 6] = ["model", "band", "name", "preset", "spacing", "frequency"];
const FREQUENCY: &str = "frequency";

// The limits of the layout. All but the last are parts of the text size.
/// Characters whose base lines differ by no more than this are on one line.
const SAME_LINE: f64 = 0.4;
/// A space wider than this between two characters starts a new word.
const WORD_SPACE: f64 = 0.3;
/// A word whose size differs by more than this from the column names is not table text.
const SIZE_DIFFERENCE: f64 = 0.15;
/// A word further than this, up or down, from a frequency is not part of its row.
const ROW_REACH: f64 = 1.5;
/// A word can start this many points to the left of its column's name.
const COLUMN_SLACK: f64 = 2.0;

/// One character where the page puts it. `down` grows from the top of the page.
struct Character {
    page: u32,
    left: f64,
    right: f64,
    down: f64,
    size: f64,
    text: String,
}

/// Receives the characters of the pages from the PDF reader.
struct Collector {
    page: u32,
    flip: Transform,
    characters: Vec<Character>,
}

impl OutputDev for Collector {
    fn begin_page(&mut self, number: u32, media: &MediaBox, _: Option<(f64, f64, f64, f64)>) -> Result<(), OutputError> {
        self.page = number;
        self.flip = Transform::row_major(1., 0., 0., -1., 0., media.ury - media.lly);
        Ok(())
    }

    fn end_page(&mut self) -> Result<(), OutputError> {
        Ok(())
    }

    fn output_character(&mut self, matrix: &Transform, width: f64, _: f64, font_size: f64, text: &str) -> Result<(), OutputError> {
        let placed = matrix.post_transform(&self.flip);
        // the text size after the text matrix
        let across = font_size * (matrix.m11 + matrix.m21);
        let upward = font_size * (matrix.m12 + matrix.m22);
        let size = (across * upward).abs().sqrt();
        let (left, down) = (placed.m31, placed.m32);
        self.characters.push(Character { page: self.page, left, right: left + width * size, down, size, text: text.to_string() });
        Ok(())
    }

    fn begin_word(&mut self) -> Result<(), OutputError> {
        Ok(())
    }

    fn end_word(&mut self) -> Result<(), OutputError> {
        Ok(())
    }

    fn end_line(&mut self) -> Result<(), OutputError> {
        Ok(())
    }
}

#[derive(Clone)]
struct Word {
    page: u32,
    left: f64,
    down: f64,
    size: f64,
    text: String,
}

/// The words of one line of a page, from left to right.
struct Line {
    page: u32,
    down: f64,
    words: Vec<Word>,
}

impl Line {
    fn text(&self) -> String {
        self.words.iter().map(|word| word.text.as_str()).collect::<Vec<_>>().join(" ")
    }
}

/// A column: its name and where the name starts.
type Column = (&'static str, f64);

/// The part of the table under one line of column names.
struct Section {
    group: String,
    columns: Vec<Column>,
    size: f64,
}

impl Section {
    /// The column of a word that starts at `left`: the rightmost name that starts there or before.
    fn column_of(&self, left: f64) -> Option<&'static str> {
        let before = self.columns.iter().filter(|(_, start)| *start <= left + COLUMN_SLACK);
        before.max_by(|one, other| one.1.total_cmp(&other.1)).map(|(name, _)| *name)
    }
}

/// A table row that is being made: its frequency and the words that join it.
struct Entry {
    section: usize,
    page: u32,
    down: f64,
    size: f64,
    frequency: f64,
    cells: Vec<(&'static str, Word)>,
}

fn characters(bytes: &[u8]) -> Result<Vec<Character>, String> {
    let mut document = Document::load_mem(bytes).map_err(|failure| format!("The PDF cannot be read: {failure}"))?;
    if document.is_encrypted() {
        document.decrypt("").map_err(|failure| format!("The PDF is encrypted: {failure}"))?;
    }
    let mut collector = Collector { page: 0, flip: Transform::identity(), characters: Vec::new() };
    // the PDF reader can panic on a damaged font; where a panic can be caught, give an answer instead
    match catch_unwind(AssertUnwindSafe(|| pdf_extract::output_doc(&document, &mut collector))) {
        Ok(Ok(())) => Ok(collector.characters),
        Ok(Err(failure)) => Err(format!("The text of the PDF cannot be read: {failure}")),
        Err(_) => Err("The text of the PDF cannot be read: the reader stopped on this file.".to_string()),
    }
}

/// The words of one line, from its characters.
fn line_of(mut characters: Vec<Character>) -> Option<Line> {
    characters.sort_by(|one, other| one.left.total_cmp(&other.left));
    let (page, down) = (characters.first()?.page, characters.first()?.down);
    let mut words: Vec<Word> = Vec::new();
    let mut last_right = f64::NEG_INFINITY;
    let mut within_word = false;
    for character in characters {
        let space = character.text.trim().is_empty();
        if !space {
            match words.last_mut() {
                Some(word) if within_word && character.left - last_right <= WORD_SPACE * character.size => word.text.push_str(&character.text),
                _ => words.push(Word { page, left: character.left, down: character.down, size: character.size, text: character.text }),
            }
        }
        within_word = !space;
        last_right = character.right;
    }
    (!words.is_empty()).then_some(Line { page, down, words })
}

/// The lines of all pages, from top to bottom.
fn lines(mut characters: Vec<Character>) -> Vec<Line> {
    characters.retain(|character| character.size > 0.0 && character.left.is_finite() && character.down.is_finite());
    characters.sort_by(|one, other| one.page.cmp(&other.page).then(one.down.total_cmp(&other.down)).then(one.left.total_cmp(&other.left)));
    let mut grouped: Vec<Vec<Character>> = Vec::new();
    for character in characters {
        match grouped.last_mut() {
            Some(line) if line[0].page == character.page && (character.down - line[0].down).abs() <= SAME_LINE * character.size => line.push(character),
            _ => grouped.push(vec![character]),
        }
    }
    grouped.into_iter().filter_map(line_of).collect()
}

/// The columns, when this line is a line of column names: Frequency and at least one more.
fn column_names(line: &Line) -> Option<Vec<Column>> {
    let columns: Vec<Column> = line
        .words
        .iter()
        .filter_map(|word| COLUMN_NAMES.iter().find(|name| word.text.eq_ignore_ascii_case(name)).map(|name| (*name, word.left)))
        .collect();
    (columns.len() >= 2 && columns.iter().any(|(name, _)| *name == FREQUENCY)).then_some(columns)
}

/// Tells if the text is a group heading: it ends with "(N frequencies)".
fn is_group_heading(text: &str) -> bool {
    let lower = text.trim().to_ascii_lowercase();
    let Some((_, inside)) = lower.strip_suffix(')').and_then(|shorter| shorter.rsplit_once('(')) else {
        return false;
    };
    let parts: Vec<&str> = inside.trim_end_matches(')').split_whitespace().collect();
    matches!(parts.as_slice(), [count, "frequency" | "frequencies"] if count.parse::<u32>().is_ok())
}

/// Divides the lines into sections, and gives the words that can be part of a table with their section.
fn sections(lines: &[Line]) -> (Vec<Section>, Vec<(usize, Word)>) {
    let mut sections: Vec<Section> = Vec::new();
    let mut table: Vec<(usize, Word)> = Vec::new();
    let mut group = String::new();
    // a heading was seen since the last line of column names
    let mut heading_is_new = false;
    for (place, line) in lines.iter().enumerate() {
        if let Some(columns) = column_names(line) {
            // a heading of another form is the line directly above the column names, on the same page
            if !heading_is_new {
                let above = place.checked_sub(1).map(|before| &lines[before]);
                if let Some(above) = above.filter(|above| above.page == line.page && column_names(above).is_none()) {
                    group = above.text();
                    table.retain(|(_, word)| !(word.page == above.page && word.down == above.down));
                }
            }
            heading_is_new = false;
            sections.push(Section { group: group.clone(), columns, size: line.words[0].size });
        } else if is_group_heading(&line.text()) {
            group = line.text();
            heading_is_new = true;
        } else if let Some(section) = sections.len().checked_sub(1) {
            let size = sections[section].size;
            let same_size = line.words.iter().filter(|word| (word.size - size).abs() <= SIZE_DIFFERENCE * size);
            table.extend(same_size.map(|word| (section, word.clone())));
        }
    }
    (sections, table)
}

/// Makes one entry for each frequency in the Frequency column, and joins the other words to the entries.
fn entries(sections: &[Section], table: Vec<(usize, Word)>) -> Vec<Entry> {
    let mut entries: Vec<Entry> = Vec::new();
    let mut others: Vec<(usize, Word)> = Vec::new();
    for (section, word) in table {
        let in_frequency_column = sections[section].column_of(word.left) == Some(FREQUENCY);
        match in_frequency_column.then(|| frequency_in(&word.text)).flatten() {
            Some(frequency) => entries.push(Entry { section, page: word.page, down: word.down, size: word.size, frequency, cells: Vec::new() }),
            None => others.push((section, word)),
        }
    }
    for (section, word) in others {
        let distance = |entry: &Entry| (entry.down - word.down).abs();
        let nearest = entries
            .iter_mut()
            .filter(|entry| entry.section == section && entry.page == word.page && distance(entry) <= ROW_REACH * entry.size.max(word.size))
            .min_by(|one, other| distance(one).total_cmp(&distance(other)));
        if let (Some(entry), Some(column)) = (nearest, sections[section].column_of(word.left)) {
            entry.cells.push((column, word));
        }
    }
    entries.sort_by(|one, other| one.page.cmp(&other.page).then(one.down.total_cmp(&other.down)));
    entries
}

/// The row of one entry. The lines of a wrapped cell join from top to bottom.
fn entry_row(mut entry: Entry, sections: &[Section]) -> Row {
    entry.cells.sort_by(|one, other| one.1.down.total_cmp(&other.1.down).then(one.1.left.total_cmp(&other.1.left)));
    let cell = |column: &str| {
        let words = entry.cells.iter().filter(|(name, _)| *name == column).map(|(_, word)| word.text.as_str());
        words.collect::<Vec<_>>().join(" ")
    };
    row(&[&cell("name")], &[&sections[entry.section].group], entry.frequency, &[&cell("model"), &cell("preset")])
        .with_extra([("band", cell("band").as_str()), ("spacing", cell("spacing").as_str())])
}

pub(crate) fn parse(bytes: &[u8]) -> Result<Vec<Row>, String> {
    if !bytes.starts_with(b"%PDF-") {
        return Err("This is not a PDF: the file does not start with %PDF-.".to_string());
    }
    let (sections, table) = sections(&lines(characters(bytes)?));
    if sections.is_empty() {
        return Err("There is no line of column names (Model … Frequency): this is not a SoundBase frequency report.".to_string());
    }
    Ok(entries(&sections, table).into_iter().map(|entry| entry_row(entry, &sections)).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A one-page PDF with the given words: (text size, left, height from the bottom of the page, text).
    fn page_of(words: &[(u32, u32, u32, &str)]) -> Vec<u8> {
        let content: String = words
            .iter()
            .map(|(size, left, height, text)| {
                let safe = text.replace('(', "\\(").replace(')', "\\)");
                format!("BT /F1 {size} Tf {left} {height} Td ({safe}) Tj ET\n")
            })
            .collect();
        let objects = [
            "<< /Type /Catalog /Pages 2 0 R >>".to_string(),
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>".to_string(),
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>".to_string(),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>".to_string(),
            format!("<< /Length {} >>\nstream\n{content}endstream", content.len()),
        ];
        let mut file = String::from("%PDF-1.4\n");
        let mut places = Vec::new();
        for (number, object) in objects.iter().enumerate() {
            places.push(file.len());
            file += &format!("{} 0 obj\n{object}\nendobj\n", number + 1);
        }
        let table_place = file.len();
        file += &format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1);
        for place in places {
            file += &format!("{place:010} 00000 n \n");
        }
        file += &format!("trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{table_place}\n%%EOF\n", objects.len() + 1);
        file.into_bytes()
    }

    #[test]
    fn a_report_reads_with_its_group_and_wrapped_cells() {
        let report = page_of(&[
            (16, 400, 760, "Festival 2000"),
            (12, 50, 730, "Band Ears (2 frequencies)"),
            (10, 50, 700, "Model"),
            (10, 130, 700, "Band"),
            (10, 210, 700, "Name"),
            (10, 290, 700, "Preset"),
            (10, 370, 700, "Spacing"),
            (10, 450, 700, "Frequency"),
            (10, 50, 670, "PSM1000"),
            (10, 130, 676, "G10 -"),
            (10, 130, 664, "Narrow"),
            (10, 210, 670, "Mix One"),
            (10, 290, 670, "7"),
            (10, 450, 670, "566.600"),
            (10, 210, 630, "Mix Two"),
            (10, 450, 630, "567.200"),
            (10, 450, 590, "42"),
        ]);
        let found = parse(&report).unwrap();
        let rows: Vec<[&str; 4]> = found.iter().map(|one| [one.name.as_str(), one.group.as_str(), one.frequency.as_str(), one.equipment.as_str()]).collect();
        assert_eq!(rows, [["Mix One", "Band Ears (2 frequencies)", "566.600", "PSM1000 7"], ["Mix Two", "Band Ears (2 frequencies)", "567.200", ""]]);
        assert_eq!(found[0].extra, [("BAND".to_string(), "G10 - Narrow".to_string())]);
    }

    #[test]
    fn a_heading_of_another_form_is_the_line_above_the_column_names() {
        let report = page_of(&[(12, 50, 730, "Spares"), (10, 50, 700, "Name"), (10, 450, 700, "Frequency"), (10, 450, 670, "500")]);
        assert_eq!(parse(&report).unwrap()[0].group, "Spares");
    }

    #[test]
    fn a_group_heading_ends_with_a_count_of_frequencies() {
        assert!(is_group_heading("Band Ears (8 frequencies)"));
        assert!(is_group_heading("Spare (1 frequency)"));
        for other in ["Frequency Report", "Vox (lead)", "(frequencies 8)", "(8 frequencies) more"] {
            assert!(!is_group_heading(other), "{other}");
        }
    }

    #[test]
    fn what_is_not_a_report_is_refused() {
        assert!(parse(b"Group,Model\n").is_err());
        assert!(parse(b"%PDF-1.4 stops here").is_err());
        assert!(parse(&page_of(&[(10, 50, 700, "A letter")])).is_err());
    }
}
