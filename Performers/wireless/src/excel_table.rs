// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The first sheet of an Excel workbook (.xlsx: a zip archive of XML (Extensible Markup Language) parts), as lines of cells.
//! The page reads the lines as it reads a CSV (Comma-Separated Values) table.

use std::io::{Cursor, Read};

use zip::ZipArchive;

use crate::wireless_workbench::{steps, Step};

/// The last column that is read. A reference further out is a damaged file, not a list of performers.
const MOST_COLUMNS: usize = 256;

/// The value of the attribute `name` in the attributes of a tag.
fn attribute<'tag>(attributes: &'tag str, name: &str) -> Option<&'tag str> {
    let (_, after) = attributes.split_once(&format!(" {name}=\""))?;
    after.split('"').next()
}

/// The column of a cell reference, from 0: "B7" gives 1.
fn column_of(reference: &str) -> Option<usize> {
    let letters = reference.bytes().take_while(u8::is_ascii_uppercase).take(4);
    letters.fold(0, |column, letter| column * 26 + usize::from(letter - b'A') + 1).checked_sub(1)
}

/// The texts that the cells share, in their order. A text can be in more pieces. `rPh` holds how to say it: not its text.
fn shared_texts(document: &str) -> Vec<String> {
    let (mut texts, mut in_text, mut in_sound) = (Vec::new(), false, false);
    for step in steps(document) {
        match step {
            Step::Open("si", _) => texts.push(String::new()),
            Step::Open("rPh", _) => in_sound = true,
            Step::Close("rPh") => in_sound = false,
            Step::Open("t", _) => in_text = !in_sound,
            Step::Close("t") => in_text = false,
            Step::Text(piece) if in_text => {
                if let Some(text) = texts.last_mut() {
                    text.push_str(&piece);
                }
            }
            _ => {}
        }
    }
    texts
}

/// The lines of a sheet. A cell that the sheet leaves out is empty.
fn lines_of(document: &str, shared: &[String]) -> Vec<Vec<String>> {
    let mut lines: Vec<Vec<String>> = Vec::new();
    let (mut column, mut is_shared, mut in_value) = (0, false, false);
    let mut value = String::new();
    for step in steps(document) {
        match step {
            Step::Open("row", _) => {
                lines.push(Vec::new());
                column = 0;
            }
            Step::Open("c", attributes) => {
                column = attribute(attributes, "r").and_then(column_of).unwrap_or(column);
                is_shared = attribute(attributes, "t") == Some("s");
                value.clear();
            }
            Step::Open("v" | "t", _) => in_value = true,
            Step::Close("v" | "t") => in_value = false,
            Step::Text(piece) if in_value => value.push_str(&piece),
            Step::Close("c") => {
                let text = if is_shared { value.trim().parse().ok().and_then(|place: usize| shared.get(place)).cloned().unwrap_or_default() } else { value.clone() };
                if let Some(line) = lines.last_mut().filter(|_| column < MOST_COLUMNS) {
                    line.resize(line.len().max(column + 1), String::new());
                    line[column] = text.trim().to_string();
                }
                column += 1;
            }
            _ => {}
        }
    }
    lines
}

pub(crate) fn parse(bytes: &[u8]) -> Result<Vec<Vec<String>>, String> {
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|failure| format!("This is not an Excel file that can be read: {failure}"))?;
    let mut part = |name: &str| -> Option<String> {
        let mut text = String::new();
        archive.by_name(name).ok()?.read_to_string(&mut text).ok()?;
        Some(text)
    };
    // a workbook with no text cells has no shared texts
    let shared = shared_texts(&part("xl/sharedStrings.xml").unwrap_or_default());
    let sheet = part("xl/worksheets/sheet1.xml").ok_or("This file has no Excel sheet.")?;
    Ok(lines_of(&sheet, &shared))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cells_take_their_column_and_their_shared_text() {
        let shared = shared_texts("<sst><si><t>NAME</t></si><si><r><t>A</t></r><r><t xml:space=\"preserve\"> &amp; B</t></r><rPh><t>x</t></rPh></si></sst>");
        assert_eq!(shared, ["NAME", "A & B"]);
        let sheet = r#"<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>FREQ</t></is></c></row>
            <row r="2"><c r="A2" s="4" t="s"><v>1</v></c><c r="B2" s="1"/><c r="C2"><v>472.55</v></c></row></sheetData>"#;
        assert_eq!(lines_of(sheet, &shared), [["NAME", "", "FREQ"], ["A & B", "", "472.55"]]);
    }

    #[test]
    fn columns_go_on_after_the_last_letter() {
        assert_eq!(["A1", "Z9", "AA1", "7"].map(column_of), [Some(0), Some(25), Some(26), None]);
    }

    #[test]
    fn what_is_no_workbook_is_refused() {
        assert!(parse(b"PK not an archive").is_err());
    }
}
