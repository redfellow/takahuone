import { CoasterImage } from "@takahuone/kit/web";
import type { CSSProperties, ReactElement } from "react";
import { CHARACTERS, PLAYER_COLOURS, type PlayerLook } from "../protocol";
import { asset } from "./assets";

export function colourOf(look: PlayerLook): string { return PLAYER_COLOURS[look.colour] ?? PLAYER_COLOURS[0]; }
/** A player's character in a ring of their colour. The name is always written nearby, so the picture itself is decorative. One whom the wolves caught is crossed out. */
export function Prospector({ look, size = "normal", caught = false }: { look: PlayerLook; size?: "small" | "normal" | "large"; caught?: boolean }): ReactElement {
	const character = CHARACTERS[look.character] ?? CHARACTERS[0];
	return <span className={`prospector prospector--${size}${caught ? " prospector--caught" : ""}`} style={{ "--player-colour": colourOf(look) } as CSSProperties} data-character={character} aria-hidden="true">
		<CoasterImage coasterId={look.coasterId} fallback={asset(`heads/${character}.jpg`)} alt="" draggable={false} />
		{caught && <svg className="prospector__cross" viewBox="0 0 10 10"><path d="M2.3 2.3l5.4 5.4M7.7 2.3L2.3 7.7" /><path d="M2.3 2.3l5.4 5.4M7.7 2.3L2.3 7.7" /></svg>}
	</span>;
}
