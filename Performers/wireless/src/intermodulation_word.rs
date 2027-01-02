// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The report of IAS (Intermodulation Analysis System) kept as a Word file (.docx: a zip archive of XML (Extensible
//! Markup Language) parts). It has the same order as the page that intermodulation_analysis.rs reads, but a table can be in
//! a cell of a different table: a paragraph "Zone: name", then tables. A line with words in one cell only is the
//! heading of its group. Every other line holds channels of four cells: device, name, preset, frequency.

use std::io::{Cursor, Read};

use zip::ZipArchive;

use crate::intermodulation_analysis::{preset_text, CELLS_PER_CHANNEL};
use crate::wireless_workbench::{steps, Step};
use crate::{frequency_in, row, Row};

/// The part of the archive that holds the text.
const TEXT_PART: &str = "word/document.xml";

pub(crate) fn is_word(bytes: &[u8]) -> bool {
    bytes.starts_with(b"PK")
}

/// What was read so far. Each open table line has its cells; the last one is the innermost.
#[derive(Default)]
struct Reading {
    lines: Vec<Vec<String>>,
    paragraph: String,
    zone: String,
    group: String,
    rows: Vec<Row>,
}

impl Reading {
    fn end_paragraph(&mut self) {
        let words = self.paragraph.split_whitespace().collect::<Vec<_>>().join(" ");
        self.paragraph.clear();
        if let Some((_, named)) = words.split_once("Zone:") {
            self.zone = named.trim().to_string();
            self.group.clear();
        } else if let Some(cell) = self.lines.last_mut().and_then(|line| line.last_mut()) {
            *cell = format!("{cell} {words}").trim().to_string();
        }
    }

    fn end_line(&mut self) {
        let Some(cells) = self.lines.pop() else { return };
        let mut filled = cells.iter().filter(|cell| !cell.is_empty());
        if let (Some(heading), None) = (filled.next(), filled.next()) {
            self.group = heading.clone();
        }
        for channel in cells.chunks_exact(CELLS_PER_CHANNEL) {
            let [device, name, preset] = [&channel[0], &channel[1], &channel[2]].map(String::as_str);
            if let Some(frequency) = frequency_in(&channel[3]) {
                let made = row(&[name, device], &[&self.group, &self.zone], frequency, &[device]);
                self.rows.push(made.with_extra([("zone", self.zone.as_str()), ("preset", preset_text(preset))]));
            }
        }
    }
}

fn read_document(document: &str) -> Vec<Row> {
    let mut reading = Reading::default();
    let mut in_text = false;
    for step in steps(document) {
        match step {
            Step::Open("w:t", _) => in_text = true,
            Step::Close("w:t") => in_text = false,
            Step::Open("w:br" | "w:tab", _) => reading.paragraph.push(' '),
            Step::Open("w:tr", _) => reading.lines.push(Vec::new()),
            Step::Open("w:tc", _) => {
                if let Some(line) = reading.lines.last_mut() {
                    line.push(String::new());
                }
            }
            Step::Text(text) if in_text => reading.paragraph.push_str(&text),
            Step::Close("w:p") => reading.end_paragraph(),
            Step::Close("w:tr") => reading.end_line(),
            _ => {}
        }
    }
    reading.rows
}

pub(crate) fn parse(bytes: &[u8]) -> Result<Vec<Row>, String> {
    let unreadable = |failure: &dyn std::fmt::Display| format!("This is not a Word file that can be read: {failure}");
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|failure| unreadable(&failure))?;
    let mut part = archive.by_name(TEXT_PART).map_err(|failure| unreadable(&failure))?;
    let mut document = String::new();
    part.read_to_string(&mut document).map_err(|failure| unreadable(&failure))?;
    Ok(read_document(&document))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cell(words: &str) -> String {
        format!("<w:tc><w:p><w:r><w:t>{words}</w:t></w:r></w:p></w:tc>")
    }

    #[test]
    fn a_table_in_a_cell_takes_the_zone_and_the_heading_above_it() {
        let line = ["Pack", "Vox", "'3/D", "500.5", "Pack", "", "'", "600"].map(cell).concat();
        let inner = format!("<w:tbl><w:tr>{}</w:tr><w:tr>{line}</w:tr></w:tbl>", cell("Band"));
        let document = format!("<w:tbl><w:tr><w:tc><w:p><w:t>Zone:</w:t><w:t> </w:t><w:t>North</w:t></w:p>{inner}<w:p/></w:tc></w:tr></w:tbl>");
        let found = read_document(&document);
        let summary: Vec<[&str; 4]> = found.iter().map(|one| [&one.name, &one.group, &one.frequency, &one.equipment].map(String::as_str)).collect();
        assert_eq!(summary, [["Vox", "Band", "500.500", "Pack"], ["Pack", "Band", "600.000", "Pack"]]);
        assert_eq!(found[0].extra, [("ZONE", "North"), ("PRESET", "3/D")].map(|(field, value)| (field.to_string(), value.to_string())));
    }

    #[test]
    fn what_is_no_word_file_is_refused() {
        assert!(parse(b"PK not an archive").is_err());
    }
}
