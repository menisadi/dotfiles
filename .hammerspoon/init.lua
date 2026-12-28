local hk, app, screen = hs.hotkey, hs.application, hs.screen

-- Every hotkey is registered through bind() so the cheat sheet stays in sync
local bindings = {}
local modOrder = { ctrl = 1, alt = 2, shift = 3, cmd = 4 }
local modSymbol = { ctrl = "⌃", alt = "⌥", shift = "⇧", cmd = "⌘" }
local function label(mods, key)
	local sorted = { table.unpack(mods) }
	table.sort(sorted, function(a, b)
		return modOrder[a] < modOrder[b]
	end)
	local s = ""
	for _, m in ipairs(sorted) do
		s = s .. modSymbol[m]
	end
	return s .. key:upper()
end
local function bind(mods, key, desc, fn)
	hk.bind(mods, key, fn)
	table.insert(bindings, { text = desc, subText = label(mods, key) })
end

-- NOTE: Old bindings, kept (for now) for reference
-- hk.bind({ "ctrl", "shift" }, "return", function()
-- 	app.launchOrFocusByBundleID("net.kovidgoyal.kitty")
-- end)
-- hk.bind({ "ctrl", "shift" }, "w", function()
-- 	app.launchOrFocusByBundleID("com.apple.Safari")
-- end)
-- hk.bind({ "ctrl", "shift" }, "s", function()
-- 	app.launchOrFocusByBundleID("com.tinyspeck.slackmacgap")
-- end)
-- hk.bind({ "ctrl", "shift" }, "b", function()
-- 	app.launchOrFocusByBundleID("org.mozilla.firefox")
-- end)
-- hk.bind({ "ctrl", "shift" }, "p", function()
-- 	app.launchOrFocusByBundleID("com.spotify.client")
-- end)

-- Media controls: send system media keys so they reach whatever owns Now Playing
-- (Spotify desktop, spotify_player with enable_media_control, etc.)
local function mediaKey(key)
	return function()
		hs.eventtap.event.newSystemKeyEvent(key, true):post()
		hs.eventtap.event.newSystemKeyEvent(key, false):post()
	end
end
bind({ "ctrl", "alt", "cmd" }, "P", "Media play/pause", mediaKey("PLAY"))
bind({ "ctrl", "alt", "cmd" }, "]", "Media next track", mediaKey("NEXT"))
bind({ "ctrl", "alt", "cmd" }, "[", "Media previous track", mediaKey("PREVIOUS"))

-- Now Playing HUD (canvas popup with album art)
local nowPlayingCanvas = nil
local nowPlayingTimer = nil

local function hideNowPlayingHUD()
	if nowPlayingTimer then
		nowPlayingTimer:stop()
		nowPlayingTimer = nil
	end
	if nowPlayingCanvas then
		nowPlayingCanvas:delete()
		nowPlayingCanvas = nil
	end
end

local function buildNowPlayingHUD(info, artwork)
	hideNowPlayingHUD()

	local track = info.track or "Unknown Track"
	local artist = info.artist or "Unknown Artist"
	local album = info.album or ""

	local w, h, pad, art = 475, 125, 15, 95
	local screenFrame = screen.mainScreen():frame()
	local x = screenFrame.x + (screenFrame.w - w) / 2
	local y = screenFrame.y + 80

	local c = hs.canvas.new({ x = x, y = y, w = w, h = h })
	c:level(hs.canvas.windowLevels.floating)
	c:behavior(hs.canvas.windowBehaviors.canJoinAllSpaces)

	c:insertElement({
		type = "rectangle",
		action = "fill",
		fillColor = { red = 0.08, green = 0.08, blue = 0.08, alpha = 0.92 },
		roundedRectRadii = { xRadius = 18, yRadius = 18 },
		frame = { x = 0, y = 0, w = w, h = h },
	})

	if artwork then
		c:insertElement({
			type = "image",
			image = artwork,
			frame = { x = pad, y = pad, w = art, h = art },
			imageScaling = "scaleProportionally",
			roundedRectRadii = { xRadius = 8, yRadius = 8 },
			clipToPath = true,
		})
	end

	local textX = pad + (artwork and (art + pad) or 0)
	local textW = w - textX - pad

	c:insertElement({
		type = "text",
		text = track,
		textFont = ".AppleSystemUIFontBold",
		textSize = 20,
		textColor = { white = 1 },
		frame = { x = textX, y = pad, w = textW, h = 28 },
	})
	c:insertElement({
		type = "text",
		text = artist,
		textFont = ".AppleSystemUIFont",
		textSize = 16,
		textColor = { white = 0.85 },
		frame = { x = textX, y = pad + 30, w = textW, h = 25 },
	})
	if album ~= "" then
		c:insertElement({
			type = "text",
			text = album,
			textFont = ".AppleSystemUIFont",
			textSize = 15,
			textColor = { white = 0.6 },
			frame = { x = textX, y = pad + 58, w = textW, h = 25 },
		})
	end

	nowPlayingCanvas = c
	c:show(0.15)
	nowPlayingTimer = hs.timer.doAfter(4, function()
		if nowPlayingCanvas == c then
			nowPlayingTimer = nil
			nowPlayingCanvas = nil
			c:delete(0.4)
		end
	end)
end

local function displayNowPlaying(info)
	if info.artworkURL and info.artworkURL ~= "" then
		hs.image.imageFromURL(info.artworkURL, function(img)
			buildNowPlayingHUD(info, img)
		end)
	else
		buildNowPlayingHUD(info, nil)
	end
