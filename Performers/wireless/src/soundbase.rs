// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
//! The CSV (Comma-Separated Values) export of a SoundBase frequency report. The columns are found by their names,
//! so a file with the columns in another order, or with more columns, reads the same.

use csv::{ReaderBuilder, StringRecord};

use crate::{frequency_in, row, Row};

/// The names that the frequency column can have.
const FREQUENCY_NAMES: [&str; 5] = ["frequency", "frequency (mhz)", "freq", "freq (mhz)", "mhz"];

pub(crate) fn parse(text: &str) -> Result<Vec<Row>, String> {
    let mut reader = ReaderBuilder::new().has_headers(true).flexible(true).from_reader(text.as_bytes());
    let header = reader.headers().map_err(|failure| format!("The column names cannot be read: {failure}"))?;
    let names: Vec<String> = header.iter().map(|name| name.trim().to_ascii_lowercase()).collect();
    let column = |wanted: &[&str]| names.iter().position(|name| wanted.contains(&name.as_str()));
    let frequency_column = column(&FREQUENCY_NAMES).ok_or_else(|| format!("There is no Frequency column in {names:?}."))?;
    let [group, model, name, preset] = ["group", "model", "name", "preset"].map(|wanted| column(&[wanted]));

    let channel = |record: StringRecord| {
        let cell = |place: Option<usize>| place.and_then(|place| record.get(place)).unwrap_or("").trim();
        let frequency = record.get(frequency_column).and_then(frequency_in)?;
        let known = [Some(frequency_column), group, model, name, preset];
        let others = names.iter().enumerate().filter(|(place, _)| !known.contains(&Some(*place)));
        let extra = others.map(|(place, title)| (title.as_str(), record.get(place).unwrap_or("")));
        Some(row(&[cell(name)], &[cell(group)], frequency, &[cell(model), cell(preset)]).with_extra(extra))
    };
    Ok(reader.records().filter_map(Result::ok).filter_map(channel).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn columns_are_found_by_name_in_any_order() {
        let found = parse("Freq (MHz),Name,Extra,Group,Preset,Model\n566.600,Vox,x,Band,2,Pack\n").unwrap();
        let expected = Row { name: "Vox".into(), group: "Band".into(), frequency: "566.600".into(), equipment: "Pack 2".into(), extra: vec![("EXTRA".into(), "x".into())] };
        assert_eq!(found, [expected]);
    }

    #[test]
    fn lines_without_a_usable_frequency_are_left_out() {
        let found = parse("Name,Frequency\nA,0.925\nB,5800\nC,none\n,\nD,500\n").unwrap();
        assert_eq!(found.iter().map(|channel| channel.name.as_str()).collect::<Vec<_>>(), ["D"]);
    }

    #[test]
    fn a_file_without_a_frequency_column_is_refused() {
        assert!(parse("Group,Model\nA,B\n").is_err());
    }
}
