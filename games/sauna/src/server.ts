// The sauna game as the kit's server sees it: the rules, the length of the match, the players' looks and the computer players.
import { requireCondition } from "@takahuone/kit";
import type { ChoiceContext, GameServer, MatchOutcome, MatchResult } from "@takahuone/kit/server";
import { CHARACTERS, gameActionSchema, lobbyChoiceSchema, PLAYER_COLOURS, type LobbyChoice, type LobbyView, type PlayerLook } from "./protocol";
import { chooseResponse, chooseTurn } from "./rules/computer";
import { activeSeat, applyAction, createMatch, endMatch, isEnded, MAX_SEATS, MIN_SEATS, removeSeat, skipTurn, type GameAction, type Match, type Mode } from "./rules/index";
import { viewFor } from "./rules/view";

interface Lobby { mode: Mode; looks: Record<string, PlayerLook> }

/** How long people get to look at a challenged card or a trophy before a computer goes on. */
const REVEAL_MS = 4500;
/** A moment after the pause, so that a person who waited for it can still get in first. */
const COURTESY_MS = 700;

/** The least-used value that no seated player holds. */
function pickFree(count: number, seated: readonly number[], all: readonly number[]): number {
	const free = Array.from({ length: count }, (_, value) => value).filter(value => !seated.includes(value));
	const uses = free.map(value => all.filter(taken => taken === value).length);
	return free[uses.indexOf(Math.min(...uses))]!;
}
function looksOf(lobby: Lobby, people: readonly string[]): PlayerLook[] { return people.map(id => lobby.looks[id]).filter(look => look !== undefined); }
function assignLook(lobby: Lobby, members: readonly string[], seated: readonly string[]): PlayerLook {
	const near = looksOf(lobby, seated);
	const all = looksOf(lobby, members);
	return {
		colour: pickFree(PLAYER_COLOURS.length, near.map(look => look.colour), all.map(look => look.colour)),
		character: pickFree(CHARACTERS.length, near.map(look => look.character), all.map(look => look.character))
	};
}
function characterChoices(lobby: Lobby, { personId, seated, playing }: ChoiceContext): number[] {
	if (playing || !seated.includes(personId)) { return []; }
	const taken = looksOf(lobby, seated.filter(id => id !== personId)).map(look => look.character);
	return CHARACTERS.map((_, index) => index).filter(index => !taken.includes(index));
}
/** What the footer says after the match moved from `before` to `after`. */
function noticeOf(before: Match, after: Match): string | undefined {
	function nameOf(seatId: string): string { return after.seats.find(seat => seat.id === seatId)!.name; }
	const last = before.log.at(-1)?.number ?? 0;
	const fresh = after.log.filter(event => event.number > last);
	if (after.endReason) { return after.endReason === "stove" ? "Puut loppuivat ja kiuas sammui. Lasketaan pisteet." : "Palkinnot on jaettu. Löylyt ovat ohi."; }
	const trophy = fresh.find(event => event.type === "trophy");
	if (trophy) { return `${nameOf(trophy.seatId)} sai palkinnon!`; }
	const challenge = fresh.find(event => event.type === "challenge");
	return challenge && `${nameOf(challenge.winnerId)} voitti ${challenge.cards === 1 ? "kortin" : `${challenge.cards} korttia`}.`;
}

