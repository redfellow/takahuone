// The sauna game's part of an open room: the characters, the length of the match, the computers and the table.
import type { ReactElement } from "react";
import { gameRoom, OWN_COASTER, ownCoasterChoice, PortraitChoices, type ControlProps, type TableProps } from "@takahuone/kit/web";
import type { LobbyChoice, LobbyView } from "../protocol";
import { MODES, type GameAction } from "../rules/index";
import type { MatchView } from "../rules/view";
import { Bather } from "./Bather";
import { roomSound } from "./sound";
import { FI } from "./strings.fi";
import { Table } from "./Table";

type Controls = ControlProps<MatchView, LobbyView, GameAction, LobbyChoice>;

function PlayerChoices({ room, command, busy }: Controls): ReactElement | null {
	const look = room.lobby.looks[room.me];
	if (!look || room.lobby.characterChoices.length === 0) { return null; }
	const own = room.lobby.ownCoaster;
	return <fieldset className="character-picker">
		<legend>{FI.lobby.pickCharacter}</legend>
		<PortraitChoices<number | typeof OWN_COASTER> className="character-picker__choices" buttonClass="character-picker__choice"
			choices={[
				...(own ? [ownCoasterChoice(<Bather look={{ colour: look.colour, character: look.character, coasterId: own }} />)] : []),
				...room.lobby.characterChoices.map(function (character) {
					return { value: character, label: FI.lobby.characterChoice(character + 1), art: <Bather look={{ colour: look.colour, character }} /> };
				})
			]}
			selected={look.coasterId ? OWN_COASTER : look.character} disabled={busy}
			onSelect={choice => void command({ kind: "choice", choice: choice === OWN_COASTER ? { kind: "use-coaster" } : { kind: "set-character", character: choice } })} />
	</fieldset>;
}

function LobbyActions({ room, command, busy }: Controls): ReactElement | null {
	if (room.hostId !== room.me) { return null; }
	const full = room.members.filter(member => member.seated).length >= room.seats.max;
	return <button className="button button--quiet button--compact" disabled={full || busy} onClick={() => void command({ kind: "add-computer" })}>{FI.lobby.addComputer}</button>;
}

/** The host picks how long the match is; everyone else sees what was picked. */
function TableChoices({ room, command, busy }: Controls): ReactElement {
	const host = room.hostId === room.me;
	return <fieldset className="mode-picker">
		<legend>{FI.lobby.length}</legend>
		{MODES.map(function (mode) {
			const selected = mode === room.lobby.mode;
			const { name, rules } = FI.lobby.modes[mode];
			return <button key={mode} type="button" className="button mode-picker__choice" aria-pressed={selected} disabled={!host || busy}
				onClick={function () { if (!selected) { void command({ kind: "choice", choice: { kind: "set-mode", mode } }); } }}>
				<strong>{name}</strong><small>{rules}</small>
			</button>;
		})}
		{!host && <small className="mode-picker__hint">{FI.lobby.hostPicks}</small>}
	</fieldset>;
}

export const room = gameRoom<MatchView, LobbyView, GameAction, LobbyChoice>({
	quickRules: FI.quickRules,
	tutorial: true,
	texts: { heading: FI.lobby.heading, lede: FI.lobby.lede, countdown: FI.lobby.countdown },
	Badge: ({ room, member, size }) => <Bather look={room.lobby.looks[member.id] ?? { colour: 0, character: 0 }} size={size} />,
	PlayerChoices,
	LobbyActions,
	TableChoices,
	TopbarItems: () => <></>,
	// A rematch starts the table afresh.
	Table: (props: TableProps<MatchView, LobbyView, GameAction, LobbyChoice>) => <Table key={props.room.match!.id} {...props} />,
	useRoomClass: () => "",
	sound: roomSound
});
