// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! A show file of Shure Wireless Workbench: XML (Extensible Markup Language) text, plain or in a zip archive.
//! A `<device>` holds `<model>`, `<device_name>`, `<zone>` and its `<channel>` elements; a channel holds
//! `<channel_name>` and `<frequency>` (in kilohertz). The reader goes by the elements, not by the lines, and it
//! takes what it can from a file that stops before the end.

use std::io::{Cursor, Read};

use zip::ZipArchive;

use crate::{row, usable_frequency, Row};

/// The first four bytes of a zip archive.
const ZIP_SIGNATURE: &[u8] = b"PK\x03\x04";
/// The longest character reference that is read, from the ampersand to the semicolon.
const LONGEST_REFERENCE: usize = 10;

/// One step through the document: an element opens, an element closes, or text.
pub(crate) enum Step<'document> {
    /// The name of the element, and the text of its attributes.
    Open(&'document str, &'document str),
    Close(&'document str),
    Text(String),
}

/// The part of `text` after the next `marker`; nothing when there is no marker.
fn after<'document>(text: &'document str, marker: &str) -> &'document str {
    text.find(marker).map_or("", |place| &text[place + marker.len()..])
}

/// Where the tag that starts `text` ends: the first `>` outside quotation marks, else the end of the text.
fn tag_end(text: &str) -> usize {
    let mut quotation = None;
    for (place, character) in text.char_indices().skip(1) {
        match quotation {
            Some(open) if character == open => quotation = None,
            Some(_) => {}
            None if character == '"' || character == '\'' => quotation = Some(character),
            None if character == '>' => return place,
            None => {}
        }
    }
    text.len()
}

/// The character that the reference `&name;` stands for.
fn referred(name: &str) -> Option<char> {
    match name {
        "amp" => Some('&'),
        "lt" => Some('<'),
        "gt" => Some('>'),
        "quot" => Some('"'),
        "apos" => Some('\''),
        _ => {
            let number = name.strip_prefix('#')?;
            let code = number.strip_prefix('x').and_then(|digits| u32::from_str_radix(digits, 16).ok()).or_else(|| number.parse().ok())?;
            char::from_u32(code)
        }
    }
}

/// `raw` with its character references replaced; an ampersand that starts no known reference stays.
fn decoded(raw: &str) -> String {
    let mut pieces = raw.split('&');
    let mut plain = pieces.next().unwrap_or("").to_string();
    for piece in pieces {
        let reference = piece
            .find(';')
            .filter(|&place| place < LONGEST_REFERENCE)
            .and_then(|place| referred(&piece[..place]).map(|character| (character, &piece[place + 1..])));
        match reference {
            Some((character, rest)) => {
                plain.push(character);
                plain.push_str(rest);
            }
            None => {
                plain.push('&');
                plain.push_str(piece);
            }
        }
    }
    plain
}

/// The steps of a document. Comments, instructions and the document type are passed over.
pub(crate) fn steps(document: &str) -> Vec<Step<'_>> {
    let mut found = Vec::new();
    let mut rest = document;
    while !rest.is_empty() {
        let start = rest.find('<').unwrap_or(rest.len());
        let (text, markup) = rest.split_at(start);
        if !text.is_empty() {
            found.push(Step::Text(decoded(text)));
        }
        rest = markup;
        if rest.is_empty() {
            break;
        }
        if let Some(data) = rest.strip_prefix("<![CDATA[") {
            found.push(Step::Text(data[..data.find("]]>").unwrap_or(data.len())].to_string()));
            rest = after(data, "]]>");
        } else if let Some(comment) = rest.strip_prefix("<!--") {
            rest = after(comment, "-->");
        } else if rest.starts_with("<?") || rest.starts_with("<!") {
            rest = after(rest, ">");
        } else {
            let end = tag_end(rest);
            let tag = &rest[1..end];
            rest = rest.get(end + 1..).unwrap_or("");
            if let Some(name) = tag.strip_prefix('/') {
                found.push(Step::Close(name.trim()));
                continue;
            }
            let (tag, closes_itself) = tag.strip_suffix('/').map_or((tag, false), |shorter| (shorter, true));
            let name = &tag[..tag.find(char::is_whitespace).unwrap_or(tag.len())];
            found.push(Step::Open(name, &tag[name.len()..]));
            if closes_itself {
                found.push(Step::Close(name));
            }
        }
    }
    found
}

