import type {ModulePlugin} from '../../../src/api.js';
import {createCommand} from './commands.js';
import {createConsoleOutput} from './console.js';
import {offerOutput, waitingNow} from './deps/chat.js';
import {noopLog} from './deps/host.js';
import {createReach} from './reach.js';
import {createSwitches} from './switches.js';

const plugin: ModulePlugin = host => {
	const log = host.log ?? noopLog;
	const {events} = host;
	const switches = createSwitches(host.dataDir, log);
	const consoles = createConsoleOutput(events);
	const offOutput = offerOutput(events, consoles.output);
	const reach = createReach({events, switches, log});
	host.onDispose?.(() => {
		reach.close();
		offOutput();
		consoles.close();
	});
	return [createCommand({reach, switches, waiting: () => waitingNow(events)})];
};

export default plugin;
