import assert from 'node:assert/strict';
import {test, type Mock, type TestContext} from 'node:test';
import {setImmediate} from 'node:timers/promises';

import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import btw from '../app/index.ts';

test('registers the btw command', t => {
  const registerCommand = t.mock.fn();
  btw({on: t.mock.fn(), registerCommand} as unknown as ExtensionAPI);
  const [name] = registerCommand.mock.calls[0]?.arguments ?? [];

  assert.equal(name, 'btw');
});

test('ignores headless sessions', async t => {
  const registerCommand = t.mock.fn();
  btw({on: t.mock.fn(), registerCommand} as unknown as ExtensionAPI);
  const [, cmd] = registerCommand.mock.calls[0]?.arguments ?? [];
  const notify = t.mock.fn();

  await cmd.handler('test', {});

  assert.equal(notify.mock.callCount(), 0);
});

test('ignores blank RPC prompts', async t => {
  const registerCommand = t.mock.fn();
  btw({on: t.mock.fn(), registerCommand} as unknown as ExtensionAPI);
  const [, cmd] = registerCommand.mock.calls[0]?.arguments ?? [];
  const notify = t.mock.fn();
  const ctx = {hasUI: true, mode: 'rpc', ui: {notify}};

  await cmd.handler(' ', ctx);

  assert.equal(notify.mock.callCount(), 0);
});

test('reports a missing model in RPC mode', async t => {
  const registerCommand = t.mock.fn();
  btw({on: t.mock.fn(), registerCommand} as unknown as ExtensionAPI);
  const [, cmd] = registerCommand.mock.calls[0]?.arguments ?? [];
  const notify = t.mock.fn();
  const ctx = {hasUI: true, mode: 'rpc', ui: {notify}};

  await cmd.handler('test', ctx);

  assert.equal(notify.mock.callCount(), 1);
});

type Spy = ReturnType<TestContext['mock']['fn']>;

const setup = (
  t: TestContext,
): {
  cmd: {handler: (prompt: string, context: object) => Promise<void>};
  input: (event: object, ctx: object) => void;
  result: Mock<() => unknown>;
  ctx: {mode: string};
  setWidget: Spy;
  custom: Spy;
} => {
  const registerCommand = t.mock.fn();
  const on = t.mock.fn();
  const setWidget = t.mock.fn();
  const custom = t.mock.fn();

  btw({
    on,
    registerCommand,
    getSettings: () => ({}),
    appendUsage: t.mock.fn(),
  } as unknown as ExtensionAPI);

  const cmd = registerCommand.mock.calls[0]?.arguments[1];
  const input = on.mock.calls.find(c => c.arguments[0] === 'input')?.arguments[1];
  const result = t.mock.fn<() => unknown>();

  const ctx = {
    hasUI: true,
    mode: 'rpc',
    model: {},
    ui: {setWidget, custom},
    sessionManager: {
      getSessionId: (): string => 'sid',
      buildSessionProjection: (): object => ({messages: []}),
    },
    modelRegistry: {streamSimple: (): object => Object.assign([], {result})},
  };

  return {cmd, input, result, ctx, setWidget, custom};
};

test('replaces RPC progress with the multiline answer', async t => {
  const {cmd, result, ctx, setWidget} = setup(t);
  result.mock.mockImplementation(() => ({content: [{type: 'text', text: 'hello\nworld'}]}));
  await cmd.handler('  test  ', ctx);

  await setImmediate();

  assert.deepEqual(setWidget.mock.calls[0]?.arguments, ['cmd-btw', ['btw: test', '…']]);

  assert.deepEqual(setWidget.mock.calls.at(-1)?.arguments, [
    'cmd-btw',
    ['btw: test', 'hello', 'world'],
  ]);
});

for (const reason of [new Error('bad'), 'bad']) {
  test(`shows RPC errors thrown as ${typeof reason}`, async t => {
    const {cmd, result, ctx, setWidget} = setup(t);

    result.mock.mockImplementation(() => Promise.reject(reason));
    await cmd.handler('q', ctx);
    await setImmediate();
    assert.deepEqual(setWidget.mock.calls.at(-1)?.arguments[1], ['btw: q', 'bad']);
  });
}

test('discards an answer after input dismisses the widget', async t => {
  const {cmd, input, result, ctx, setWidget} = setup(t);
  const pending = Promise.withResolvers<string>();
  result.mock.mockImplementation(() => pending.promise);
  await cmd.handler('next', ctx);
  input({}, ctx);
  pending.resolve('late');

  await setImmediate();

  assert.deepEqual(setWidget.mock.calls.at(-1)?.arguments, ['cmd-btw', undefined]);
});

test('opens the chat for an empty TUI prompt', async t => {
  const {cmd, input, ctx, custom} = setup(t);
  ctx.mode = 'tui';
  input({}, ctx);

  await cmd.handler('', ctx);

  assert.equal(custom.mock.callCount(), 1);
});
