import {
  copyToClipboard,
  type ExtensionContext,
  getMarkdownTheme,
  getSelectListTheme,
} from '@earendil-works/pi-coding-agent';
import {
  Container,
  Editor,
  Markdown,
  type OverlayHandle,
  replaceControlCharacters,
  ScrollView,
  Spacer,
  stripTerminalSequences,
  Text,
  truncateToWidth,
  TuiAltScreen,
  type TuiMouseEvent,
  type TuiMouseEventResult,
  visibleWidth,
} from '@earendil-works/pi-tui';

import type {Ask} from './ask.ts';
import {limitSelection} from './selection.ts';

export const openChat = async (
  {ui}: ExtensionContext,
  initial: string,
  ask: Ask,
  controller: AbortController,
): Promise<void> => {
  let onHandle: (handle: OverlayHandle) => void;

  await ui.custom(
    (tui, theme, keys, done) => {
      const {signal} = controller;
      const transcript = new Container();
      const scroll = new ScrollView(transcript, {follow: 'end'});
      const turns: {question: string; answer: string}[] = [];
      const border = (text: string): string => theme.fg('border', text);
      const input = new Editor(tui, {borderColor: border, selectList: getSelectListTheme()});
      const render = (): void => tui.requestRender();
      const [copyKey] = keys.getKeys('app.message.copy');
      const copyHint = copyKey === 'ctrl+x' ? 'Ctrl+X' : copyKey;
      let copyStatus = '';
      let timer: ReturnType<typeof setTimeout> | undefined;
      let separatorRow = 0;
      let restore: (() => void) | undefined;

      onHandle = (handle): void => {
        restore = limitSelection(tui, handle, () => separatorRow);
      };

      const copyChat = async (): Promise<void> => {
        if (turns.length === 0) {
          return;
        }

        const text = turns
          .map(({question, answer}) => `You:\n${question}${answer ? `\n\nPi:\n${answer}` : ''}`)
          .join('\n\n');

        try {
          await copyToClipboard(text);
          copyStatus = 'Chat copied';
        } catch {
          copyStatus = 'Copy failed';
        }

        if (!signal.aborted) {
          render();
          clearTimeout(timer);

          timer = setTimeout(() => {
            copyStatus = '';
            render();
          }, 2000);
        }
      };

      const submit = async (value: string): Promise<void> => {
        const question = value.trim();

        if (!question || input.disableSubmit || signal.aborted) {
          return;
        }

        input.disableSubmit = true;

        if (turns.length > 0) {
          transcript.addChild(new Spacer(1));
        }

        const title = stripTerminalSequences(question)
          .split('\n')
          .map(line => replaceControlCharacters(line))
          .join('\n');

        const turn = {question: title, answer: ''};
        turns.push(turn);
        transcript.addChild(new Text(theme.fg('accent', `> ${title}`), 0, 0));
        transcript.addChild(new Spacer(1));
        const answer = new Markdown('…', 0, 0, getMarkdownTheme());
        transcript.addChild(answer);
        scroll.scrollToEnd();
        render();

        const update = (text: string): void => {
          turn.answer = stripTerminalSequences(text);
          answer.setText(turn.answer);
          render();
        };

        try {
          const text = await ask(question, update);

          if (!signal.aborted) {
            update(text);
          }
        } catch (err) {
          if (!signal.aborted) {
            const message = stripTerminalSequences(
              err instanceof Error ? err.message : String(err),
            );

            turn.answer = message;
            answer.setText('');
            transcript.addChild(new Text(theme.fg('error', message), 0, 0));
            render();
          }
        } finally {
          input.disableSubmit = false;
        }
      };

      signal.addEventListener('abort', () => done(null), {once: true});
      input.onSubmit = submit;

      if (initial) {
        submit(initial);
      }

      return {
        get focused(): boolean {
          return input.focused;
        },
        set focused(value: boolean) {
          input.focused = value;
        },
        handleInput(data: string): void {
          if (keys.matches(data, 'tui.select.cancel')) {
            controller.abort();
          } else if (keys.matches(data, 'app.message.copy')) {
            if (tui instanceof TuiAltScreen && tui.hasActiveSelection()) {
              tui.copyActiveSelectionToClipboard();
            } else {
              copyChat();
            }
          } else if (keys.matches(data, 'tui.select.pageUp')) {
            scroll.scrollBy(-scroll.viewportHeight);
          } else if (keys.matches(data, 'tui.select.pageDown')) {
            scroll.scrollBy(scroll.viewportHeight);
          } else {
            input.handleInput(data);
          }
        },
        handleMouse(event: TuiMouseEvent): TuiMouseEventResult | undefined {
          if (event.type !== 'wheel') {
            return undefined;
          }

          scroll.scrollBy(event.wheelDelta ?? 0);
          return {handled: true};
        },
        render(width: number): string[] {
          const inner = Math.max(1, width - 4);
          // the window already provides both editor borders
          const draft = input.render(Math.max(1, inner - 2)).slice(1, -1);
          const lines = scroll.render(inner);
          const height = Math.max(1, Math.floor(tui.terminal.rows * 0.75) - draft.length - 3);
          scroll.updateLayout(lines.length, height, render);

          const body =
            lines.length > 0
              ? lines.slice(scroll.scrollTop, scroll.scrollTop + height)
              : [theme.fg('dim', 'Ask a side question. Closing this chat clears its history.')];

          separatorRow = body.length + 1;

          const row = (line: string): string =>
            `${border('│')} ${truncateToWidth(line, inner, '…', true)} ${border('│')}`;

          const edge = (left: string, label: string, right: string): string => {
            const title = truncateToWidth(label, inner, '');
            return border(left) + title + border('─'.repeat(inner - visibleWidth(title)) + right);
          };

          const more = `${scroll.scrollTop ? ' ↑' : ''}${scroll.isFollowingEnd ? '' : ' ↓'}`;
          const status = input.disableSubmit ? 'Answering…' : 'Enter send';
          const copy = copyStatus || (copyHint && `${copyHint} copy`);

          const hints = [
            status,
            'Shift+Enter ↵',
            copy,
            'Esc close',
            lines.length > height && 'PgUp/PgDn scroll',
          ]
            .filter(Boolean)
            .join(' · ');

          return [
            edge('╭─', theme.fg('accent', ` btw${more} `), '─╮'),
            ...body.map(line => row(line)),
            border(`├${'─'.repeat(inner + 2)}┤`),
            ...draft.map((line, index) => row((index === 0 ? '> ' : '  ') + line)),
            edge('╰─', theme.fg('dim', ` ${hints} `), '─╯'),
          ].map(line => truncateToWidth(line, width, ''));
        },
        invalidate(): void {
          input.invalidate();
          scroll.invalidate();
        },
        dispose(): void {
          clearTimeout(timer);
          restore?.();
          controller.abort();
        },
      };
    },
    {
      overlay: true,
      overlayOptions: {width: '85%', minWidth: 64},
      onHandle: handle => onHandle(handle),
    },
  );
};
