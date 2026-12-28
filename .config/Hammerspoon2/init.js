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

hs.ipc.start();
