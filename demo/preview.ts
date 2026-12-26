import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import {openChat} from '../app/lib/chat.ts';

export default (pi: ExtensionAPI): void => {
  pi.on('session_start', (_event, ctx) => {
    const initial = 'What’s the difference between AbortController and AbortSignal?';

    openChat(
      ctx,
      initial,
      question =>
        Promise.resolve(
          question === initial
            ? '**AbortController** cancels an operation. **AbortSignal** tells it when to stop.\n\nPass `controller.signal` to `fetch` when the search starts.'
            : 'Call `controller.abort()` when the query changes. Check `signal.aborted` before updating the results.',
        ),
      new AbortController(),
    );
  });
};
