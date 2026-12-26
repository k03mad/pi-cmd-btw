**`cmd-btw`** · [cmd-context](https://github.com/k03mad/pi-cmd-context/blob/master/README.md)\
[prompt-code-audit](https://github.com/k03mad/pi-prompt-code-audit/blob/master/README.md) · [prompt-codex-image](https://github.com/k03mad/pi-prompt-codex-image/blob/master/README.md) · [prompt-deps-rollout](https://github.com/k03mad/pi-prompt-deps-rollout/blob/master/README.md)\
[tool-background](https://github.com/k03mad/pi-tool-background/blob/master/README.md) · [tool-reload](https://github.com/k03mad/pi-tool-reload/blob/master/README.md) · [tool-subagent](https://github.com/k03mad/pi-tool-subagent/blob/master/README.md) · [tool-todo](https://github.com/k03mad/pi-tool-todo/blob/master/README.md) · [tool-web](https://github.com/k03mad/pi-tool-web/blob/master/README.md)\
[ui-bell](https://github.com/k03mad/pi-ui-bell/blob/master/README.md) · [ui-clean-copy](https://github.com/k03mad/pi-ui-clean-copy/blob/master/README.md) · [ui-edit](https://github.com/k03mad/pi-ui-edit/blob/master/README.md) · [ui-editor](https://github.com/k03mad/pi-ui-editor/blob/master/README.md) · [ui-footer](https://github.com/k03mad/pi-ui-footer/blob/master/README.md) · [ui-rounded](https://github.com/k03mad/pi-ui-rounded/blob/master/README.md) · [ui-shell](https://github.com/k03mad/pi-ui-shell/blob/master/README.md) · [ui-sidebar](https://github.com/k03mad/pi-ui-sidebar/blob/master/README.md)\
[session-memory](https://github.com/k03mad/pi-session-memory/blob/master/README.md) · [session-name](https://github.com/k03mad/pi-session-name/blob/master/README.md) · [session-temp](https://github.com/k03mad/pi-session-temp/blob/master/README.md)\
[agents-md](https://github.com/k03mad/pi-agents-md/blob/master/README.md) · [config-backup](https://github.com/k03mad/pi-config-backup/blob/master/README.md) · [openai-fast](https://github.com/k03mad/pi-openai-fast/blob/master/README.md)

# [Pi Cmd Btw](https://pi.dev/packages/@k03mad/pi-cmd-btw)

Open a temporary side chat in [Pi](https://pi.dev) without interrupting the current task.

![A side chat about AbortController and a follow-up question about cancelling a search](https://raw.githubusercontent.com/k03mad/pi-cmd-btw/master/screenshot.svg)

## Install

```bash
pi install npm:@k03mad/pi-cmd-btw
```

## Usage

Run `/btw` to open a side chat, or include your first question:

```text
/btw What is the difference between AbortController and AbortSignal?
```

Type or paste multiple lines in the window. **Shift+Enter** or **Ctrl+J** adds a line; **Enter** sends the message.

- **PgUp** and **PgDn** scroll the chat. In fullscreen mode, you can also scroll with the mouse wheel and drag to copy selected text.
- **Ctrl+X** copies the selection in fullscreen mode. With nothing selected, it copies the entire side chat, including messages scrolled out of view but not the unsent draft.
- **Esc** cancels any pending request and discards the chat.

Each `/btw` starts with a snapshot of the main conversation, without earlier side chats. Pi answers without using tools. Side messages stay out of the main chat, but requests count toward session usage.

In RPC mode, `/btw question` still shows a single answer. Run `/btw` to dismiss it.
