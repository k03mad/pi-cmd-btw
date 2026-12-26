import assert from 'node:assert/strict';
import {test} from 'node:test';

import type {ExtensionAPI, ExtensionContext} from '@earendil-works/pi-coding-agent';

import {createAsk} from '../../app/lib/ask.ts';

test('isolates side turns, redacts images, disables tools, reports usage and streams cumulative text', async t => {
  const appendUsage = t.mock.fn();

  const stream = t.mock.fn(() =>
    Object.assign(
      [{type: 'start'}, {type: 'text_delta', delta: 'A'}, {type: 'text_delta', delta: 'B'}],
      {
        result: () => ({
          role: 'assistant',
          provider: 'p',
          model: 'm',
          usage: {input: 1},
          content: [{type: 'thinking'}, {type: 'text', text: ' AB '}],
        }),
      },
    ),
  );

  const messages = [
    {role: 'user', content: 'first'},
    {
      role: 'user',
      content: [
        {type: 'image', data: 'secret'},
        {type: 'text', text: 'hi'},
      ],
    },
    {role: 'assistant', content: [{type: 'text', text: 'ok'}]},
  ];

  const pi = {
    appendUsage,
    getSettings: () => ({images: {blockImages: true}}),
  } as unknown as ExtensionAPI;

  const ctx = {
    model: {},
    thinkingLevel: 'high',
    sessionManager: {getSessionId: () => 'sid', buildSessionProjection: () => ({messages})},
    modelRegistry: {streamSimple: stream},
  } as unknown as ExtensionContext;

  const ask = createAsk(pi, ctx, t.signal);
  assert.ok(ask);
  const update = t.mock.fn();
  assert.equal(await ask('one', update), 'AB');
  await ask('two');

  assert.deepEqual(
    update.mock.calls.map(c => c.arguments[0]),
    ['A', 'AB'],
  );

  const second = stream.mock.calls[1];
  assert.ok(second);

  const [, context, options] = second.arguments as unknown as [
    unknown,
    {messages: {content: string}[]},
    object,
  ];

  assert.equal(context.messages.length, 6);
  assert.doesNotMatch(JSON.stringify(context), /secret/u);
  assert.match(context.messages[3]?.content ?? '', /Do not use tools[\s\S]*one/u);
  assert.equal(context.messages.at(-1)?.content, 'two');

  assert.deepEqual(options, {
    sessionId: 'sid',
    disableContinuation: true,
    reasoning: 'high',
    toolChoice: 'none',
    signal: t.signal,
  });

  assert.equal(appendUsage.mock.callCount(), 2);
});

test('propagates errors and aborts, reports empty and truncated answers', async t => {
  const pi = {appendUsage: t.mock.fn(), getSettings: () => ({})} as unknown as ExtensionAPI;
  assert.equal(createAsk(pi, {} as ExtensionContext, t.signal), undefined);

  for (const [stopReason, text] of [
    ['length', 'partial'],
    ['length', ''],
    ['stop', ''],
    ['error', 'offline'],
    ['aborted', ''],
  ] as const) {
    const reply = {stopReason, errorMessage: text, content: [{type: 'text', text}]};

    const ctx = {
      model: {},
      thinkingLevel: 'off',
      sessionManager: {getSessionId: () => '', buildSessionProjection: () => ({messages: []})},
      modelRegistry: {streamSimple: () => Object.assign([], {result: () => reply})},
    } as unknown as ExtensionContext;

    const ask = createAsk(pi, ctx, t.signal);
    assert.ok(ask);

    if (stopReason === 'error' || stopReason === 'aborted') {
      await assert.rejects(ask('why'), {message: text || 'Request failed'});
    } else {
      const answer = await ask('why');
      assert.match(answer, stopReason === 'length' ? /truncated/u : /No answer/u);
      assert.ok(answer.startsWith(text));
    }

    const cancelled = createAsk(pi, ctx, AbortSignal.abort());
    assert.ok(cancelled);
    await assert.rejects(cancelled('why'), {name: 'AbortError'});
  }
});
