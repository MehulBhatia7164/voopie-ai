# Changelog

## v1.1.0 - 2026-12-23

### Added
- Skills screen: install skills from several GitHub links at once, or write your own `SKILL.md`.
- Type `/` in the message box to find and use skill commands.
- GitHub links are downloaded and installed one at a time, and links already downloaded are skipped.

### Changed
- Claude Code is now bundled, so you no longer install it separately.

### Fixed
- PowerShell commands now show the same command preview and delete warning as Bash commands.

### Known limitations
- Windows only.
- Installing skills from GitHub needs Git.
- Only skills are installed from GitHub, not plugins, hooks or MCP servers.

## v1.0.0 - 2026-12-18

First public release.

### Added
- Desktop chat app for Claude Code with Anthropic-style and OpenAI-style providers.
- Replies stream as they are written, with no app-imposed length cap. Cut-off replies continue automatically.
- Stop button cancels the request to the provider.
- Approve or deny prompts that say what a tool will do. Safe read-only actions run without asking, and risky ones such as deletes always ask.
- Permission modes: Ask first, Auto-accept edits, Plan mode and Full access (with a warning).
- Projects with several folders, and chats that can be moved between projects.
- Pin, rename, search and delete chats. Export a chat or a whole project as Markdown.
- Attach images and other files. Retry and edit your last message.
- Thinking sections for reasoning models, and Markdown tables.
- One file per chat with automatic backups, so a crash is less likely to lose history.

### Known limitations
- Windows only. Needs Claude Code installed separately.
- Retry and edit do not undo file changes that were already made.
