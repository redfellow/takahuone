import { useEffect, useState, type ReactElement } from "react";
import { advance, learn, NOTHING_LEARNT, type Lesson, type Progress } from "./lessons";
import { FI } from "./strings.fi";
import { usePreference, stored } from "./ui";

/** What this browser knows about a person's experience of a game, and whether they want to be guided through it. */
export interface Teaching { readonly played: boolean; readonly tutorial: boolean; readonly setTutorial: (tutorial: boolean) => void }
/** The tutorial is on until the person has played a match to its end, unless they have chosen otherwise. */
export function useTeaching(gameId: string, finished: boolean): Teaching {
	const [played, setPlayed] = usePreference(`${gameId}:played`, false);
	const [chosen, setChosen] = useState(stored(`${gameId}:tutorial`));
	useEffect(function () { if (finished && !played) { setPlayed(true); } });
	function setTutorial(tutorial: boolean): void { localStorage.setItem(`${gameId}:tutorial`, String(tutorial)); setChosen(String(tutorial)); }
	return { played, tutorial: chosen ? chosen === "true" : !played, setTutorial };
}

export function TutorialChoice({ teaching }: { teaching: Teaching }): ReactElement {
	return <label className="check"><input type="checkbox" checked={teaching.tutorial} onChange={event => teaching.setTutorial(event.target.checked)} /> {FI.tutorial.choice}</label>;
}

/** The rules in a few lines, open on a person's first visit to the game's lobby. */
export function QuickRules({ gameId, lines, teaching, tutorial }: { gameId: string; lines: readonly string[]; teaching: Teaching; tutorial: boolean }): ReactElement {
	const seen = `${gameId}:rules-seen`;
	const [open, setOpen] = useState(() => !teaching.played && stored(seen) !== "true");
	useEffect(function () { localStorage.setItem(seen, "true"); }, [seen]);
	return <details className="quick-rules" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
		<summary className="quick-rules__title">{FI.tutorial.quickRules}</summary>
		<ol className="quick-rules__lines">{lines.map(line => <li key={line}>{line}</li>)}</ol>
		{tutorial && <TutorialChoice teaching={teaching} />}
	</details>;
}

function storedProgress(key: string): Progress {
	return { ...NOTHING_LEARNT, seen: (sessionStorage.getItem(key) ?? "").split(",").filter(Boolean) };
}
interface TutorialProps<Context> { lessons: readonly Lesson<Context>[]; context: Context; /** Names the viewer's present choice. */ moment: string; matchId: string; stop: () => void }
/** Explains the game while it is played: one lesson at a time, when the match first gives a reason to. Nobody else notices or waits. */
export function Tutorial<Context>({ lessons, context, moment, matchId, stop }: TutorialProps<Context>): ReactElement | null {
	const key = `takahuone:lessons:${matchId}`;
	const [progress, setProgress] = useState(() => storedProgress(key));
	useEffect(function () { setProgress(current => advance(lessons, context, moment, current)); }, [lessons, context, moment, progress]);
	useEffect(function () { sessionStorage.setItem(key, progress.seen.join(",")); }, [key, progress.seen]);
	const lesson = lessons.find(candidate => candidate.id === progress.current);
	return <aside className="lesson-holder" aria-label={FI.tutorial.label} aria-live="polite">{lesson && <div key={lesson.id} className="lesson">
		<strong className="lesson__title">{lesson.title}</strong>
		<p className="lesson__text">{lesson.text}</p>
		<div className="lesson__actions">
			<button type="button" className="button button--compact lesson__learnt" onClick={() => setProgress(learn)}>{FI.tutorial.learnt}</button>
			<button type="button" className="text-button lesson__stop" onClick={stop}>{FI.tutorial.stop}</button>
		</div>
	</div>}</aside>;
}
