import { useState, type ReactElement, type ReactNode } from "react";
import { forecast, stepRange } from "../rules/forecast";
import { layOnto, weightOf, type GameAction } from "../rules/index";
import type { PublicMatch, PublicSeat } from "../rules/view";
import { asset } from "./assets";
import { GearIcons } from "./Gear";
import { Nugget } from "./Nugget";
import type { Stage } from "./playback";
import { FI } from "./strings.fi";

function Dice({ roll, idle }: { roll: Stage["roll"]; idle: boolean }): ReactElement {
	return <span className={`dice${roll?.rolling ? " dice--rolling" : ""}${idle ? " dice--idle" : ""}`} key={roll?.key} aria-hidden="true">
		{(roll?.dice ?? [1, 1]).map((face, index) => <span key={index} className={`dice__die dice__die--${face}`} />)}
	</span>;
}

/** The dice, less the load, make the steps: the same sum before the roll, as a range, and after it. */
function Throw({ match, active, roll }: { match: PublicMatch; active: PublicSeat; roll: Stage["roll"] }): ReactElement {
	// Dice from an earlier turn only lie there; they say nothing about this one.
	const turnBegan = match.log.findLast(event => event.type === "turn" || event.type === "expedition")?.number ?? 0;
	const thrown = roll && roll.key > turnBegan ? roll : null;
	const load = match.log.findLast(event => event.type === "roll" && event.number === thrown?.key);
	const weight = load?.type === "roll" ? load.load : weightOf(active.load.length, match.pocket);
	const gear = load?.type === "roll" ? load.gear ?? 0 : match.gear;
	const [least, most] = stepRange(match, active.load.length);
	const steps = thrown ? `${Math.max(0, thrown.dice.reduce((sum, die) => sum + die, 0) + gear - weight)}` : `${least}–${most}`;
	return <div className="throw" role="img" aria-label={FI.table.throwSum(gear, weight, thrown?.rolling ? "?" : steps)}>
		<Dice roll={roll} idle={!thrown} />
		{gear > 0 && <span className="throw__part throw__part--gear"><strong>+{gear}</strong><GearIcons steps={gear} /></span>}
		<span className={`throw__part${weight ? " throw__part--load" : ""}`}><strong>{weight ? `−${weight}` : "0"}</strong><small>{FI.table.loadWord}</small></span>
		<span className="throw__part throw__part--steps"><strong>= {thrown?.rolling ? "?" : steps}</strong><small>{FI.table.stepsWord}</small></span>
	</div>;
}

/** The player picks their pieces in the order they are buried, and sees the stashes grow at the far end of the trail. The last piece needs no click. */
function BurialChoice({ match, seat, busy, act }: { match: PublicMatch; seat: PublicSeat; busy: boolean; act: (action: GameAction) => void }): ReactElement {
	const [order, setOrder] = useState<number[]>([]);
	function add(piece: number): void {
		const next = [...order, piece];
		const left = seat.load.map((_, index) => index).filter(index => !next.includes(index));
		setOrder(left.length === 1 ? [...next, left[0]!] : next);
	}
	const stashes = match.buried.map(stash => stash.map(level => ({ level, mine: false })));
	for (const index of order) { layOnto(stashes, seat.load[index]!.map(level => ({ level, mine: true })), match.stashSize); }
	return <div className="burial">
		<p className="turn__facts">{FI.table.bury}</p>
		<div className="burial__pick">
			<strong className="burial__label">{FI.table.buryPick}</strong>
			<div className="turn__choices">{seat.load.map(function (piece, index) {
				const position = order.indexOf(index);
				return <button key={index} type="button" className="button turn__piece" aria-pressed={position >= 0} disabled={busy || position >= 0} onClick={() => add(index)} aria-label={FI.piece(piece)}>
					<Nugget levels={piece} />{position >= 0 && <span className="turn__order">{position + 1}.</span>}
				</button>;
			})}</div>
		</div>
		<div className="burial__pick">
			<strong className="burial__label">{FI.table.buryPreview}</strong>
			<ol className="burial__stashes">
				<li className="burial__way" aria-hidden="true">{FI.table.buryNear}</li>
				{stashes.map((stash, index) => <li key={index} className="burial__stash" aria-label={FI.table.stashPreview(index + 1, stash.map(gold => gold.level))}>
					{stash.map((gold, place) => <span key={place} className={`burial__gold${gold.mine ? " burial__gold--mine" : ""}`}><Nugget levels={[gold.level]} /></span>)}
					{Array.from({ length: match.stashSize - stash.length }, (_, empty) => <span key={`empty-${empty}`} className="burial__gold burial__gold--empty" />)}
				</li>)}
				{stashes.length === 0 && <li className="burial__stash">{Array.from({ length: match.stashSize }, (_, empty) => <span key={empty} className="burial__gold burial__gold--empty" />)}</li>}
				<li className="burial__way" aria-hidden="true">{FI.table.buryFar}</li>
			</ol>
		</div>
		<div className="turn__choices">
			<button type="button" className="button button--primary" disabled={busy || order.length < seat.load.length} onClick={() => act({ type: "bury", order })}>{FI.table.buryButton}</button>
			<button type="button" className="button button--quiet" disabled={busy || order.length === 0} onClick={() => setOrder([])}>{FI.table.buryClear}</button>
		</div>
	</div>;
}

