import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BatchEditCommand, MoveCommand, SetCommand, type CommandArguments, type CommandProvider,
  type EditorSession, type Plugin, type PluginContext,
} from '../src/api/index.js';
import { Runtime } from '../src/host/Runtime.js';

/** This optional command needs only the public API. It knows nothing about undo or the CLI. */
class Accent implements CommandProvider, Plugin {
  readonly name = 'accent';
  readonly syntax = 'accent <id> <color>';
  activate(ctx: PluginContext) { ctx.registerCommand(this); }
  create(args: CommandArguments, { edits }: Pick<EditorSession, 'edits'>) {
    args.expect(2);
    const id = args.string(0);
    return new BatchEditCommand(edits, 'accent', [
      new MoveCommand(edits, id, 5, 0),
      new SetCommand(edits, id, 'fill', args.string(1)),
    ]);
  }
}

async function fixture() {
  const runtime = await Runtime.create();
  await runtime.loadCode();
  await runtime.dispatcher.execute('init');
  await runtime.dispatcher.execute('create box b 10 10 100 60 "B"');
  return runtime;
}

test('a plugin cannot commit a nested edit or change history during execution, undo or redo', async () => {
  const { session } = await fixture();
  const x = () => session.document.find('b-rect').attributes().x;
  const counts = () => [session.history.undoCount, session.history.redoCount];
  const before = counts();
  let nested: (() => void) | undefined;
  class PluginMove extends MoveCommand {
    override execute(): string {
      const result = super.execute();
      nested?.();
      return result;
    }
    override undo(): string {
      nested?.();
      return super.undo();
    }
  }
  const move = new PluginMove(session.edits, 'b', 5, 0);
  nested = () => session.execute(new MoveCommand(session.edits, 'b', 30, 0));
  assert.throws(() => session.execute(move), /command in progress/);
  assert.equal(x(), '10');
  assert.deepEqual(counts(), before);

  nested = undefined;
  session.execute(move);
  const afterMove = counts();
  nested = () => session.redo();
  assert.throws(() => session.undo(), /command in progress/);
  assert.equal(x(), '15');
  assert.deepEqual(counts(), afterMove);
  nested = undefined;
  session.undo();
  const afterUndo = counts();
  nested = () => session.undo();
  assert.throws(() => session.redo(), /command in progress/);
  assert.equal(x(), '10');
  assert.deepEqual(counts(), afterUndo);
  nested = undefined;
  session.redo();
  assert.equal(x(), '15');
  assert.deepEqual(counts(), afterMove);
});

test('optional composite command uses ordinary registration, help, box semantics and one undo slot', async () => {
  const { registry, session, dispatcher } = await fixture();
  const execute = (line: string) => dispatcher.execute(line);
  assert.match(await execute('accent b red'), /unknown command/);
  await registry.activate(new Accent(), { name: 'example', contributes: { commands: ['accent'] } });
  assert.match(await execute('help'), /accent <id> <color>/);
  const body = session.document.find('b-rect');
  const before = body.attributes();
  const count = session.history.undoCount;
  assert.equal(await execute('accent b red'), 'accent');
  assert.deepEqual(body.attributes(), { ...before, x: '15', fill: 'red' });
  assert.equal(session.history.undoCount, count + 1);
  assert.equal(await execute('undo'), 'accent undone');
  assert.deepEqual(body.attributes(), before);
  assert.equal(await execute('redo'), 'accent');
  assert.deepEqual(body.attributes(), { ...before, x: '15', fill: 'red' });
  assert.equal(session.document.find('b-rect'), body);
  assert.match(await (await fixture()).dispatcher.execute('accent b red'), /unknown command/);
});

test('failed second step rolls back the first and preserves redo, including failures during replay', async () => {
  const { session, registry, dispatcher } = await fixture();
  await registry.activate(new Accent(), { name: 'example', contributes: { commands: ['accent'] } });
  const before = await dispatcher.execute('tree');
  await dispatcher.execute('accent b red');
  await dispatcher.execute('undo');
  const counts = [session.history.undoCount, session.history.redoCount];
  // Deliberately introduce a second matching handler after undo.
  await registry.activate({ activate(ctx) {
    ctx.registerAttribute({ name: 'conflict', handles: () => true, apply() { throw new Error('unreachable'); } });
  } }, { name: 'conflict', contributes: { attributes: ['conflict'] } });
  for (const line of ['accent b red', 'redo']) {
    assert.match(await dispatcher.execute(line), /ambiguous attribute handlers/);
    assert.equal(await dispatcher.execute('tree'), before);
    assert.deepEqual([session.history.undoCount, session.history.redoCount], counts);
  }
});

