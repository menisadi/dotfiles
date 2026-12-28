// Hammerspoon 2 config, ported piece by piece from ~/.hammerspoon/init.lua.
// Each feature moves here and is deleted there in the same commit.
// Migration plan: MIGRATION.md in this folder.

// Match 1.x: bind to physical keys, not to whatever the current layout types
hs.hotkey.followsKeyboardLayout = false;

// Every hotkey is registered through bind() so the cheat sheet stays in sync
const bindings = [];
const modOrder = { ctrl: 1, alt: 2, shift: 3, cmd: 4 };
const modSymbol = { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘" };

function label(mods, key) {
  const sorted = [...mods].sort((a, b) => modOrder[a] - modOrder[b]);
  return sorted.map((m) => modSymbol[m]).join("") + key.toUpperCase();
}

function bind(mods, key, desc, fn) {
  if (!hs.hotkey.bind(mods, key, fn, null)) {
    console.warn(`bind failed: ${label(mods, key)} (${desc})`);
  }
  bindings.push({ text: desc, subText: label(mods, key) });
}

// hs.alert replacement; 2s matches the 1.x default
function alert(text) {
  hs.ui.alert(text).duration(2).show();
}

const hyper = ["ctrl", "alt", "cmd"];

const excludedBundleIDs = new Set(["com.martinfekete.tuneful"]);
function isExcluded(w) {
  return excludedBundleIDs.has(w.application?.bundleID);
}

bind(hyper, "W", "Show Hello World alert", () => alert("Hello World!"));

// Move mouse to screen center / upper-left
bind(hyper, "C", "Move mouse to screen center", () => {
  const f = hs.screen.main().fullFrame;
  hs.mouse.setAbsolutePosition(f.x + f.w / 2, f.y + f.h / 2);
});

bind(hyper, "U", "Move mouse to screen upper-left", () => {
  const f = hs.screen.main().fullFrame;
  hs.mouse.setAbsolutePosition(f.x, f.y);
});

// Center all visible windows
bind(hyper, "G", "Center all visible windows", () => {
  for (const w of hs.window.visibleWindows()) {
    if (isExcluded(w) || !w.frame || !w.screen) continue;
    const f = w.frame;
    const s = w.screen.frame;
    w.frame = new HSRect(s.x + (s.w - f.w) / 2, s.y + (s.h - f.h) / 2, f.w, f.h);
  }
  alert("Windows centered");
});

// App jumpers
const launchers = [
  { key: "1", name: "Safari", id: "com.apple.Safari" },
  { key: "2", name: "Kitty", id: "net.kovidgoyal.kitty" },
  { key: "3", name: "Slack", id: "com.tinyspeck.slackmacgap" },
  { key: "4", name: "Claude", id: "com.anthropic.claudefordesktop" },
  { key: "5", name: "Mail", id: "com.apple.mail" },
  { key: "6", name: "Spotify", id: "com.spotify.client" },
  { key: "7", name: "Todoist", id: "com.todoist.mac.Todoist" },
  { key: "8", name: "WhatsApp", id: "net.whatsapp.WhatsApp" },
  { key: "9", name: "Ghostty", id: "com.mitchellh.ghostty" },
  { key: "0", name: "Firefox", id: "org.mozilla.firefox" },
  // Temporary: trying out the new Rex terminal
  { key: "=", name: "Rex", id: "com.superlogical.rex" },
  { key: "`", name: "Claude Duet", id: "com.anthropic.aibo.macOS" },
];
for (const l of launchers) {
  bind(["ctrl", "shift"], l.key, `Launch ${l.name}`, () => hs.application.launchOrFocus(l.id));
}

bind(["ctrl", "shift"], "-", "Wrong key", () => alert("Oh dear, that's the wrong key!"));

// Helpers for sizing
function centerAlmostFull(w = hs.window.focusedWindow(), m = 48) {
  if (!w || isExcluded(w) || !w.screen) return;
  const f = w.screen.frame;
  w.frame = new HSRect(f.x + m, f.y + m, f.w - 2 * m, f.h - 2 * m);
}
function maximize(w = hs.window.focusedWindow()) {
  if (!w || isExcluded(w)) return;
  hs.window.maximize(w);
}

// Apply a sizing profile to all visible windows: center w/ gaps or maximize
function maximizeAll() {
  alert("Applying - Maximize");
  for (const w of hs.window.visibleWindows()) maximize(w);
}
function centerAlmostFullAll() {
  alert("Applying - Almost Full");
  for (const w of hs.window.visibleWindows()) centerAlmostFull(w, 48);
}

// Toggle system light/dark mode
bind(hyper, "D", "Toggle light/dark mode", () => {
  hs.osascript.applescript(`
    tell application "System Events"
      tell appearance preferences
        set dark mode to not dark mode
      end tell
    end tell
  `);
});

// Only the built-in display supports this; external screens just return false
bind(hyper, "L", "Set brightness to max", () => {
  for (const s of hs.screen.all()) s.setBrightness(1.0);
});

bind(hyper, "B", "Center focused window almost full", () => centerAlmostFull());
bind(hyper, "N", "Center all visible windows almost full", centerAlmostFullAll);
bind(hyper, "M", "Maximize all visible windows", maximizeAll);

// Little utility to get app IDs
bind(hyper, "I", "Show frontmost app bundle ID", () => {
  const id = hs.application.frontmost()?.bundleID;
  if (!id) return;
  alert(id); // pops a toast on screen
  hs.pasteboard.writeString(id); // also copies it to the clipboard
});

// OCR a screen region with macOCR (result goes to the clipboard)
bind(hyper, "R", "OCR screen region to clipboard", async () => {
  const { exitCode, stdout } = await hs.task.runAsync("/opt/homebrew/bin/ocr", []);
  if (exitCode === 0 && stdout !== "") alert("OCR → clipboard");
});

// Media controls: send system media keys so they reach whatever owns Now Playing
// (Spotify desktop, spotify_player with enable_media_control, etc.)
const mediaKey = (key) => () => hs.eventtap.systemKeyStroke(key);
bind(hyper, "P", "Media play/pause", mediaKey("PLAY"));
bind(hyper, "]", "Media next track", mediaKey("NEXT"));
bind(hyper, "[", "Media previous track", mediaKey("PREVIOUS"));

// Keep the Mac awake for a chosen duration, driven by Amphetamine
async function amphetamine(command) {
  const r = await hs.osascript.applescript(`tell application "Amphetamine" to ${command}`);
  if (!r.success) {
    alert("Amphetamine: command failed");
    console.error(`Amphetamine error: ${r.raw}`);
  }
  return r;
}

const keepAwakeChoices = [
  { text: "15 minutes", subText: "Keep awake for 15 minutes", duration: 15, interval: "minutes" },
  { text: "30 minutes", subText: "Keep awake for 30 minutes", duration: 30, interval: "minutes" },
  { text: "1 hour", subText: "Keep awake for 1 hour", duration: 1, interval: "hours" },
  { text: "3 hours", subText: "Keep awake for 3 hours", duration: 3, interval: "hours" },
  // Amphetamine treats duration 0 / interval 0 as an infinite session
  { text: "Indefinitely", subText: "Keep awake until turned off", duration: 0, interval: "0" },
  { text: "Off", subText: "End the current session", off: true },
];

// Ctrl-J / Ctrl-K move the selection while a chooser is visible
function vimNav(chooser, count) {
  const step = (delta) => () => {
    const n = count();
    chooser.selectedRow = (chooser.selectedRow + delta + n) % n;
  };
  const keys = [
    hs.hotkey.create(["ctrl"], "j", step(1), null, step(1)),
    hs.hotkey.create(["ctrl"], "k", step(-1), null, step(-1)),
  ];
  chooser.onShow = () => keys.forEach((k) => k.enable());
  chooser.onHide = () => keys.forEach((k) => k.disable());
}

const keepAwakeChooser = hs.chooser.create();
keepAwakeChooser.setChoices(keepAwakeChoices);
keepAwakeChooser.visibleRows = keepAwakeChoices.length;
keepAwakeChooser.placeholder = "Keep awake for…";
keepAwakeChooser.onSelect = async (choice) => {
  if (!choice) return;
  if (choice.off) {
    if ((await amphetamine("end session")).success) alert("Awake: off");
    return;
  }
  const options = `{duration:${choice.duration}, interval:${choice.interval}, displaySleepAllowed:false}`;
  if ((await amphetamine(`start new session with options ${options}`)).success) {
    alert(`Awake: ${choice.text}`);
  }
};
vimNav(keepAwakeChooser, () => keepAwakeChoices.length);

bind(hyper, "A", "Keep the Mac awake", () => keepAwakeChooser.show());

// Show how much of the current keep-awake session is left
async function amphetamineGet(property) {
  const r = await hs.osascript.applescript(`tell application "Amphetamine" to get ${property}`);
  return r.success ? r.result : null;
}

bind(hyper, "T", "Show keep-awake time left", async () => {
  if (!(await amphetamineGet("session is active"))) {
    alert("Awake: off");
    return;
  }
  const secs = (await amphetamineGet("session time remaining")) ?? 0;
  if (secs <= 0) {
    alert("Awake: indefinitely");
    return;
  }
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  alert(`Awake: ${h > 0 ? `${h}h ${m}m` : `${Math.max(m, 1)}m`} left`);
});

// Now Playing HUD (canvas popup with album art), fed by Last.fm scrobbles.
// spotify_player's `get key playback` was tested and returned stale state.

// Hammerspoon isn't started from a shell, so read the exported values directly
function zshKey(name) {
  const src = hs.fs.read("~/.zsh_keys") ?? "";
  const m = src.match(new RegExp(`^export ${name}=["']?([^"'\\n]*)["']?\\s*$`, "m"));
  return m ? m[1] : null;
}

let nowPlayingCanvas = null;
let nowPlayingTimer = null;

function hideNowPlayingHUD() {
  nowPlayingTimer?.stop();
  nowPlayingTimer = null;
  nowPlayingCanvas?.destroy();
  nowPlayingCanvas = null;
}

function buildNowPlayingHUD(info, artwork) {
  hideNowPlayingHUD();

  const track = info.track || "Unknown Track";
  const artist = info.artist || "Unknown Artist";
  const album = info.album || "";

  const w = 475, h = 125, pad = 15, art = 95;
  const s = hs.screen.main().frame;
  const c = hs.canvas.create({ x: s.x + (s.w - w) / 2, y: s.y + 80, w, h });
  c.level("floating");
  c.behavior("canJoinAllSpaces");

  const elements = [
    {
      type: "rectangle",
      action: "fill",
      fillColor: { red: 0.08, green: 0.08, blue: 0.08, alpha: 0.92 },
      roundedRectRadii: 18,
      frame: { x: 0, y: 0, w, h },
    },
  ];

  if (artwork) {
    const artFrame = { x: pad, y: pad, w: art, h: art };
    elements.push(
      { type: "rectangle", action: "clip", roundedRectRadii: 8, frame: artFrame },
      { type: "image", image: artwork, imageScaling: "scaleProportionally", frame: artFrame },
      { type: "resetClip" },
    );
  }

  const textX = pad + (artwork ? art + pad : 0);
  const textW = w - textX - pad;
  elements.push(
    { type: "text", text: track, textWeight: "bold", textSize: 20, textColor: { white: 1 },
      frame: { x: textX, y: pad, w: textW, h: 28 } },
    { type: "text", text: artist, textSize: 16, textColor: { white: 0.85 },
      frame: { x: textX, y: pad + 30, w: textW, h: 25 } },
  );
  if (album) {
    elements.push({ type: "text", text: album, textSize: 15, textColor: { white: 0.6 },
      frame: { x: textX, y: pad + 58, w: textW, h: 25 } });
  }
  c.appendElements(elements);

  nowPlayingCanvas = c;
  c.show(0.15);
  nowPlayingTimer = hs.timer.doAfter(4, () => {
    if (nowPlayingCanvas === c) {
      nowPlayingTimer = null;
      nowPlayingCanvas = null;
      c.destroy(0.4);
    }
  });
}

async function showNowPlayingHUD() {
  const apiKey = zshKey("LASTFM_API_KEY");
  const user = zshKey("LASTFM_USERNAME");
  if (!apiKey || !user) {
    alert("Last.fm credentials missing in ~/.zsh_keys");
    return;
  }
  const res = await hs.http.get(
    "https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&format=json&limit=1" +
      `&user=${encodeURIComponent(user)}&api_key=${encodeURIComponent(apiKey)}`,
  );
  let t = null;
  if (res.status === 200) {
    try {
      const tracks = JSON.parse(res.body).recenttracks?.track;
      t = Array.isArray(tracks) ? tracks[0] : tracks; // a single track isn't wrapped in an array
    } catch {
      console.error(`Last.fm: bad response: ${res.body.slice(0, 200)}`);
    }
  } else {
    console.error(`Last.fm: HTTP ${res.status}`);
  }
  if (t?.["@attr"]?.nowplaying !== "true") {
    alert("Nothing playing");
    return;
  }
  const artURL = t.image?.at(-1)?.["#text"]; // last entry is the largest size
  const artwork = artURL ? await HSImage.fromURL(artURL).catch(() => null) : null;
  buildNowPlayingHUD(
    { track: t.name, artist: t.artist?.["#text"], album: t.album?.["#text"] },
    artwork,
  );
}

bind(hyper, "O", "Show current track (Last.fm)", showNowPlayingHUD);

// Searchable cheat sheet of every hotkey registered through bind()
const cheatSheetChooser = hs.chooser.create();
cheatSheetChooser.onSelect = (choice) => {
  if (!choice) return;
  alert(`${choice.text} (${choice.subText})`);
};
vimNav(cheatSheetChooser, () => bindings.length);
bind(hyper, "K", "Show cheat sheet", () => {
  cheatSheetChooser.setChoices(bindings);
  cheatSheetChooser.show();
});

hs.ipc.start();
