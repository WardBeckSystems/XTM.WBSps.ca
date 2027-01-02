// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The HTML (HyperText Markup Language) coordination report of IAS (Intermodulation Analysis System).
//! The report is a list of paragraphs "Zone: name", each followed by the tables of that zone (class Assignment).
//! A table's heading cell names its group. A table line holds channels of four cells each:
//! device, name, preset (its group and channel), frequency (in bold).

use scraper::{ElementRef, Html, Selector};

use crate::{frequency_in, row, Row};

/// The cells that one channel takes in a table line.
pub(crate) const CELLS_PER_CHANNEL: usize = 4;

fn selector(pattern: &str) -> Result<Selector, String> {
    Selector::parse(pattern).map_err(|failure| format!("The pattern {pattern} is not usable: {failure:?}"))
}

fn words(element: ElementRef<'_>) -> String {
    element.text().collect::<String>().split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The preset without the quotation mark that keeps a spreadsheet from reading it as a date.
pub(crate) fn preset_text(cell: &str) -> &str {
    cell.trim_start_matches(['\'', '\u{2019}'])
}

pub(crate) fn parse(text: &str) -> Result<Vec<Row>, String> {
    let [blocks, lines, cells, headings, bold] = ["p, table.Assignment", "tr", "td", "th", "b"].map(selector);
    let (blocks, lines, cells, headings, bold) = (blocks?, lines?, cells?, headings?, bold?);
    let document = Html::parse_document(text);
    let mut zone = String::new();
    let mut found = Vec::new();
    // one walk in the order of the document, so that a table takes the zone heading above it
    for block in document.select(&blocks) {
        if block.value().name() == "p" {
            if let Some(named) = words(block).split("Zone:").nth(1) {
                zone = named.trim().to_string();
            }
            continue;
        }
        let group = block.select(&headings).next().map(words).unwrap_or_default();
        for line in block.select(&lines) {
            let line_cells: Vec<ElementRef<'_>> = line.select(&cells).collect();
            for channel in line_cells.chunks_exact(CELLS_PER_CHANNEL) {
                let (device, name, preset) = (words(channel[0]), words(channel[1]), words(channel[2]));
                let frequency_cell = channel[3].select(&bold).next().unwrap_or(channel[3]);
                if let Some(frequency) = frequency_in(&words(frequency_cell)) {
                    found.push(row(&[&name, &device], &[&group, &zone], frequency, &[&device]).with_extra([("zone", zone.as_str()), ("preset", preset_text(&preset))]));
                }
            }
        }
    }
    Ok(found)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn summary(text: &str) -> Vec<[String; 4]> {
        parse(text).unwrap().into_iter().map(|found| [found.name, found.group, found.frequency, found.equipment]).collect()
    }

    #[test]
    fn each_table_takes_the_zone_above_it_and_its_own_heading() {
        let text = r#"<p>Zone: North</p><table class="Assignment"><tr><th>Band</th></tr>
            <tr><td>Pack</td><td>Vox</td><td>1</td><td>f: <b>500.5</b></td><td></td><td></td><td></td><td>600</td></tr></table>
            <p>Zone: South &amp; West</p><table class="Assignment"><tr><td>Tx</td><td></td><td></td><td>700</td></tr></table>"#;
        let wanted = [
            ["Vox", "Band", "500.500", "Pack"],
            ["600.000", "Band", "600.000", ""],
            ["Tx", "South & West", "700.000", "Tx"],
        ]
        .map(|found| found.map(String::from));
        assert_eq!(summary(text), wanted);
    }

    #[test]
    fn other_tables_and_unusable_frequencies_give_nothing() {
        let text = r#"<table><tr><td>a</td><td>b</td><td>c</td><td>500</td></tr></table>
            <table class="Assignment"><tr><td>a</td><td>b</td><td>c</td><td><b>n/a</b></td></tr><tr><td>500</td></tr></table>"#;
        assert!(summary(text).is_empty());
    }
}
