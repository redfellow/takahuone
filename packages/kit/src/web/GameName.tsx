import type { CSSProperties, ReactElement } from "react";
import type { GameCard } from "./contract";

/** The game's colours as custom properties for the element that shows the game. */
export function gameColours({ look }: GameCard): CSSProperties {
	return { "--game-ground": look.ground, "--game-line": look.line, "--game-ink": look.ink, "--game-accent": look.accent } as CSSProperties;
}

/** A game's name in its own font and colours. It takes its size from where it is. */
export function GameName({ card }: { card: GameCard }): ReactElement {
	const { look, title } = card;
	if (look.wordmark) { return <img className="game-name game-name--wordmark" src={look.wordmark} alt={title.join("")} style={{ height: `${1.3 * (look.scale ?? 1)}em`, width: "auto", verticalAlign: "-0.2em" }} />; }
	return <span className="game-name" style={{ color: look.ink, fontFamily: look.font, fontSize: `${look.scale ?? 1}em`, fontWeight: look.weight, textTransform: look.uppercase ? "uppercase" : "none" }}>{title[0]}<span style={{ color: look.accent }}>{title[1]}</span></span>;
}
