import { StrictMode, useEffect, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import type { OpenRoomView, RoomInfo } from "@takahuone/kit/protocol";
import { canResume, forgetRoom, InternalLink, Modal, navigate, rememberName, RoomPage, roomName, stored, usePathname } from "@takahuone/kit/web";
import { GAMES } from "./games";
import { FI } from "./strings.fi";
import "./style.css";

/** While there is one game to play, the front page wears its look. */
const { documentTitle, front, Logo, rootClass, RulesHelp } = GAMES[0];

function App(): ReactElement {
	const pathname = usePathname();
	const roomId = pathname.match(/^\/r\/([^/]+)/)?.[1] ?? "";
	const [name, setName] = useState(roomName(roomId));
	const [joinedRoomId, setJoinedRoomId] = useState(canResume(roomId) ? roomId : "");
	const joined = Boolean(roomId && joinedRoomId === roomId);
	const [error, setError] = useState("");
	const [rules, setRules] = useState(false);
	const [creating, setCreating] = useState(false);
	const [openRooms, setOpenRooms] = useState<OpenRoomView[]>([]);
	const [resumeRoomId, setResumeRoomId] = useState("");
	const [lookup, setLookup] = useState<{ roomId: string; info?: RoomInfo; missing: boolean } | null>(null);
	const currentLookup = lookup?.roomId === roomId ? lookup : null;
	const info = currentLookup?.info;
	const roomGame = info && GAMES.find(game => game.id === info.gameId);
	const JoinPage = roomGame?.JoinPage;
	useEffect(function () { if (!JoinPage) { document.title = documentTitle; } }, [JoinPage, pathname]);
	useEffect(function () {
		setJoinedRoomId(canResume(roomId) ? roomId : "");
		setName(roomName(roomId));
		setError("");
	}, [roomId]);
	useEffect(function () {
		if (!roomId) { return; }
		const controller = new AbortController();
		async function loadAppearance(): Promise<void> {
			try {
				const response = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, { signal: controller.signal });
				const result = response.ok ? await response.json() as RoomInfo : undefined;
				if (!controller.signal.aborted) { setLookup({ roomId, info: result, missing: response.status === 404 }); }
			}
			catch {
				// The join form still works if the appearance request fails.
				if (!controller.signal.aborted) { setLookup({ roomId, missing: false }); }
			}
		}
		void loadAppearance();
		return function () { controller.abort(); };
	}, [roomId]);
	useEffect(function () {
		if (roomId) { return; }
		let active = true;
		async function refresh(): Promise<void> {
			try {
				const response = await fetch("/api/rooms/open");
				if (response.ok && active) { setOpenRooms(await response.json() as OpenRoomView[]); }
			}
			catch { return; }
		}
		void refresh(); const timer = setInterval(() => void refresh(), 5000);
		return function () { active = false; clearInterval(timer); };
	}, [roomId]);
	useEffect(function () {
		setResumeRoomId("");
		if (roomId) { return; }
		const previousRoomId = stored("takahuone:room");
		if (!previousRoomId) { return; }
		const controller = new AbortController();
		void fetch(`/api/rooms/${previousRoomId}`, { signal: controller.signal }).then(function (response) {
			if (response.ok) { setResumeRoomId(previousRoomId); return; }
			if (response.status === 404) { forgetRoom(previousRoomId); }
		}).catch(function () { return; });
		return function () { controller.abort(); };
	}, [roomId]);
	async function createRoom(): Promise<void> {
		setCreating(true); setError("");
		try {
			const response = await fetch("/api/rooms", { method: "POST" });
			const result = await response.json() as { id?: string; error?: string };
			if (!response.ok || !result.id) { throw new Error(result.error ?? FI.error.createRoom); }
			navigate(`/r/${result.id}`);
		}
		catch (err) { setError(err instanceof Error ? err.message : FI.error.connection); }
		finally { setCreating(false); }
	}
	function joinRoom(): void {
		const trimmed = name.trim();
		if (!trimmed) { return; }
		rememberName(roomId, trimmed);
		setJoinedRoomId(roomId);
	}
	if (roomId && (!currentLookup || currentLookup.missing)) {
		return <div className={rootClass}><main className="status-page"><Logo />
			<h1>{currentLookup?.missing ? FI.error.roomMissing : FI.landing.searchingRoom}</h1>
			<InternalLink className="button" href="/">{FI.landing.back}</InternalLink>
		</main></div>;
	}
	if (joined) { return <RoomPage games={GAMES} roomId={roomId} name={name.trim()} info={info} returnToJoin={() => setJoinedRoomId("")} />; }
	if (roomGame && JoinPage) {
		return <div className={roomGame.rootClass}><JoinPage name={name} setName={setName} join={joinRoom} error={error} appearance={info?.appearance} /></div>;
	}
	return <div className={rootClass}><div className={`landing${front.className && ` ${front.className}`}`}>
		<header className="topbar"><Logo /><nav className="topbar__tools"><small className="topbar__version">v{__APP_VERSION__}</small><button className="button button--quiet" onClick={() => setRules(true)}>{FI.landing.rules}</button></nav></header>
		<main className="landing__main">
			<div className="landing__copy">
				<p className="eyebrow">{front.eyebrow}</p>
				<h1 className="landing__heading">{front.heading}</h1>
				<p className="lede">{front.lede}</p>
				{roomId ? <form className="join-form" onSubmit={function (event) { event.preventDefault(); joinRoom(); }}>
					<label htmlFor="name">{FI.landing.joinLabel}</label>
					<div className="join-form__row"><input id="name" autoComplete="nickname" autoFocus maxLength={24} required value={name} onChange={e => setName(e.target.value)} placeholder={FI.landing.namePlaceholder} /><button className="button button--primary" disabled={!name.trim()}>{FI.landing.join}</button></div>
					<p className="fineprint">{FI.landing.accountNote}</p>
				</form> : <>
					<div className="landing__actions"><button className="button button--primary button--large" onClick={createRoom} disabled={creating}>{creating ? FI.landing.creatingRoom : FI.landing.createRoom}</button>{resumeRoomId && <InternalLink className="button button--quiet" href={`/r/${resumeRoomId}`}>{FI.landing.resumeRoom}</InternalLink>}</div>
					<p className="fineprint">{FI.landing.privacyNote}</p>
					{openRooms.length > 0 && <section className="open-rooms"><h2>{FI.landing.openRooms}</h2><div className="open-rooms__list">{openRooms.map(room => <InternalLink href={`/r/${room.id}`} className="open-room" key={room.id}><strong>{FI.landing.hostRoom(room.hostName)}</strong><span>{FI.landing.roomPlayers(room.seatedCount)} · {room.playing ? FI.landing.roomPlaying : FI.landing.roomLobby}</span></InternalLink>)}</div></section>}
				</>}
				{error && <p role="alert" className="error">{error}</p>}
			</div>
			<div className="landing__art art-slot art-slot--hero" aria-hidden="true" />
		</main>
		<footer className="landing__footer"><span>{front.credit}</span></footer>
		{rules && <Modal close={() => setRules(false)}><RulesHelp /></Modal>}
	</div></div>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
