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
  hs.hotkey.bind(mods, key, fn, null);
  bindings.push({ text: desc, subText: label(mods, key) });
}

// hs.alert replacement; 2s matches the 1.x default
function alert(text) {
  hs.ui.alert(text).duration(2).show();
}

hs.ipc.start();
