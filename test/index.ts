import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setImmediate} from 'node:timers/promises';

import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import btw from '../app/index.ts';

test('ignores empty RPC prompts and headless sessions and reports missing models', async t => {
  const registerCommand = t.mock.fn();
  btw({on: t.mock.fn(), registerCommand} as unknown as ExtensionAPI);
  const [name, cmd] = registerCommand.mock.calls[0]?.arguments ?? [];
  assert.equal(name, 'btw');
  const notify = t.mock.fn();
  const ctx = {hasUI: true, mode: 'rpc', ui: {notify}};
  await cmd.handler('test', {});
  await cmd.handler(' ', ctx);
  assert.equal(notify.mock.callCount(), 0);
  await cmd.handler('test', ctx);
  assert.equal(notify.mock.callCount(), 1);
});

test('RPC renders progress, answers, and errors; dismisses on input and suppresses stale answers', async t => {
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

  result.mock.mockImplementation(() => ({content: [{type: 'text', text: 'hello\nworld'}]}));
  await cmd.handler('  test  ', ctx);
  await setImmediate();
  assert.deepEqual(setWidget.mock.calls[0]?.arguments, ['cmd-btw', ['btw: test', '…']]);

  assert.deepEqual(setWidget.mock.calls.at(-1)?.arguments, [
    'cmd-btw',
    ['btw: test', 'hello', 'world'],
  ]);

  for (const reason of [new Error('bad'), 'bad']) {
    result.mock.mockImplementation(() => Promise.reject(reason));
    await cmd.handler('q', ctx);
    await setImmediate();
    assert.deepEqual(setWidget.mock.calls.at(-1)?.arguments[1], ['btw: q', 'bad']);
  }

  const pending = Promise.withResolvers<string>();
  result.mock.mockImplementation(() => pending.promise);
  await cmd.handler('next', ctx);
  input({}, ctx);
  pending.resolve('late');
  await setImmediate();
  assert.deepEqual(setWidget.mock.calls.at(-1)?.arguments, ['cmd-btw', undefined]);
  ctx.mode = 'tui';
  input({}, ctx);
  await cmd.handler('', ctx);
  assert.equal(custom.mock.callCount(), 1);
});
