import { useEffect, useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from "react";
import type { RoomInfo, RoomView } from "../protocol";
import type { GameRoom, GameWeb } from "./contract";
import { HeaderBrand } from "./HeaderBrand";
import { InviteCopy } from "./InviteCopy";
import { Lobby } from "./Lobby";
import { FI } from "./strings.fi";
import { TutorialChoice, useTeaching } from "./Tutorial";
import { InternalLink, Modal, navigate, SoundSettings, SoundVolume, useConfirmation, useNumberPreference, usePreference } from "./ui";
import { useRoomSession, type RoomSession } from "./useRoomSession";

/** What a page shows while the room moves to another game: the old lobby, without controls, until the new game has loaded. */
interface Switching { failed: boolean; retry: () => void }

/** Opens a room with its own game. Public appearance gives visitors the right logo even before join is acknowledged. */
export function RoomPage({ games, roomId, name, info, returnToJoin, onMatchFinished, lobbyLink }: { games: readonly [GameWeb, ...GameWeb[]]; roomId: string; name: string; info?: RoomInfo; returnToJoin: () => void; onMatchFinished?: () => void; /** The app's own link in the lobby's top bar. */ lobbyLink?: ReactNode }): ReactElement {
	const session = useRoomSession(roomId, name);
	const { state, error } = session;
	const wasRunning = useRef(false);
	const running = state?.running;
	const hasMatch = state?.match != null;
	useEffect(function () {
		if (running === undefined) { return; }
		if (!running && (wasRunning.current || hasMatch)) { onMatchFinished?.(); }
		wasRunning.current = running;
	}, [running, hasMatch, onMatchFinished]);
	const known = state ? games.find(candidate => candidate.id === state.gameId) : undefined;
	const [loaded, setLoaded] = useState<Readonly<Record<string, GameRoom>>>({});
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);
	useEffect(function () {
		if (!known) { return undefined; }
		let current = true;
		setFailed(false);
		document.title = known.documentTitle;
		const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
		if (icon) { icon.href = known.favicon; }
		known.loadRoom().then(
			function (game) { if (current) { setLoaded(previous => previous[known.id] === game ? previous : { ...previous, [known.id]: game }); } },
			function (reason: unknown) { console.error("The game did not load", reason); if (current) { setFailed(true); } }
		);
		return function () { current = false; };
	}, [known, attempt]);
	const game = state ? loaded[state.gameId] : undefined;
	// The last state the page could draw with its own game. It stays on screen while the room changes to a game that is still loading.
	const [shown, setShown] = useState<RoomView | null>(null);
	if (state && game && shown !== state) { setShown(state); }
	const previous = shown && !game ? { room: shown, web: games.find(candidate => candidate.id === shown.gameId), game: loaded[shown.gameId] } : null;
	const web = known ?? previous?.web ?? games.find(candidate => candidate.id === info?.gameId) ?? games[0];
	const problem = error || (failed || (state && !known) ? FI.error.gameUnavailable : "");
	if (session.replaced) { return <div className={web.rootClass}><main className="status-page"><HeaderBrand><web.Logo room={state ?? undefined} appearance={info?.appearance} /></HeaderBrand><h1>{FI.session.replacedTitle}</h1><p>{FI.session.replacedBody}</p><button className="button" onClick={returnToJoin}>{FI.session.returnToJoin}</button></main></div>; }
	if (session.closed) { return <div className={web.rootClass}><main className="status-page"><HeaderBrand><web.Logo room={state ?? undefined} appearance={info?.appearance} /></HeaderBrand><h1>{FI.session.roomGone}</h1><InternalLink className="button" href="/">{FI.common.back}</InternalLink></main></div>; }
	if (state && !game && previous?.web && previous.game) {
		const switching = { failed: failed || !known, retry: () => setAttempt(count => count + 1) };
		return <div className={previous.web.rootClass}><OpenRoom key={previous.web.id} web={previous.web} game={previous.game} games={games} room={previous.room} session={session} switching={switching} lobbyLink={lobbyLink} /></div>;
	}
	if (!state || !game) { return <div className={web.rootClass}><main className="status-page"><HeaderBrand><web.Logo room={state ?? undefined} appearance={info?.appearance} /></HeaderBrand><h1>{problem || FI.session.searching}</h1>{problem ? <button className="button" onClick={returnToJoin}>{FI.common.back}</button> : <InternalLink className="button" href="/">{FI.common.back}</InternalLink>}</main></div>; }
	return <div className={web.rootClass}><OpenRoom key={web.id} web={web} game={game} games={games} room={state} session={session} lobbyLink={lobbyLink} /></div>;
}

