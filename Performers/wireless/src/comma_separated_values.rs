// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! A coordination table in CSV (Comma-Separated Values). The first line names the columns and tells which of
//! three layouts the file has:
//! - SoundBase export (a SPACING and a FREQUENCY column): Group, Model, Band, Name, Preset, Spacing, Frequency,
//!   read by position, with any frequency the file states.
//! - Zone and group table (a ZONE column and the short name of the frequency column): Zone, Group, Device, Name, Frequency, read by position.
//! - Any other table: the first cell of a line that is a usable frequency.

use csv::{ReaderBuilder, StringRecord};

use crate::{frequency_in, row, Row};

#[derive(Clone, Copy)]
enum Layout {
    SoundBaseExport,
    ZoneAndGroup,
    Unknown,
}

fn layout_of(header: &StringRecord) -> Layout {
    let names: Vec<String> = header.iter().map(|name| name.trim().to_uppercase()).collect();
    let has = |wanted: &str| names.iter().any(|name| name == wanted);
    if has("SPACING") && has("FREQUENCY") {
        Layout::SoundBaseExport
    } else if has("ZONE") && has("FREQ") {
        Layout::ZoneAndGroup
    } else {
        Layout::Unknown
    }
}

/// One line of the table as a performer's row, when the line holds a channel.
fn channel(layout: Layout, record: &StringRecord) -> Option<Row> {
    let cell = |place: usize| record.get(place).unwrap_or("").trim();
    match layout {
        Layout::SoundBaseExport => {
            // this export has no zone column: the group answers for both
            let frequency = record.get(6)?.trim().parse().ok()?;
            Some(row(&[cell(3), cell(1)], &[cell(0)], frequency, &[cell(1)]))
        }
        Layout::ZoneAndGroup => {
            let frequency = frequency_in(record.get(4)?)?;
            Some(row(&[cell(3), cell(2)], &[cell(1), cell(0)], frequency, &[cell(2)]))
        }
        Layout::Unknown => {
            let frequency = record.iter().find_map(frequency_in)?;
            Some(row(&[], &[], frequency, &[]))
        }
    }
}

pub(crate) fn parse(text: &str) -> Result<Vec<Row>, String> {
    let mut reader = ReaderBuilder::new().has_headers(true).flexible(true).from_reader(text.as_bytes());
    let layout = layout_of(reader.headers().map_err(|failure| format!("The column names cannot be read: {failure}"))?);
    Ok(reader.records().filter_map(Result::ok).filter_map(|record| channel(layout, &record)).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn summary(text: &str) -> Vec<[String; 4]> {
        parse(text).unwrap().into_iter().map(|found| [found.name, found.group, found.frequency, found.equipment]).collect()
    }

    #[test]
    fn a_soundbase_export_is_read_by_position_with_any_frequency() {
        let text = "Group,Model,Band,Name,Preset,Spacing,Frequency\nStage,PSM1000,G10,Mix A,1,25,566.6\nStage,Unit,B,,1,25,42\nshort\n";
        assert_eq!(summary(text), [["Mix A", "Stage", "566.600", "PSM1000"], ["Unit", "Stage", "42.000", "Unit"]].map(|found| found.map(String::from)));
    }

    #[test]
    fn a_zone_table_falls_back_from_group_to_zone_and_from_name_to_device() {
        let text = "zone, group, device, name, freq\nHall,,Pack,,500\nHall,G,D,N,50\n";
        assert_eq!(summary(text), [["Pack", "Hall", "500.000", "Pack"].map(String::from)]);
    }

    #[test]
    fn an_unknown_table_keeps_only_the_frequency() {
        let text = "What,Where\nvox,\"600.5\",700\n\nnothing,here\n";
        assert_eq!(summary(text), [["600.500", "", "600.500", ""].map(String::from)]);
    }

    #[test]
    fn a_file_with_no_lines_gives_no_rows() {
        assert!(summary("").is_empty());
    }
}
