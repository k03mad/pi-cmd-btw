import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test, type Mock, type TestContext} from 'node:test';
import {setImmediate} from 'node:timers/promises';

import type {ExtensionContext} from '@earendil-works/pi-coding-agent';
import {type Terminal, TuiMainScreen, TuiAltScreen} from '@earendil-works/pi-tui';

// isolate clipboard writes from the host while keeping the real TUI and Markdown
const agent = '@earendil-works/pi-coding-agent';

const source = `export * from '${import.meta.resolve(agent)}';
export const clipboard = [];
export const copyToClipboard = text => { clipboard.push(text); if (text.includes('fail')) throw Error('unavailable'); };`;

const url = `data:text/javascript,${encodeURIComponent(source)}`;

const hooks = registerHooks({
  resolve(specifier, ctx, resolve) {
    return specifier === agent ? {shortCircuit: true, url} : resolve(specifier, ctx);
  },
});

const {openChat} = await import('../../app/lib/chat.ts');
hooks.deregister();

type Spy = ReturnType<TestContext['mock']['fn']>;

interface Chat {
  focused: boolean;
  handleInput: (key: string) => void;
  handleMouse: (event: {type: string; wheelDelta?: number}) => unknown;
  dispose: () => void;
}

const openOverlay = async (
  t: TestContext,
): Promise<{
  clipboard: string[];
  active: Mock<() => boolean>;
  copy: Spy;
  copyKey: string;
  chat: Chat;
  pending: PromiseWithResolvers<string>;
  render: () => string;
  screen: TuiAltScreen;
}> => {
  const {clipboard} = await import(url);
  clipboard.length = 0;
  const custom = t.mock.fn();
  const ctx = {ui: {custom}} as unknown as ExtensionContext;
  const screen = new TuiAltScreen({rows: 30, columns: 100} as Terminal);
  screen.requestRender = t.mock.fn();
  const active = t.mock.method(screen, 'hasActiveSelection', () => false);
  const copy = t.mock.method(screen, 'copyActiveSelectionToClipboard', () => true);
  const controller = new AbortController();
  const copyKey = 'app.message.copy';
  const pending = Promise.withResolvers<string>();
  const bounds = {row: 0, col: 0, width: 100, height: 20};

  await openChat(
    ctx,
    'first',
    q =>
      q === 'first'
        ? pending.promise
        : Promise.reject(q === 'x' ? new Error('fail') : 'failed again'),
    controller,
  );

  const [create, opts] = custom.mock.calls[0]?.arguments ?? [];

  const chat = create(
    screen,
    {fg: (_: string, s: string) => s},
    {matches: (s: string, k: string) => s === k, getKeys: () => ['alt+c']},
    t.mock.fn(),
  );

  opts.onHandle({isFocused: () => true, getBounds: () => bounds});
  const render = (): string => chat.render(100).join('\n');
  t.mock.timers.enable({apis: ['setTimeout']});
  t.after(() => chat.dispose());

  return {clipboard, active, copy, copyKey, chat, pending, render, screen};
};

test('clears the confirmation after copying the conversation', async t => {
  const {clipboard, copyKey, chat, render} = await openOverlay(t);
  chat.handleInput(copyKey);

  await setImmediate();

  assert.equal(clipboard[0], 'You:\nfirst');
  assert.match(render(), /Chat copied/u);

  t.mock.timers.tick(2000);

  assert.match(render(), /alt\+c copy/u);
});

test('clips selection to the chat overlay', async t => {
  const {render, screen} = await openOverlay(t);

  render();
  screen['selectionAnchor'] = {row: 1, col: 5};

  screen['selectionFocus'] = {row: 12, col: 50};

  assert.equal(screen['getSelectionBounds']().clip.left, 2);
});

test('reports a clipboard failure when copying a failed turn', async t => {
  const {clipboard, copyKey, chat, pending, render} = await openOverlay(t);
  pending.resolve('ok');
  await setImmediate();
  chat.handleInput(' ');
  chat.handleInput('\r');
  chat.handleInput('x');
  chat.handleInput('\r');

  await setImmediate();

  assert.match(render(), /fail/u);

  chat.handleInput(copyKey);

  await setImmediate();

  assert.match(render(), /Copy failed/u);
  assert.match(clipboard.at(-1) ?? '', /Pi:\nok/u);
});

