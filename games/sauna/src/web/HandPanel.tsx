import { useState, type ReactElement } from "react";
import { isLegal, isRight, legalClaims, RANKS, SUITS, type Card, type Claim, type GameAction, type Rank, type Suit } from "../rules/index";
import type { MatchView } from "../rules/view";
import { CardFace, SuitIcon } from "./CardFace";
import { FI } from "./strings.fi";

/** What the claim is like, for its maker only. */
function honesty(card: Card, claim: Claim): string {
	const rank = isRight(card, claim, "rank");
	const suit = isRight(card, claim, "suit");
	return FI.table.truth[rank && suit ? "true" : suit ? "rank" : rank ? "suit" : "both"];
}

interface HandPanelProps { match: MatchView; mine: boolean; /** The pause is over and no command is on its way. */ ready: boolean; act: (action: GameAction) => void }
/** The viewer's cards, and on their turn the claims they may make. A card can be picked in advance. */
export function HandPanel({ match, mine, ready, act }: HandPanelProps): ReactElement {
	const [cardId, setCardId] = useState<number | null>(null);
	const [wantedSuit, setSuit] = useState<Suit | null>(null);
	const [wantedRank, setRank] = useState<Rank | null>(null);
	const top = match.pile.at(-1)?.claim ?? null;
	const { suits, ranks } = legalClaims(top);
	const card = match.hand.find(candidate => candidate.id === cardId);
	// A choice that no longer fits the pile falls away by itself.
	const suit = suits.length === 1 ? suits[0]! : wantedSuit;
	const claim = suit && wantedRank && isLegal({ suit, rank: wantedRank }, top) ? { suit, rank: wantedRank } : null;
	/** Starts from the truth where it is allowed; the rest is up to the player. */
	function pick(next: Card): void {
		setCardId(next.id);
		setSuit(typeof next.suit === "string" && next.suit !== "any" ? next.suit : wantedSuit);
		setRank(typeof next.rank === "number" && ranks.includes(next.rank) ? next.rank : claim?.rank ?? null);
	}
	return <section className={`hand${mine ? " hand--mine" : ""}`} aria-label={FI.table.hand}>
		<ul className="hand__cards">{match.hand.map(each => <li key={each.id}>
			<button type="button" className="hand__card" aria-pressed={each.id === cardId} aria-label={FI.card(each)} onClick={() => pick(each)}><CardFace card={each} /></button>
		</li>)}</ul>
		{mine && <div className="claim">
			<div className="claim__choices">
				{suits.length > 1 && <div className="claim__row" role="group" aria-label={FI.table.pickSuit}>{SUITS.map(each => <button key={each} type="button" className="button claim__suit" aria-pressed={each === suit} onClick={() => setSuit(each)}><SuitIcon suit={each} />{FI.suit[each]}</button>)}</div>}
				<div className="claim__row" role="group" aria-label={FI.table.pickRank}>
					{suits.length === 1 && <span className="claim__fixed"><SuitIcon suit={suits[0]!} />{FI.suit[suits[0]!]}</span>}
					{RANKS.filter(rank => ranks.includes(rank)).map(rank => <button key={rank} type="button" className="button claim__rank" aria-pressed={claim?.rank === rank || (!claim && wantedRank === rank)} onClick={() => setRank(rank)}>{rank}</button>)}
				</div>
			</div>
			<p className="claim__note">{card && claim ? honesty(card, claim) : FI.table.pickCard}</p>
			<div className="claim__row">
				<button type="button" className="button button--primary button--large claim__play" disabled={!ready || !card || !claim} onClick={function () { if (card && claim) { act({ type: "play", card: card.id, claim }); setRank(null); } }}>{claim && card ? FI.table.play(FI.claim(claim)) : FI.table.playNothing}</button>
				<button type="button" className="button button--large" disabled={!ready} onClick={() => act({ type: "pass" })}>{FI.table.pass}</button>
			</div>
		</div>}
	</section>;
}
