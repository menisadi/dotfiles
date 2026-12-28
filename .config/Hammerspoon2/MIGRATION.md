# Hammerspoon 1.x → 2.0 migration

Hammerspoon 1.x (Lua, `~/.hammerspoon/init.lua`) is deprecated as of 2.0.0
(2025-12-25) and its repos will be archived. 2.0 is a separate app
("Hammerspoon 2") configured in JavaScript, so both run side by side and the
config moves over one feature at a time.

Docs: <https://www.hammerspoon.org/2/latest/js/migration-guide.html>
(module reference: `https://www.hammerspoon.org/2/latest/js/<module>.html`,
or `hs.docs.show()` locally).

## Rules

- Config lives in `~/.config/Hammerspoon2/init.js`, tracked here and stowed.
  Only `init.js` (and this file) are tracked; `package.json` / `bundle.js`
  from onboarding stay untracked.
- When a feature moves to `init.js`, delete it from `init.lua` in the same
  commit, so the two apps never bind the same hotkey.
- Register every hotkey through `bind()` so the cheat sheet stays complete.
- Hammerspoon 2 needs its own Accessibility permission (System Settings →
  Privacy & Security → Accessibility), or posted events like media keys are
  silently dropped. Restart the app after granting it.

## Order

1. [x] Scaffold: `bind` / `alert` helpers, `followsKeyboardLayout = false`,
   `hs.ipc.start()`.
2. [x] App launchers (⌃⇧1–0, `=`, `` ` ``), "wrong key" (⌃⇧-), mouse to
   center / upper-left, window centering / almost-full / maximize, dark mode,
   brightness, bundle ID, OCR, Hello World.
3. [x] Media keys, Amphetamine chooser + time left, `vimNav`.
4. [x] Cheat sheet (after every bind lives in 2.0).
5. [x] Now Playing HUD, now fed by Last.fm only (credentials read from
   `~/.zsh_keys`); spotify_player's `get key playback` returned stale state.
6. [ ] Port `hskey` (`.zsh_aliases`) and `~/bin/popup` to `hs2` (done), then
   remove 1.x (waiting a few days, see below).

## Fallback to 1.x (until it's removed)

1.x is quit, with "Launch Hammerspoon at login" off, but still installed.
`init.lua` is only a `require("hs.ipc")` stub, so the full 1.x config lives
in git: `0797fab` is the last commit before the migration started.

To roll back:

```sh
cd ~/dotfiles && git show 0797fab:.hammerspoon/init.lua > .hammerspoon/init.lua
```

Then quit Hammerspoon 2 and start 1.x. Never run both with full configs:
they bind the same hotkeys. `hskey` and `popup` now call `hs2`, so they need
Hammerspoon 2 running.

Once 2.0 has been fine for a few days: remove `.hammerspoon/` from dotfiles
(tracked `init.lua` + empty `Spoons/`), `rm ~/.hammerspoon` (a symlink into
dotfiles), and uninstall 1.x (`brew uninstall --zap --cask hammerspoon`).

## API mapping for this config

| 1.x | 2.0 | Notes |
|---|---|---|
| `hs.hotkey.bind(mods, key, fn)` | `hs.hotkey.bind(mods, key, onPress, onRelease)` | Modifiers `cmd` `ctrl` `alt`/`option` `shift`. `` ` `` `=` `-` `[` `]` all work as key names |
| `hs.hotkey.new` + `enable`/`disable` | `hs.hotkey.create(mods, key, onPress, onRelease, onRepeat)` | Created disabled; `.enable()` / `.disable()` |
| `hs.alert.show(text)` | `hs.ui.alert(text).duration(s).show()` | Wrapped as `alert()`. Default duration / text size undocumented |
| `hs.application.launchOrFocusByBundleID(id)` | `hs.application.launchOrFocus(bundleID)` | Returns a Promise |
| `hs.application.get(bundleID)` | `hs.application.matchingBundleID(bundleID)` | |
| `app.frontmostApplication():bundleID()` | `hs.application.frontmost().bundleID` | Property, not method |
| `hs.screen.mainScreen():frame()` / `:fullFrame()` | `hs.screen.main().frame` / `.fullFrame` | `main()` = screen with focused window |
| `hs.mouse.setAbsolutePosition({x, y})` | `hs.mouse.setAbsolutePosition(x, y)` | Two args |
| `hs.window.visibleWindows()` | `hs.window.visibleWindows()` | |
| `w:frame()` / `w:setFrame(f)` | `w.frame` / `w.frame = new HSRect(x, y, w, h)` | Animates 0.2s (`hs.window.animationDuration`) |
| `w:screen()`, `w:application():bundleID()` | `w.screen`, `w.application.bundleID` | |
| `w:maximize()` | `hs.window.maximize(w)` | Module function |
| `hs.brightness.set(100)` | `hs.screen.main().setBrightness(1.0)` | Range 0.0–1.0 |
| `hs.osascript.applescript(src)` | `hs.osascript.applescript(src)` | Promise → `{success, result, raw}`; `applescriptSync` exists |
| `hs.eventtap.event.newSystemKeyEvent(k, down):post()` | `hs.eventtap.systemKeyStroke(k)` | `PLAY`, `NEXT`, `PREVIOUS` all listed |
| `hs.pasteboard.setContents(s)` | `hs.pasteboard.writeString(s)` | |
| `hs.task.new(path, cb, args)` | `hs.task.create(path, args, onExit, env, onOutput)` | Args before callback; stdout via `onOutput(stream, data)`, or `hs.task.runAsync(path, args)` → `{exitCode, stdout, stderr}` |
| `hs.json.decode` | `JSON.parse` | |
| `hs.chooser.new(cb)` | `hs.chooser.create()` + `onSelect(item)` | `setChoices`, `visibleRows` (not `rows`), `placeholder`, `onShow`/`onHide`; `selectedRow` is 0-based and settable; extra choice fields pass through |
| `hs.canvas.new(rect)` | `hs.canvas.create(rect)` | `appendElements`, `destroy(fade)` not `delete`, `level("floating")`, `behavior("canJoinAllSpaces")`; `{white: 1}` colors OK; `clipToPath` undocumented: use `action: "clip"` |
| `hs.image.imageFromURL(url, cb)` | `HSImage.fromURL(url)` | Promise |
| `hs.spotify.*` | AppleScript via `hs.osascript` | Module removed |
| `hs.inspect` | `JSON.stringify` | |
| `require("hs.ipc")` | `hs.ipc.start()` | CLI is `hs2` (install: `hs.ipc.installBinary()`); no `-c`: pipe code with `echo '…' \| hs2 --no-prompt` |
| `hs.hotkey.systemAssigned` / `assignable` | same names | For `hskey` |

## Open questions

- `hs.ui.alert` default duration and text-size option (`HSUIAlert` page).
- Rounded album art without `clipToPath`.
