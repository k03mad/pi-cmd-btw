**`pi-cmd-btw`** · [pi-cmd-context](https://github.com/k03mad/pi-cmd-context) · [pi-session-name](https://github.com/k03mad/pi-session-name) · [pi-tool-background](https://github.com/k03mad/pi-tool-background) · [pi-tool-recall](https://github.com/k03mad/pi-tool-recall) · [pi-tool-todo](https://github.com/k03mad/pi-tool-todo) · [pi-ui-bell](https://github.com/k03mad/pi-ui-bell) · [pi-ui-edit](https://github.com/k03mad/pi-ui-edit) · [pi-ui-timer](https://github.com/k03mad/pi-ui-timer)

# Pi Cmd Btw

Ask [Pi](https://pi.dev) a quick question without interrupting the agent or adding another turn to the chat.

![Pi explaining AbortController and AbortSignal above the editor while working on search cancellation](./screenshot.png)

## Install

```bash
pi install npm:@k03mad/pi-cmd-btw
```

## Features

- See a brief Markdown answer above the editor while the main task continues.
- Ask about the current task or draw on the model’s general knowledge. No tools run and no new files are read.
- Keep the question and answer out of the main conversation. Pi still counts the separate model request in session usage.

## Usage

```text
/btw What is the difference between AbortController and AbortSignal?
```

Ask another `/btw` question to replace the answer. Run `/btw` on its own or send your next message to dismiss the answer and cancel any pending request.

## Acknowledgments

Inspired by [@awesamarth](https://github.com/awesamarth)’s [pi-lean-btw](https://github.com/awesamarth/pi-lean-btw).
