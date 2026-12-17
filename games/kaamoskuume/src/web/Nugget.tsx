import type { ReactElement } from "react";
import { asset } from "./assets";
import { FI } from "./strings.fi";

/** The level as dots. Digits are kept for points, so that a level is never read as a value. */
export function Level({ level }: { level: number }): ReactElement {
	return <span className={`level level--${level}`} aria-hidden="true">{Array.from({ length: level }, (_, index) => <i key={index} />)}</span>;
}
/** What a stash holds: one dot in the shade of its level for each gold, in the order they were buried. */
export function StashDots({ levels }: { levels: readonly number[] }): ReactElement {
	return <span className="stash-dots" aria-hidden="true">{levels.map((level, index) => <i key={index} className={`stash-dots__gold stash-dots__gold--${level}`} />)}</span>;
}
/** A gold piece or a stash in a list. It shows its level, or its points once they are known. */
export function Nugget({ levels, value }: { levels: readonly number[]; value?: number }): ReactElement {
	const stash = levels.length > 1;
	return <span className={`nugget${stash ? " nugget--stash" : ""}`} title={value === undefined ? FI.piece(levels) : FI.results.points(value)} aria-hidden="true">
		<img className="nugget__picture" src={asset(stash ? "art/stash.webp" : `art/gold-${levels[0] ?? 1}.webp`)} alt="" draggable={false} />
		{value !== undefined ? <b className="nugget__value">{value}</b> : stash ? <StashDots levels={levels} /> : <Level level={levels[0] ?? 1} />}
	</span>;
}
