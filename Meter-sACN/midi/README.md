# MIDI 2.0 profile: Meter-sACN

Draft, under the development manufacturer identifier 7D. Written by `tools/midi2_profiles.py`; do not edit by hand.

## Profile messages (universal System Exclusive sub-ID 2)

| Sub-ID | Message |
|---|---|
| `20` | Profile Inquiry |
| `21` | Reply to Profile Inquiry |
| `22` | Set Profile On |
| `23` | Set Profile Off |
| `24` | Profile Enabled Report |
| `25` | Profile Disabled Report |

## meter-sacn (bucket CONTROL, 19)

Profile `7D 00 00 13 01`. Resources: ResourceList, DeviceInfo, State.

| Parameter | Kind |
|---|---|
| `meter-sacn/address` | number |
| `meter-sacn/colours` | enum |
| `meter-sacn/dest` | text |
| `meter-sacn/enabled` | bool |
| `meter-sacn/interface` | text |
| `meter-sacn/law` | enum |
| `meter-sacn/level` | number |
| `meter-sacn/mode` | enum |
| `meter-sacn/priority` | number |
| `meter-sacn/scale` | enum |
| `meter-sacn/universe` | number |
| `meter-sacn/unlit` | number |