function OpenRoom({ web, game, games, room, session, switching, lobbyLink }: { web: GameWeb; game: GameRoom; games: readonly GameWeb[]; room: RoomView; session: RoomSession; switching?: Switching; lobbyLink?: ReactNode }): ReactElement {
	const { error, setError, connected, pending, command } = session;
	const busy = pending !== null || !connected || switching !== undefined;
	const changingRoomSetting = connected && (pending === "choice" || pending === "set-open");
	const controls = { room, command, busy, changingRoomSetting };
	const [rules, setRules] = useState(false);
	const [askConfirmation, confirmationDialog] = useConfirmation();
	const [reduced, setReduced] = usePreference(`${web.id}:reduced`, matchMedia("(prefers-reduced-motion: reduce)").matches);
	const [sound, setSound] = usePreference(`${web.id}:sound`, true);
	const [volume, setVolume] = useNumberPreference(`${web.id}:volume`, game.sound.defaultVolume ?? 0.6);
	useEffect(function () { game.sound.setVolume(volume); game.sound.setEnabled(sound); }, [game, sound, volume]);
	// The game's sounds stop when the room changes to another game or the page leaves the room.
	useEffect(function () { return function () { game.sound.setEnabled(false); }; }, [game]);
	const previewVolume = sound ? game.sound.previewVolume : undefined;
	const soundSettings = { sound, setSound, volume, setVolume, previewVolume };
	const volumeOnly = game.sound.volumeOnly;
	const seated = room.members.some(member => member.id === room.me && member.seated);
	const teaching = useTeaching(web.id, seated && room.match !== null && !room.running);
	// Only the lobby countdown ticks. The deadline check also covers the first display after a long-idle lobby.
	const countdownAt = room.match === null ? room.countdownAt : null;
	const [clock, setClock] = useState<{ deadline: number; time: number } | null>(null);
	const time = countdownAt === null ? 0 : clock?.deadline === countdownAt ? clock.time : Date.now();
	useEffect(function () {
		if (countdownAt === null) { return; }
		const timer = setInterval(() => setClock({ deadline: countdownAt, time: Date.now() }), 250);
		return function () { clearInterval(timer); };
	}, [countdownAt]);
	const playedTick = useRef<{ deadline: number; second: number } | null>(null);
	useEffect(function () {
		if (countdownAt === null) { playedTick.current = null; return; }
		const left = countdownAt - (Date.now() + session.serverOffset);
		const timers: number[] = [];
		const first = game.sound.countdownOnShow ? Math.ceil(left / 1000) : Math.floor(left / 1000);
		for (let second = first; second >= 1; second--) {
			timers.push(window.setTimeout(function () {
				const previous = playedTick.current;
				if (previous?.deadline === countdownAt && previous.second <= second) { return; }
				playedTick.current = { deadline: countdownAt, second };
				game.sound.countdown(reduced);
			}, Math.max(0, left - second * 1000)));
		}
		return function () { timers.forEach(clearTimeout); };
	}, [game, countdownAt, reduced, session.serverOffset]);
	const started = room.match !== null;
	const wasCounting = useRef(false);
	useEffect(function () {
		if (started && wasCounting.current) { game.sound.start?.(); }
		wasCounting.current = countdownAt !== null;
	}, [game, started, countdownAt]);
	const host = room.hostId === room.me;
	function goHome(event: MouseEvent<HTMLAnchorElement>): void {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) { return; }
		const company = room.members.some(member => member.id !== room.me && !member.computer && member.online);
		if (room.running || company) {
			event.preventDefault();
			askConfirmation(FI.session.confirmGoHome, () => navigate("/"));
		}
	}
	function returnToLobby(): void {
		if (room.running) {
			askConfirmation(FI.session.confirmReturnToLobby, () => void command({ kind: "lobby", endRunning: true }));
		}
		else {
			void command({ kind: "lobby" });
		}
	}
	const roomClass = game.useRoomClass(room);
	const status = connected ? room.open ? FI.session.openTable : FI.session.privateTable : FI.session.reconnecting;
	return <div className={`app${room.match !== null ? " app--game" : ""}${changingRoomSetting ? " app--changing-room-setting" : ""}${reduced ? " app--reduced" : ""}${roomClass && ` ${roomClass}`}`}>
		<header className="topbar room-topbar"><HeaderBrand onHome={goHome} onLobby={host && started ? returnToLobby : undefined} busy={busy}><web.Logo room={room} /></HeaderBrand><nav className="topbar__tools">
			<span className="topbar__status"><i className={`dot${connected ? "" : " dot--offline"}`} />{status}</span>
			<game.TopbarItems {...controls} />
			{!volumeOnly && <button type="button" className={`button button--quiet button--compact topbar__sound${sound ? "" : " topbar__sound--off"}`} aria-pressed={sound} title={sound ? FI.common.soundOn : FI.common.soundOff}
				onClick={() => setSound(!sound)}><span aria-hidden="true">{sound ? "🔊" : "🔇"}</span> <span className="topbar__sound-label">{FI.common.sound}</span></button>}
			<SoundVolume volume={volume} setVolume={setVolume} previewVolume={previewVolume} compact showLabel={volumeOnly} disabled={!volumeOnly && !sound} />
			{started ? <InviteCopy roomId={room.id} onError={setError} compact /> : lobbyLink}
			<button className="button button--quiet button--compact" onClick={() => setRules(true)}>{FI.common.rules}</button>
			{host && room.running && <button className="button button--danger button--compact" disabled={busy} onClick={function () { askConfirmation(FI.session.confirmEnd, function () { void command({ kind: "end" }); }); }}>{FI.session.stopGame}</button>}
		</nav></header>
		{error && <div role="alert" className="error error--banner">{error}<button aria-label={FI.common.close} onClick={() => setError("")}>✕</button></div>}
		{!connected && <div className="error error--banner">{FI.session.connectionLost}</div>}
		{switching && (switching.failed
			? <div role="alert" className="error error--banner game-switch__status game-switch__status--failed">{FI.switchGame.failed}<button type="button" className="button button--compact" onClick={switching.retry}>{FI.switchGame.retry}</button></div>
			: <div role="status" className="game-switch__status">{FI.switchGame.loading}</div>)}
		{room.match !== null ? <game.Table room={room} command={command} busy={busy} reduced={reduced} serverOffset={session.serverOffset} askConfirmation={askConfirmation} tutorial={teaching.tutorial} stopTutorial={() => teaching.setTutorial(false)} />
			: <Lobby game={game} games={games} {...controls} time={time + session.serverOffset} askConfirmation={askConfirmation} reduced={reduced} setReduced={setReduced} teaching={teaching} onError={setError} />}
		<footer className="app__footer"><span aria-live="polite">{room.notice}</span>{game.footerCredit && <small className="app__credit">{game.footerCredit}</small>}</footer>
		{rules && <Modal close={() => setRules(false)}><web.RulesHelp room={room} />{game.tutorial && <TutorialChoice teaching={teaching} />}<label className="check"><input type="checkbox" checked={reduced} onChange={e => setReduced(e.target.checked)} /> {FI.common.reducedMotion}</label>{!volumeOnly && <SoundSettings {...soundSettings} />}</Modal>}
		{confirmationDialog}
	</div>;
}