interface TurnPanelProps { match: PublicMatch; active: PublicSeat; mine: boolean; watching: boolean; busy: boolean; roll: Stage["roll"]; act: (action: GameAction) => void; children?: ReactNode }
/** Whose turn it is, the dice, and the legal choices of the player in turn. `children` are the host's own controls. */
export function TurnPanel({ match, active, mine, watching, busy, roll, act, children }: TurnPanelProps): ReactElement {
	const { phase } = match.turn;
	const here = active.place === null ? null : match.trail[active.place] ?? null;
	const turn = match.log.findLast(event => event.type === "turn");
	const burnt = turn?.type === "turn" && turn.seatId === active.id ? turn.burnt : 0;
	const way = forecast(match, active);
	return <section className={`turn turn--${phase}${mine ? " turn--mine" : ""}${match.lastTurn ? " turn--last" : ""}`}>
		{phase !== "bury" && <Throw match={match} active={active} roll={roll} />}
		<div className="turn__who">
			<h2 className="turn__title">{mine ? FI.table.yourTurn : FI.table.turnOf(active.name)}</h2>
			{phase !== "bury" && burnt > 0 && <p className="turn__burnt"><img src={asset("art/torch.webp")} alt="" /> {FI.table.burnt(burnt)}</p>}
			{!mine && <p className="turn__facts">{FI.table.deciding[phase]}{watching ? ` ${FI.table.watching}` : ""}</p>}
			{mine && phase === "dig" && <p className="turn__facts">{here ? FI.table.onGold(FI.piece(here)) : FI.table.onPit}</p>}
		</div>
		{mine && phase === "roll" && !match.lastTurn && way?.late && <p className="turn__late">{FI.table.late}</p>}
		{match.lastTurn && <p className="turn__last" role="status">{FI.table.lastTurn}</p>}
		{mine && phase === "roll" && <div className="turn__choices">
			{active.place === null || active.turned
				? <button type="button" className="button button--primary button--large" disabled={busy} onClick={() => act({ type: "roll", turnBack: false })}>{active.turned ? FI.table.homewards : FI.table.leaveCabin}</button>
				: <>
					<button type="button" className="button button--primary button--large" disabled={busy} onClick={() => act({ type: "roll", turnBack: false })}>{FI.table.deeper}</button>
					<button type="button" className="button button--home button--large" disabled={busy} onClick={() => act({ type: "roll", turnBack: true })}>{FI.table.turnBack}</button>
				</>}
		</div>}
		{mine && phase === "dig" && <div className="turn__choices">
			{here
				? <>
					<button type="button" className="button button--primary button--large" disabled={busy} onClick={() => act({ type: "take" })}><Nugget levels={here} /><span>{here.length > 1 ? FI.table.takeStash : FI.table.take}<small className="button__note">{FI.table.takeCost(weightOf(active.load.length + 1, match.pocket))}</small></span></button>
					<button type="button" className="button button--large" disabled={busy} onClick={() => act({ type: "leave" })}>{FI.table.leave}</button>
				</>
				: <>
					<button type="button" className="button button--primary button--large" disabled={busy} onClick={() => act({ type: "leave" })}>{FI.table.keepAll}</button>
					{active.load.map((piece, index) => <button key={index} type="button" className="button turn__piece" disabled={busy} onClick={() => act({ type: "drop", piece: index })} aria-label={FI.table.drop(FI.piece(piece))} title={FI.table.drop(FI.piece(piece))}><Nugget levels={piece} /></button>)}
				</>}
		</div>}
		{mine && phase === "bury" && <BurialChoice key={match.expedition} match={match} seat={active} busy={busy} act={act} />}
		{children}
	</section>;
}
