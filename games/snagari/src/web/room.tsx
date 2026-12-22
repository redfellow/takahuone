// Snägäri's part of an open room: the sellers' characters, the computers and the table.
import type { ReactElement } from "react";
import { gameRoom, OWN_COASTER, ownCoasterChoice, PortraitChoices, type ControlProps, type TableProps } from "@takahuone/kit/web";
import type { LobbyChoice, LobbyView } from "../protocol";
import { COMPUTER_LEVELS } from "../rules/computer";
import type { GameAction } from "../rules/index";
import type { MatchView } from "../rules/view";
import { Seller } from "./Seller";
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
				...(own ? [ownCoasterChoice(<Seller look={{ colour: look.colour, character: look.character, coasterId: own }} />)] : []),
				...room.lobby.characterChoices.map(function (character) {
					return { value: character, label: FI.lobby.characterChoice(character + 1), art: <Seller look={{ colour: look.colour, character }} /> };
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

/** The host picks how well the computers play; the others see the choice. */
function Computers({ room, command, busy }: Controls): ReactElement {
	const { computers } = room.lobby;
	if (room.hostId !== room.me) { return <p className="computer-picker"><strong className="computer-picker__label">{FI.lobby.computers}: {FI.lobby.levels[computers].name}</strong><small>{FI.lobby.levels[computers].copy}</small></p>; }
	return <fieldset className="computer-picker"><legend>{FI.lobby.computers}</legend><div className="computer-picker__choices">
		{COMPUTER_LEVELS.map(level => <button key={level} type="button" className="button computer-picker__choice" aria-pressed={level === computers} disabled={busy}
			onClick={function () { if (level !== computers) { void command({ kind: "choice", choice: { kind: "set-computers", level } }); } }}>
			<strong>{FI.lobby.levels[level].name}</strong><small>{FI.lobby.levels[level].copy}</small>
		</button>)}
	</div></fieldset>;
}

/** The computers' level, and what the evening is made of. */
function TableChoices(controls: Controls): ReactElement {
	return <section className="supplies">
		<h2 className="supplies__title">{FI.lobby.factsTitle}</h2>
		<ul className="supplies__list">{FI.lobby.facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
		<p className="fineprint">{FI.lobby.players}</p>
		<Computers {...controls} />
	</section>;
}

export const room = gameRoom<MatchView, LobbyView, GameAction, LobbyChoice>({
	quickRules: FI.quickRules,
	tutorial: true,
	texts: { heading: FI.lobby.heading, lede: FI.lobby.lede, countdown: FI.lobby.countdown },
	Badge: ({ room, member, size }) => <Seller look={room.lobby.looks[member.id] ?? { colour: 0, character: 0 }} size={size} />,
	PlayerChoices,
	LobbyActions,
	TableChoices,
	TopbarItems: () => <></>,
	// A rematch starts the table afresh.
	Table: (props: TableProps<MatchView, LobbyView, GameAction, LobbyChoice>) => <Table key={props.room.match!.id} {...props} />,
	useRoomClass: () => "",
	sound: roomSound
});
