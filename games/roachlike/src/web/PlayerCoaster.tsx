import { CoasterImage, OWN_COASTER, ownCoasterChoice, PortraitChoices, type ControlProps } from "@takahuone/kit/web";
import type { CSSProperties, ReactElement } from "react";
import { PLAYER_COLOURS, PORTRAITS, type LobbyChoice, type LobbyView, type PlayerCoaster, type RoomView } from "../protocol";
import type { GameAction, GameView } from "../rules/index";
import { asset } from "./assets";
import { FI } from "./strings.fi";

/** A portrait in a ring of the player's colour. The name is always written nearby, so the picture itself is decorative. */
function Coaster({ coaster }: { coaster: PlayerCoaster }): ReactElement {
	const portrait = PORTRAITS[coaster.portrait] ?? PORTRAITS[0];
	return <span className="player-coaster" style={{ "--player-colour": PLAYER_COLOURS[coaster.colour] ?? PLAYER_COLOURS[0] } as CSSProperties} data-portrait={portrait} aria-hidden="true">
		<CoasterImage coasterId={coaster.coasterId} fallback={asset(`heads/${portrait}.jpg`)} alt="" draggable={false} />
	</span>;
}

/** A person's coaster. Someone who has left the room no longer has one, so their seat shows the first. */
export function PersonCoaster({ room, personId }: { room: RoomView; personId: string }): ReactElement {
	return <Coaster coaster={room.lobby.coasters[personId] ?? { portrait: 0, colour: 0 }} />;
}

export function CoasterPicker({ room, command, busy }: ControlProps<GameView, LobbyView, GameAction, LobbyChoice>): ReactElement | null {
	const own = room.lobby.coasters[room.me];
	if (!own || room.lobby.portraitChoices.length === 0) { return null; }
	const uploaded = room.lobby.ownCoaster;
	return <fieldset className="coaster-picker">
		<legend>{FI.lobby.pickCoaster}</legend>
		<PortraitChoices<number | typeof OWN_COASTER> className="coaster-picker__choices" buttonClass="coaster-picker__choice"
			choices={[
				...(uploaded ? [ownCoasterChoice(<Coaster coaster={{ portrait: own.portrait, colour: own.colour, coasterId: uploaded }} />)] : []),
				...room.lobby.portraitChoices.map(function (portrait) {
					return { value: portrait, label: FI.lobby.coasterChoice(portrait + 1), art: <Coaster coaster={{ portrait, colour: own.colour }} /> };
				})
			]}
			selected={own.coasterId ? OWN_COASTER : own.portrait} disabled={busy}
			onSelect={choice => void command({ kind: "choice", choice: choice === OWN_COASTER ? { kind: "use-coaster" } : { kind: "set-coaster", portrait: choice } })} />
	</fieldset>;
}
