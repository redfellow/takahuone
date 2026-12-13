import { useEffect, useRef, useState, type ReactElement } from "react";
import { GAME_MODES, modeOf } from "@viela/game";
import { DRINKS, drinkOf, GENTLEMEN, type RoomAction, type RoomView } from "@viela/protocol";
import { DrinkGlass } from "./DrinkGlass";
import { drinkVariables } from "./drinks";
import { FI } from "./strings.fi";
import { Table } from "./Table";
import { Coaster, InternalLink, Logo, Modal, RulesHelp, SoundSettings, useConfirmation, useNumberPreference, usePreference } from "./ui";
import { tableAudio } from "./effects/audio";
import { useRoomSession } from "./useRoomSession";

export function Session({ roomId, name, returnToJoin }: { roomId: string; name: string; returnToJoin: () => void }): ReactElement {
	const session = useRoomSession(roomId, name);
	const { state, error, setError, connected, pending, command } = session;
	const busy = pending !== null || !connected;
	const changingRoomSetting = connected && (pending === "set-mode" || pending === "set-avatar" || pending === "set-drink" || pending === "set-background" || pending === "set-open");
	const batSignalRequested = state?.batSignalBackground ?? false;
	const [batSignalReady, setBatSignalReady] = useState(false);
	useEffect(function () {
		if (!batSignalRequested || batSignalReady) { return undefined; }
		const artwork = new Image();
		let current = true;
		artwork.src = "/art/hero-bat-signal.webp";
		void artwork.decode().then(
			function () { if (current) { setBatSignalReady(true); } },
			function () { if (current) { setBatSignalReady(false); } }
		);
		return function () { current = false; };
	}, [batSignalRequested, batSignalReady]);
	const [rules, setRules] = useState(false);
	const [copied, setCopied] = useState<"header" | "lobby" | null>(null);
	const [askConfirmation, confirmationDialog] = useConfirmation();
	const [reduced, setReduced] = usePreference("viela:reduced", matchMedia("(prefers-reduced-motion: reduce)").matches);
	const [sound, setSound] = usePreference("viela:sound", true);
	const [volume, setVolume] = useNumberPreference("viela:volume", 0.6);
	useEffect(function () { tableAudio.setVolume(volume); tableAudio.setEnabled(sound); }, [sound, volume]);
	const soundSettings = { sound, setSound, volume, setVolume };
	const [time, setTime] = useState(Date.now());
	// The clock ticks only for the lobby countdown: a tick re-renders the whole page, which would stutter the table's animations.
	const counting = Boolean(state && !state.game && state.countdownAt !== null);
	useEffect(function () {
		if (!counting) { return undefined; }
		const timer = setInterval(() => setTime(Date.now()), 250);
		return function () { clearInterval(timer); };
	}, [counting]);
	// Each countdown second knocks on the table, and the start rings out when it reaches zero.
	const countdownAt = state && !state.game ? state.countdownAt : null;
	useEffect(function () {
		if (countdownAt === null) { return undefined; }
		const left = countdownAt - (Date.now() + session.serverOffset);
		const timers: number[] = [];
		for (let second = Math.floor(left / 1000); second >= 1; second--) {
			timers.push(window.setTimeout(() => tableAudio.play("tick"), left - second * 1000));
		}
		return function () { timers.forEach(clearTimeout); };
	}, [countdownAt, session.serverOffset]);
	const started = Boolean(state?.game);
	const wasCounting = useRef(false);
	useEffect(function () {
		if (started && wasCounting.current) { tableAudio.play("start"); }
		wasCounting.current = countdownAt !== null;
	}, [started, countdownAt]);
	async function copyLink(from: "header" | "lobby"): Promise<void> {
		const link = `${location.origin}/r/${roomId}`;
		try { await navigator.clipboard.writeText(link); setCopied(from); setTimeout(() => setCopied(null), 2000); }
		catch { setError(FI.error.copyLink(link)); }
	}
	if (session.replaced) { return <main className="status-page"><Logo /><h1>{FI.session.replacedTitle}</h1><p>{FI.session.replacedBody}</p><button className="button" onClick={returnToJoin}>{FI.session.returnToJoin}</button></main>; }
	if (session.closed) { return <main className="status-page"><Logo /><h1>{FI.session.roomGone}</h1><InternalLink className="button" href="/">{FI.common.back}</InternalLink></main>; }
	if (!state) { return <main className="status-page"><Logo /><h1>{error || FI.session.searching}</h1>{error ? <button className="button" onClick={returnToJoin}>{FI.common.back}</button> : <InternalLink className="button" href="/">{FI.common.back}</InternalLink>}</main>; }
	const host = state.hostId === state.me;
	const game = state.game;
	const running = Boolean(game && game.endReason === null);
	const mode = game ? modeOf(game) : state.mode;
	const status = connected ? state.open ? FI.session.openTable : FI.session.privateTable : FI.session.reconnecting;
	return <div className={`app${game ? " app--game" : ""}${changingRoomSetting ? " app--changing-room-setting" : ""}${reduced ? " app--reduced" : ""}${batSignalRequested && batSignalReady ? " app--bat-signal" : ""}`}>
		<header className="topbar"><Logo /><nav className="topbar__tools">
			<span className="topbar__status"><i className={`dot${connected ? "" : " dot--offline"}`} />{status}</span>
			{game && <span className={`topbar__mode topbar__mode--${mode}`} title={FI.modes.rules[mode]}>{FI.modes.names[mode]}</span>}
			{host && <label className="check topbar__background"><input type="checkbox" checked={state.batSignalBackground} disabled={busy && !changingRoomSetting} aria-disabled={changingRoomSetting || undefined} onChange={event => void command({ kind: "set-background", batSignal: event.target.checked })} /> {FI.session.batSignalBackground}</label>}
			<button type="button" className={`button button--quiet button--compact topbar__sound${sound ? "" : " topbar__sound--off"}`} aria-pressed={sound} title={sound ? FI.common.soundOn : FI.common.soundOff}
				onClick={() => setSound(!sound)}><span aria-hidden="true">{sound ? "🔊" : "🔇"}</span> {FI.common.sound}</button>
			<button onClick={() => void copyLink("header")} className="button button--quiet button--compact">{copied === "header" ? FI.session.linkCopied : FI.session.copyInvite}</button>
			<button className="button button--quiet button--compact" onClick={() => setRules(true)}>{FI.common.rules}</button>
			{host && running && <button className="button button--danger button--compact" disabled={busy} onClick={function () { askConfirmation(FI.session.confirmEnd, function () { void command({ kind: "end" }); }); }}>{FI.session.stopGame}</button>}
		</nav></header>
		{error && <div role="alert" className="error error--banner">{error}<button aria-label={FI.common.close} onClick={() => setError("")}>✕</button></div>}
		{!connected && <div className="error error--banner">{FI.session.connectionLost}</div>}
		{game ? <Table key={game.id} state={state} command={command} busy={busy} reduced={reduced} serverOffset={session.serverOffset} askConfirmation={askConfirmation} />
			: <Lobby state={state} command={command} busy={busy} changingRoomSetting={changingRoomSetting} time={time + session.serverOffset} askConfirmation={askConfirmation} reduced={reduced} setReduced={setReduced} soundSettings={soundSettings} copied={copied === "lobby"} copyLink={() => void copyLink("lobby")} />}
		<footer className="app__footer"><span aria-live="polite">{state.notice}</span></footer>
		{rules && <Modal close={() => setRules(false)}><RulesHelp mode={mode} /><label className="check"><input type="checkbox" checked={reduced} onChange={e => setReduced(e.target.checked)} /> {FI.common.reducedMotion}</label><SoundSettings {...soundSettings} /></Modal>}
		{confirmationDialog}
	</div>;
}

