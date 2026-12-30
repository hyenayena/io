import assert from 'node:assert/strict';
import {mkdtemp, readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import type {EventBus} from '../../../src/api.js';
import {createCommand} from '../src/commands.js';
import {createConsoleOutput} from '../src/console.js';
import {IO_CHANGED_TOPIC, offerOutput, offerWaiting, waitingNow, type Output, type Waiting} from '../src/deps/chat.js';
import {checkCommandDocs} from '../src/deps/core.js';
import {noopLog} from '../src/deps/host.js';
import {createReach} from '../src/reach.js';
import {createSwitches} from '../src/switches.js';

function bus(): EventBus {
	const on = new Map<string, Set<(p: unknown) => void>>();
	return {
		emit: (t, p) => [...(on.get(t) ?? [])].forEach(cb => cb(p)),
		on(t, cb) {
			const set = on.get(t) ?? on.set(t, new Set()).get(t)!;
			set.add(cb);
			return () => void set.delete(cb);
		},
	};
}

const ask = (id: string, windows = 0): Waiting => ({
	id,
	from: 'Plans',
	request: {kind: 'question', id, seq: 1, questions: [{question: `Which ${id}?`, header: '', multiSelect: false, options: []}]},
	windows,
	answer: () => true,
});

async function setup(events = bus()) {
	const dir = await mkdtemp(path.join(os.tmpdir(), 'io-'));
	const waiting: Waiting[] = [];
	const shown: Record<string, string[]> = {};
	let released = 0;
	const out = (id: string, more: Partial<Output> = {}): Output => ({id, label: id, state: () => 'here', show: w => void (shown[id] = w.map(x => x.id)), release: () => void released++, ...more});
	offerWaiting(events, () => waiting);
	const switches = createSwitches(dir, noopLog);
	const reach = createReach({events, switches, log: noopLog, settleMs: 1});
	const command = createCommand({reach, switches, waiting: () => waitingNow(events)});
	const printed: string[] = [];
	const run = (...args: string[]) => command.run(args, {print: (t: string) => void printed.push(t), clear() {}, exit() {}, signal: new AbortController().signal} as never);
	const changed = async () => {
		events.emit(IO_CHANGED_TOPIC, undefined);
		await new Promise(r => setTimeout(r, 15));
	};
	return {events, dir, waiting, shown, out, reach, command, printed, run, changed, released: () => released};
}

test('what waits is shown on every output, whenever they came, and goes from all once answered', async () => {
	const t = await setup();
	offerOutput(t.events, t.out('broken', {show: () => assert.fail('it is off its feet')}));
	offerOutput(t.events, t.out('pin'));
	t.waiting.push(ask('a'));
	await t.changed();
	assert.deepEqual(t.shown, {pin: ['a']}, 'one that fails keeps no other from it');
	offerOutput(t.events, t.out('phone'));
	await t.changed();
	assert.deepEqual(t.shown, {pin: ['a'], phone: ['a']});
	t.waiting.length = 0;
	await t.changed();
	assert.deepEqual(t.shown, {pin: [], phone: []});
	t.reach.close();
	assert.equal(t.released(), 2 + 1);
	t.waiting.push(ask('b'));
	await t.changed();
	assert.deepEqual(t.shown, {pin: [], phone: []}, 'closed');
});

test('an output is on until the user switches it off, at once and in the settings; the console stays on', async () => {
	const t = await setup();
	offerOutput(t.events, t.out('pin'));
	offerOutput(t.events, t.out('console', {always: true}));
	t.waiting.push(ask('a'));
	await t.run('off', 'pin');
	assert.deepEqual(t.shown, {pin: [], console: ['a']});
	assert.deepEqual(JSON.parse(await readFile(path.join(t.dir, 'outputs.json'), 'utf8')), {off: ['pin']});
	const [pin, consoles] = t.command.settings!.settings;
	assert.equal(await pin!.get(), 'off');
	assert.ok(consoles!.readOnly);
	await pin!.set('on');
	assert.deepEqual(t.shown['pin'], ['a']);
	await assert.rejects(async () => t.run('off', 'console'), /always on/);
	await assert.rejects(async () => t.run('off', 'fax'), /No output "fax"/);
	t.printed.length = 0;
	await t.run('status');
	assert.match(t.printed.join('\n'), /pin[\s\S]*Plans: Which a\?/);
});

test('the console tells a question no window shows once, and every app that starts while it waits', () => {
	const events = bus();
	const notices: {text: string; needs?: true}[] = [];
	events.on('yena.notice', p => notices.push(p as never));
	const alerts = (): string[] => {
		const got: string[] = [];
		events.emit('yena.alerts', {add: (n: {text: string}) => got.push(n.text)});
		return got;
	};
	const c = createConsoleOutput(events);
	assert.deepEqual(alerts(), []);
	c.output.show([ask('a'), ask('seen', 1)]);
	c.output.show([ask('a'), ask('seen', 1)]);
	assert.deepEqual(notices.map(n => n.text), ['Plans waits for your answer: Which a?']);
	assert.equal(notices[0]!.needs, true);
	assert.deepEqual(alerts(), ['Plans waits for your answer']);
	c.output.show([ask('a'), ask('seen')]);
	assert.equal(notices.length, 2, 'its window closed without an answer');
	assert.deepEqual(alerts(), ['2 questions wait for your answer: Plans']);
	c.output.show([]);
	assert.deepEqual(alerts(), []);
	c.close();
});

test('the command describes itself', async () => {
	assert.deepEqual(checkCommandDocs((await setup()).command), []);
});
