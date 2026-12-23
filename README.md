# Voopie AI

A Windows desktop chat app for [Claude Code](https://docs.claude.com/en/docs/claude-code). Use it with Anthropic, or with any OpenAI-style provider (OpenRouter, Groq, NVIDIA, Google AI Studio, or your own endpoint). Your chats stay on your PC.

> Independent project, not affiliated with Anthropic.

![Main window](docs/screenshots/main.png)

## Features

- **Streaming replies** with no app-imposed length cap. Cut-off replies continue automatically.
- **Projects** with several folders, and chats you can pin, rename, search, move and export.
- **Clear approvals.** Every prompt says what the tool will do. Reading and listing run without asking. Deleting and other risky actions always ask.
- **Permission modes:** Ask first, Auto-accept edits, Plan mode, Full access.
- **Attach images and files**, retry or edit your last message, and see the model's thinking.
- **Skills.** Add them from GitHub links or write your own, then type `/` to use one.
- **Safe storage.** One file per chat with backups. Your API key is encrypted by Windows.
- **Export** one chat or a whole project to Markdown.

| Chats | projects |
|---|---|
| ![Sidebar](docs/screenshots/chats.png) | ![Approval](docs/screenshots/projects.png) |

## Install

1. Download `VoopieAI-Setup-<version>.exe` from [Releases](../../releases) and run it.
2. Open **Settings**, choose a provider, then enter the endpoint, API key and model name.

Claude Code is included. To install skills from GitHub, you also need [Git](https://git-scm.com).

## Build from source

You need Windows, [Node.js 22 LTS](https://nodejs.org) (22.20 or newer) and, for the installer, [Inno Setup 6](https://jrsoftware.org/isdl.php). Claude Code is bundled by `npm install`. Node 24.16+ and 26 can hang while installing Electron 33. If you must use them, add `"overrides": { "extract-zip": { "yauzl": "^3.4.0" } }` to `package.json`.

```
git clone https://github.com/MehulBhatia7164/voopie-ai.git
cd voopie-ai
npm install
npm start          # run the app
npm run dist       # build dist\win-unpacked
npm run setup      # build the unpacked app, then the installer (needs Inno Setup 6)
```

The installer is created at `installer\VoopieAI-Setup-<version>.exe`. If the build stops on a symbolic link error, turn on Developer Mode in Windows or run the terminal as administrator.

## Skills

Open **Skills** to install from GitHub links (one per line) or write your own `SKILL.md`. Installing from GitHub uses Git. The latest version of the whole repository is downloaded with no time limit, with live progress on screen, and kept in `~/.voopie-ai/downloads` for reuse. Delete a folder there to fetch the latest version. It adds every `SKILL.md` skill in each repository; plugins, hooks and MCP servers are not installed. Everything is saved in `Documents/Voopie AI Skills`. Type `/` in the message box to see the commands. Plain skills are also linked into `~/.claude/skills`; plugins load only inside Voopie AI.

## Where your data is stored

In `%APPDATA%\voopie-ai` (or `Voopie AI` once installed): settings, chats, images and projects. Never share this folder, because it holds your encrypted API key.

## Permission modes

| Mode | What happens |
|---|---|
| Ask first | Asks before changing files or running commands |
| Auto-accept edits | File edits go through, other risky actions ask |
| Plan mode | Reads and plans only, changes nothing |
| Full access | Runs everything with no prompts. Use with care |

## Contributing

Issues and pull requests are welcome. Please do not include API keys or chat data in them.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
