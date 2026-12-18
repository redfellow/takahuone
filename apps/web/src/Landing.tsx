import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { nameSchema, type OpenRoomView, type PlayerProfile } from "@takahuone/kit/protocol";
import { forgetRoom, gameColours, GameName, InternalLink, roomName, stored, TakahuoneBrand } from "@takahuone/kit/web";
import { GAMES, GAMES_BY_ID } from "./games";
import { ProfileLink } from "./ProfileLink";
import { FI } from "./strings.fi";

const LAST_GAME = "takahuone:game";

export function Landing({ onCreated, profile }: { onCreated: (roomId: string, name: string) => void; profile: PlayerProfile | null }): ReactElement {
	const [selected, setSelected] = useState(function () {
		const last = stored(LAST_GAME);
		return GAMES_BY_ID.has(last) ? last : "";
	});
	const [name, setName] = useState(() => profile?.name || roomName(""));
	const [error, setError] = useState("");
	const [creating, setCreating] = useState(false);
	const [openRooms, setOpenRooms] = useState<OpenRoomView[]>([]);
	const [resumeRoomId, setResumeRoomId] = useState("");
	const creation = useRef<AbortController | null>(null);
	useEffect(function () {
		const controller = new AbortController();
		const { signal } = controller;
		async function refreshOpenRooms(): Promise<void> {
			try {
				const response = await fetch("/api/rooms/open", { signal });
				if (response.ok) {
					const rooms = await response.json() as OpenRoomView[];
					if (!signal.aborted) { setOpenRooms(rooms); }
				}
			}
			catch { return; } // Keep the last known list until the next refresh.
		}
		async function checkResume(): Promise<void> {
			const id = stored("takahuone:room");
			if (!id) { return; }
			try {
				const response = await fetch(`/api/rooms/${encodeURIComponent(id)}`, { signal });
				if (signal.aborted) { return; }
				if (response.ok) { setResumeRoomId(id); }
				else if (response.status === 404) { forgetRoom(id); }
			}
			catch { return; } // A failed check is not evidence that the room was deleted.
		}
		void refreshOpenRooms();
		void checkResume();
		const interval = setInterval(() => void refreshOpenRooms(), 5000);
		return function () { controller.abort(); creation.current?.abort(); clearInterval(interval); };
	}, []);
	function select(id: string): void {
		setSelected(id);
		localStorage.setItem(LAST_GAME, id);
	}
	async function createRoom(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		if (!selected || creation.current) { return; }
		const parsed = nameSchema.safeParse(name);
		if (!parsed.success) { setError(parsed.error.issues[0]!.message); return; }
		const controller = new AbortController();
		creation.current = controller;
		setError(""); setCreating(true);
		try {
			const response = await fetch("/api/rooms", {
				method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ gameId: selected }), signal: controller.signal
			});
			const result = await response.json() as { id?: string; error?: string };
			if (controller.signal.aborted) { return; }
			if (!response.ok || !result.id) { setError(result.error ?? FI.error.createRoom); return; }
			onCreated(result.id, parsed.data);
		}
		catch { if (!controller.signal.aborted) { setError(FI.error.connection); } }
		finally {
			creation.current = null;
			if (!controller.signal.aborted) { setCreating(false); }
		}
	}
	const rooms = openRooms.filter(room => GAMES_BY_ID.has(room.gameId));
	return <div className="front">
		<header className="front__header">
			<TakahuoneBrand />
			<nav className="front__nav" aria-label={FI.landing.navigation}>
				<a href="#pelit">{FI.landing.gamesLink}</a>
				<a href="#avoimet">{FI.landing.openRooms}</a>
				<ProfileLink profile={profile} named />
				<a className="front__github" href="https://github.com/redfellow/takahuone">
					<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
						<path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.23.48-2.7-.95-2.7-.95-.36-.93-.89-1.18-.89-1.18-.73-.5.06-.49.06-.49.8.06 1.22.83 1.22.83.71 1.22 1.87.87 2.32.67.07-.52.28-.87.51-1.07-1.78-.2-3.65-.89-3.65-3.96 0-.88.31-1.59.82-2.15-.08-.2-.35-1.01.08-2.1 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.43 1.09.16 1.9.08 2.1.51.56.82 1.27.82 2.15 0 3.08-1.87 3.76-3.66 3.96.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
					</svg>
					{FI.landing.github}
				</a>
			</nav>
		</header>
		<main className="front__main">
			<div className="front__intro"><p className="front__eyebrow">{FI.landing.eyebrow}</p><h1>{FI.brand.name}</h1><p>{FI.landing.lede}</p></div>
			<div className="front__layout">
				<form className="front__panel" id="pelit" tabIndex={-1} aria-labelledby="game-picker-heading" onSubmit={createRoom}>
					<fieldset className="front__choices" disabled={creating}>
						<legend id="game-picker-heading">{FI.landing.chooseGame}</legend>
						<div className="front__cards">{GAMES.map(function ({ id, card }) {
							return <label className="front-card" key={id} style={gameColours(card)}>
								<input type="radio" name="game" value={id} required checked={id === selected} onChange={() => select(id)} aria-labelledby={`game-${id}`} aria-describedby={`game-${id}-about game-${id}-seats`} />
								<img src={card.image} width={80} height={80} alt="" />
								<span className="front-card__copy"><strong id={`game-${id}`}><GameName card={card} /></strong><span id={`game-${id}-about`}>{card.description}</span><small id={`game-${id}-seats`}>{FI.landing.gamePlayers(card.seats.min, card.seats.max)}</small></span>
							</label>;
						})}</div>
					</fieldset>
					<label className="front__name">{FI.landing.nameLabel}<input name="name" autoComplete="nickname" required disabled={creating} value={name} onChange={event => setName(event.target.value)} placeholder={FI.landing.namePlaceholder} /></label>
					<div className="front__actions"><button className="front__button" disabled={!selected || !name.trim() || creating}>{creating ? FI.landing.creatingRoom : FI.landing.createRoom}</button>
						{resumeRoomId && <InternalLink href={`/r/${resumeRoomId}`}>{FI.landing.resumeRoom}</InternalLink>}
					</div>
					{error && <p className="front__error" role="alert">{error}</p>}
					<p className="front__note">{FI.landing.privacyNote}</p>
				</form>
				<section className="front__panel" id="avoimet" tabIndex={-1} aria-labelledby="open-rooms-heading">
					<h2 id="open-rooms-heading">{FI.landing.openRooms}</h2>
					{rooms.length ? <div className="open-rooms__list">{rooms.map(function (room) {
						const { card } = GAMES_BY_ID.get(room.gameId)!;
						return <InternalLink className="open-room" href={`/r/${room.id}`} key={room.id} style={gameColours(card)}>
							<strong>{FI.landing.hostRoom(room.hostName)}</strong><span className="open-room__game"><img src={card.image} width={80} height={80} alt="" /><GameName card={card} /></span>
							<span className="open-room__details">{FI.landing.roomPlayers(room.seatedCount)} · {room.playing ? FI.landing.roomPlaying : FI.landing.roomLobby}</span>
						</InternalLink>;
					})}</div> : <p className="front__note">{FI.landing.noRooms}</p>}
				</section>
			</div>
		</main>
		<footer className="front__footer"><span>{FI.landing.footer}</span><span>v{__APP_VERSION__}</span></footer>
	</div>;
}
