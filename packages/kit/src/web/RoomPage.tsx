import { useEffect, useRef, useState, type ReactElement } from "react";
import type { RoomView } from "../protocol";
import type { GameRoom, GameWeb } from "./contract";
import { Lobby } from "./Lobby";
import { FI } from "./strings.fi";
import { InternalLink, Modal, SoundSettings, useConfirmation, useNumberPreference, usePreference } from "./ui";
import { useRoomSession, type RoomSession } from "./useRoomSession";

/** Joins a room and, once it is known which game the room plays, loads that game and opens the room with it. Until then the first game's look is shown. */
export function RoomPage({ games, roomId, name, returnToJoin }: { games: readonly [GameWeb, ...GameWeb[]]; roomId: string; name: string; returnToJoin: () => void }): ReactElement {
	const session = useRoomSession(roomId, name);
	const { state, error } = session;
	const known = state ? games.find(candidate => candidate.id === state.gameId) : undefined;
	const web = known ?? games[0];
	const [loaded, setLoaded] = useState<{ id: string; game: GameRoom } | null>(null);
	const [loadFailed, setLoadFailed] = useState(false);
	useEffect(function () {
		if (!known) { return undefined; }
		let current = true;
		setLoadFailed(false);
		document.title = known.documentTitle;
		known.loadRoom().then(
			function (game) { if (current) { setLoaded({ id: known.id, game }); } },
			function (reason: unknown) { console.error("The game did not load", reason); if (current) { setLoadFailed(true); } }
		);
		return function () { current = false; };
	}, [known]);
	const game = loaded && loaded.id === state?.gameId ? loaded.game : null;
	const problem = error || (loadFailed || (state && !known) ? FI.error.gameUnavailable : "");
	if (session.replaced) { return <div className={web.rootClass}><main className="status-page"><web.Logo /><h1>{FI.session.replacedTitle}</h1><p>{FI.session.replacedBody}</p><button className="button" onClick={returnToJoin}>{FI.session.returnToJoin}</button></main></div>; }
	if (session.closed) { return <div className={web.rootClass}><main className="status-page"><web.Logo /><h1>{FI.session.roomGone}</h1><InternalLink className="button" href="/">{FI.common.back}</InternalLink></main></div>; }
	if (!state || !game) { return <div className={web.rootClass}><main className="status-page"><web.Logo /><h1>{problem || FI.session.searching}</h1>{problem ? <button className="button" onClick={returnToJoin}>{FI.common.back}</button> : <InternalLink className="button" href="/">{FI.common.back}</InternalLink>}</main></div>; }
	return <div className={web.rootClass}><OpenRoom key={web.id} web={web} game={game} room={state} session={session} /></div>;
}

