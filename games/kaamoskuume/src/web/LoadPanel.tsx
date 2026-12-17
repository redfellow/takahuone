import type { ReactElement } from "react";
import { forecast, stepRange } from "../rules/forecast";
import type { PublicMatch, PublicSeat } from "../rules/view";
import { asset } from "./assets";
import { Nugget } from "./Nugget";
import { FI } from "./strings.fi";

/** What the gold on a prospector's back costs: torches at the start of each turn, steps from each roll, and whether the light lasts home. */
export function LoadPanel({ match, seat, mine }: { match: PublicMatch; seat: PublicSeat; mine: boolean }): ReactElement {
	const weight = seat.load.length;
	const [least, most] = stepRange(match, weight);
	const way = forecast(match, seat);
	const fullest = match.rollRange[1];
	const together = match.seats.reduce((sum, other) => sum + (other.removed || other.back ? 0 : other.load.length), 0);
	const onGold = match.turn.seatId === seat.id && match.turn.phase === "dig" && seat.place !== null && match.trail[seat.place] !== null;
	const longest = way ? Math.max(way.turns, Math.min(way.rounds, way.turns * 2)) : 1;
	const now = weight ? `−${weight}` : "0";
	function cost(next: number): string { return onGold ? `${now} → −${next}` : now; }
	return <section className="load" aria-label={mine ? FI.load.mine : FI.load.of(seat.name)}>
		<h2 className="load__title">{mine ? FI.load.mine : FI.load.of(seat.name)}</h2>
		<div className="load__gold">{weight ? seat.load.map((piece, index) => <Nugget key={index} levels={piece} />) : <span className="load__none">{FI.load.none}</span>}</div>
		<dl className="load__costs">
			<div className={`load__cost${weight ? " load__cost--on" : ""}`}><dt><img src={asset("art/torch.webp")} alt="" />{FI.load.torches}</dt><dd>{cost(weight + 1)}</dd></div>
			<div className={`load__cost${weight ? " load__cost--on" : ""}`}><dt><span className="load__boot" aria-hidden="true">🥾</span>{FI.load.steps}</dt><dd>{cost(weight + 1)}</dd></div>
		</dl>
		<div className="load__steps" role="img" aria-label={FI.load.range(least, most)}>
			{Array.from({ length: fullest }, (_, index) => <i key={index} className={index >= most ? "load__step load__step--lost" : index < least ? "load__step load__step--sure" : "load__step"} />)}
			<span>{FI.load.range(least, most)}</span>
		</div>
		{onGold && <p className="load__hint">{FI.load.ifTaken}</p>}
		{way && <div className={`load__way${way.late ? " load__way--late" : ""}`}>
			<span>{FI.load.home(way.distance)}</span><i style={{ width: `${way.turns / longest * 100}%` }} /><strong>{FI.load.turns(way.turns)}</strong>
			<span>{FI.load.light}</span><i className="load__light" style={{ width: `${Math.min(1, way.rounds / longest) * 100}%` }} /><strong>{FI.load.rounds(way.rounds)}</strong>
		</div>}
		{together > 0 && <p className="load__all">{FI.load.together(together)}</p>}
	</section>;
}
