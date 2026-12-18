import type { ReactElement } from "react";
import type { ControlProps, GameRoom, GameWeb } from "./contract";
import { GameSwitch } from "./GameSwitch";
import { InviteCopy } from "./InviteCopy";
import { FI } from "./strings.fi";
import { QuickRules, type Teaching } from "./Tutorial";
import { useMedia } from "./ui";

interface LobbyProps extends ControlProps {
	game: GameRoom; time: number;
	/** Every hosted game; the host may change the room to any other of them. */
	games: readonly GameWeb[];
	askConfirmation: (question: string, accept: () => void) => void; reduced: boolean; setReduced: (value: boolean) => void;
	teaching: Teaching;
	onError: (message: string) => void;
}
/** The lobby every game shares. The game fills in the members' badges, its own choices and its texts. */
export function Lobby({ game, games, room, command, busy, changingRoomSetting, time, askConfirmation, reduced, setReduced, teaching, onError }: LobbyProps): ReactElement {
	const { Badge, LobbyActions, PlayerChoices, TableChoices, texts } = game;
	const controls = { room, command, busy, changingRoomSetting };
	// A narrow lobby is one column, where the invite link would end up far below the players.
	const narrow = useMedia("(max-width: 720px)");
	const invite = <InviteCopy roomId={room.id} onError={onError} />;
	const me = room.members.find(m => m.id === room.me)!;
	const host = room.hostId === room.me;
	const seated = room.members.filter(m => m.seated);
	const spectators = room.members.filter(m => !m.seated);
	return <main className="lobby">
		<section className="lobby__main">
			<p className="eyebrow">{FI.lobby.eyebrow}</p>
			<div className="lobby__heading"><h1>{texts.heading}</h1>{host && <div className="lobby__host-actions">
				<GameSwitch room={room} games={games} command={command} busy={busy} askConfirmation={askConfirmation} />
				<button className="button button--danger button--compact" disabled={busy} onClick={function () { askConfirmation(FI.lobby.closeConfirm, function () { void command({ kind: "close-lobby" }); }); }}>{FI.lobby.closeLobby}</button>
			</div>}</div>
			<p className="lede">{texts.lede}</p>
			{narrow && invite}
			{game.quickRules && <QuickRules gameId={room.gameId} lines={game.quickRules} teaching={teaching} tutorial={game.tutorial === true} />}
			<div className="lobby__players">{seated.map(m => <div className={`lobby-player${m.ready ? " lobby-player--ready" : ""}`} key={m.id}>
				<Badge room={room} member={m} size="normal" />
				<span className="lobby-player__text"><strong>{m.name}{m.id === room.me ? FI.lobby.self : ""}{m.computer ? FI.lobby.computer : ""}</strong><small>{!m.online ? FI.lobby.offline : m.ready ? FI.lobby.ready : FI.lobby.notReady}</small></span>
				<span aria-hidden="true">{m.ready ? "✓" : "…"}</span>
				{host && m.id !== room.me && <button type="button" className="lobby-player__remove" aria-label={FI.lobby.removePlayer(m.name)} disabled={busy} onClick={function () { askConfirmation(FI.lobby.removeConfirm(m.name), function () { void command({ kind: "remove", seatId: m.id }); }); }}>✕</button>}
			</div>)}</div>
			{PlayerChoices && <PlayerChoices {...controls} />}
			<div className="lobby__actions">
				{room.countdownAt !== null && <div className="countdown" role="status"><strong>{Math.max(1, Math.ceil((room.countdownAt - time) / 1000))}</strong><span>{texts.countdown}</span></div>}
				{me.seated ? <button className={`button button--primary button--large${me.ready ? " lobby__ready--active" : ""}`} disabled={busy} onClick={() => void command({ kind: "ready", ready: !me.ready, key: room.readyKey })}>{me.ready ? FI.lobby.readyButton : FI.lobby.notReadyButton}</button>
					: <button className="button button--primary" disabled={seated.length >= room.seats.max || busy} onClick={() => void command({ kind: "sit" })}>{FI.lobby.sit}</button>}
				{me.seated && <button className="button button--quiet button--compact" disabled={busy} onClick={() => void command({ kind: "stand" })}>{FI.lobby.stand}</button>}
				{LobbyActions && <LobbyActions {...controls} />}
				<button className="text-button text-button--danger" disabled={busy} onClick={function () { askConfirmation(FI.lobby.leaveConfirm, function () { void command({ kind: "leave-table" }); }); }}>{FI.lobby.leave}</button>
			</div>
			<div className="lobby__spectators"><h2>{FI.lobby.spectators}</h2>{spectators.length ? <div className="lobby__players">{spectators.map(m => <div className="lobby-player lobby-player--spectator" key={m.id}><Badge room={room} member={m} size="small" /><span className="lobby-player__text"><strong>{m.name}{m.id === room.me ? FI.lobby.self : ""}</strong><small>{m.online ? "" : FI.lobby.offline}</small></span>{host && m.id !== room.me && <button type="button" className="lobby-player__remove" aria-label={FI.lobby.removePlayer(m.name)} disabled={busy} onClick={function () { askConfirmation(FI.lobby.removeConfirm(m.name), function () { void command({ kind: "remove", seatId: m.id }); }); }}>✕</button>}</div>)}</div> : <p>{FI.lobby.spectatorsEmpty}</p>}</div>
		</section>
		<aside className="lobby__aside">
			{!narrow && invite}
			<TableChoices {...controls} />
			{host && <label className="check"><input type="checkbox" checked={room.open} disabled={busy && !changingRoomSetting} aria-disabled={changingRoomSetting || undefined} onChange={event => void command({ kind: "set-open", open: event.target.checked })} /> {FI.lobby.openRoom}</label>}
			<label className="check"><input type="checkbox" checked={reduced} onChange={e => setReduced(e.target.checked)} /> {FI.common.reducedMotion}</label>
		</aside>
	</main>;
}
