// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! One door to the coordination report parsers: a report's bytes go in, the performers' rows come out.
//! Each format has its own file beside this one. They run in the browser and ask no server.

mod excel_table;
mod intermodulation_analysis;
mod intermodulation_word;
mod soundbase;
mod soundbase_pdf;
mod wireless_workbench;

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// One channel of a report: a microphone or an in-ear of a performer.
#[derive(Serialize, Debug, PartialEq)]
pub struct Row {
    pub name: String,
    pub group: String,
    /// In megahertz, as text.
    pub frequency: String,
    /// The report's words for the equipment; the page reads from them whether the channel is an in-ear.
    pub equipment: String,
    /// The other fields of the channel, by name: the console has no place of its own for them, but keeps them.
    pub extra: Vec<(String, String)>,
}

impl Row {
    /// The row with the fields that hold text. A field name is shown in capitals, with spaces.
    fn with_extra<'field>(mut self, fields: impl IntoIterator<Item = (&'field str, &'field str)>) -> Row {
        let filled = fields.into_iter().filter(|(_, value)| !value.trim().is_empty());
        self.extra.extend(filled.map(|(name, value)| (name.trim().replace('_', " ").to_uppercase(), value.trim().to_string())));
        self
    }
}

fn first(choices: &[&str]) -> String {
    choices.iter().map(|choice| choice.trim()).find(|choice| !choice.is_empty()).unwrap_or("").to_string()
}

fn row(names: &[&str], groups: &[&str], frequency_megahertz: f64, equipment: &[&str]) -> Row {
    let frequency = format!("{frequency_megahertz:.3}");
    let equipment = equipment.join(" ").trim().to_string();
    let mut name = first(names);
    // a channel that the report did not name is still a channel: call it by its equipment and frequency
    if name.is_empty() {
        name = format!("{equipment} {frequency}").trim().to_string();
    }
    Row { name, group: first(groups), frequency, equipment, extra: Vec::new() }
}

/// A coordination frequency is usable only strictly between 100 and 3000 megahertz.
/// A value outside is a spacing, a channel number or a typing error, not a carrier.
fn usable_frequency(megahertz: f64) -> Option<f64> {
    (megahertz > 100.0 && megahertz < 3000.0).then_some(megahertz)
}

/// The text of a cell, read as megahertz, when it is a usable frequency.
fn frequency_in(text: &str) -> Option<f64> {
    text.trim().parse().ok().and_then(usable_frequency)
}

/// Reads `bytes` with the parser of `source`: WWB (Wireless Workbench), IAS (Intermodulation Analysis System),
/// SOUNDBASE or PDF (Portable Document Format). The page itself reads a plain table (../../web/import.ts).
pub fn rows(source: &str, file_name: &str, bytes: &[u8]) -> Result<Vec<Row>, String> {
    let text = || String::from_utf8_lossy(bytes).trim_start_matches('\u{feff}').to_string();
    match source {
        "WWB" => wireless_workbench::parse(file_name, bytes),
        "IAS" if intermodulation_word::is_word(bytes) => intermodulation_word::parse(bytes),
        "IAS" => intermodulation_analysis::parse(&text()),
        "SOUNDBASE" => soundbase::parse(&text()),
        "PDF" => soundbase_pdf::parse(bytes),
        other => Err(format!("No parser for {other}.")),
    }
}

/// The rows as JSON (JavaScript Object Notation) text, for the page.
#[wasm_bindgen]
pub fn read_report(source: &str, file_name: &str, bytes: &[u8]) -> Result<String, String> {
    serde_json::to_string(&rows(source, file_name, bytes)?).map_err(|failure| failure.to_string())
}

/// The lines of the first sheet of an Excel workbook, as JSON (JavaScript Object Notation) text.
#[wasm_bindgen]
pub fn read_sheet(bytes: &[u8]) -> Result<String, String> {
    serde_json::to_string(&excel_table::parse(bytes)?).map_err(|failure| failure.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_channel_without_a_name_is_named_by_equipment_and_frequency() {
        let made = row(&["", "  "], &["", " Stage "], 566.6, &["", "Handheld"]);
        assert_eq!((made.name.as_str(), made.group.as_str()), ("Handheld 566.600", "Stage"));
        assert_eq!((made.frequency.as_str(), made.equipment.as_str()), ("566.600", "Handheld"));
    }

    #[test]
    fn the_usable_band_excludes_both_ends() {
        assert_eq!(frequency_in(" 100.001 "), Some(100.001));
        for refused in ["100", "3000", "NaN", "infinite", "No Match", ""] {
            assert_eq!(frequency_in(refused), None, "{refused}");
        }
    }

    #[test]
    fn an_unknown_source_is_refused() {
        assert!(rows("OTHER", "file", b"").is_err());
    }
}
