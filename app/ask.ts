import {
  convertToLlm,
  type ExtensionAPI,
  type ExtensionContext,
} from '@earendil-works/pi-coding-agent';

export type Ask = (question: string, update?: (text: string) => void) => Promise<string>;

const instruction = `Answer side questions briefly in the user's language. The main task continues separately.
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

export const createAsk = (
  pi: ExtensionAPI,
  {model, sessionManager, thinkingLevel, modelRegistry}: ExtensionContext,
  signal: AbortSignal,
): Ask | undefined => {
  if (!model) {
    return undefined;
  }

  const history = convertToLlm(sessionManager.buildSessionProjection().messages);

  const context = pi.getSettings().images?.blockImages
    ? history.map(message => hideImages(message))
    : history;

  const turns: Message[] = [];
  const sessionId = sessionManager.getSessionId();

  return async (question, update) => {
    const prompt: Message = {
      role: 'user',
      content: turns.length === 0 ? `${instruction}\n\n${question}` : question,
      timestamp: Date.now(),
    };

    const stream = modelRegistry.streamSimple(
      model,
      {messages: [...context, ...turns, prompt]},
      {
        sessionId,
        disableContinuation: true,
        ...(thinkingLevel && thinkingLevel !== 'off' ? {reasoning: thinkingLevel} : {}),
        toolChoice: 'none',
        signal,
      },
    );

    let partial = '';

    for await (const event of stream) {
      signal.throwIfAborted();

      if (update && event.type === 'text_delta') {
        partial += event.delta;
        update(partial);
      }
    }

    const reply = await stream.result();
    signal.throwIfAborted();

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

    if (text) {
      turns.push(prompt, reply);
    }

    if (reply.stopReason === 'length') {
      const warning = '⚠ Response truncated: token limit reached.';
      return text ? `${text}\n\n${warning}` : warning;
    }

    return text || 'No answer';
  };
};
