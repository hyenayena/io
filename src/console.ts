import type {EventBus} from '../../../src/api.js';
import type {Output, Waiting} from './deps/chat.js';
import {nameOf, questionOf} from './words.js';

/** Topics of yenapi: a notice for every yena app now, and what an app that has just started is told. */
const NOTICE_TOPIC = 'yena.notice';
const ALERTS_TOPIC = 'yena.alerts';
const OPEN_IT = 'chat resume opens it';

type Notice = {text: string; detail: string; needs: true};

/**
 * The consoles on the user's computers. A question that a window shows already is not told again; any other is told once
 * to every app, and to each app that starts while it still waits.
 */
export function createConsoleOutput(events: EventBus): {output: Output; close(): void} {
	let waiting: readonly Waiting[] = [];
	const told = new Set<string>();
	const unseen = (): Waiting[] => waiting.filter(w => w.windows === 0);
	const off = events.on(ALERTS_TOPIC, p => {
		const list = unseen();
		if (list.length === 0) return;
		const names = [...new Set(list.map(nameOf))].slice(0, 3).join(', ');
		const notice: Notice = {text: list.length === 1 ? `${names} waits for your answer` : `${list.length} questions wait for your answer: ${names}`, detail: OPEN_IT, needs: true};
		(p as {add(n: Notice): void}).add(notice);
	});
	return {
		output: {
			id: 'console',
			label: 'Console',
			description: 'The yena app on your computers: a line, a desktop notification, and the list when you come back',
			always: true,
			state: () => 'always on',
			show(next) {
				waiting = next;
				const ids = new Set(next.map(w => w.id));
				for (const id of told) if (!ids.has(id)) told.delete(id);
				for (const w of unseen()) {
					if (told.has(w.id)) continue;
					told.add(w.id);
					const notice: Notice = {text: `${nameOf(w)} waits for your answer: ${questionOf(w)}`, detail: OPEN_IT, needs: true};
					events.emit(NOTICE_TOPIC, notice);
				}
			},
		},
		close: off,
	};
}
