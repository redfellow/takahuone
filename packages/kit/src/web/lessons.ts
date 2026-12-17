/** One thing the tutorial explains, when the match first gives a reason to. */
export interface Lesson<Context> {
	readonly id: string;
	readonly title: string;
	readonly text: string;
	/** It helps with the choice the viewer has to make now, so it goes away once they have chosen. Other lessons stay until they are dismissed. */
	readonly choice?: boolean;
	readonly when: (context: Context) => boolean;
}
export interface Progress { readonly seen: readonly string[]; readonly current: string | null; readonly moment: string }
export const NOTHING_LEARNT: Progress = { seen: [], current: null, moment: "" };

/** Dismisses the lesson on show. */
export function learn(progress: Progress): Progress {
	return progress.current === null ? progress : { ...progress, seen: [...progress.seen, progress.current], current: null };
}
/** The lesson to show now. `moment` names the viewer's present choice and changes when they have made it. */
export function advance<Context>(lessons: readonly Lesson<Context>[], context: Context, moment: string, progress: Progress): Progress {
	const shown = lessons.find(lesson => lesson.id === progress.current);
	const { seen, current } = shown?.choice && moment !== progress.moment ? learn(progress) : progress;
	const next = current ?? lessons.find(lesson => !seen.includes(lesson.id) && lesson.when(context))?.id ?? null;
	return next === progress.current && seen === progress.seen && moment === progress.moment ? progress : { seen, current: next, moment };
}