#[derive(Default)]
struct Channel {
    name: String,
    kilohertz: Option<f64>,
    extra: Vec<(String, String)>,
}

/// Tells if a field says something: it is not an identifier of the program, and it is not a value for "not set".
fn says_something(field: &str, value: &str) -> bool {
    let only_zeros = value.len() >= 8 && value.chars().all(|character| character == '0' || character == '-');
    field != "id" && !only_zeros && !(field.starts_with("ir_sync") && value == "255")
}

/// What a device says about itself, and the channels that wait for the device to close.
#[derive(Default)]
struct Device {
    model: String,
    device_name: String,
    zone: String,
    extra: Vec<(String, String)>,
    channels: Vec<Channel>,
}

impl Device {
    fn add_rows(self, rows: &mut Vec<Row>) {
        for channel in self.channels {
            if let Some(frequency) = channel.kilohertz.and_then(|kilohertz| usable_frequency(kilohertz / 1000.0)) {
                let made = row(&[&channel.name, &self.device_name], &[&self.zone], frequency, &[&self.model, &self.device_name]);
                // a field of the channel comes after the same field of its device, so the page takes the channel's
                let extra = self.extra.iter().chain(&channel.extra).filter(|(field, value)| says_something(field, value));
                rows.push(made.with_extra(extra.map(|(field, value)| (field.as_str(), value.as_str()))));
            }
        }
    }
}

/// The reading of one document. The channels outside every device go to `loose`.
#[derive(Default)]
struct Reading {
    devices: Vec<Device>,
    channel: Option<Channel>,
    loose: Device,
}

impl Reading {
    fn end_channel(&mut self) {
        if let Some(channel) = self.channel.take() {
            self.devices.last_mut().unwrap_or(&mut self.loose).channels.push(channel);
        }
    }

    /// The element `name`, a child of `parent`, ends with the text `value`.
    fn end_element(&mut self, name: &str, parent: Option<&str>, value: &str, rows: &mut Vec<Row>) {
        match (name, parent) {
            ("channel", _) => self.end_channel(),
            ("device", _) => {
                if let Some(device) = self.devices.pop() {
                    device.add_rows(rows);
                }
            }
            (field, Some("channel")) => {
                if let Some(channel) = self.channel.as_mut() {
                    match field {
                        "channel_name" => channel.name = value.to_string(),
                        "frequency" => channel.kilohertz = value.parse().ok(),
                        _ => channel.extra.push((field.to_string(), value.to_string())),
                    }
                }
            }
            (field, Some("device")) => {
                if let Some(device) = self.devices.last_mut() {
                    match field {
                        "model" => device.model = value.to_string(),
                        "device_name" => device.device_name = value.to_string(),
                        "zone" => device.zone = value.to_string(),
                        _ => device.extra.push((field.to_string(), value.to_string())),
                    }
                }
            }
            _ => {}
        }
    }
}

fn read_document(document: &str, rows: &mut Vec<Row>) {
    let mut reading = Reading::default();
    let mut open: Vec<&str> = Vec::new();
    let mut text = String::new();
    for step in steps(document) {
        match step {
            Step::Open(name, _) => {
                text.clear();
                match name {
                    "device" => reading.devices.push(Device::default()),
                    "channel" => reading.channel = Some(Channel::default()),
                    _ => {}
                }
                open.push(name);
            }
            Step::Text(more) => text.push_str(&more),
            // a closing tag that no open element has is passed over
            Step::Close(name) => {
                if let Some(depth) = open.iter().rposition(|element| *element == name) {
                    open.truncate(depth);
                    reading.end_element(name, open.last().copied(), text.trim(), rows);
                    text.clear();
                }
            }
        }
    }
    // a document that stops before the end: what was read still counts
    reading.end_channel();
    while let Some(device) = reading.devices.pop() {
        device.add_rows(rows);
    }
    reading.loose.add_rows(rows);
}

