import {readFileSync} from 'node:fs';
import path from 'node:path';
import type {Logger, SettingsTab} from '../../../src/api.js';
import {writeFileAtomic} from './deps/host.js';
import type {Reach} from './reach.js';

/** The outputs the user switched off. A new output is on until they do. */
export type Switches = {off(): string[]; set(id: string, on: boolean): Promise<void>};

export function createSwitches(dir: string, log: Logger): Switches {
	const file = path.join(dir, 'outputs.json');
	// `last` counts while the file cannot be read.
	let last: string[] = [];
	const off = (): string[] => {
		try {
			const v = JSON.parse(readFileSync(file, 'utf8')) as {off?: unknown};
			last = Array.isArray(v.off) ? v.off.filter((x): x is string => typeof x === 'string') : [];
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code === 'ENOENT') last = [];
			else log.warn('output settings unreadable; the last known ones count', {err});
		}
		return last;
	};
	return {
		off,
		async set(id, on) {
			const rest = off().filter(x => x !== id);
			await writeFileAtomic(file, `${JSON.stringify({off: on ? rest : [...rest, id]})}\n`);
			log.info('output switched', {output: id, on});
		},
	};
}

const ON = {value: 'on', label: 'On'};
const OFF = {value: 'off', label: 'Off', description: 'questions and permissions are not shown there'};

export function outputsTab(reach: Reach, turn: (id: string, on: boolean) => Promise<void>): SettingsTab {
	return {
		title: 'Input and output',
		// Read at each look: a module installed since may have brought one.
		get settings() {
			return reach.outputs().map(o => ({
				key: o.id,
				label: o.label,
				...(o.description !== undefined && {description: o.description}),
				options: o.always ? [ON] : [ON, OFF],
				...(o.always && {readOnly: `${o.label} is always on`}),
				get: () => (reach.isOn(o) ? 'on' : 'off'),
				set: (value: string) => turn(o.id, value === 'on'),
			}));
		},
	};
}
