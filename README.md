<p align="center">
  <strong><code>btw</code></strong> · <a href="https://github.com/k03mad/pi-cmd-context">context</a>
  │ <a href="https://github.com/k03mad/pi-tool-background">background</a> · <a href="https://github.com/k03mad/pi-tool-recall">recall</a> · <a href="https://github.com/k03mad/pi-tool-todo">todo</a> · <a href="https://github.com/k03mad/pi-tool-web">web</a>
  │ <a href="https://github.com/k03mad/pi-ui-bell">bell</a> · <a href="https://github.com/k03mad/pi-ui-clean-copy">copy</a> · <a href="https://github.com/k03mad/pi-ui-edit">edit</a> · <a href="https://github.com/k03mad/pi-ui-footer">footer</a> · <a href="https://github.com/k03mad/pi-ui-timer">timer</a>
  │ <a href="https://github.com/k03mad/pi-session-name">name</a> · <a href="https://github.com/k03mad/pi-session-temp">temp</a>
  │ <a href="https://github.com/k03mad/pi-openai-fast">fast</a>
  │ <a href="https://github.com/k03mad/pi-config-backup">backup</a>
  │ <a href="https://github.com/k03mad/pi-prompt-code-audit">audit</a> · <a href="https://github.com/k03mad/pi-prompt-codex-image">image</a>
</p>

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