export const sauna: GameServer<Match, Lobby, GameAction, LobbyChoice> = {
	id: "sauna",
	seats: { min: MIN_SEATS, max: MAX_SEATS },
	actionSchema: gameActionSchema,
	choiceSchema: lobbyChoiceSchema,
	ownChoices: new Set<LobbyChoice["kind"]>(["set-character", "use-coaster"]),
	notices: { welcome: "Tervetuloa löylyihin. Pyyhe alle ja ovi kiinni.", lobby: "Kiuas lämpiää taas. Ilmoittaudu valmiiksi." },

	newLobby: () => ({ mode: "full", looks: {} }),
	restoreLobby: stored => stored,
	welcome: function (lobby, personId, members, seated, profileLook) {
		const look = assignLook(lobby, members, seated);
		const preferred = CHARACTERS.findIndex(id => id === profileLook?.builtin);
		if (preferred >= 0 && !looksOf(lobby, seated).some(other => other.character === preferred)) { look.character = preferred; }
		if (profileLook?.coasterId) { look.coasterId = profileLook.coasterId; }
		lobby.looks[personId] = look;
	},
	seat: function (lobby, personId, members, seated) {
		const others = seated.filter(id => id !== personId);
		const look = lobby.looks[personId];
		const clash = !look || looksOf(lobby, others).some(other => other.colour === look.colour || other.character === look.character);
		if (clash) {
			const next = assignLook(lobby, members.filter(id => id !== personId), others);
			if (look?.coasterId) { next.coasterId = look.coasterId; }
			lobby.looks[personId] = next;
		}
	},
	leave: function (lobby, personId) { delete lobby.looks[personId]; },
	choose: function (lobby, choice, context) {
		if (choice.kind === "set-mode") {
			requireCondition(context.host, "Vain isäntä voi valita pelin pituuden.");
			requireCondition(!context.playing, "Pelin pituuden voi vaihtaa vain aulassa.");
			if (lobby.mode === choice.mode) { return {}; }
			lobby.mode = choice.mode;
			return { unready: true, notice: "Isäntä vaihtoi pelin pituutta. Ilmoittaudu uudelleen valmiiksi." };
		}
		requireCondition(!context.playing && context.seated.includes(context.personId), "Valitse hahmo istumalla pöytään aulassa.");
		const look = lobby.looks[context.personId]!;
		if (choice.kind === "use-coaster") {
			requireCondition(context.coasterId !== undefined, "Lisää ensin oma lasinalunen profiiliisi.");
			look.coasterId = context.coasterId;
			return {};
		}
		requireCondition(characterChoices(lobby, context).includes(choice.character), "Toinen pelaaja valitsi jo tämän hahmon.");
		look.character = choice.character;
		delete look.coasterId;
		return {};
	},
	readyKey: lobby => lobby.mode,
	viewLobby: (lobby, viewer): LobbyView => ({ mode: lobby.mode, looks: lobby.looks, characterChoices: characterChoices(lobby, viewer), ownCoaster: viewer.coasterId ?? null }),

	start: (id, people, lobby, random, now) => ({ match: createMatch(id, people, random, now, lobby.mode), notice: "Kiuas on kuuma. Löylyä!" }),
	apply: function (match, seatId, action, _random, now) {
		const next = applyAction(match, seatId, action, now);
		return { match: next, notice: noticeOf(match, next) };
	},
	viewMatch: viewFor,
	seatsOf: match => match.seats,
	activeSeat,
	isEnded,
	matchResult: function (match): MatchResult | null {
		if (match.endedAt === null) { return null; }
		const finished = match.winnerSeatIds.length > 0;
		const win = match.winnerSeatIds.length > 1 ? "shared-win" : "win";
		const participants = match.seats.map(function (seat) {
			let outcome: MatchOutcome = "unfinished";
			if (seat.removed) { outcome = "left"; }
			else if (finished) { outcome = match.winnerSeatIds.includes(seat.id) ? win : "loss"; }
			return { personId: seat.personId, name: seat.name, outcome };
		});
		return { matchId: match.id, endedAt: match.endedAt, participants };
	},
	lastActionAt: match => match.turn.lastActionAt,
	removeSeat: function (match, seatId, _random, now) {
		const next = removeSeat(match, seatId, now);
		const name = match.seats.find(seat => seat.id === seatId)?.name ?? "";
		return next.endReason === "too-few-players"
			? { kind: "ended", match: next, notice: `${name} poistettiin. Saunojia ei ole enää tarpeeksi.` }
			: { kind: isEnded(next) ? "ended" : "removed", match: next, notice: `${name} poistettiin pelistä.` };
	},
	end: (match, now) => ({ match: endMatch(match, now), notice: "Isäntä keskeytti löylyt." }),
	skipTurn: function (match, _random, now) {
		const next = skipTurn(match, now);
		return { match: next, notice: noticeOf(match, next) ?? "Vuoro ohitettiin." };
	},
	computers: {
		names: ["🤖 Löyly-Lasse", "🤖 Kiuas-Kirsti", "🤖 Vihta-Ville", "🤖 Kiulubotti", "🤖 Laude-Leena", "🤖 Höyry-Heikki", "🤖 Terva-Taina", "🤖 Pefletti-Pete"],
		fallbackName: index => `🤖 Saunakone ${index}`,
		/** Within the pause, so that a computer's challenge comes before the next card, but late enough for people to be first. */
		delayMs: 2600,
		notBefore: function (match) {
			const { lastActionAt, openAt } = match.turn;
			const shown = match.log.at(-1)?.type === "challenge" || match.log.at(-1)?.type === "trophy";
			return Math.max(openAt > lastActionAt ? openAt + COURTESY_MS : 0, shown ? lastActionAt + REVEAL_MS : 0);
		},
		action: function (match, personId) {
			const view = viewFor(match, personId);
			const seatId = activeSeat(match).id;
			return chooseResponse(view, seatId) ?? chooseTurn(view, seatId);
		},
		prediction: function (match, personId) {
			const seat = match.seats.find(candidate => candidate.personId === personId && !candidate.removed);
			return seat && !isEnded(match) ? chooseResponse(viewFor(match, personId), seat.id) : null;
		}
	}
};
