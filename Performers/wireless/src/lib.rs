// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! One door to the APK.softapp.DATATYPE.wireless parsers: a report's bytes go in, the performers' rows come out.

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
    Row { name, group: first(groups), frequency, equipment }
}

/// Reads `bytes` with the parser of `source`: WWB (Wireless Workbench), IAS, SOUNDBASE,
/// PDF (Portable Document Format) or CSV (Comma-Separated Values).
pub fn rows(source: &str, file_name: &str, bytes: &[u8]) -> Result<Vec<Row>, String> {
    let text = || String::from_utf8_lossy(bytes).trim_start_matches('\u{feff}').to_string();
    Ok(match source {
        "WWB" => apkaudio_wireless_wwb::classify_wwb_bytes(bytes, file_name)?
            .channels
            .iter()
            .map(|channel| {
                row(
                    &[&channel.channel_name, &channel.device_name],
                    &[&channel.zone],
                    channel.frequency_mhz,
                    &[channel.model.as_deref().unwrap_or(""), &channel.device_name],
                )
            })
            .collect(),
        "IAS" => apkaudio_wireless_ias::classify_ias_str(&text(), file_name)?
            .channels
            .iter()
            .map(|channel| row(&[&channel.name, &channel.device], &[&channel.group, &channel.zone], channel.freq_mhz, &[&channel.device]))
            .collect(),
        "SOUNDBASE" => soundbase_rows(apkaudio_wireless_soundbase::classify_soundbase_str(&text(), file_name)?),
        "PDF" => soundbase_rows(apkaudio_wireless_soundbase_pdf::parse_soundbase_pdf(bytes, file_name)?),
        "CSV" => apkaudio_wireless_csv::classify_csv_str(&text(), file_name)?
            .records
            .iter()
            .map(|record| row(&[&record.channel_name, &record.device], &[&record.group, &record.zone], record.frequency_mhz, &[&record.device]))
            .collect(),
        other => return Err(format!("No parser for {other}.")),
    })
}

fn soundbase_rows(report: apkaudio_wireless_soundbase::SoundbaseParseResult) -> Vec<Row> {
    report.channels.iter().map(|channel| row(&[&channel.name], &[&channel.group], channel.frequency_mhz, &[&channel.model, &channel.preset])).collect()
}

/// The rows as JSON (JavaScript Object Notation) text, for the page.
#[wasm_bindgen]
pub fn read_report(source: &str, file_name: &str, bytes: &[u8]) -> Result<String, String> {
    serde_json::to_string(&rows(source, file_name, bytes)?).map_err(|failure| failure.to_string())
}
