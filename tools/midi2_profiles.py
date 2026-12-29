#!/usr/bin/env python3
"""Writes a MIDI (Musical Instrument Digital Interface) 2.0 profile folder (midi/) into each module repository.

Function: for each module folder of this repository that has a module.json, write midi/profile.json and midi/README.md: the
module's MIDI 2.0 identity (bucket, profile identifier) and the parameters its Tap plugin publishes.

Reads:  */module.json; GET /api/params of a running Tap.
Writes: */midi/profile.json and README.md (rewritten on each run).
Note:   run it against a Tap of the current source; a parameter the Tap does not publish is left out of the profile.
Status: draft profiles under the manufacturer identifier in MIDI.WBSps.ca rust/src/midi2_node.rs (7D, the development
one, until the registered one is supplied).
Rerun:  safe.
Needs:  Python 3, a running Tap.

Usage:  python3 tools/midi2_profiles.py [--dry-run] [--tap http://127.0.0.1:8467]

Tutorial: start the Tap, run with --dry-run to see which folders would be written, then without it. Commit each
repository's midi/ folder yourself.

Related: the MIDI.WBSps.ca module (the MIDI layer of the Tap).
"""
import argparse
import collections
import json
import pathlib
import re
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
NO_RANGE = 1_000_000_000
def manufacturer_identifier():
    """Gives the three bytes of the manufacturer identifier, from the one constant that the Tap's MIDI layer holds."""
    source = (ROOT / "SUB MODULE - MIDI.WBSps.ca" / "rust" / "src" / "midi2_node.rs").read_text()
    found = re.search(r"MANUFACTURER_IDENTIFIER: \[u8; 3\] = \[([^\]]+)\]", source)
    if not found:
        raise SystemExit("midi2_profiles.py: no MANUFACTURER_IDENTIFIER in MIDI.WBSps.ca rust/src/midi2_node.rs")
    return [f"{int(value, 16):02X}" for value in found.group(1).split(",")]


# The buckets and their order are those of the Tap's MIDI 2.0 layer (MIDI.WBSps.ca rust/src/midi2_node.rs bucket_number):
# a bucket's place is its identifier on the wire, so this list does not follow the footer's keys (which split
# PROCESSING into FILTERS and DYNAMICS).
BUCKETS = ["INPUTS", "OUTPUTS", "CONSOLE", "SUMMING", "PLACEMENT", "PROCESSING", "MIXERS", "EFFECTS", "MONITORING",
           "INTERCOM", "TURRETS", "PANELS", "TIMING", "CAPTURE", "PLAYOUT", "MOIP", "MXL", "NMOS", "CONTROL", "TONES",
           "ANALYZERS", "LOGIC", "SCTE"]
PLUGIN_BUCKETS = {
    "faders": "CONSOLE", "pods": "CONSOLE", "dist": "OUTPUTS", "stage": "PLACEMENT", "conditioning": "PROCESSING",
    "premix": "MIXERS", "a566": "MIXERS", "matrix": "MIXERS", "cld": "EFFECTS", "headphones": "MONITORING",
    "cinema": "MONITORING", "coms": "INTERCOM", "ltc": "TIMING", "timer": "TIMING", "sprockets": "CAPTURE",
    "paging": "PLAYOUT", "carts": "PLAYOUT", "loops": "PLAYOUT", "anc": "MOIP", "ndi": "MOIP", "webrtc": "MOIP",
    "tsig": "TONES", "signal-presence": "ANALYZERS", "vmeasure": "ANALYZERS", "touchpanel": "LOGIC",
    **{name: "MXL" for name in ["vmix", "vrouter", "mv", "ccu", "ptz", "gfx", "lighting", "c303", "captions"]},
}


def read_parameters(tap):
    """Every parameter of the Tap, read in pages."""
    parameters, start = [], 0
    while start is not None:
        with urllib.request.urlopen(f"{tap}/api/params?limit=500&from={start}", timeout=30) as reply:
            page = json.load(reply)
        parameters += page["params"]
        start = page.get("more")
    return parameters


def generalize(path):
    """The path with whole numbers as N, and without the copy number of a rack module (m462b-11 reads m462b)."""
    path = re.sub(r"(?<=/)\d+(?=/|$)", "N", path)
    return re.sub(r"^(racks/[a-z0-9]+)-\d+(?=/)", r"\1", path)


def described(parameter):
    """What the profile keeps of a parameter. The Tap says plus or minus one thousand million where no range is declared."""
    kept = {key: parameter[key] for key in ("kind", "min", "max", "step", "unit", "options") if key in parameter}
    if kept.get("min") == -NO_RANGE and kept.get("max") == NO_RANGE:
        del kept["min"], kept["max"]
    return kept