interface LobbyProps {
	state: RoomView; command: (action: RoomAction) => Promise<void>; busy: boolean; changingRoomSetting: boolean; time: number;
	askConfirmation: (question: string, accept: () => void) => void; reduced: boolean; setReduced: (value: boolean) => void;
	soundSettings: Parameters<typeof SoundSettings>[0];
	copied: boolean; copyLink: () => void;
}
function Lobby({ state, command, busy, changingRoomSetting, time, askConfirmation, reduced, setReduced, soundSettings, copied, copyLink }: LobbyProps): ReactElement {
	const me = state.members.find(m => m.id === state.me)!;
	const host = state.hostId === state.me;
	const seated = state.members.filter(m => m.seated);
	const spectators = state.members.filter(m => !m.seated);
	const avatars = state.avatarChoices ?? [];
	const inviteStart = `${location.origin}/r/`;
	const inviteUrl = inviteStart + state.id;
	return <main className="lobby">
		<section className="lobby__main">
			<p className="eyebrow">{FI.lobby.eyebrow}</p>
			<div className="lobby__heading"><h1>{FI.lobby.heading}</h1>{host && <button className="button button--danger button--compact" disabled={busy} onClick={function () { askConfirmation(FI.lobby.closeConfirm, function () { void command({ kind: "close-lobby" }); }); }}>{FI.lobby.closeLobby}</button>}</div>
			<p className="lede">{FI.lobby.lede}</p>
			<div className="lobby__players">{seated.map(m => <div className={`lobby-player${m.ready ? " lobby-player--ready" : ""}`} key={m.id}>
				<Coaster look={m.look} />
				<span className="lobby-player__text"><strong>{m.name}{m.id === state.me ? FI.lobby.self : ""}</strong><small>{!m.online ? FI.lobby.offline : m.ready ? FI.lobby.ready : FI.lobby.notReady}</small></span>
				<span aria-hidden="true">{m.ready ? "✓" : "…"}</span>
				{host && m.id !== state.me && <button type="button" className="lobby-player__remove" aria-label={FI.lobby.removePlayer(m.name)} disabled={busy} onClick={function () { askConfirmation(FI.lobby.removeConfirm(m.name), function () { void command({ kind: "remove", seatId: m.id }); }); }}>✕</button>}
			</div>)}</div>
			{avatars.length > 0 && <fieldset className="avatar-picker">
				<legend>{FI.lobby.pickAvatar}</legend>
				<div className="avatar-picker__choices">
					{avatars.map(function (gentleman) {
						const selected = gentleman === me.look.gentleman;
						return <button key={GENTLEMEN[gentleman]} type="button" className="button avatar-picker__choice" aria-pressed={selected} aria-label={FI.lobby.avatarChoice(gentleman + 1)}
							disabled={busy} onClick={function () { if (!selected) { void command({ kind: "set-avatar", gentleman }); } }}>
							<Coaster look={{ colour: me.look.colour, gentleman }} decorative />
						</button>;
					})}
				</div>
			</fieldset>}
			{me.seated && <fieldset className="avatar-picker drink-picker">
				<legend>{FI.lobby.pickDrink}</legend>
				<div className="avatar-picker__choices drink-picker__choices">
					{DRINKS.map(function (drink) {
						const selected = drink === drinkOf(me.look);
						return <button key={drink} type="button" className="button avatar-picker__choice drink-picker__choice" style={drinkVariables(drink)} aria-pressed={selected}
							disabled={busy} onClick={function () { if (!selected) { void command({ kind: "set-drink", drink }); } }}>
							<span className="drink-picker__icon"><DrinkGlass drink={drink} /></span><span>{FI.lobby.drinks[drink]}</span>
						</button>;
					})}
				</div>
			</fieldset>}
			<div className="lobby__actions">
				{me.seated ? <button className={`button button--primary button--large${me.ready ? " lobby__ready--active" : ""}`} disabled={busy} onClick={() => void command({ kind: "ready", ready: !me.ready, mode: state.mode })}>{me.ready ? FI.lobby.readyButton : FI.lobby.notReadyButton}</button>
					: <button className="button button--primary" disabled={seated.length >= 6 || busy} onClick={() => void command({ kind: "sit" })}>{FI.lobby.sit}</button>}
				{me.seated && <button className="button button--quiet button--compact" disabled={busy} onClick={() => void command({ kind: "stand" })}>{FI.lobby.stand}</button>}
				<button className="text-button text-button--danger" disabled={busy} onClick={function () { askConfirmation(FI.lobby.leaveConfirm, function () { void command({ kind: "leave-table" }); }); }}>{FI.lobby.leave}</button>
			</div>
			{state.countdownAt !== null && <div className="countdown" role="status"><strong>{Math.max(1, Math.ceil((state.countdownAt - time) / 1000))}</strong><span>{FI.lobby.countdown}</span></div>}
			<div className="lobby__spectators"><h2>{FI.lobby.spectators}</h2>{spectators.length ? <div className="lobby__players">{spectators.map(m => <div className="lobby-player lobby-player--spectator" key={m.id}><Coaster look={m.look} size="small" /><span className="lobby-player__text"><strong>{m.name}{m.id === state.me ? FI.lobby.self : ""}</strong><small>{m.online ? "" : FI.lobby.offline}</small></span>{host && m.id !== state.me && <button type="button" className="lobby-player__remove" aria-label={FI.lobby.removePlayer(m.name)} disabled={busy} onClick={function () { askConfirmation(FI.lobby.removeConfirm(m.name), function () { void command({ kind: "remove", seatId: m.id }); }); }}>✕</button>}</div>)}</div> : <p>{FI.lobby.spectatorsEmpty}</p>}</div>
		</section>
		<aside className="lobby__aside">
			{/* The link copies on click; if the clipboard refuses, its text stays selectable for copying by hand. */}
			<div className="lobby__invite"><span>{FI.lobby.invite}</span>
				<button type="button" className="lobby__invite-link" onClick={copyLink} aria-label={inviteUrl} aria-describedby="lobby-invite-state" title={inviteUrl}>
					<code><span className="lobby__invite-start">{inviteStart}</span><span className="lobby__invite-end">{state.id}</span></code>
				</button>
				<span id="lobby-invite-state" className="lobby__invite-state" role="status">{copied ? FI.lobby.inviteCopied : FI.lobby.inviteHint}</span></div>
			{/* The host picks the night's rules; everyone else sees what was picked. */}
			{host ? <fieldset className="mode-picker">
				<legend>{FI.modes.heading}</legend>
				<div className="mode-picker__choices">
					{GAME_MODES.map(function (mode) {
						const selected = mode === state.mode;
						return <button key={mode} type="button" className="button mode-picker__choice" aria-pressed={selected} disabled={busy}
							onClick={function () { if (!selected) { void command({ kind: "set-mode", mode }); } }}>
							<strong>{FI.modes.names[mode]}</strong><small>{FI.modes.rules[mode]}</small>
						</button>;
					})}
				</div>
			</fieldset> : <div className="mode-picker mode-picker--sign" role="status" aria-label={FI.modes.heading}>
				<span className="mode-picker__label">{FI.modes.heading}</span>
				<strong>{FI.modes.names[state.mode]}</strong><small>{FI.modes.rules[state.mode]}</small>
				<small className="mode-picker__hint">{FI.modes.hostPicks}</small>
			</div>}
			{host && <label className="check"><input type="checkbox" checked={state.open} disabled={busy && !changingRoomSetting} aria-disabled={changingRoomSetting || undefined} onChange={event => void command({ kind: "set-open", open: event.target.checked })} /> {FI.lobby.openRoom}</label>}
			<label className="check"><input type="checkbox" checked={reduced} onChange={e => setReduced(e.target.checked)} /> {FI.common.reducedMotion}</label>
			<SoundSettings {...soundSettings} />
		</aside>
	</main>;
}
