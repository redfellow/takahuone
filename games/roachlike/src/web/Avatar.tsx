import type { ReactElement } from "react";
import { PLAYER_ICON_COLOURS, PLAYER_ICON_SHAPES, type PlayerIcon, type PlayerIconShape, type RoomView } from "../protocol";

function fallbackIcon(name: string): PlayerIcon {
	let hash = 0;
	for (const char of name) { hash = (hash * 31 + char.charCodeAt(0)) | 0; }
	return { shape: Math.abs(hash) % PLAYER_ICON_SHAPES.length, colour: Math.abs(hash) % PLAYER_ICON_COLOURS.length };
}
function Avatar({ icon, gentleman = false }: { icon: PlayerIcon; gentleman?: boolean }): ReactElement {
	const variant: PlayerIconShape = PLAYER_ICON_SHAPES[icon.shape] ?? PLAYER_ICON_SHAPES[0];
	const smiles = {
		round: "M5 6Q15 16 25 6",
		square: "M4 7Q15 18 26 7",
		oval: "M6 5Q15 15 24 5",
		diamond: "M4 8Q15 19 26 8",
		hex: "M5 6Q15 13 25 6",
		triangle: "M6 9Q15 19 24 9",
	} as const;
	return <span className={`avatar avatar--${variant}${gentleman ? " avatar--gentleman" : ""}`} style={{ backgroundColor: PLAYER_ICON_COLOURS[icon.colour] ?? PLAYER_ICON_COLOURS[0] }} aria-hidden="true">
		{gentleman && <span className="avatar__hat" />}
		<span className="avatar__eyes"><span className="avatar__eye avatar__eye--left" /><span className="avatar__eye avatar__eye--right" /></span>
		<span className="avatar__mouth"><svg viewBox="0 0 30 20" aria-hidden="true"><path d={smiles[variant]} /></svg></span>
	</span>;
}

export function PlayerAvatar({ room, personId, name }: { room: RoomView; personId: string; name: string }): ReactElement {
	return <Avatar icon={room.lobby.icons[personId] ?? fallbackIcon(name)} gentleman={room.lobby.theme.id === "herrasmiespokeri"} />;
}