def patterns(parameters):
    """One line for each kind of parameter, so the profile does not depend on how many copies the Tap runs."""
    found = collections.OrderedDict()
    for parameter in sorted(parameters, key=lambda entry: entry["path"]):
        path = generalize(parameter["path"])
        found.setdefault(path, {"path": path, **described(parameter)})
    return list(found.values())


def own_inserts(card, parameters):
    """The parameters of the inserts that this repository's cards name (engine.device, a regular expression)."""
    wanted = [module["engine"]["device"] for module in card.get("modules", [])
              if (module.get("engine") or {}).get("plugin") == "racks" and module["engine"].get("device")]
    models = {"/".join(entry["path"].split("/")[:2]): entry["label"].split(" · ")[0]
              for entry in parameters if entry["path"].endswith("/on")}
    return [entry for entry in parameters
            if any(re.fullmatch(device, models.get("/".join(entry["path"].split("/")[:2]), "")) for device in wanted)]


def profile(card, parameters):
    """The profile of one repository."""
    modules = card.get("modules", [])
    plugins = sorted({module["engine"]["plugin"] for module in modules if module.get("engine")})
    devices = []
    for plugin in plugins:
        bucket = PLUGIN_BUCKETS.get(plugin, "MXL" if plugin.startswith("x-") else "CONTROL")
        number = BUCKETS.index(bucket) + 1
        of_plugin = [entry for entry in parameters if entry["module"] == plugin]
        devices.append({"plugin": plugin, "bucket": bucket, "bucket_identifier": number,
                        "profile_identifier": [*manufacturer_identifier(), f"{number:02X}", "01"],
                        "resources": ["ResourceList", "DeviceInfo", "State"],
                        "parameters": patterns(own_inserts(card, of_plugin) if plugin == "racks" else of_plugin)})
    return {"midi_ci_version": 2, "status": "draft",
            "profile_messages": {"20": "Profile Inquiry", "21": "Reply to Profile Inquiry", "22": "Set Profile On",
                                 "23": "Set Profile Off", "24": "Profile Enabled Report", "25": "Profile Disabled Report"}, "models": sorted({module["model"] for module in modules}),
            "names": [module["name"] for module in modules], "devices": devices}


def readme(folder, made):
    """The page beside the profile."""
    identifier = manufacturer_identifier()
    spoken = " ".join(identifier) if identifier[0] == "00" else identifier[0]
    kind = "development " if spoken == "7D" else ""
    lines = [f"# MIDI 2.0 profile: {folder}", "", f"Draft, under the {kind}manufacturer identifier {spoken}. "
             "Written by `tools/midi2_profiles.py`; do not edit by hand.", ""]
    lines += ["## Profile messages (universal System Exclusive sub-ID 2)", "", "| Sub-ID | Message |", "|---|---|"]
    lines += [f"| `{number}` | {name} |" for number, name in made["profile_messages"].items()] + [""]
    if not made["devices"]:
        lines.append("This module has no Tap plugin, so it is no MIDI 2.0 device yet.")
    for device in made["devices"]:
        lines += [f"## {device['plugin']} (bucket {device['bucket']}, {device['bucket_identifier']})", "",
                  f"Profile `{' '.join(device['profile_identifier'])}`. Resources: {', '.join(device['resources'])}.", "",
                  "| Parameter | Kind |", "|---|---|"]
        lines += [f"| `{entry['path']}` | {entry['kind']} |" for entry in device["parameters"]] or ["| none published | |"]
        if device["plugin"] == "racks" and device["parameters"]:
            lines += ["", "A further copy of a rack module is `racks/<module>-<number>/...`, with the same parameters."]
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def main():
    options = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    options.add_argument("--dry-run", action="store_true", help="say what would be written, write nothing")
    options.add_argument("--tap", default="http://127.0.0.1:8467", help="the running Tap")
    arguments = options.parse_args()
    parameters = read_parameters(arguments.tap)
    cards = sorted(ROOT.glob("*/module.json"))
    for card_path in cards:
        folder = card_path.parent
        made = profile(json.loads(card_path.read_text()), parameters)
        if not arguments.dry_run:
            (folder / "midi").mkdir(exist_ok=True)
            (folder / "midi" / "profile.json").write_text(json.dumps(made, indent=2) + "\n")
            (folder / "midi" / "README.md").write_text(readme(folder.name, made))
        print(f"{folder.name}: {sum(len(device['parameters']) for device in made['devices'])} parameters")
    print(f"{len(cards)} repositories{' (dry run)' if arguments.dry_run else ''}")


if __name__ == "__main__":
    main()