test('copies the active selection instead of the full chat', async t => {
  const {active, copy, copyKey, chat} = await openOverlay(t);
  active.mock.mockImplementation(() => true);

  chat.handleInput(copyKey);

  assert.equal(copy.mock.callCount(), 1);
});

test('shows non-Error failures in the transcript', async t => {
  const {chat, pending, render} = await openOverlay(t);
  pending.resolve('ok');
  await setImmediate();
  chat.handleInput('y');
  chat.handleInput('\r');

  await setImmediate();

  assert.match(render(), /failed again/u);
});

test('preserves multiline paste in the draft', async t => {
  const {chat, render} = await openOverlay(t);

  chat.handleInput('\u001B[200~alpha\nbeta\u001B[201~');

  assert.match(render(), /beta/u);
});

const openDraft = async (
  t: TestContext,
): Promise<{
  chat: Chat;
  render: () => string;
  ask: Mock<(question: string, update?: (s: string) => void) => Promise<string>>;
  controller: AbortController;
  done: Spy;
  redraw: Spy;
}> => {
  const custom = t.mock.fn();
  const done = t.mock.fn();
  const controller = new AbortController();
  const ctx = {ui: {custom}} as unknown as ExtensionContext;
  const screen = new TuiMainScreen({rows: 18, columns: 90} as Terminal);
  const redraw = t.mock.fn<() => void>();
  screen.requestRender = redraw;

  const keys = {
    getKeys: (): string[] => ['ctrl+x'],
    matches: (s: string, k: string): boolean => s === k,
  };

  const theme = {fg: (_: string, s: string): string => s};

  const ask = t.mock.fn((_q: string, update?: (s: string) => void) => {
    update?.('partial');
    return Promise.resolve(Array.from({length: 20}, (_, i) => `answer-${i}`).join('\n\n'));
  });

  await openChat(ctx, '', ask, controller);
  const [create, opts] = custom.mock.calls[0]?.arguments ?? [];
  const chat = create(screen, theme, keys, done);
  opts.onHandle({});
  chat.focused = true;
  chat.invalidate();
  const render = (): string => chat.render(90).join('\n');

  return {chat, render, ask, controller, done, redraw};
};

test('shows the prompt when the draft is empty', async t => {
  const {chat, render} = await openDraft(t);

  assert.ok(chat.focused);
  assert.match(render(), /Ask a side question/u);

  chat.handleInput('app.message.copy');
  chat.dispose();
});

test('navigates a long answer by page', async t => {
  const {chat, render} = await openDraft(t);
  chat.handleInput('q');

  chat.handleInput('\r');

  assert.match(render(), /Answering/u);

  await setImmediate();

  const bottom = render();

  assert.match(bottom, /PgUp/u);
  assert.match(bottom, /answer-19/u);

  chat.handleInput('tui.select.pageUp');

  const earlier = render();

  assert.match(earlier, /answer-14/u);
  assert.doesNotMatch(earlier, /answer-19/u);

  chat.handleInput('tui.select.pageDown');

  assert.match(render(), /answer-19/u);

  chat.dispose();
});

test('scrolls one line with the mouse wheel', async t => {
  const {chat, render} = await openDraft(t);
  chat.handleInput('q');
  chat.handleInput('\r');
  await setImmediate();

  render();

  assert.equal(chat.handleMouse({type: 'move'}), undefined);
  assert.deepEqual(chat.handleMouse({type: 'wheel', wheelDelta: -2}), {handled: true});
  assert.doesNotMatch(render(), /answer-19/u);
  assert.match(render(), /answer-18/u);

  chat.handleMouse({type: 'wheel'});
  chat.dispose();
});

test('cancel aborts pending work and ignores a late reply', async t => {
  const {chat, ask, controller, done, redraw} = await openDraft(t);
  chat.handleInput('q');
  chat.handleInput('\r');
  await setImmediate();
  const pending = Promise.withResolvers<string>();
  ask.mock.mockImplementationOnce(() => pending.promise);
  chat.handleInput('x');

  chat.handleInput('\r');

  assert.equal(ask.mock.callCount(), 2);
  assert.equal(done.mock.callCount(), 0);

  chat.handleInput('tui.select.cancel');

  assert.ok(controller.signal.aborted);

  assert.deepEqual(
    done.mock.calls.map(call => call.arguments),
    [[null]],
  );

  const calls = redraw.mock.callCount();
  pending.resolve('late reply');

  await setImmediate();

  assert.equal(redraw.mock.callCount(), calls);

  chat.dispose();

  assert.equal(done.mock.callCount(), 1);
});