test('batches can be reused and nested, and reject empty and cross-session edits', async () => {
  const { session } = await fixture();
  const other = (await fixture()).session;
  const move = new MoveCommand(session.edits, 'b', 1, 0);
  const batch = new BatchEditCommand(session.edits, 'twice', [move, move]);
  const nested = new BatchEditCommand(session.edits, 'four', [batch, batch]);
  const x = (s: EditorSession) => s.document.find('b-rect').attributes().x;
  session.execute(nested);
  session.execute(nested);
  assert.equal(x(session), '18');
  session.undo();
  assert.equal(x(session), '14');
  session.undo();
  assert.throws(() => session.execute(new BatchEditCommand(session.edits, 'empty', [])), /empty/);
  assert.throws(() => session.execute(new BatchEditCommand(session.edits, 'bad', [
    batch, new MoveCommand(other.edits, 'b', 100, 0),
  ])), /span sessions/);
  assert.equal(x(session), '10');
  assert.equal(x(other), '10');
  assert.equal(session.history.redoCount, 2);
});

test('malformed extension results cannot lock the executor or shadow a valid SVG tag', async () => {
  const { registry, dispatcher, session } = await fixture();
  await assert.rejects(registry.activate(new Accent(), { name: 'typo', contributes: { commmands: ['accent'] } as never }),
    /unknown contribution category/);
  await registry.activate({ activate(ctx) {
    ctx.registerCommand({ name: 'missing', syntax: 'missing', create: () => undefined as never });
    ctx.registerCommand({ name: 'malformed', syntax: 'malformed', create: () => ({ execute: () => 42 as never }) });
    ctx.registerAttribute({ name: 'async-match', handles: () => Promise.resolve(false) as never, apply() { throw new Error('unreachable'); } });
  } }, { name: 'bad', contributes: { commands: ['missing', 'malformed'], attributes: ['async-match'] } });
  assert.match(await dispatcher.execute('missing'), /invalid command provider result/);
  assert.match(await dispatcher.execute('malformed'), /invalid command result/);
  assert.match(await dispatcher.execute('set b fill green'), /must be synchronous/);
  assert.match(await dispatcher.execute('tree'), /g#b/);
  assert.throws(() => session.shapes.fromSvg('rect', 'r', { 'data-kind': 'circle' }, ''), /cannot be read/);
});

test('invalid edit feedback after mutation rolls back a single command, a batch child and redo', async () => {
  const { session } = await fixture();
  const x = () => session.document.find('b-rect').attributes().x;
  const count = session.history.undoCount;
  let result: 'ok' | 'malformed' | 'error' = 'malformed';
  class BadMove extends MoveCommand {
    override newExecution() { return new BadMove(this.receiver, 'b', 1, 0); }
    override execute(): string {
      const message = super.execute();
      if (result === 'error') throw new Error('error after mutation');
      return result === 'ok' ? message : Promise.resolve(message) as never;
    }
  }
  const move = new BadMove(session.edits, 'b', 1, 0);
  const batch = new BatchEditCommand(session.edits, 'combined', [new MoveCommand(session.edits, 'b', 5, 0), move]);
  for (const command of [move, batch]) {
    assert.throws(() => session.execute(command), /synchronous/);
    assert.equal(x(), '10');
    assert.equal(session.history.undoCount, count);
  }
  result = 'ok';
  session.execute(move);
  session.undo();
  result = 'error';
  assert.throws(() => session.redo(), /error after mutation/);
  assert.equal(x(), '10');
  assert.equal(session.history.redoCount, 1);
  result = 'ok';
  session.redo();
  assert.equal(x(), '11');
  const other = (await fixture()).session;
  assert.throws(() => other.execute(move), /span sessions/);
  assert.equal(x(), '11');
});

test('inherited style order and unset values survive import, clone, failed edit and undo', async () => {
  const { session, dispatcher } = await fixture();
  await dispatcher.execute('create rect r 1 2 3 4');
  const shape = session.document.find('r');
  const before = shape.attributes();
  const edits = session.edits;
  const setStyles = new BatchEditCommand(edits, 'styles', [
    new SetCommand(edits, 'r', 'stroke-width', '2.50'),
    new SetCommand(edits, 'r', 'stroke', 'blue'),
    new SetCommand(edits, 'r', 'fill', 'red'),
  ]);
  session.execute(setStyles);
  const expected = { ...before, fill: 'red', stroke: 'blue', 'stroke-width': '2.5' };
  assert.deepEqual(Object.entries(shape.clone().attributes()), Object.entries(expected));
  assert.match(await dispatcher.execute('set r stroke-width -1'), /non-negative/);
  assert.match(await dispatcher.execute('set r constructor invalid'), /unknown attribute/);
  assert.deepEqual(shape.attributes(), expected);
  session.undo();
  assert.deepEqual(shape.attributes(), before);
  session.redo();
  assert.deepEqual(Object.entries(shape.attributes()), Object.entries(expected));
});
