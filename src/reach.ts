import type {EventBus, Logger} from '../../../src/api.js';
import {IO_CHANGED_TOPIC, outputsNow, waitingNow, type Output} from './deps/chat.js';
import type {Switches} from './switches.js';

/** Changes come in bursts, some a moment before the list has them. */
const SETTLE_MS = 50;

export type Reach = {isOn(o: Output): boolean; outputs(): Output[]; update(): void; close(): void};

/** Shows what waits for the user on every output that is on, each time something changes. There is no time limit. */
export function createReach({events, switches, log, settleMs = SETTLE_MS}: {events: EventBus; switches: Switches; log: Logger; settleMs?: number}): Reach {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const isOn = (o: Output): boolean => o.always === true || !switches.off().includes(o.id);
	// The first one of a name counts, so a setting never stands for two.
	const outputs = (): Output[] => [...new Map(outputsNow(events).reverse().map(o => [o.id, o])).values()].reverse();
	const update = (): void => {
		const waiting = waitingNow(events);
		for (const o of outputs()) {
			// One that fails must not keep the others from reaching the user.
			try {
				o.show(isOn(o) ? waiting : []);
			} catch (err) {
				log.warn('output failed', {output: o.id, err});
			}
		}
	};
	const offChanged = events.on(IO_CHANGED_TOPIC, () => {
		timer ??= setTimeout(() => {
			timer = undefined;
			update();
		}, settleMs);
	});
	return {
		isOn,
		outputs,
		update,
		close() {
			offChanged();
			clearTimeout(timer);
			for (const o of outputs()) o.release?.();
		},
	};
}
