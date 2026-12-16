import type { ReactElement } from "react";
import type { ControlProps, GameRoom } from "./contract";
import { FI } from "./strings.fi";
import { SoundSettings, type SoundSettingsProps } from "./ui";

interface LobbyProps extends ControlProps {
	game: GameRoom; time: number;
	askConfirmation: (question: string, accept: () => void) => void; reduced: boolean; setReduced: (value: boolean) => void;
	soundSettings: SoundSettingsProps;
	copied: boolean; copyLink: () => void;
}
/** The lobby every game shares. The game fills in the members' badges, its own choices and its texts. */
export function Lobby({ game, room, command, busy, changingRoomSetting, time, askConfirmation, reduced, setReduced, soundSettings, copied, copyLink }: LobbyProps): ReactElement {
	const { Badge, LobbyActions, PlayerChoices, TableChoices, texts } = game;
	const controls = { room, command, busy, changingRoomSetting };
	const me = room.members.find(m => m.id === room.me)!;
	const host = room.hostId === room.me;
	const seated = room.members.filter(m => m.seated);
	const spectators = room.members.filter(m => !m.seated);
	const inviteStart = `${location.origin}/r/`;
	const inviteUrl = inviteStart + room.id;
	return <main className="lobby">
		<section className="lobby__main">
			<p className="eyebrow">{FI.lobby.eyebrow}</p>
			<div className="lobby__heading"><h1>{texts.heading}</h1>{host && <button className="button button--danger button--compact" disabled={busy} onClick={function () { askConfirmation(FI.lobby.closeConfirm, function () { void command({ kind: "close-lobby" }); }); }}>{FI.lobby.closeLobby}</button>}</div>
			<p className="lede">{texts.lede}</p>
			<div className="lobby__players">{seated.map(m => <div className={`lobby-player${m.ready ? " lobby-player--ready" : ""}`} key={m.id}>
				<Badge room={room} member={m} size="normal" />
				<span className="lobby-player__text"><strong>{m.name}{m.id === room.me ? FI.lobby.self : ""}{m.computer ? FI.lobby.computer : ""}</strong><small>{!m.online ? FI.lobby.offline : m.ready ? FI.lobby.ready : FI.lobby.notReady}</small></span>
				<span aria-hidden="true">{m.ready ? "✓" : "…"}</span>
				{host && m.id !== room.me && <button type="button" className="lobby-player__remove" aria-label={FI.lobby.removePlayer(m.name)} disabled={busy} onClick={function () { askConfirmation(FI.lobby.removeConfirm(m.name), function () { void command({ kind: "remove", seatId: m.id }); }); }}>✕</button>}
			</div>)}</div>
			{PlayerChoices && <PlayerChoices {...controls} />}
			<div className="lobby__actions">
				{me.seated ? <button className={`button button--primary button--large${me.ready ? " lobby__ready--active" : ""}`} disabled={busy} onClick={() => void command({ kind: "ready", ready: !me.ready, key: room.readyKey })}>{me.ready ? FI.lobby.readyButton : FI.lobby.notReadyButton}</button>
					: <button className="button button--primary" disabled={seated.length >= room.seats.max || busy} onClick={() => void command({ kind: "sit" })}>{FI.lobby.sit}</button>}
				{me.seated && <button className="button button--quiet button--compact" disabled={busy} onClick={() => void command({ kind: "stand" })}>{FI.lobby.stand}</button>}
				{LobbyActions && <LobbyActions {...controls} />}
				<button className="text-button text-button--danger" disabled={busy} onClick={function () { askConfirmation(FI.lobby.leaveConfirm, function () { void command({ kind: "leave-table" }); }); }}>{FI.lobby.leave}</button>
			</div>
			{room.countdownAt !== null && <div className="countdown" role="status"><strong>{Math.max(1, Math.ceil((room.countdownAt - time) / 1000))}</strong><span>{texts.countdown}</span></div>}
			<div className="lobby__spectators"><h2>{FI.lobby.spectators}</h2>{spectators.length ? <div className="lobby__players">{spectators.map(m => <div className="lobby-player lobby-player--spectator" key={m.id}><Badge room={room} member={m} size="small" /><span className="lobby-player__text"><strong>{m.name}{m.id === room.me ? FI.lobby.self : ""}</strong><small>{m.online ? "" : FI.lobby.offline}</small></span>{host && m.id !== room.me && <button type="button" className="lobby-player__remove" aria-label={FI.lobby.removePlayer(m.name)} disabled={busy} onClick={function () { askConfirmation(FI.lobby.removeConfirm(m.name), function () { void command({ kind: "remove", seatId: m.id }); }); }}>✕</button>}</div>)}</div> : <p>{FI.lobby.spectatorsEmpty}</p>}</div>
		</section>
		<aside className="lobby__aside">
			{/* The link copies on click; if the clipboard refuses, its text stays selectable for copying by hand. */}
			<div className="lobby__invite"><span>{FI.lobby.invite}</span>
				<button type="button" className="lobby__invite-link" onClick={copyLink} aria-label={inviteUrl} aria-describedby="lobby-invite-state" title={inviteUrl}>
					<code><span className="lobby__invite-start">{inviteStart}</span><span className="lobby__invite-end">{room.id}</span></code>
				</button>
				<span id="lobby-invite-state" className="lobby__invite-state" role="status">{copied ? FI.lobby.inviteCopied : FI.lobby.inviteHint}</span></div>
			<TableChoices {...controls} />
			{host && <label className="check"><input type="checkbox" checked={room.open} disabled={busy && !changingRoomSetting} aria-disabled={changingRoomSetting || undefined} onChange={event => void command({ kind: "set-open", open: event.target.checked })} /> {FI.lobby.openRoom}</label>}
			<label className="check"><input type="checkbox" checked={reduced} onChange={e => setReduced(e.target.checked)} /> {FI.common.reducedMotion}</label>
			{!game.SoundControl && <SoundSettings {...soundSettings} />}
		</aside>
	</main>;
}
