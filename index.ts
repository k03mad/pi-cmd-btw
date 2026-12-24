import type {ExtensionAPI, ExtensionContext} from '@earendil-works/pi-coding-agent';
import {replaceControlCharacters, stripTerminalSequences} from '@earendil-works/pi-tui';

import {type Ask, createAsk} from './app/ask.ts';
import {openChat} from './app/chat.ts';

// RPC clients only support the original single-answer widget
const showOnce = async (
  {ui}: ExtensionContext,
  question: string,
  ask: Ask,
  signal: AbortSignal,
): Promise<void> => {
  const key = 'cmd-btw';
  const title = `btw: ${replaceControlCharacters(stripTerminalSequences(question))}`;

  signal.addEventListener('abort', () => ui.setWidget(key, undefined), {once: true});
  ui.setWidget(key, [title, '…']);

  let text: string;

  try {
    text = await ask(question);
  } catch (err) {
    text = err instanceof Error ? err.message : String(err);
  }

  if (!signal.aborted) {
    ui.setWidget(key, [title, ...stripTerminalSequences(text).split('\n')]);
  }
};

export default (pi: ExtensionAPI): void => {
  let current: AbortController | undefined;

  const close = (): void => {
    current?.abort();
    current = undefined;
  };

  pi.on('input', (_event, ctx) => {
    if (ctx.mode === 'rpc') {
      close();
    }
  });

  pi.on('session_tree', close);
  pi.on('session_shutdown', close);

  pi.registerCommand('btw', {
    description: 'Open a temporary side chat without interrupting the agent',
    async handler(args, ctx) {
      close();

      const initial = args.trim();

      if (!ctx.hasUI || (ctx.mode === 'rpc' && !initial)) {
        return;
      }

      const controller = new AbortController();
      const ask = createAsk(pi, ctx, controller.signal);

      if (!ask) {
        ctx.ui.notify('No model selected', 'error');
        return;
      }

      current = controller;

      if (ctx.mode === 'rpc') {
        showOnce(ctx, initial, ask, controller.signal);
        return;
      }

      try {
        await openChat(ctx, initial, ask, controller);
      } finally {
        if (current === controller) {
          close();
        }
      }
    },
  });
};
