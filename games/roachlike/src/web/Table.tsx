import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { SKIP_AFTER_MS } from "@takahuone/kit/protocol";
import { Modal, Spectators, spectatorsOf, stored, TurnCall, type TableProps } from "@takahuone/kit/web";
import type { LobbyChoice, LobbyView, RoomAction } from "../protocol";
import { CREATURES, type Creature, type GameAction, type GameView } from "../rules/index";
import { selectNextAudio, selectRandomAudio } from "./audio";
import { PersonCoaster } from "./PlayerCoaster";
import { CreatureArt } from "./CreatureArt";
import { History, RoundDetails } from "./History";
import { SOUNDS, playSound, soundIsOn } from "./sound";
import { FI } from "./strings.fi";
import { themeFor, type ThemeDefinition } from "./themes";

export type MatchTableProps = TableProps<GameView, LobbyView, GameAction, LobbyChoice>;

const MAX_HAND_STACK_LAYERS = 4;

function ResponseIcon({ kind }: { kind: "believe" | "disbelieve" | "forward" }): ReactElement {
	return <svg className="response-icon" viewBox="0 0 24 24" aria-hidden="true">
		{kind === "believe" && <path d="m4 12 5 5L20 6" />}
		{kind === "disbelieve" && <path d="M5 5l14 14M19 5 5 19" />}
		{kind === "forward" && <><path d="M2.5 10s3.2-5 8-5 8 5 8 5-3.2 5-8 5-8-5-8-5Z" /><circle cx="10.5" cy="10" r="2.2" /><path d="M14 19h8m-3-3 3 3-3 3" /></>}
	</svg>;
}

interface HandoffPath { fromX: number; fromY: number; toX: number; toY: number }
function measureHandoff(table: HTMLElement | null, from: string, to: string): HandoffPath | null {
	if (!table) { return null; }
	const bounds = table.getBoundingClientRect();
	const sender = table.querySelector<HTMLElement>(`[data-seat-id="${CSS.escape(from)}"]`)?.getBoundingClientRect();
	const receiver = table.querySelector<HTMLElement>(`[data-seat-id="${CSS.escape(to)}"]`)?.getBoundingClientRect();
	if (!sender || !receiver) { return null; }
	return {
		fromX: sender.left + sender.width / 2 - bounds.left,
		fromY: sender.top + sender.height / 2 - bounds.top,
		toX: receiver.left + receiver.width / 2 - bounds.left,
		toY: receiver.top + receiver.height / 2 - bounds.top,
	};
}
function handoffStyle(path: HandoffPath): CSSProperties {
	return { "--handoff-from-x": `${path.fromX}px`, "--handoff-from-y": `${path.fromY}px`, "--handoff-to-x": `${path.toX - path.fromX}px`, "--handoff-to-y": `${path.toY - path.fromY}px` } as CSSProperties;
}

