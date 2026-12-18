// Vielä yhdet's part of an open room: the players' portraits and drinks, the mode, the background and the table.
import { useEffect, useState, type ReactElement } from "react";
import { gameRoom, OWN_COASTER, ownCoasterChoice, PortraitChoices, type ControlProps, type TableProps } from "@takahuone/kit/web";
import { DRINKS, drinkOf, type LobbyChoice, type LobbyView, type RoomView } from "../protocol";
import { GAME_MODES, modeOf, type GameAction, type Match } from "../rules/index";
import { asset } from "./assets";
import { Coaster } from "./Coaster";
import { DrinkGlass } from "./DrinkGlass";
import { drinkVariables } from "./drinks";
import { previewVolume, tableAudio } from "./effects/audio";
import { FI } from "./strings.fi";
import { Table } from "./Table";

type Controls = ControlProps<Match, LobbyView, GameAction, LobbyChoice>;

function PlayerChoices({ room, command, busy }: Controls): ReactElement {
	const look = room.lobby.looks[room.me]!;
	const avatars = room.lobby.avatarChoices;
	const own = room.lobby.ownCoaster;
	const seated = room.members.some(member => member.id === room.me && member.seated);
	return <>
		{avatars.length > 0 && <fieldset className="avatar-picker">
			<legend>{FI.lobby.pickAvatar}</legend>
			<PortraitChoices<number | typeof OWN_COASTER> className="avatar-picker__choices" buttonClass="button avatar-picker__choice"
				choices={[
					...(own ? [ownCoasterChoice(<Coaster look={{ colour: look.colour, gentleman: look.gentleman, coasterId: own }} decorative />)] : []),
					...avatars.map(function (gentleman) {
						return { value: gentleman, label: FI.lobby.avatarChoice(gentleman + 1), art: <Coaster look={{ colour: look.colour, gentleman }} decorative /> };
					})
				]}
				selected={look.coasterId ? OWN_COASTER : look.gentleman} disabled={busy}
				onSelect={choice => void command({ kind: "choice", choice: choice === OWN_COASTER ? { kind: "use-coaster" } : { kind: "set-avatar", gentleman: choice } })} />
		</fieldset>}
		{seated && <fieldset className="avatar-picker drink-picker">
			<legend>{FI.lobby.pickDrink}</legend>
			<div className="avatar-picker__choices drink-picker__choices">
				{DRINKS.map(function (drink) {
					const selected = drink === drinkOf(look);
					return <button key={drink} type="button" className="button avatar-picker__choice drink-picker__choice" style={drinkVariables(drink)} aria-pressed={selected}
						disabled={busy} onClick={function () { if (!selected) { void command({ kind: "choice", choice: { kind: "set-drink", drink } }); } }}>
						<span className="drink-picker__icon"><DrinkGlass drink={drink} /></span><span>{FI.lobby.drinks[drink]}</span>
					</button>;
				})}
			</div>
		</fieldset>}
	</>;
}

/** The host picks the night's rules; everyone else sees what was picked. */
function TableChoices({ room, command, busy }: Controls): ReactElement {
	const host = room.hostId === room.me;
	return host ? <fieldset className="mode-picker">
		<legend>{FI.modes.heading}</legend>
		<div className="mode-picker__choices">
			{GAME_MODES.map(function (mode) {
				const selected = mode === room.lobby.mode;
				return <button key={mode} type="button" className="button mode-picker__choice" aria-pressed={selected} disabled={busy}
					onClick={function () { if (!selected) { void command({ kind: "choice", choice: { kind: "set-mode", mode } }); } }}>
					<strong>{FI.modes.names[mode]}</strong><small>{FI.modes.rules[mode]}</small>
				</button>;
			})}
		</div>
	</fieldset> : <div className="mode-picker mode-picker--sign" role="status" aria-label={FI.modes.heading}>
		<span className="mode-picker__label">{FI.modes.heading}</span>
		<strong>{FI.modes.names[room.lobby.mode]}</strong><small>{FI.modes.rules[room.lobby.mode]}</small>
		<small className="mode-picker__hint">{FI.modes.hostPicks}</small>
	</div>;
}

function TopbarItems({ room, command, busy, changingRoomSetting }: Controls): ReactElement {
	const host = room.hostId === room.me;
	const mode = room.match ? modeOf(room.match) : room.lobby.mode;
	return <>
		{room.match && <span className={`topbar__mode topbar__mode--${mode}`} title={FI.modes.rules[mode]}>{FI.modes.names[mode]}</span>}
		{host && <label className="check topbar__background"><input type="checkbox" checked={room.lobby.batSignalBackground} disabled={busy && !changingRoomSetting} aria-disabled={changingRoomSetting || undefined} onChange={event => void command({ kind: "choice", choice: { kind: "set-background", batSignal: event.target.checked } })} /> {FI.lobby.batSignalBackground}</label>}
	</>;
}

/** Shows the Bat-Signal background once its picture is ready, so the page never flashes empty. */
function useRoomClass(room: RoomView): string {
	const requested = room.lobby.batSignalBackground;
	const [ready, setReady] = useState(false);
	useEffect(function () {
		if (!requested || ready) { return undefined; }
		const artwork = new Image();
		let current = true;
		artwork.src = asset("art/hero-bat-signal.webp");
		void artwork.decode().then(
			function () { if (current) { setReady(true); } },
			function () { if (current) { setReady(false); } }
		);
		return function () { current = false; };
	}, [requested, ready]);
	return requested && ready ? "app--bat-signal" : "";
}

export const room = gameRoom({
	quickRules: FI.quickRules,
	tutorial: true,
	texts: { heading: FI.lobby.heading, lede: FI.lobby.lede, countdown: FI.lobby.countdown },
	Badge: ({ room, member, size }: { room: RoomView; member: RoomView["members"][number]; size: "normal" | "small" }) => <Coaster look={room.lobby.looks[member.id]!} size={size} />,
	PlayerChoices,
	TableChoices,
	TopbarItems,
	// A rematch starts the table afresh.
	Table: (props: TableProps<Match, LobbyView, GameAction, LobbyChoice>) => <Table key={props.room.match!.id} {...props} />,
	useRoomClass,
	sound: {
		setEnabled: enabled => tableAudio.setEnabled(enabled),
		setVolume: volume => tableAudio.setVolume(volume),
		previewVolume,
		countdown: () => tableAudio.play("tick"),
		start: () => tableAudio.play("start")
	}
});