end

-- Fallback when the desktop app isn't running: ask the spotify_player TUI
local function nowPlayingFromSpotifyPlayer()
	hs.task
		.new("/opt/homebrew/bin/spotify_player", function(exitCode, stdout)
			local data = exitCode == 0 and hs.json.decode(stdout or "") or nil
			local item = data and data.item
			if not item then
				hs.alert.show("Nothing playing")
				return
			end
			local artists = {}
			for _, a in ipairs(item.artists or {}) do
				table.insert(artists, a.name)
			end
			local images = item.album and item.album.images or {}
			displayNowPlaying({
				track = item.name,
				artist = #artists > 0 and table.concat(artists, ", ") or nil,
				album = item.album and item.album.name,
				artworkURL = images[1] and images[1].url,
			})
		end, { "get", "key", "playback" })
		:start()
end

local function showNowPlayingHUD()
	-- Match by bundle ID: hs.spotify.isRunning() matches by name and also
	-- catches spotify_player, then AppleScript would launch the desktop app
	if not app.get("com.spotify.client") then
		nowPlayingFromSpotifyPlayer()
		return
	end
	displayNowPlaying({
		track = hs.spotify.getCurrentTrack(),
		artist = hs.spotify.getCurrentArtist(),
		album = hs.spotify.getCurrentAlbum(),
		artworkURL = hs.spotify.getCurrentTrackArtworkURL(),
	})
end

bind({ "ctrl", "alt", "cmd" }, "O", "Show current Spotify track", showNowPlayingHUD)

-- Keep the Mac awake for a chosen duration, driven by Amphetamine
local function amphetamine(command)
	local ok, _, err = hs.osascript.applescript('tell application "Amphetamine" to ' .. command)
	if not ok then
		hs.alert.show("Amphetamine: command failed")
		print("Amphetamine error: " .. hs.inspect(err))
	end
	return ok
end

local keepAwakeChoices = {
	{ text = "15 minutes", subText = "Keep awake for 15 minutes", duration = 15, interval = "minutes" },
	{ text = "30 minutes", subText = "Keep awake for 30 minutes", duration = 30, interval = "minutes" },
	{ text = "1 hour", subText = "Keep awake for 1 hour", duration = 1, interval = "hours" },
	{ text = "3 hours", subText = "Keep awake for 3 hours", duration = 3, interval = "hours" },
	-- Amphetamine treats duration 0 / interval 0 as an infinite session
	{ text = "Indefinitely", subText = "Keep awake until turned off", duration = 0, interval = "0" },
	{ text = "Off", subText = "End the current session", off = true },
}

-- Ctrl-J / Ctrl-K move the selection while a chooser is visible
local function vimNav(chooser, count)
	local function step(delta)
		return function()
			local n = count()
			chooser:selectedRow((chooser:selectedRow() - 1 + delta) % n + 1)
		end
	end
	local keys = {}
	for key, delta in pairs({ j = 1, k = -1 }) do
		keys[#keys + 1] = hk.new({ "ctrl" }, key, step(delta), nil, step(delta))
	end
	chooser:showCallback(function()
		for _, k in ipairs(keys) do
			k:enable()
		end
	end)
	chooser:hideCallback(function()
		for _, k in ipairs(keys) do
			k:disable()
		end
	end)
end

local keepAwakeChooser = hs.chooser.new(function(choice)
	if not choice then
		return
	end
	if choice.off then
		if amphetamine("end session") then
			hs.alert.show("Awake: off")
		end
		return
	end
	local options = string.format(
		"{duration:%d, interval:%s, displaySleepAllowed:false}",
		choice.duration,
		choice.interval
	)
	if amphetamine("start new session with options " .. options) then
		hs.alert.show("Awake: " .. choice.text)
	end
end)
keepAwakeChooser:choices(keepAwakeChoices)
keepAwakeChooser:rows(#keepAwakeChoices)
keepAwakeChooser:placeholderText("Keep awake for…")
vimNav(keepAwakeChooser, function()
	return #keepAwakeChoices
end)

bind({ "ctrl", "alt", "cmd" }, "A", "Keep the Mac awake", function()
	keepAwakeChooser:show()
end)

-- Show how much of the current keep-awake session is left
local function amphetamineGet(property)
	local ok, result = hs.osascript.applescript('tell application "Amphetamine" to get ' .. property)
	return ok and result or nil
end

bind({ "ctrl", "alt", "cmd" }, "T", "Show keep-awake time left", function()
	if not amphetamineGet("session is active") then
		hs.alert.show("Awake: off")
		return
	end
	local secs = amphetamineGet("session time remaining") or 0
	if secs <= 0 then
		hs.alert.show("Awake: indefinitely")
		return
	end
	local h, m = secs // 3600, (secs % 3600) // 60
	local text = h > 0 and string.format("%dh %dm", h, m) or string.format("%dm", math.max(m, 1))
	hs.alert.show("Awake: " .. text .. " left")
end)

-- Searchable cheat sheet of every hotkey registered through bind()
local cheatSheetChooser = hs.chooser.new(function(choice)
	if not choice then
		return
	end
	hs.alert.show(choice.text .. " (" .. choice.subText .. ")")
end)
vimNav(cheatSheetChooser, function()
	return #bindings
end)
bind({ "ctrl", "alt", "cmd" }, "K", "Show cheat sheet", function()
	cheatSheetChooser:choices(bindings)
	cheatSheetChooser:show()
end)

require("hs.ipc")
