# Dotfiles Repository README

## Introduction
This repository contains my dotfiles, managed using GNU Stow and backed up with Git.

## Prerequisites
Before restoring the dotfiles on a new machine, make sure you have Git and GNU Stow installed.

### Installing Git
You can install Git using the following command:
```bash
# For macOS with Homebrew
brew install git
```
For other platforms, please refer to the official [Git documentation](https://git-scm.com/book/en/v2/Getting-Started-Installing-Git).

### Installing Stow
You can install Stow using the following command:
```bash
# For macOS with Homebrew
brew install stow
```
For other platforms, please refer to the official [GNU Stow documentation](https://www.gnu.org/software/stow/).


## Restoration Process
To restore the dotfiles on a new machine, follow these steps:
1. Make sure you are on the home directory:
```bash
cd ~
```
2. Clone this repository:
```bash
git clone git@github.com:menisadi/dotfiles.git 
```
3. Navigate to the cloned repository:
```bash
cd dotfiles
```
4. Use Stow to symlink the desired dotfiles to their respective locations: 
```bash
stow .
```

5. **(Nushell only)** Stow creates `~/.config/nushell/` but nushell on macOS looks in `~/Library/Application Support/nushell/`. Create a symlink to bridge them:
```bash
rm -rf ~/Library/Application\ Support/nushell
ln -sf ~/.config/nushell ~/Library/Application\ Support/nushell
```
> If you update zoxide, regenerate its init script with:
> ```nu
> zoxide init nushell | save -f ($nu.default-config-dir | path join "zoxide.nu")
> ```
> Then commit the updated `zoxide.nu` from `dotfiles/.config/nushell/`.

6. **(Lazygit and lazysql only)** Both apps look in `~/Library/Application Support/<app>/` on macOS rather than `~/.config/<app>/`, and both keep runtime state alongside their config that shouldn't be tracked in git. Bridge each one after stowing, moving the untracked state out of the way first:
```bash
mv ~/Library/Application\ Support/lazygit/state.yml ~/Library/Application\ Support/lazygit/github_pull_requests.json /tmp/
rm -rf ~/Library/Application\ Support/lazygit
ln -sf ~/.config/lazygit ~/Library/Application\ Support/lazygit
mv /tmp/state.yml /tmp/github_pull_requests.json ~/Library/Application\ Support/lazygit/

mv ~/Library/Application\ Support/lazysql/saved_queries /tmp/
rm -rf ~/Library/Application\ Support/lazysql
ln -sf ~/.config/lazysql ~/Library/Application\ Support/lazysql
mv /tmp/saved_queries ~/Library/Application\ Support/lazysql/
```
> lazysql's `config.toml` references DB credentials (and the prod host) via `${env:VAR}` placeholders — see `.zsh_keys` (untracked, not in this repo) for the actual values.

7. **(Espanso only)** Espanso on macOS reads `~/Library/Application Support/espanso/` instead of `~/.config/espanso/`. Only `config/default.yml` and `match/base.yml` are tracked; private snippets (e.g. email addresses) live in an untracked `~/.config/espanso/match/emails.yml`. Stop espanso, move the private file over, then bridge:
```bash
espanso stop
mv ~/Library/Application\ Support/espanso/match/emails.yml ~/.config/espanso/match/
rm -rf ~/Library/Application\ Support/espanso
ln -sf ~/.config/espanso ~/Library/Application\ Support/espanso
espanso start
```

8. Install vim-plug (Vim plugin manager):
```bash
curl -fLo ~/.vim/autoload/plug.vim --create-dirs \
  https://raw.githubusercontent.com/junegunn/vim-plug/master/plug.vim
```
Then open Vim and run `:PlugInstall`.

9. Install TPM (Tmux Plugin Manager):
```bash
git clone https://github.com/tmux-plugins/tpm ~/.tmux/plugins/tpm
```
Then open Tmux and press `prefix + I` to install plugins.

10. **(Rex only)** Rex keeps font, theme and option-key settings in macOS preferences, not in `init.lua`. After `stow .`, quit Rex and restore them:
```bash
~/.config/rex/restore.sh
```
> After changing settings in Rex, run `~/.config/rex/backup.sh` and commit the updated `rex-settings.plist`.

## AI Agents Configuration

The `.agents/` directory is managed by Stow and contains shared configuration for AI coding agents:

- `.agents/AGENTS.md` — shared instructions loaded by all agents that support this standard
- `.agents/skills/` — agent skills following the [Agent Skills](https://agentskills.io) open standard

All agent tooling (`.codex/`, `.claude/`) is wired up via Stow — no manual steps needed beyond `stow .`.

## Dependencies

Most of these can be installed via Homebrew.

### Core (configs won't work well without these)
```bash
brew install antidote fzf eza bat ripgrep zoxide atuin nushell
```
- **Antidote** — Zsh plugin manager (loads p10k, syntax highlighting, autosuggestions, vi-mode)
- **FZF** — Fuzzy finder, used in shell keybindings and aliases
- **Eza** — Modern `ls` replacement, used heavily in aliases
- **Bat** — `cat` replacement with syntax highlighting
- **Ripgrep** — Fast grep, used in aliases and FZF integration
- **Zoxide** — Smart `cd`, initialized in .zshrc and nushell
- **Atuin** — Shell history manager, initialized in .zshrc
- **Nushell** — Structured-data shell, config in `.config/nushell/` (see step 5 for macOS symlink)

### Editors
```bash
brew install neovim
```

### Terminal & Multiplexer
```bash
brew install kitty tmux
```
Alternatives configured: Alacritty, Ghostty

### Recommended CLI Tools
```bash
brew install lazygit lazydocker yazi leaf-markdown-viewer mdcat neofetch jq gping
```
- **Lazygit / Lazydocker** — TUI for Git and Docker
- **Yazi** — Terminal file manager
- **Gum** — Terminal UI toolkit, used in custom functions
- **Leaf** — Markdown viewer
- **mdcat** — Markdown with rendered math (kitty)
- **Neofetch** — System info
- **JQ** — JSON processor
- **Gping** — Ping with a graph

### Optional
```bash
brew install newsboat w3m trafilatura bottom csvlens spotify_player
```

### Fonts
Install a [Nerd Font](https://www.nerdfonts.com/) (the terminal configs use JetBrains Mono Nerd Font):
```bash
brew install --cask font-jetbrains-mono-nerd-font
```