function OpenRoom({ web, game, room, session }: { web: GameWeb; game: GameRoom; room: RoomView; session: RoomSession }): ReactElement {
	const { error, setError, connected, pending, command } = session;
	const busy = pending !== null || !connected;
	const changingRoomSetting = connected && (pending === "choice" || pending === "set-open");
	const controls = { room, command, busy, changingRoomSetting };
	const [rules, setRules] = useState(false);
	const [copied, setCopied] = useState<"header" | "lobby" | null>(null);
	const [askConfirmation, confirmationDialog] = useConfirmation();
	const [reduced, setReduced] = usePreference(`${web.id}:reduced`, matchMedia("(prefers-reduced-motion: reduce)").matches);
	const [sound, setSound] = usePreference(`${web.id}:sound`, true);
	const [volume, setVolume] = useNumberPreference(`${web.id}:volume`, 0.6);
	useEffect(function () { game.sound.setVolume(volume); game.sound.setEnabled(sound); }, [game, sound, volume]);
	const soundSettings = { sound, setSound, volume, setVolume };
	const [time, setTime] = useState(Date.now());
	// The clock ticks only for the lobby countdown: a tick re-renders the whole page, which would stutter the table's animations.
	const countdownAt = room.match === null ? room.countdownAt : null;
	const counting = countdownAt !== null;
	useEffect(function () {
		if (!counting) { return undefined; }
		const timer = setInterval(() => setTime(Date.now()), 250);
		return function () { clearInterval(timer); };
	}, [counting]);
	// Each countdown second knocks on the table, and the start rings out when it reaches zero.
	useEffect(function () {
		if (countdownAt === null) { return undefined; }
		const left = countdownAt - (Date.now() + session.serverOffset);
		const timers: number[] = [];
		for (let second = Math.floor(left / 1000); second >= 1; second--) {
			timers.push(window.setTimeout(() => game.sound.countdown(), left - second * 1000));
		}
		return function () { timers.forEach(clearTimeout); };
	}, [game, countdownAt, session.serverOffset]);
	const started = room.match !== null;
	const wasCounting = useRef(false);
	useEffect(function () {
		if (started && wasCounting.current) { game.sound.start(); }
		wasCounting.current = countdownAt !== null;
	}, [game, started, countdownAt]);
	async function copyLink(from: "header" | "lobby"): Promise<void> {
		const link = `${location.origin}/r/${room.id}`;
		try { await navigator.clipboard.writeText(link); setCopied(from); setTimeout(() => setCopied(null), 2000); }
		catch { setError(FI.error.copyLink(link)); }
	}
	const host = room.hostId === room.me;
	const roomClass = game.useRoomClass(room);
	const status = connected ? room.open ? FI.session.openTable : FI.session.privateTable : FI.session.reconnecting;
	return <div className={`app${room.match !== null ? " app--game" : ""}${changingRoomSetting ? " app--changing-room-setting" : ""}${reduced ? " app--reduced" : ""}${roomClass && ` ${roomClass}`}`}>
		<header className="topbar"><web.Logo /><nav className="topbar__tools">
			<span className="topbar__status"><i className={`dot${connected ? "" : " dot--offline"}`} />{status}</span>
			<game.TopbarItems {...controls} />
			<button type="button" className={`button button--quiet button--compact topbar__sound${sound ? "" : " topbar__sound--off"}`} aria-pressed={sound} title={sound ? FI.common.soundOn : FI.common.soundOff}
				onClick={() => setSound(!sound)}><span aria-hidden="true">{sound ? "🔊" : "🔇"}</span> {FI.common.sound}</button>
			<button onClick={() => void copyLink("header")} className="button button--quiet button--compact">{copied === "header" ? FI.session.linkCopied : FI.session.copyInvite}</button>
			<button className="button button--quiet button--compact" onClick={() => setRules(true)}>{FI.common.rules}</button>
			{host && room.running && <button className="button button--danger button--compact" disabled={busy} onClick={function () { askConfirmation(FI.session.confirmEnd, function () { void command({ kind: "end" }); }); }}>{FI.session.stopGame}</button>}
		</nav></header>
		{error && <div role="alert" className="error error--banner">{error}<button aria-label={FI.common.close} onClick={() => setError("")}>✕</button></div>}
		{!connected && <div className="error error--banner">{FI.session.connectionLost}</div>}
		{room.match !== null ? <game.Table room={room} command={command} busy={busy} reduced={reduced} serverOffset={session.serverOffset} askConfirmation={askConfirmation} />
			: <Lobby game={game} {...controls} time={time + session.serverOffset} askConfirmation={askConfirmation} reduced={reduced} setReduced={setReduced} soundSettings={soundSettings} copied={copied === "lobby"} copyLink={() => void copyLink("lobby")} />}
		<footer className="app__footer"><span aria-live="polite">{room.notice}</span></footer>
		{rules && <Modal close={() => setRules(false)}><web.RulesHelp room={room} /><label className="check"><input type="checkbox" checked={reduced} onChange={e => setReduced(e.target.checked)} /> {FI.common.reducedMotion}</label><SoundSettings {...soundSettings} /></Modal>}
		{confirmationDialog}
	</div>;
}
