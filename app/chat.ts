import {type ExtensionContext, getMarkdownTheme} from '@earendil-works/pi-coding-agent';
import {
  Container,
  Input,
  Markdown,
  replaceControlCharacters,
  ScrollView,
  Spacer,
  stripTerminalSequences,
  Text,
  truncateToWidth,
  type TuiMouseEvent,
  type TuiMouseEventResult,
  visibleWidth,
} from '@earendil-works/pi-tui';

import type {Ask} from './ask.ts';

export const openChat = async (
  {ui}: ExtensionContext,
  initial: string,
  ask: Ask,
  controller: AbortController,
): Promise<void> => {
  await ui.custom(
    (tui, theme, keys, done) => {
      const {signal} = controller;
      const transcript = new Container();
      const scroll = new ScrollView(transcript, {follow: 'end'});
      const input = new Input();
      const render = (): void => tui.requestRender();
      let pending = false;

      const submit = async (value: string): Promise<void> => {
        const question = value.trim();

        if (!question || pending || signal.aborted) {
          return;
        }

        pending = true;
        input.setValue('');

        if (transcript.children.length > 0) {
          transcript.addChild(new Spacer(1));
        }

        const title = replaceControlCharacters(stripTerminalSequences(question));
        transcript.addChild(new Text(theme.fg('accent', `> ${title}`), 0, 0));
        transcript.addChild(new Spacer(1));
        const answer = new Markdown('…', 0, 0, getMarkdownTheme());
        transcript.addChild(answer);
        scroll.scrollToEnd();
        render();

        const update = (text: string): void => {
          answer.setText(stripTerminalSequences(text));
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

            answer.setText('');
            transcript.addChild(new Text(theme.fg('error', message), 0, 0));
            render();
          }
        } finally {
          pending = false;
        }
      };

      signal.addEventListener('abort', () => done(null), {once: true});
      input.onEscape = (): void => controller.abort();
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
          if (keys.matches(data, 'tui.select.pageUp')) {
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
          const lines = scroll.render(inner);
          const height = Math.max(1, Math.floor(tui.terminal.rows * 0.75) - 4);
          scroll.updateLayout(lines.length, height, render);

          const body =
            lines.length > 0
              ? lines.slice(scroll.scrollTop, scroll.scrollTop + height)
              : [theme.fg('dim', 'Ask a side question. Closing this chat clears its history.')];

          const border = (text: string): string => theme.fg('border', text);

          const row = (line: string): string =>
            `${border('│')} ${truncateToWidth(line, inner, '…', true)} ${border('│')}`;

          const edge = (left: string, label: string, right: string): string => {
            const title = truncateToWidth(label, inner, '');
            return border(left) + title + border('─'.repeat(inner - visibleWidth(title)) + right);
          };

          const more = `${scroll.scrollTop ? ' ↑' : ''}${scroll.isFollowingEnd ? '' : ' ↓'}`;
          const status = pending ? 'Answering…' : 'Enter send';
          const hints = `${status} · Esc close${lines.length > height ? ' · PgUp/PgDn scroll' : ''}`;

          return [
            edge('╭─', theme.fg('accent', ` btw${more} `), '─╮'),
            ...body.map(line => row(line)),
            border(`├${'─'.repeat(inner + 2)}┤`),
            ...input.render(inner).map(line => row(line)),
            edge('╰─', theme.fg('dim', ` ${hints} `), '─╯'),
          ].map(line => truncateToWidth(line, width, ''));
        },
        invalidate: (): void => scroll.invalidate(),
        dispose: (): void => controller.abort(),
      };
    },
    {overlay: true, overlayOptions: {width: '85%', minWidth: 64}},
  );
};
