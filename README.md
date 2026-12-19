**`cmd-btw`** · [cmd-context](https://github.com/k03mad/pi-cmd-context/blob/master/README.md)\
[prompt-code-audit](https://github.com/k03mad/pi-prompt-code-audit/blob/master/README.md) · [prompt-codex-image](https://github.com/k03mad/pi-prompt-codex-image/blob/master/README.md) · [prompt-deps-rollout](https://github.com/k03mad/pi-prompt-deps-rollout/blob/master/README.md)\
[tool-background](https://github.com/k03mad/pi-tool-background/blob/master/README.md) · [tool-recall](https://github.com/k03mad/pi-tool-recall/blob/master/README.md) · [tool-reload](https://github.com/k03mad/pi-tool-reload/blob/master/README.md) · [tool-todo](https://github.com/k03mad/pi-tool-todo/blob/master/README.md) · [tool-web](https://github.com/k03mad/pi-tool-web/blob/master/README.md)\
[ui-bell](https://github.com/k03mad/pi-ui-bell/blob/master/README.md) · [ui-clean-copy](https://github.com/k03mad/pi-ui-clean-copy/blob/master/README.md) · [ui-edit](https://github.com/k03mad/pi-ui-edit/blob/master/README.md) · [ui-footer](https://github.com/k03mad/pi-ui-footer/blob/master/README.md) · [ui-rounded](https://github.com/k03mad/pi-ui-rounded/blob/master/README.md) · [ui-shell](https://github.com/k03mad/pi-ui-shell/blob/master/README.md) · [ui-sidebar](https://github.com/k03mad/pi-ui-sidebar/blob/master/README.md) · [ui-timer](https://github.com/k03mad/pi-ui-timer/blob/master/README.md)\
[session-name](https://github.com/k03mad/pi-session-name/blob/master/README.md) · [session-temp](https://github.com/k03mad/pi-session-temp/blob/master/README.md)\
[agents-md](https://github.com/k03mad/pi-agents-md/blob/master/README.md) · [config-backup](https://github.com/k03mad/pi-config-backup/blob/master/README.md) · [openai-fast](https://github.com/k03mad/pi-openai-fast/blob/master/README.md)

# [Pi Cmd Btw](https://pi.dev/packages/@k03mad/pi-cmd-btw)

Ask [Pi](https://pi.dev) a quick question without interrupting the current task.

![Pi explaining AbortController and AbortSignal above the editor while working on search cancellation](https://raw.githubusercontent.com/k03mad/pi-cmd-btw/master/screenshot.svg)

## Install

```bash
pi install npm:@k03mad/pi-cmd-btw
```

## Features

- A brief Markdown answer appears above the editor.
- Pi uses the conversation and the model’s own knowledge without running tools or reading new files.
- The question and answer stay out of the main chat. The separate request still counts toward session usage.

## Usage

```text
/btw What is the difference between AbortController and AbortSignal?
```

Ask another `/btw` question to replace the answer. Run `/btw` on its own or send your next message to dismiss the answer and cancel any pending request.

## Acknowledgments

Inspired by [@awesamarth](https://github.com/awesamarth)’s [pi-lean-btw](https://github.com/awesamarth/pi-lean-btw).
