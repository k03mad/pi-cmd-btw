# Changelog

## [0.3.1]

### Changed

- Updated development dependencies.

## [0.3.0]

### Added

- Type or paste multiline questions in `/btw`. Shift+Enter or Ctrl+J adds a line, and Enter sends the message.
- Ctrl+X copies the selected text in fullscreen mode. With nothing selected, it copies the entire side chat without the unsent draft.

### Fixed

- Selecting text in the fullscreen `/btw` window no longer includes the window borders or text from the main chat behind it.

## [0.2.0]

### Changed

- In the terminal, `/btw` now opens a temporary side chat. Start with `/btw question` or type your first question in the window. Ask follow-ups until you press Esc to cancel any pending reply and discard the chat.
- Answers stream as they arrive. Scroll with PgUp and PgDn or use the mouse wheel in fullscreen mode.

## [0.1.8]

### Fixed

- `/btw` now marks replies cut short by the model’s token limit and keeps any partial answer.

## [0.1.7]

### Changed

- Updated the README menu, package link and screenshot so they work on GitHub, npm and pi.dev.

## [0.1.6]

### Changed

- Updated development dependencies.

## [0.1.5]

### Changed

- The README menu now links to npm packages on npm and repositories on GitHub.

## [0.1.4]

### Changed

- The README and Pi package gallery now share the same SVG screenshot.

## [0.1.3]

### Changed

- Simplified how `/btw` handles blocked images in conversation history and clears active requests.

## [0.1.2]

### Changed

- Updated development dependencies.

## [0.1.1]

### Added

- Pi can now show release notes under **Extension Updates** after future updates.

## [0.1.0]

- Initial release.