pub(crate) fn parse(file_name: &str, bytes: &[u8]) -> Result<Vec<Row>, String> {
    let mut rows = Vec::new();
    if !bytes.starts_with(ZIP_SIGNATURE) {
        read_document(&String::from_utf8_lossy(bytes), &mut rows);
        return Ok(rows);
    }
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|failure| format!("{file_name} is not a readable zip archive: {failure}"))?;
    for place in 0..archive.len() {
        let mut member = archive.by_index(place).map_err(|failure| format!("{file_name}, part {place}, cannot be read: {failure}"))?;
        let mut document = String::new();
        // a part that is not text is not a show
        if member.read_to_string(&mut document).is_ok() {
            read_document(&document, &mut rows);
        }
    }
    Ok(rows)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    const SHOW: &str = r#"<?xml version="1.0"?><!-- made by hand --><show><device kind="a > b">
        <model>PSM1000</model><device_name><![CDATA[Rack & 1]]></device_name><zone>Main</zone>
        <channel number="1"><channel_name>Vox &amp; Keys &#x41;&#66; &none;</channel_name><frequency>470125</frequency></channel>
        <channel number="2"><frequency>471000</frequency></channel><channel/></device>
        <channel><channel_name>Loose</channel_name><frequency>600000</frequency></channel></show>"#;

    fn summary(bytes: &[u8]) -> Vec<[String; 4]> {
        let rows = parse("show.shw", bytes).unwrap();
        rows.into_iter().map(|found| [found.name, found.group, found.frequency, found.equipment]).collect()
    }

    fn expected() -> Vec<[String; 4]> {
        [
            ["Vox & Keys AB &none;", "Main", "470.125", "PSM1000 Rack & 1"],
            ["Rack & 1", "Main", "471.000", "PSM1000 Rack & 1"],
            ["Loose", "", "600.000", ""],
        ]
        .map(|found| found.map(String::from))
        .to_vec()
    }

    fn zipped(body: &str) -> Vec<u8> {
        let mut writer = zip::ZipWriter::new(Cursor::new(Vec::new()));
        let options = zip::write::FileOptions::default().compression_method(zip::CompressionMethod::Deflated);
        writer.start_file("show.shw", options).unwrap();
        writer.write_all(body.as_bytes()).unwrap();
        writer.finish().unwrap().into_inner()
    }

    #[test]
    fn a_show_reads_plain_minified_and_zipped() {
        assert_eq!(summary(SHOW.as_bytes()), expected());
        let minified: String = SHOW.lines().map(str::trim).collect();
        assert_eq!(summary(minified.as_bytes()), expected());
        assert_eq!(summary(&zipped(SHOW)), expected());
    }

    #[test]
    fn the_other_fields_are_kept_and_the_values_for_not_set_are_not() {
        let text = b"<device><id>A1</id><color>3</color><channel><frequency>500000</frequency><tx_power>10</tx_power><tags></tags>\
            <ir_sync_auto_off>255</ir_sync_auto_off><incl_group>00000000-0000</incl_group></channel></device>";
        let wanted = [("COLOR", "3"), ("TX POWER", "10")].map(|(field, value)| (field.to_string(), value.to_string()));
        assert_eq!(parse("show.shw", text).unwrap()[0].extra, wanted);
    }

    #[test]
    fn a_show_that_stops_early_keeps_what_was_read() {
        let found = summary(b"<device><model>M</model><channel><frequency>500000</frequency></channel><channel><frequency>501000</frequency>");
        assert_eq!(found.len(), 2);
        assert_eq!(found[1][3], "M");
    }

    #[test]
    fn a_broken_archive_is_refused() {
        let mut broken = zipped(SHOW);
        broken.truncate(40);
        assert!(parse("broken.shw", &broken).is_err());
    }
}
