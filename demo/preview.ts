import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import {show} from '../app/widget.ts';

export default (pi: ExtensionAPI): void => {
  pi.on('session_start', (_event, ctx) => {
    show(
      ctx,
      'What’s the difference between AbortController and AbortSignal?',
      [
        '**AbortController** cancels an operation. **AbortSignal** tells the operation when to stop.',
        '',
        '- Pass `controller.signal` to `fetch` when the search starts.',
        '- Call `controller.abort()` when the next query arrives.',
        '- Check `signal.aborted` before updating the results.',
      ].join('\n'),
    );
  });
};
