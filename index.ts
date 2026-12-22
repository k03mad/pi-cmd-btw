import {
  convertToLlm,
  type ExtensionAPI,
  type ExtensionContext,
} from '@earendil-works/pi-coding-agent';

import {show, widgetKey} from './app/widget.ts';

const instruction = `Answer this side question briefly in the user's language. The main task continues separately.
Use the conversation for context and your general knowledge.
Do not use tools. If you lack sufficient information about the current task, say so rather than guessing.`;

type Message = ReturnType<typeof convertToLlm>[number];

const hideImages = (message: Message): Message => {
  if (
    (message.role !== 'user' && message.role !== 'toolResult') ||
    typeof message.content === 'string'
  ) {
    return message;
  }

  const content = message.content.map(part =>
    part.type === 'image' ? {type: 'text' as const, text: 'Image reading is disabled.'} : part,
  );

  return {...message, content};
};

export default (pi: ExtensionAPI): void => {
  let current: AbortController | undefined;

  const clear = (ctx: ExtensionContext): void => {
    if (current) {
      current.abort();
      current = undefined;
      ctx.ui.setWidget(widgetKey, undefined);
    }
  };

  pi.on('input', (_event, ctx) => clear(ctx));
  pi.on('session_tree', (_event, ctx) => clear(ctx));
  pi.on('session_shutdown', (_event, ctx) => clear(ctx));

  const ask = async (ctx: ExtensionContext, question: string): Promise<void> => {
    const {sessionManager, model, thinkingLevel} = ctx;

    if (!model) {
      ctx.ui.notify('No model selected', 'error');
      return;
    }

    current = new AbortController();
    const {signal} = current;

    try {
      show(ctx, question, '…');

      const history = convertToLlm(sessionManager.buildSessionProjection().messages);

      const messages = pi.getSettings().images?.blockImages
        ? history.map(message => hideImages(message))
        : history;

      messages.push({
        role: 'user',
        content: `${instruction}\n\n${question}`,
        timestamp: Date.now(),
      });

      const reply = await ctx.modelRegistry
        .streamSimple(
          model,
          {messages},
          {
            sessionId: sessionManager.getSessionId(),
            ...(thinkingLevel && thinkingLevel !== 'off' ? {reasoning: thinkingLevel} : {}),
            toolChoice: 'none',
            signal,
          },
        )
        .result();

      if (signal.aborted) {
        return;
      }

      pi.appendUsage({
        kind: 'cmd-btw',
        provider: reply.provider,
        model: reply.model,
        usage: reply.usage,
      });

      if (reply.stopReason === 'error' || reply.stopReason === 'aborted') {
        throw new Error(reply.errorMessage || 'Request failed');
      }

      const text = reply.content
        .filter(part => part.type === 'text')
        .map(part => part.text)
        .join('\n')
        .trim();

      if (reply.stopReason === 'length') {
        const warning = '⚠ Response truncated: token limit reached.';
        show(ctx, question, text ? `${text}\n\n${warning}` : warning);
      } else {
        show(ctx, question, text || 'No answer');
      }
    } catch (err) {
      if (!signal.aborted) {
        show(ctx, question, err instanceof Error ? err.message : String(err), 'error');
      }
    }
  };

  pi.registerCommand('btw', {
    description:
      'Ask a side question without interrupting the agent, or clear the answer with /btw',
    handler(args, ctx) {
      clear(ctx);
      const question = args.trim();

      if (question && ctx.hasUI) {
        // Return immediately so the editor stays available during the request.
        ask(ctx, question);
      }

      return Promise.resolve();
    },
  });
};