export function Table({ room, command, busy, serverOffset, askConfirmation, reduced, guided }: MatchTableProps & { guided: boolean }): ReactElement {
	const game = room.match!;
	const theme = themeFor(game.theme);
	const motionReduced = useRef(reduced);
	motionReduced.current = reduced;
	const me = game.seats.find(s => s.personId === room.me && !s.removed);
	const claim = game.challenge?.claims.at(-1);
	const previousClaim = game.challenge?.claims.at(-2);
	const claimChanged = previousClaim ? claim!.creature !== previousClaim.creature : undefined;
	const claimSender = game.seats.find(seat => seat.id === claim?.senderId)?.name ?? "";
	const claimReceiver = game.seats.find(seat => seat.id === claim?.receiverId)?.name ?? "";
	const required = game.phase === "initiation" ? game.activeSeatId : claim?.receiverId;
	// Spectators may ask for an idle player's seat once the prompt is a minute old: one timer per prompt instead of a ticking clock.
	const promptDeadline = me || !room.running || room.promptAt === null ? null : room.promptAt + SKIP_AFTER_MS;
	const [expiredPromptDeadline, setExpiredPromptDeadline] = useState<number | null>(null);
	useEffect(function () {
		if (promptDeadline === null) { return undefined; }
		const timer = window.setTimeout(() => setExpiredPromptDeadline(promptDeadline), Math.max(0, promptDeadline - Date.now() - serverOffset) + 1);
		return function () { window.clearTimeout(timer); };
	}, [promptDeadline, serverOffset]);
	const promptExpired = promptDeadline !== null && expiredPromptDeadline === promptDeadline;
	const [dismissedTutorials, setDismissedTutorials] = useState<Set<string>>(function () { return new Set(stored("torakka:tutorials:v1").split(",").filter(Boolean)); });
	const [result, setResult] = useState(false);
	const [answerFlash, setAnswerFlash] = useState(false);
	const [selectedCard, setSelectedCard] = useState<Creature | null>(null);
	const [selectedTarget, setSelectedTarget] = useState("");
	const [handoff, setHandoff] = useState<{ from: string; to: string; path: HandoffPath | null } | null>(null);
	const [peeking, setPeeking] = useState(false);
	const [nextTurnSeat, setNextTurnSeat] = useState<string | null>(game.phase === "initiation" ? game.activeSeatId : null);

	const [routePaths, setRoutePaths] = useState<{ d: string; labelX: number; labelY: number }[]>([]);
	const tableRef = useRef<HTMLElement | null>(null);
	const seen = useRef(game.lastResolution?.id);
	const challengeSoundIndex = useRef(0);
	const responsePromptSeen = useRef<string | null>(null);
	const previous = useRef({
		activeSeatId: game.activeSeatId,
		challengeId: game.challenge?.id,
		claimCount: game.challenge?.claims.length ?? 0,
		phase: game.phase,
	});
	useEffect(function () {
		setSelectedCard(null);
		setSelectedTarget("");
	}, [game.phase, game.challenge?.id, game.challenge?.claims.length, game.activeSeatId]);
	useEffect(function () {
		const old = previous.current;
		const latestClaim = game.challenge?.claims.at(-1);
		const claimCount = game.challenge?.claims.length ?? 0;
		const challengeId = game.challenge?.id;
		previous.current = { activeSeatId: game.activeSeatId, challengeId, claimCount, phase: game.phase };
		if (latestClaim && (old.challengeId !== challengeId || old.claimCount < claimCount)) {
			setNextTurnSeat(null);
			setPeeking(false);
			setHandoff({ from: latestClaim.senderId, to: latestClaim.receiverId, path: measureHandoff(tableRef.current, latestClaim.senderId, latestClaim.receiverId) });
			if (soundIsOn()) { playSound(selectRandomAudio(claimCount === 1 ? SOUNDS.send : SOUNDS.pass), 0.48); }
		}
		else if (old.phase === "response" && game.phase === "passing" && game.challenge?.card) { setPeeking(true); }
		else if (old.activeSeatId !== game.activeSeatId && game.phase === "initiation") { setNextTurnSeat(game.activeSeatId); }
	}, [game.activeSeatId, game.challenge?.card, game.challenge?.claims.length, game.challenge?.id, game.phase]);
	useEffect(function () {
		if (!handoff) { return; }
		const timer = setTimeout(() => setHandoff(null), 1250);
		return function () { clearTimeout(timer); };
	}, [handoff]);
	useEffect(function () {
		if (!peeking) { return; }
		const timer = setTimeout(() => setPeeking(false), reduced ? 40 : 1450);
		return function () { clearTimeout(timer); };
	}, [peeking, reduced]);
	useEffect(function () {
		if (!nextTurnSeat || result) { return; }
		const timer = setTimeout(() => setNextTurnSeat(null), reduced ? 40 : 2800);
		return function () { clearTimeout(timer); };
	}, [nextTurnSeat, reduced, result]);
	useEffect(function () {
		const table = tableRef.current;
		if (!table || !game.challenge) { setRoutePaths([]); return; }
		let frame = 0;
		function measure(): void {
			const bounds = table!.getBoundingClientRect();
			const felt = table!.querySelector<HTMLElement>(".play-area")?.getBoundingClientRect();
			if (!felt) { setRoutePaths([]); return; }
			const seats = new Map([...table!.querySelectorAll<HTMLElement>("[data-seat-id]")].map(element => [element.dataset.seatId!, element.getBoundingClientRect()]));
			const feltBounds = { left: felt.left - bounds.left, right: felt.right - bounds.left, top: felt.top - bounds.top, bottom: felt.bottom - bounds.top };
			const feltCenter = { x: (feltBounds.left + feltBounds.right) / 2, y: (feltBounds.top + feltBounds.bottom) / 2 };
			function center(rect: DOMRect): { x: number; y: number } { return { x: rect.left + rect.width / 2 - bounds.left, y: rect.top + rect.height / 2 - bounds.top }; }
			function edge(rect: DOMRect, target: { x: number; y: number }): { x: number; y: number } {
				const origin = center(rect); const dx = target.x - origin.x; const dy = target.y - origin.y;
				const scaleX = dx === 0 ? Number.POSITIVE_INFINITY : rect.width / 2 / Math.abs(dx);
				const scaleY = dy === 0 ? Number.POSITIVE_INFINITY : rect.height / 2 / Math.abs(dy);
				const scale = Math.min(scaleX, scaleY);
				return { x: origin.x + dx * scale, y: origin.y + dy * scale };
			}
			setRoutePaths(game.challenge!.claims.flatMap(function (item, index) {
				const from = seats.get(item.senderId); const to = seats.get(item.receiverId);
				if (!from || !to) { return []; }
				const fromCenter = center(from); const toCenter = center(to);
				const midpoint = { x: (fromCenter.x + toCenter.x) / 2, y: (fromCenter.y + toCenter.y) / 2 };
				const radial = { x: midpoint.x - feltCenter.x, y: midpoint.y - feltCenter.y };
				const lane = 13 + index % 4 * 8;
				let control: { x: number; y: number };
				if (Math.max(Math.abs(radial.x), Math.abs(radial.y)) > 30) {
					if (Math.abs(radial.x) > Math.abs(radial.y)) { control = { x: radial.x < 0 ? feltBounds.left + lane : feltBounds.right - lane, y: midpoint.y }; }
					else { control = { x: midpoint.x, y: radial.y < 0 ? feltBounds.top + lane : feltBounds.bottom - lane }; }
				}
				else if (Math.abs(fromCenter.x - toCenter.x) > Math.abs(fromCenter.y - toCenter.y)) {
					control = { x: midpoint.x, y: index % 2 === 0 ? feltBounds.top + lane : feltBounds.bottom - lane };
				}
				else { control = { x: index % 2 === 0 ? feltBounds.right - lane : feltBounds.left + lane, y: midpoint.y }; }
				control.x = Math.max(feltBounds.left + lane, Math.min(feltBounds.right - lane, control.x));
				control.y = Math.max(feltBounds.top + lane, Math.min(feltBounds.bottom - lane, control.y));
				const start = edge(from, control); const end = edge(to, control);
				return [{ d: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`, labelX: (start.x + 2 * control.x + end.x) / 4, labelY: (start.y + 2 * control.y + end.y) / 4 }];
			}));
		}
		function schedule(): void { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); }
		const observer = new ResizeObserver(schedule); observer.observe(table); schedule(); window.addEventListener("resize", schedule);
		return function () { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", schedule); };
	}, [game.challenge?.id, game.challenge?.claims.length]);
	useEffect(function () {
		const resolution = game.lastResolution;
		if (!resolution || seen.current === resolution.id) { return; }
		seen.current = resolution.id; setResult(true); setAnswerFlash(false);
		const audioTimers: number[] = [];
		if (soundIsOn() && !resolution.cancelled) {
			playSound(selectRandomAudio(resolution.receiverBelieves ? SOUNDS.believe : SOUNDS.disbelieve), 0.7);
			audioTimers.push(window.setTimeout(() => playSound(selectRandomAudio(SOUNDS.reveal), 0.7), 300));
			audioTimers.push(window.setTimeout(() => playSound(selectRandomAudio(SOUNDS.penalty), 0.7), 650));
			if (resolution.penaltyPersonId === room.me || resolution.claims.at(-1)?.senderPersonId === room.me || resolution.receiverPersonId === room.me) {
				const isLoss = resolution.penaltyPersonId === room.me;
				const variants = isLoss ? SOUNDS.loss : SOUNDS.win;
				const variant = selectNextAudio(variants, isLoss ? 0 : challengeSoundIndex.current);
				challengeSoundIndex.current += 1;
				audioTimers.push(window.setTimeout(() => playSound(variant, 0.7), 1000));
			}
		}
		const reduced = motionReduced.current;
		const resultTimer = setTimeout(() => setResult(false), reduced ? 120 : 2200);
		const flashStartTimer = setTimeout(() => setAnswerFlash(!reduced), reduced ? 100 : 2100);
		const flashEndTimer = setTimeout(() => setAnswerFlash(false), reduced ? 120 : 7800);
		return function () { clearTimeout(resultTimer); clearTimeout(flashStartTimer); clearTimeout(flashEndTimer); audioTimers.forEach(timer => clearTimeout(timer)); };
	}, [game.lastResolution?.id, room.me]);
	const resolution = game.lastResolution;
	const personalOutcomePositive = resolution && (resolution.receiverPersonId === room.me || resolution.claims.at(-1)?.senderPersonId === room.me) ? resolution.penaltyPersonId !== room.me : null;
	const outcome = resolution?.claims.flatMap(c => c.predictions.map(p => p.believes === (c.creature === resolution.card.creature))) ?? [];
	const emoji = !outcome.length ? "" : outcome.every(Boolean) ? "👏" : outcome.every(v => !v) ? "😱" : "😂";
	const resolutionReceiverName = game.seats.find(seat => seat.personId === resolution?.receiverPersonId)?.name ?? "";
	const decisionLabel = !resolution ? "" : resolution.receiverPersonId === room.me ? resolution.receiverBelieves ? FI.table.believe : FI.table.disbelieve : resolution.receiverBelieves ? FI.table.believed(resolutionReceiverName) : FI.table.disbelieved(resolutionReceiverName);
	const preparing = !room.waitingSeatId && me?.id === required && (game.phase === "initiation" || game.phase === "passing");
	const passing = game.phase === "passing";
	const targetIds = new Set(game.seats.filter(function (seat) {
		if (!preparing || seat.removed || seat.id === me?.id) { return false; }
		if (passing) { return game.challenge?.eligibleTargets.includes(seat.id) ?? false; }
		return selectedCard !== null;
	}).map(seat => seat.id));
	const choosingTarget = targetIds.size > 0 && !selectedTarget;
	const choosingResponse = game.phase === "response" && me?.id === required;
	useEffect(function () {
		if (!choosingResponse || !game.challenge || !me) { return; }
		const promptKey = `${game.challenge.id}:${game.challenge.claims.length}:${me.id}`;
		if (responsePromptSeen.current === promptKey) { return; }
		responsePromptSeen.current = promptKey;
		playSound(SOUNDS.response, 0.6);
	}, [choosingResponse, game.challenge?.id, game.challenge?.claims.length, me?.id]);
	const tutorial = guided && !room.waitingSeatId && me?.id === required ? game.phase === "initiation" ? "start" : game.phase === "response" || game.phase === "passing" ? "response" : null : null;
	const showTutorial = tutorial !== null && !dismissedTutorials.has(tutorial);
	function dismissTutorial(): void {
		if (!tutorial) { return; }
		const next = new Set(dismissedTutorials).add(tutorial);
		setDismissedTutorials(next);
		localStorage.setItem("torakka:tutorials:v1", [...next].join(","));
	}
	const routeSeatIds = new Set(game.challenge?.claims.flatMap(item => [item.senderId, item.receiverId]) ?? []);
	const ownSeatIndex = me ? game.seats.findIndex(seat => seat.id === me.id) : -1;
	const orderedSeats = ownSeatIndex >= 0 ? [...game.seats.slice(ownSeatIndex + 1), ...game.seats.slice(0, ownSeatIndex), game.seats[ownSeatIndex]!] : game.seats;
	return <><main ref={tableRef} className={`table${choosingTarget ? " table--choosing-target" : ""}${choosingResponse ? " table--choosing-response" : ""}`}><div className="table__heading"><div><p className="eyebrow">{FI.table.eyebrow}</p><h1>{!room.running ? FI.table.endedHeading : FI.table.activeHeading}</h1></div><Spectators members={spectatorsOf(room, game.seats)} me={room.me} badge={member => <PersonCoaster room={room} personId={member.id} />} /><span className="table__limit">{theme.threshold(game.threshold)}</span></div>
		{handoff?.path && <div className="handoff-card handoff-card--targeted" aria-hidden="true" style={handoffStyle(handoff.path)}><span>✳</span></div>}
		{routePaths.length > 0 && <svg className="table-routes" aria-hidden="true"><defs><marker id="route-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="context-stroke" /></marker></defs>{routePaths.map(function (route, index) { const current = index === routePaths.length - 1; return <g key={index} className={`table-routes__segment table-routes__segment--${index % 4}${current ? " table-routes__segment--current" : ""}`}><path className="table-routes__path" d={route.d} markerEnd="url(#route-arrow)" /><circle cx={route.labelX} cy={route.labelY} r="10" /><text x={route.labelX} y={route.labelY + 3}>{index + 1}</text></g>; })}</svg>}
		<div className={`seats${room.running ? ` seats--around seats--${orderedSeats.length}` : ""}`}>{orderedSeats.map(function (seat) {
			const member = room.members.find(m => m.id === seat.personId);
			const afk = required === seat.id && promptExpired;
			const targetable = targetIds.has(seat.id);
			return <article key={seat.id} data-seat-id={seat.id} className={`seat${required === seat.id && room.running ? " seat--active" : ""}${!member?.online || seat.removed ? " seat--offline" : ""}${selectedTarget === seat.id ? " seat--selected" : ""}${targetable ? " seat--targetable" : ""}${routeSeatIds.has(seat.id) ? " seat--on-route" : ""}${claim?.senderId === seat.id ? " seat--claim-sender" : ""}${claim?.receiverId === seat.id ? " seat--claim-receiver" : ""}${handoff?.from === seat.id ? " seat--sending" : ""}${handoff?.to === seat.id ? " seat--receiving" : ""}${nextTurnSeat === seat.id ? " seat--next-turn" : ""}${result && resolution?.penaltySeatId === seat.id ? " seat--penalty" : ""}`}>
				<button type="button" className="seat__target" disabled={!targetable || busy} aria-label={targetable ? FI.actions.choosePlayer(seat.name) : undefined} aria-pressed={selectedTarget === seat.id} onClick={() => setSelectedTarget(seat.id)}>
					<div className="seat__identity"><PersonCoaster room={room} personId={seat.personId} /><span><strong>{seat.name}{seat.personId === room.me ? FI.table.self : ""}</strong>{(seat.removed || !member?.online || required === seat.id && room.running) && <small>{seat.removed ? FI.table.removed : !member?.online ? FI.session.connectionLost : FI.table.thinking}</small>}</span><span className="seat__count" aria-label={FI.table.handCount(seat.handCount)}>{seat.handCount}</span></div>
					<div className="seat__display">{CREATURES.map(function (creature) { const count = seat.display.filter(c => c.creature === creature).length; return count ? <span title={theme.labels[creature]} data-creature={creature} className={`penalty${count >= game.threshold - 1 ? " penalty--danger" : ""}`} key={creature}><CreatureArt creature={creature} themeId={theme.id} small counter /><b>{count}</b></span> : null; })}{!seat.display.length && <span className="seat__clean">{theme.cleanTable}</span>}</div>
				</button>
				{!seat.removed && room.running && <div className="seat__controls">{room.hostId === room.me && !member?.online && <button className="text-button" disabled={busy} onClick={function () { askConfirmation(FI.table.confirmRemove, function () { void command({ kind: "remove", seatId: seat.id }); }); }}>{FI.table.removeAndDeal}</button>}{!me && !room.vote && !member?.computer && (!member?.online || afk) && <button className="text-button" disabled={busy} onClick={() => void command({ kind: "request-seat", seatId: seat.id })}>{FI.table.requestSeat}</button>}</div>}
			</article>;
		})}</div>
		{!room.running ? <section className="end-panel"><p className="eyebrow">{game.loserSeatId ? FI.table.loser : FI.table.cancelled}</p><h2>{game.seats.find(s => s.id === game.loserSeatId)?.name ?? FI.table.noLoser}</h2><p>{game.endReason === "matching" ? theme.matchingLoss(game.threshold) : game.endReason === "empty" ? FI.table.emptyHandLoss : FI.session.gameEnded}</p>
			<div className="end-panel__actions">
				{room.hostId === room.me && <><button className="button button--primary" disabled={busy || room.members.filter(member => member.seated).length < room.seats.min} onClick={() => void command({ kind: "rematch" })}>{FI.table.rematch}</button><button className="button" disabled={busy} onClick={() => void command({ kind: "lobby" })}>{FI.table.backToLobby}</button><button className="button button--danger" disabled={busy} onClick={function () { askConfirmation(FI.table.endPlayingConfirm, function () { void command({ kind: "close-lobby" }); }); }}>{FI.table.endPlaying}</button></>}
				<button className="text-button text-button--danger" disabled={busy} onClick={function () { askConfirmation(FI.lobby.leaveConfirm, function () { void command({ kind: "leave-table" }); }); }}>{FI.lobby.leaveTable}</button>
			</div>
			<History items={room.lobby.history.filter(item => item.id === game.id)} />
		</section> : <>
			<section className={`play-area${answerFlash && personalOutcomePositive !== null ? personalOutcomePositive ? " play-area--answer-correct" : " play-area--answer-wrong" : ""}${handoff ? " play-area--handoff" : ""}${peeking ? " play-area--peeking" : ""}`}><div className="play-area__grain" />{handoff && !handoff.path && <div className="handoff-card" aria-hidden="true"><span>✳</span></div>}{nextTurnSeat && !result && <div className="turn-banner" role="status"><span>{nextTurnSeat === me?.id ? FI.table.yourTurn : FI.table.nextPlayer(game.seats.find(s => s.id === nextTurnSeat)?.name ?? "")}</span></div>}
				{game.challenge ? <><div className="claim-presentation"><div data-creature={game.challenge.card?.creature} className={`playing-card${game.challenge.card ? " playing-card--known" : ""}`}>{game.challenge.card ? <><CreatureArt creature={game.challenge.card.creature} themeId={theme.id} /><strong>{theme.labels[game.challenge.card.creature]}</strong></> : <><span>✳</span><small>{theme.cardBack}</small></>}</div><span className="claim-presentation__arrow" aria-hidden="true">→</span><div data-creature={claim!.creature} className="claimed-card" aria-label={FI.table.claim(claimSender, theme.labels[claim!.creature].toLocaleLowerCase("fi"), claimChanged)}><small>{FI.table.claimCard}</small><CreatureArt creature={claim!.creature} themeId={theme.id} small /><strong>{theme.labels[claim!.creature]}</strong></div></div><h2>{FI.table.claim(claimSender, theme.labels[claim!.creature].toLocaleLowerCase("fi"), claimChanged)}</h2><p><strong>{FI.table.claimRecipientName(claimReceiver)}</strong> {FI.table.claimRecipient}</p></> : <><div className="table-mark">✳</div><h2>{FI.table.startTurn(game.seats.find(s => s.id === game.activeSeatId)?.name ?? "")}</h2><p>{FI.table.startPrompt}</p></>}
				{result && resolution && <div className="resolution" role="status"><div className={`decision-token${resolution.receiverBelieves ? " decision-token--believe" : " decision-token--disbelieve"}`}><span>{resolution.receiverBelieves ? "✓" : "✕"}</span>{decisionLabel}</div><div className="showdown"><div data-creature={resolution.claims.at(-1)!.creature} className="showdown__card showdown__card--claim"><small>{FI.table.claimCard}</small><CreatureArt creature={resolution.claims.at(-1)!.creature} themeId={theme.id} /><strong>{theme.labels[resolution.claims.at(-1)!.creature]}</strong></div><div data-creature={resolution.card.creature} className="showdown__card showdown__card--truth"><small>{FI.table.showdownCard}</small><CreatureArt creature={resolution.card.creature} themeId={theme.id} /><strong>{theme.labels[resolution.card.creature]}</strong></div><span className={`showdown__stamp${resolution.claims.at(-1)!.creature === resolution.card.creature ? " showdown__stamp--true" : " showdown__stamp--false"}`}>{resolution.claims.at(-1)!.creature === resolution.card.creature ? FI.table.showdownTrue : FI.table.showdownFalse}</span></div><p>{resolution.cancelled ? FI.table.cancelledRound : FI.table.takesCard(game.seats.find(s => s.id === resolution.penaltySeatId)?.name ?? "")}</p><span>{emoji} {outcome.length ? FI.round.correctAudienceGuesses(outcome.filter(Boolean).length, outcome.length) : ""}</span></div>}
			</section>
			<Actions theme={theme} key={`${game.phase}:${game.challenge?.id ?? ""}:${game.challenge?.claims.length ?? 0}:${game.activeSeatId}`} game={game} meId={me?.id ?? null} command={command} busy={busy || result || room.waitingSeatId !== null} card={selectedCard} target={selectedTarget} setCard={function (creature) { setSelectedCard(creature); setSelectedTarget(""); }} setTarget={setSelectedTarget} />
		</>}
		{game.lastResolution && room.running && <details className="last-round"><summary>{FI.table.previousRound}</summary><RoundDetails theme={theme} resolution={game.lastResolution} names={Object.fromEntries(game.scores.map(s => [s.personId, s.name]))} /></details>}
		{game.retired.length > 0 && <details className="retired"><summary>{FI.table.retiredCards(game.retired.length)}</summary><div className="retired__cards">{game.retired.map(c => <span key={c.id}><CreatureArt creature={c.creature} themeId={theme.id} small />{theme.labels[c.creature]}</span>)}</div></details>}
		{showTutorial && <Modal close={dismissTutorial}><div className="tutorial"><h2>{FI.table.tutorialTitle}</h2><p>{tutorial === "start" ? theme.startHint : FI.table.responseHint}</p><button className="button button--primary" onClick={dismissTutorial}>{FI.table.dismissHint}</button></div></Modal>}
	</main>
	{/* An answer has a sound of its own when the card arrives. */}
	<TurnCall mine={room.running && !room.waitingSeatId && me !== undefined && me.id === required} ready={!result} ring={function (reminder) { if (reminder || game.phase === "initiation") { playSound(SOUNDS.response, 0.6); } }} />
	</>;
}
function Actions({ theme, game, meId, command, busy, card, target, setCard, setTarget }: { theme: ThemeDefinition; game: GameView; meId: string | null; command: (action: RoomAction) => Promise<void>; busy: boolean; card: Creature | null; target: string; setCard: (creature: Creature) => void; setTarget: (target: string) => void }): ReactElement {
	const [claim, setClaim] = useState<Creature | "">("");
	useEffect(function () {
		setClaim("");
	}, [target]);
	const mine = game.phase === "initiation" ? game.activeSeatId === meId : game.challenge?.claims.at(-1)?.receiverId === meId;
	const preparing = mine && (game.phase === "initiation" || game.phase === "passing");
	const passing = game.phase === "passing";
	const awaitingCard = preparing && !passing && !card;
	const truthfulCreature = passing ? game.challenge?.card?.creature : card;
	const claimAction = !claim ? FI.actions.chooseClaim : claim === truthfulCreature ? FI.actions.chooseTruth : FI.actions.chooseBluff;
	function submitClaim(selectedClaim: Creature): void {
		void command({ kind: "game", action: passing ? { type: "pass", targetId: target, creature: selectedClaim } : { type: "send", cardId: game.hand.find(item => item.creature === card)!.id, targetId: target, creature: selectedClaim } });
		setTarget("");
	}
	function selectClaim(creature: Creature): void {
		if (claim === creature) { submitClaim(creature); }
		else { setClaim(creature); }
	}
	return <section className={`hand-area${awaitingCard ? " hand-area--choosing-card" : ""}`}>
		{mine && game.phase === "response" && <div className="responses"><button className="button button--primary" disabled={busy} onClick={() => command({ kind: "game", action: { type: "answer", believes: true } })}><ResponseIcon kind="believe" />{FI.table.believe}</button><button className="button button--danger" disabled={busy} onClick={() => command({ kind: "game", action: { type: "answer", believes: false } })}><ResponseIcon kind="disbelieve" />{FI.table.disbelieve}</button><button className="button" disabled={busy || !game.challenge?.eligibleTargets.length} onClick={() => command({ kind: "game", action: { type: "peek" } })}><ResponseIcon kind="forward" />{FI.actions.watchAndPass}</button>{!game.challenge?.eligibleTargets.length && <small>{FI.actions.lastPlayer}</small>}</div>}
		<div className="hand-area__heading"><span className="eyebrow">{meId ? FI.actions.ownHand : FI.actions.spectatorHand}</span></div>
		{meId && <div className="hand">{CREATURES.map(function (creature) {
			const count = game.hand.filter(c => c.creature === creature).length;
			const stack = Math.min(count, MAX_HAND_STACK_LAYERS);
			return count ? <button key={creature} data-creature={creature} data-stack={stack} className={`hand-card hand-card--${creature}${theme.images[creature] ? " hand-card--image" : ""}${card === creature ? " hand-card--selected" : ""}`} disabled={!preparing || passing || busy} onClick={() => setCard(creature)} aria-pressed={card === creature}>{Array.from({ length: stack - 1 }, (_, layer) => <span key={layer} className="hand-card__layer" aria-hidden="true" />)}<span className="hand-card__count">×{count}</span><CreatureArt creature={creature} themeId={theme.id} /><strong>{theme.labels[creature]}</strong></button> : null;
		})}{!game.hand.length && <p>{FI.actions.emptyHand}</p>}</div>}
		{game.challenge?.canPredict && <div className="predictions"><span>{FI.table.secretPrediction} <small>{FI.table.predictionReveal}</small></span><button className={`button${game.challenge.prediction === true ? " button--selected" : ""}`} disabled={busy} onClick={() => command({ kind: "game", action: { type: "predict", challengeId: game.challenge!.id, claimIndex: game.challenge!.claims.length - 1, believes: true } })}>{FI.table.believe}</button><button className={`button${game.challenge.prediction === false ? " button--selected" : ""}`} disabled={busy} onClick={() => command({ kind: "game", action: { type: "predict", challengeId: game.challenge!.id, claimIndex: game.challenge!.claims.length - 1, believes: false } })}>{FI.table.disbelieve}</button></div>}
		{target && <fieldset className="claim-picker claim-picker--overlay"><legend>{FI.actions.claimLabel}</legend><p>{FI.actions.claimTo(game.seats.find(s => s.id === target)?.name ?? "")}</p><div className="claim-picker__choices">{CREATURES.map(function (creature) { const truthful = creature === truthfulCreature; const selected = claim === creature; return <button type="button" key={creature} data-creature={creature} className={`claim-card${selected ? " claim-card--selected" : ""}${truthful ? " claim-card--truth" : ""}`} aria-pressed={selected} onClick={() => selectClaim(creature)} disabled={busy}><CreatureArt creature={creature} themeId={theme.id} small /><span>{theme.labels[creature]}</span>{truthful && <small>{FI.actions.trueChoice}</small>}{selected && <small className="claim-card__confirm">{FI.actions.clickAgain}</small>}</button>; })}</div><div className="claim-picker__actions"><button type="button" className="button button--quiet" onClick={() => setTarget("")}>{FI.actions.changeTarget}</button><button className="button button--primary" disabled={busy || !claim || (!passing && !card)} onClick={function () { if (claim) { submitClaim(claim); } }}>{claimAction}</button></div></fieldset>}
	</section>;
}
