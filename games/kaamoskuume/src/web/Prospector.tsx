import { CoasterImage } from "@takahuone/kit/web";
import type { CSSProperties, ReactElement } from "react";
import { CHARACTERS, PLAYER_COLOURS, type PlayerLook } from "../protocol";
import { asset } from "./assets";

export function colourOf(look: PlayerLook): string { return PLAYER_COLOURS[look.colour] ?? PLAYER_COLOURS[0]; }
/** A player's character in a ring of their colour. The name is always written nearby, so the picture itself is decorative. */
export function Prospector({ look, size = "normal" }: { look: PlayerLook; size?: "small" | "normal" | "large" }): ReactElement {
	const character = CHARACTERS[look.character] ?? CHARACTERS[0];
	return <span className={`prospector prospector--${size}`} style={{ "--player-colour": colourOf(look) } as CSSProperties} data-character={character} aria-hidden="true">
		<CoasterImage coasterId={look.coasterId} fallback={asset(`heads/${character}.jpg`)} alt="" draggable={false} />
	</span>;
}
