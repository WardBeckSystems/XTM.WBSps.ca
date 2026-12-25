/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The text of the live checks of the CBC (Canadian Broadcasting Corporation) rack: what each check is, its SETUP (the part of the deployment guide) and
 * the words that find its lines in the Tap's log.
 *
 * Why: the owner folded the Tap's /CBC page into the Tap page (2026-12-11, XTM.WBSps.ca#48). The text is moved here
 * from Ward-Beck-Audio-Tap apps/cbc/web/cbc.html as it was (user, 2026-12-11: "all this should be a part of the
 * module in the rack"). Why a separate file: it is data, not code. Used by: src/tap/cbc-checks.ts, src/tap/cbc-sheet.ts.
 */

/** The live checks, in their order in the rack. */
export const CHECK_NAMES = ['tap', 'sap', 'ptp', 'sip', 'mxl'] as const;
/** One live check. */
export type CheckName = typeof CHECK_NAMES[number];

/** One check: its model number (every number of the MXL (Media eXchange Layer) test set starts with X), its legend, what it shows in the tooltip of the model slot, and the API (Application Programming Interface) it reads. */
export interface Check { name: CheckName; model: string; label: string; where: string; api: string }

/** The checks (user, 2026-12-11: "each of these needs to be a module in the rack"). Why: one face each. */
export const CHECKS: Check[] = [
  { name: 'tap', model: 'X702', label: 'TAP API', where: ':8467', api: '/api/status' },
  { name: 'sap', model: 'X703', label: 'SAP', where: 'multicast', api: '/api/aoip/multicast' },
  { name: 'ptp', model: 'X704', label: 'PTP', where: 'passive', api: '/api/aoip/multicast' },
  { name: 'sip', model: 'X705', label: 'SIP', where: 'multicast', api: '/api/aoip/multicast' },
  { name: 'mxl', model: 'X701', label: 'MXL', where: 'shared memory', api: '/api/mxl' },
];

/**
 * LOG on each check: the lines of the Tap's log that are about it (null: the whole log). Why: user, 2026-12-11:
 * "special commands to restart and start and log".
 */
export const LOG_WORDS: Record<CheckName, RegExp | null> = { tap: null, sap: /\bSAP\b|Discovery|announce/i, ptp: /PTP|apk|setcap|319|320/i, sip: /\bSIP\b/i, mxl: /MXL|SPITTER|shm|flow/i };

/** One SETUP: its title, why, and the commands ([what it does, the command]). */
export interface Setup { title: string; why: string; commands: [string, string][] }

/**
 * SETUP on each check: its part of the deployment guide. Each part gives a few lines of why, then the commands
 * (click: copy) and the settings that matter.
 */
export const SETUP: Record<CheckName, Setup> = {
  tap: {
    title: "TAP API · RUN THE TAP",
    why: "One TAP per machine owns port 8467. Native: a systemd user service. Docker: the container shares the host network, your PipeWire / Pulse sockets, /dev/shm/mxl and /dev/snd, and runs as your desktop user, not root. Needs a desktop session with PipeWire (pipewire-pulse) or PulseAudio.",
    commands: [
      ["Native install (systemd user service)", "linux/install.sh"],
      ["Docker Compose: build and start", "git clone --recursive https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap.git\ncd Ward-Beck-Audio-Tap\nmkdir -p /dev/shm/mxl\nexport UID GID=$(id -g)\ndocker compose -f linux/docker-compose.yml up -d --build"],
      ["Docker run (the same, by hand)", "docker build -f linux/Dockerfile -t ward-beck-audio-tap:latest .\nU=$(id -u); G=$(id -g)\ndocker run -d --name wbs-tap --restart unless-stopped \\\n  --network host --user $U:$G --group-add audio \\\n  -e XDG_RUNTIME_DIR=/run/user/$U \\\n  -e PULSE_SERVER=unix:/run/user/$U/pulse/native \\\n  -e PIPEWIRE_RUNTIME_DIR=/run/user/$U \\\n  -e MQTT_HOST=127.0.0.1 -e MQTT_PORT=1883 -e AOIP_PTP_MODE=mqtt \\\n  -v /run/user/$U/pulse:/run/user/$U/pulse \\\n  -v /run/user/$U/pipewire-0:/run/user/$U/pipewire-0 \\\n  -v /dev/shm/mxl:/dev/shm/mxl \\\n  --device /dev/snd \\\n  ward-beck-audio-tap:latest"],
      ["Port 8467 already in use: stop the native TAP before Docker", "systemctl --user disable --now ward-beck-audio-tap"],
      ["Is the audio server there? (Connection refused = wrong UID or socket: export UID GID first, be logged in to the desktop)", "pactl info"],
      ["Check it answers", "curl -s 127.0.0.1:8467/api/status | head -c 400"],
      ["Docker: state and log", "docker compose -f linux/docker-compose.yml ps\ndocker compose -f linux/docker-compose.yml logs -f tap"],
      ["Update / stop", "git pull && docker compose -f linux/docker-compose.yml up -d --build\ndocker compose -f linux/docker-compose.yml down"],
    ],
  },
  sap: {
    title: "SAP · STREAMS ANNOUNCED ON THE NETWORK",
    why: "Receive-only joins on unprivileged ports: 239.255.255.255:9875 and 224.2.127.254:9875 (AES67 / RAVENNA / Dante-AES67 sessions: name, address, channels, encoding, PTP leader and domain). Dante / RAVENNA / NMOS names come from the host's Avahi over D-Bus (in Docker this is off unless you ask for it: the commands below). 0 sessions: not on the audio VLAN, or IGMP snooping with no querier.",
    commands: [
      ["One interface only (many Docker / veth interfaces: Linux allows 20 joins per socket)", "AOIP_IFACE=<the audio NIC's IP>"],
      ["What the TAP hears", "curl -s 127.0.0.1:8467/api/aoip/multicast | python3 -m json.tool | head -60"],
      ["Avahi running?", "systemctl status avahi-daemon"],
      ["Docker: let the container ask Avahi, and nothing else on the system D-Bus (from the Tap's checkout)", "sudo install -m 644 linux/apparmor/wbs-tap-avahi /etc/apparmor.d/wbs-tap-avahi\nsudo apparmor_parser --replace /etc/apparmor.d/wbs-tap-avahi\ndocker compose -f linux/docker-compose.yml -f linux/docker-compose.avahi.yml up -d"],
      ["Dante devices / RAVENNA streams", "avahi-browse -rtp _netaudio-arc._udp\navahi-browse -rtp _rtsp._tcp"],
    ],
  },
  ptp: {
    title: "PTP · THE PASSIVE WAY",
    why: "By default the TAP does not touch the PTP network: no ports 319 / 320, no join, no packets. It reads the clocks the APK PTP containers already decode, from the retained MQTT topic APK.audio/System/Gui/Discovered/ptp, and reports Dante (PTPv1), AES67 / RAVENNA (PTPv2) and gPTP leaders, flagging contested domains. \"Broker down\": no MQTT broker at MQTT_HOST:MQTT_PORT, or the APK PTP containers are not running. AOIP_PTP_MODE=sockets listens on the wire instead: privileged ports, see FIX.",
    commands: [
      ["Passive (the default)", "AOIP_PTP_MODE=mqtt MQTT_HOST=127.0.0.1 MQTT_PORT=1883 AOIP_PTP_TOPIC=APK.audio/System/Gui/Discovered/ptp"],
      ["Is the source there?", "mosquitto_sub -h 127.0.0.1 -t 'APK.audio/System/Gui/Discovered/ptp' -C 1 | python3 -m json.tool | head -40"],
    ],
  },
  sip: {
    title: "SIP · MULTICAST SIP",
    why: "Receive-only on 224.0.1.75:5060: REGISTER / OPTIONS / answers, counted by method and sender. Needs only host networking.",
    commands: [
      ["One interface only", "AOIP_IFACE=<the audio NIC's IP>"],
      ["What the TAP hears", "curl -s 127.0.0.1:8467/api/aoip/multicast | python3 -m json.tool | grep -A12 '\"sip\"'"],
    ],
  },
  mxl: {
    title: "MXL · SHARED MEMORY AND THE CBC TEST SET",
    why: "EBU DMF / MXL domains live in /dev/shm/mxl, shared with the CBC containers. /dev/shm is cleared at every reboot: make the folder again before the TAP starts. The CBC test set (the red modules) publishes into /dev/shm/mxl/domain_1; the TAP's Ward-Beck Test Signals are cross-published there. Its images come from ghcr.io/cbcrc and are linux/amd64 only. POWER on the TEST GENERATOR runs the same scripts.",
    commands: [
      ["The MXL folder (after every reboot)", "mkdir -p /dev/shm/mxl"],
      ["CBC test set: start / stop", "./start-mxl-demo.sh\n./stop-mxl-demo.sh"],
      ["What the TAP sees", "curl -s 127.0.0.1:8467/api/mxl | python3 -m json.tool | head -40"],
    ],
  },
};
