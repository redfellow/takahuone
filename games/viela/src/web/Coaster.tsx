import { CoasterImage } from "@takahuone/kit/web";
import type { CSSProperties, ReactElement } from "react";
import { GENTLEMEN, PLAYER_COLOURS, type PlayerLook } from "../protocol";
import { asset } from "./assets";

/** A beer coaster in the player's colour carrying their character portrait.
 * `pile` places a board coaster among the others on its round: its index and how many share the round. */
export function Coaster({ look, label, size = "normal", pile, decorative = false, seat, className }: { look: PlayerLook; label?: string; size?: "small" | "normal" | "large"; pile?: readonly [number, number]; decorative?: boolean; seat?: string; className?: string }): ReactElement {
	const gentleman = GENTLEMEN[look.gentleman] ?? GENTLEMEN[0];
	const style = { "--player-colour": PLAYER_COLOURS[look.colour] ?? PLAYER_COLOURS[0], ...(pile ? { "--pile-x": `${(pile[0] - (pile[1] - 1) / 2) * 12}%`, "--pile-y": `${-pile[0] * 8}%` } : {}) } as CSSProperties;
	const described = decorative || !label ? { "aria-hidden": true } : { role: "img", "aria-label": label, title: label };
	return <span className={`coaster coaster--${size}${className ? ` ${className}` : ""}`} style={style} data-seat={seat} {...described}>
		<span className="coaster__gentleman coaster__window" data-gentleman={gentleman}><CoasterImage className="coaster__painting" coasterId={look.coasterId} fallback={asset(`coasters/heads/${gentleman}.jpg`)} alt="" /></span>
	</span>;
}
