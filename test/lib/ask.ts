import assert from 'node:assert/strict';
import {test, type TestContext} from 'node:test';

import type {ExtensionAPI, ExtensionContext} from '@earendil-works/pi-coding-agent';

import {createAsk} from '../../app/lib/ask.ts';

type Spy = ReturnType<TestContext['mock']['fn']>;

const setup = (
  t: TestContext,
): {
  ask: NonNullable<ReturnType<typeof createAsk>>;
  stream: Spy;
  appendUsage: Spy;
  pi: ExtensionAPI;
  ctx: ExtensionContext;
  messages: object[];
} => {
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
    {
      role: 'toolResult',
      content: [
        {type: 'text', text: 'output'},
        {type: 'image', data: 'tool-secret'},
      ],
    },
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

  return {ask, stream, appendUsage, pi, ctx, messages};
};

test('streams cumulative text before returning the final answer', async t => {
  const {ask} = setup(t);
  const update = t.mock.fn();

  assert.equal(await ask('one', update), 'AB');

  assert.deepEqual(
    update.mock.calls.map(c => c.arguments[0]),
    ['A', 'AB'],
  );
});

test('keeps a private redacted history across side turns', async t => {
  const {ask, stream, messages} = setup(t);
  await ask('one');
  messages.splice(0, messages.length, {role: 'user', content: 'updated main conversation'});
  await ask('two');
  const second = stream.mock.calls[1];

  assert.ok(second);

  const [, context] = second.arguments as unknown as [
    unknown,
    {messages: {content: string}[]},
    object,
  ];

  assert.equal(context.messages.length, 7);
  assert.doesNotMatch(JSON.stringify(context), /secret|updated main conversation/u);

  const hidden = {type: 'text', text: 'Image reading is disabled.'};

  assert.deepEqual(context.messages[1]?.content, [hidden, {type: 'text', text: 'hi'}]);
  assert.deepEqual(context.messages[3]?.content, [{type: 'text', text: 'output'}, hidden]);
  assert.match(context.messages[4]?.content ?? '', /Do not use tools[\s\S]*one/u);
  assert.match(JSON.stringify(context.messages[5]), /AB/u);
  assert.equal(context.messages.at(-1)?.content, 'two');
});

test('uses isolated request options and records usage for each turn', async t => {
  const {ask, stream, appendUsage} = setup(t);
  await ask('one');
  await ask('two');
  const second = stream.mock.calls[1];

  assert.ok(second);

  const options = second.arguments[2];

  assert.deepEqual(options, {
    sessionId: 'sid',
    disableContinuation: true,
    reasoning: 'high',
    toolChoice: 'none',
    signal: t.signal,
  });

  assert.equal(appendUsage.mock.callCount(), 2);
});

test('reopening a chat takes a fresh snapshot of the session', async t => {
  const {ask, stream, pi, ctx, messages} = setup(t);
  await ask('one');
  messages.splice(0, messages.length, {role: 'user', content: 'updated main conversation'});
  await ask('two');
  const reopened = createAsk(pi, ctx, t.signal);

  assert.ok(reopened);

  await reopened('three');
  const third = stream.mock.calls[2];

  assert.ok(third);

  const [, next] = third.arguments as unknown as [unknown, {messages: {content: string}[]}];

  assert.equal(next.messages.length, 2);
  assert.deepEqual(next.messages[0], messages[0]);
  assert.match(next.messages[1]?.content ?? '', /three$/u);
});

test('requires a model to start a chat', t => {
  const pi = {appendUsage: t.mock.fn(), getSettings: () => ({})} as unknown as ExtensionAPI;

  assert.equal(createAsk(pi, {} as ExtensionContext, t.signal), undefined);
});

for (const [stopReason, text] of [
  ['length', 'partial'],
  ['length', ''],
  ['stop', ''],
  ['error', 'offline'],
  ['aborted', ''],
] as const) {
  test(`handles ${stopReason} with ${text || 'no content'}`, async t => {
    const pi = {appendUsage: t.mock.fn(), getSettings: () => ({})} as unknown as ExtensionAPI;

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
  });
}
