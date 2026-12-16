import { useEffect, useState, useSyncExternalStore, type ReactElement } from "react";
import { gameRoom, Modal, stored, usePreference, type ControlProps } from "@takahuone/kit/web";
import type { LobbyChoice, LobbyView, RoomView } from "../protocol";
import type { GameAction, GameView, ThemeId } from "../rules/index";
import { PlayerAvatar } from "./Avatar";
import { History } from "./History";
import { LobbyCardPreview, ThemeSelector } from "./LobbyThemes";
import { playSound, roomSound, SOUNDS } from "./sound";
import { SoundVolume } from "./SoundVolume";
import { FI } from "./strings.fi";
import { Table, type MatchTableProps } from "./Table";
import { AVAILABLE_THEMES, themeFor, useThemeDocument } from "./themes";

type Controls = ControlProps<GameView, LobbyView, GameAction, LobbyChoice>;
const GUIDED = "torakka:guided";
const FOCUS = "torakka:focus-mode";
const focusListeners = new Set<() => void>();

function readFocus(): boolean { return stored(FOCUS) === "true"; }
function subscribeFocus(listener: () => void): () => void {
	focusListeners.add(listener);
	return function () { focusListeners.delete(listener); };
}
function setFocus(focus: boolean): void {
	localStorage.setItem(FOCUS, String(focus));
	for (const listener of focusListeners) { listener(); }
}
function useFocus(): boolean { return useSyncExternalStore(subscribeFocus, readFocus); }

function selectTheme(command: Controls["command"], themeId: ThemeId): void {
	void command({ kind: "choice", choice: { kind: "set-theme", themeId } });
}

function LobbyActions({ room, command, busy }: Controls): ReactElement | null {
	if (room.hostId !== room.me) { return null; }
	const full = room.members.filter(member => member.seated).length >= room.seats.max;
	return <button className="button button--quiet button--compact" disabled={full || busy} onClick={() => void command({ kind: "add-computer" })}>{FI.lobby.addComputer}</button>;
}

function TableChoices({ room, command, busy, changingRoomSetting }: Controls): ReactElement {
	const [guided, setGuided] = usePreference(GUIDED, true);
	const theme = themeFor(room.lobby.theme);
	return <>
		<ThemeSelector selected={theme} host={room.hostId === room.me} locked={room.countdownAt !== null} busy={busy && !changingRoomSetting} changing={changingRoomSetting} select={id => selectTheme(command, id)} />
		<LobbyCardPreview key={theme.id} theme={theme} />
		<h3>{FI.common.settings}</h3>
		<label className="check"><input type="checkbox" checked={guided} onChange={event => setGuided(event.target.checked)} /> {FI.lobby.guide}</label>
		<p className="fineprint">{FI.lobby.preferencesNote}</p>
	</>;
}

function TopbarItems({ room, command, busy, changingRoomSetting }: Controls): ReactElement {
	const [history, setHistory] = useState(false);
	const theme = themeFor(room.lobby.theme);
	return <>
		{room.lobby.history.length > 0 && <button className="button button--quiet button--compact" onClick={() => setHistory(true)}>{FI.session.history} <span className="badge">{room.lobby.history.length}</span></button>}
		{room.match && room.hostId === room.me && <details className="topbar__more"><summary className="button button--quiet button--compact">{FI.session.more}</summary><div>
			<span className="topbar__more-label">{FI.lobby.theme}</span>
			{AVAILABLE_THEMES.map(function (option) {
				const selected = option.id === theme.id;
				return <button type="button" className={`button button--quiet${selected ? " button--selected" : ""}`} key={option.id} aria-pressed={selected} disabled={busy && !changingRoomSetting} aria-disabled={changingRoomSetting || undefined} onClick={function () { if (!busy && !selected) { selectTheme(command, option.id); } }}>{option.name}{selected && <span aria-hidden="true">✓</span>}</button>;
			})}
		</div></details>}
		{room.running && <button className="button button--compact focus-enter" onClick={() => setFocus(true)}>{FI.session.focusMode}</button>}
		{history && <Modal close={() => setHistory(false)}><History items={room.lobby.history} /></Modal>}
	</>;
}

function MatchTable(props: MatchTableProps): ReactElement {
	const { room, command, busy, askConfirmation } = props;
	const [guided] = usePreference(GUIDED, true);
	const focus = useFocus();
	const vote = room.vote;
	return <div className="game-stage">
		{focus && room.running && <button className="button button--compact focus-restore" onClick={() => setFocus(false)}>{FI.session.exitFocusMode}</button>}
		{vote && <div className="vote"><strong>{FI.session.requestSeat(room.members.find(member => member.id === vote.requesterId)?.name ?? "")}</strong><span>{FI.session.approvals(vote.approvals.length, Math.floor(vote.voters.length / 2) + 1)}</span>{vote.voters.includes(room.me) && <><button className="button" disabled={busy} onClick={() => void command({ kind: "vote", approve: true })}>{FI.session.approve}</button><button className="button button--quiet" disabled={busy} onClick={() => void command({ kind: "vote", approve: false })}>{FI.session.reject}</button></>}</div>}
		{room.waitingSeatId && <div className="vote"><strong>{FI.session.replacementNeeded}</strong><span>{FI.session.waitingReplacement}</span>{room.hostId === room.me && <button className="button" disabled={busy} onClick={function () { askConfirmation(FI.session.confirmEnd, function () { void command({ kind: "end" }); }); }}>{FI.session.endGame}</button>}</div>}
		<Table key={room.match!.id} {...props} guided={guided} />
	</div>;
}

function useRoomClass(room: RoomView): string {
	const theme = themeFor(room.lobby.theme);
	const focus = useFocus();
	useThemeDocument(theme);
	useEffect(function () {
		function click(event: MouseEvent): void {
			if (event.target instanceof Element && event.target.closest(".roachlike .app button:enabled")) { playSound(SOUNDS.click, 0.45); }
		}
		window.addEventListener("click", click, true);
		return function () { window.removeEventListener("click", click, true); };
	}, []);
	return `${theme.className}${focus && room.running ? " app--focus" : ""}`;
}

export const room = gameRoom<GameView, LobbyView, GameAction, LobbyChoice>({
	texts: { heading: FI.lobby.heading, lede: FI.lobby.lede, countdown: FI.lobby.countdown },
	Badge: ({ room, member }) => <PlayerAvatar room={room} personId={member.id} name={member.name} />,
	LobbyActions,
	TableChoices,
	TopbarItems,
	Table: MatchTable,
	useRoomClass,
	SoundControl: SoundVolume,
	sound: roomSound,
	footerCredit: FI.credit.sound
});
