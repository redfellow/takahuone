// Kaamoskuume's part of an open room: the prospectors' characters, the computers and the table.
import type { ReactElement } from "react";
import { gameRoom, type ControlProps, type TableProps } from "@takahuone/kit/web";
import { CHARACTERS, type LobbyChoice, type LobbyView } from "../protocol";
import { rulesFor, type GameAction } from "../rules/index";
import type { PublicMatch } from "../rules/view";
import { Prospector } from "./Prospector";
import { roomSound } from "./sound";
import { FI } from "./strings.fi";
import { Table } from "./Table";

type Controls = ControlProps<PublicMatch, LobbyView, GameAction, LobbyChoice>;

function PlayerChoices({ room, command, busy }: Controls): ReactElement | null {
	const look = room.lobby.looks[room.me];
	if (!look || room.lobby.characterChoices.length === 0) { return null; }
	return <fieldset className="character-picker">
		<legend>{FI.lobby.pickCharacter}</legend>
		<div className="character-picker__choices">{room.lobby.characterChoices.map(function (character) {
			const selected = !look.coasterId && character === look.character;
			return <button key={CHARACTERS[character]} type="button" className="character-picker__choice" aria-pressed={selected} aria-label={FI.lobby.characterChoice(character + 1)}
				disabled={busy} onClick={function () { if (!selected) { void command({ kind: "choice", choice: { kind: "set-character", character } }); } }}>
				<Prospector look={{ colour: look.colour, character }} />
			</button>;
		})}</div>
	</fieldset>;
}

function LobbyActions({ room, command, busy }: Controls): ReactElement | null {
	if (room.hostId !== room.me) { return null; }
	const full = room.members.filter(member => member.seated).length >= room.seats.max;
	return <button className="button button--quiet button--compact" disabled={full || busy} onClick={() => void command({ kind: "add-computer" })}>{FI.lobby.addComputer}</button>;
}

/** There is nothing to choose about the table; its place tells what the expedition is made of. */
function TableChoices({ room }: Controls): ReactElement {
	const { expeditions, torches, levels } = rulesFor(room.members.filter(member => member.seated).length);
	return <section className="supplies">
		<h2 className="supplies__title">{FI.lobby.expeditionTitle}</h2>
		<ul className="supplies__list">{FI.lobby.expeditionFacts(expeditions, torches, levels.flat().length).map(fact => <li key={fact}>{fact}</li>)}</ul>
		<p className="fineprint">{FI.lobby.threeIsBetter}</p>
	</section>;
}

export const room = gameRoom<PublicMatch, LobbyView, GameAction, LobbyChoice>({
	footerCredit: FI.credit,
	quickRules: FI.quickRules,
	tutorial: true,
	texts: { heading: FI.lobby.heading, lede: FI.lobby.lede, countdown: FI.lobby.countdown },
	Badge: ({ room, member, size }) => <Prospector look={room.lobby.looks[member.id] ?? { colour: 0, character: 0 }} size={size} />,
	PlayerChoices,
	LobbyActions,
	TableChoices,
	TopbarItems: () => <></>,
	// A rematch starts the table afresh.
	Table: (props: TableProps<PublicMatch, LobbyView, GameAction, LobbyChoice>) => <Table key={props.room.match!.id} {...props} />,
	useRoomClass: () => "",
	sound: roomSound
});
