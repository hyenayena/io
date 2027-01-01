import type {Command} from '../../../src/api.js';
import type {Waiting} from './deps/chat.js';
import {commandError, printStyled, sanitizeText, table} from './deps/core.js';
import type {Reach} from './reach.js';
import {outputsTab, type Switches} from './switches.js';
import {nameOf, questionOf} from './words.js';

export type CommandDeps = {reach: Reach; switches: Switches; waiting: () => readonly Waiting[]};

export function createCommand({reach, switches, waiting}: CommandDeps): Command {
	const turn = async (id: string, on: boolean): Promise<void> => {
		const output = reach.outputs().find(o => o.id === id);
		if (!output) throw commandError('not-found', `No output "${sanitizeText(id, 40)}" (${reach.outputs().map(o => o.id).join(', ')})`);
		if (output.always && !on) throw commandError('invalid', `${output.label} is always on`);
		await switches.set(id, on);
		reach.update();
	};
	const arg = [{name: 'output', description: 'Its name, as io status shows it'}];
	return {
		name: 'io',
		description: 'The outputs yena reaches you on when work needs your answer',
		usage: 'io <subcommand>',
		args: [{name: 'subcommand', description: 'What to do'}],
		service: true,
		autostart: true,
		agent: 'safe',
		settings: outputsTab(reach, turn),
		subcommands: [
			{name: 'status', usage: 'io status', description: 'The outputs, and what waits for your answer', agent: 'safe'},
			{name: 'on', usage: 'io on <output>', description: 'Shows questions and permissions on this output too', agent: 'confirm', args: arg},
			{name: 'off', usage: 'io off <output>', description: 'Shows none on it; the console cannot be switched off', agent: 'confirm', args: arg},
		],
		run: async ([sub, ...args], ctx) => {
			// The service starts it so; what already waits is shown then.
			if (sub === undefined && !ctx.signal) return reach.update();
			if (sub === 'on' || sub === 'off') {
				if (args.length !== 1) throw commandError('usage', `Usage: io ${sub} <output>`);
				await turn(args[0]!, sub === 'on');
				return ctx.print(`${args[0]} is ${sub} now.`);
			}
			if ((sub !== undefined && sub !== 'status') || args.length > 0) throw commandError('usage', 'Usage: io [status | on <output> | off <output>]');
			printStyled(ctx, [table(reach.outputs().map(o => [o.id, reach.isOn(o) ? 'on' : 'off', sanitizeText(o.state(), 80)]), {head: ['Output', 'Used', 'Now']})]);
			const list = waiting();
			ctx.print(list.length === 0 ? 'Nothing waits for your answer.' : 'Waiting for your answer:');
			for (const w of list) ctx.print(`  ${nameOf(w)}: ${questionOf(w)}`);
		},
	};
}
