import type {Waiting} from './deps/chat.js';
import {sanitizeText} from './deps/core.js';

/** What is asked, in one line. */
export function questionOf({request: r}: Pick<Waiting, 'request'>): string {
	if (r.kind === 'question') return sanitizeText(r.questions.map(q => q.question).join(' / '), 240);
	const what = r.input['command'] ?? r.path ?? r.input['url'];
	return sanitizeText(`May it use ${r.toolName}${typeof what === 'string' ? `: ${what}` : '?'}`, 240);
}

export const nameOf = (w: Pick<Waiting, 'from'>): string => sanitizeText(w.from, 80) || 'A chat';
