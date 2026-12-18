// Vielä yhdet as the kit's server sees it: the rules, plus the mode, the background and the players' looks in the lobby.
import { requireCondition } from "@takahuone/kit";
import type { ChoiceContext, GameServer, MatchOutcome, MatchResult } from "@takahuone/kit/server";
import { activeSeat, applyAction, createMatch, endMatch, GAME_MODES, isEnded, MAX_SEATS, MIN_SEATS, removeSeat, skipTurn, type GameAction, type GameMode, type Match } from "./rules/index";
import { drinkOf, gameActionSchema, GENTLEMEN, lobbyChoiceSchema, PLAYER_COLOURS, type LobbyChoice, type LobbyView, type PlayerLook } from "./protocol";

interface Lobby { mode: GameMode; batSignalBackground: boolean; looks: Record<string, PlayerLook> }

/** Picks the least-used value, preferring values no seated player holds. */
function pickLeastUsed(count: number, seatedTaken: readonly number[], allTaken: readonly number[]): number {
	const candidates = Array.from({ length: count }, (_, value) => value).filter(value => !seatedTaken.includes(value));
	const pool = candidates.length ? candidates : Array.from({ length: count }, (_, value) => value);
	const uses = pool.map(value => allTaken.filter(taken => taken === value).length);
	return pool[uses.indexOf(Math.min(...uses))]!;
}
export function assignLook(seated: readonly PlayerLook[], all: readonly PlayerLook[]): PlayerLook {
	return {
		colour: pickLeastUsed(PLAYER_COLOURS.length, seated.map(look => look.colour), all.map(look => look.colour)),
		gentleman: pickLeastUsed(GENTLEMEN.length, seated.map(look => look.gentleman), all.map(look => look.gentleman))
	};
}
function looksOf(lobby: Lobby, people: readonly string[]): PlayerLook[] {
	return people.map(id => lobby.looks[id]).filter(look => look !== undefined);
}
function avatarChoices(lobby: Lobby, { personId, seated, playing }: ChoiceContext): number[] {
	if (playing || !seated.includes(personId)) { return []; }
	const taken = new Set(looksOf(lobby, seated.filter(id => id !== personId)).map(look => look.gentleman));
	return GENTLEMEN.map((_, index) => index).filter(index => !taken.has(index));
}
function knownMode(mode: unknown): GameMode { return GAME_MODES.find(known => known === mode) ?? "classic"; }

export const viela: GameServer<Match, Lobby, GameAction, LobbyChoice> = {
	id: "viela",
	seats: { min: MIN_SEATS, max: MAX_SEATS },
	actionSchema: gameActionSchema,
	choiceSchema: lobbyChoiceSchema,
	ownChoices: new Set<LobbyChoice["kind"]>(["set-avatar", "use-coaster", "set-drink"]),
	notices: { welcome: "Tervetuloa kapakkakierrokselle.", lobby: "Uusi ilta, samat janoiset ystävät. Ilmoittaudu valmiiksi." },

	newLobby: () => ({ mode: "classic", batSignalBackground: false, looks: {} }),
	restoreLobby: stored => ({ mode: knownMode(stored.mode), batSignalBackground: stored.batSignalBackground === true, looks: stored.looks }),
	welcome: function (lobby, personId, members, seated, profileLook) {
		const nearby = looksOf(lobby, seated);
		const look = assignLook(nearby, looksOf(lobby, members));
		const preferred = GENTLEMEN.findIndex(id => id === profileLook?.builtin);
		if (preferred >= 0 && !nearby.some(other => other.gentleman === preferred)) { look.gentleman = preferred; }
		if (profileLook?.coasterId) { look.coasterId = profileLook.coasterId; }
		lobby.looks[personId] = look;
	},
	/** Gives the player a look that no other seated player shares; their drink stays. */
	seat: function (lobby, personId, members, seated) {
		const look = lobby.looks[personId]!;
		const others = looksOf(lobby, seated.filter(id => id !== personId));
		const clash = others.some(other => other.colour === look.colour) || others.some(other => other.gentleman === look.gentleman);
		if (clash) { lobby.looks[personId] = { ...assignLook(others, looksOf(lobby, members)), drink: look.drink, ...(look.coasterId ? { coasterId: look.coasterId } : {}) }; }
	},
	leave: function (lobby, personId) { delete lobby.looks[personId]; },
	choose: function (lobby, choice, context) {
		const atTable = !context.playing && context.seated.includes(context.personId);
		switch (choice.kind) {
			case "set-avatar": {
				requireCondition(atTable, "Valitse hahmo istumalla pöytään aulassa.");
				requireCondition(avatarChoices(lobby, context).includes(choice.gentleman), "Toinen pelaaja valitsi jo tämän hahmon.");
				const look = lobby.looks[context.personId]!;
				look.gentleman = choice.gentleman;
				delete look.coasterId;
				return {};
			}
			case "use-coaster":
				requireCondition(atTable, "Valitse hahmo istumalla pöytään aulassa.");
				requireCondition(context.coasterId !== undefined, "Lisää ensin oma lasinalunen profiiliisi.");
				lobby.looks[context.personId]!.coasterId = context.coasterId;
				return {};
			case "set-drink":
				// Players may share a drink: it only colours their beer, and the coaster tells them apart.
				requireCondition(atTable, "Valitse juoma istumalla pöytään aulassa.");
				lobby.looks[context.personId]!.drink = choice.drink;
				return {};
			case "set-mode":
				requireCondition(context.host, "Vain isäntä voi valita pelimuodon.");
				requireCondition(!context.playing, "Pelimuodon voi vaihtaa vain aulassa.");
				if (lobby.mode === choice.mode) { return {}; }
				// Nobody starts a night under rules they did not agree to.
				lobby.mode = choice.mode;
				return { unready: true, notice: "Isäntä vaihtoi pelimuotoa. Ilmoittaudu uudelleen valmiiksi." };
			case "set-background":
				requireCondition(context.host, "Vain isäntä voi vaihtaa taustakuvaa.");
				lobby.batSignalBackground = choice.batSignal;
				return {};
		}
	},
	readyKey: lobby => lobby.mode,
	viewLobby: function (lobby, viewer): LobbyView {
		const looks = Object.fromEntries(Object.entries(lobby.looks).map(([id, look]) => [id, { ...look, drink: drinkOf(look) }]));
		return { mode: lobby.mode, batSignalBackground: lobby.batSignalBackground, looks, avatarChoices: avatarChoices(lobby, viewer), ownCoaster: viewer.coasterId ?? null };
	},

	start: (id, people, lobby, random, now) => ({ match: createMatch(id, people, random, now, lobby.mode), notice: "Kippis! Ilta alkaa." }),
	apply: function (match, seatId, action, random, now) {
		const next = applyAction(match, seatId, action, random, now);
		const last = next.log.slice(match.log.length).at(-1);
		if (next.endReason === "won") { return { match: next, notice: `${last?.name ?? ""} on Kapakkakuningas!` }; }
		if (last?.end === "passed-out") { return { match: next, notice: `${last.name} sammui.` }; }
		if (last?.end === "taxi") { return { match: next, notice: `${last.name} otti taksin.` }; }
		return { match: next };
	},
	/** The whole board is open: players and spectators see the same. */
	viewMatch: match => match,
	seatsOf: match => match.seats,
	activeSeat,
	isEnded,
	matchResult: function (match): MatchResult | null {
		if (match.endedAt === null) { return null; }
		const participants = match.seats.map(function (seat) {
			let outcome: MatchOutcome = "unfinished";
			if (seat.removed) { outcome = "left"; }
			else if (match.winnerSeatId !== null) { outcome = seat.id === match.winnerSeatId ? "win" : "loss"; }
			return { personId: seat.personId, name: seat.name, outcome };
		});
		return { matchId: match.id, endedAt: match.endedAt, participants };
	},
	lastActionAt: match => match.turn.lastActionAt,
	removeSeat: function (match, seatId, _random, now) {
		const next = removeSeat(match, seatId, now);
		const name = match.seats.find(seat => seat.id === seatId)?.name ?? "";
		if (next.endReason === "too-few-players") {
			return { kind: "ended", match: next, notice: `${name} poistettiin. Pelaajia ei ole enää tarpeeksi.` };
		}
		return { kind: "removed", match: next, notice: `${name} poistettiin pelistä.` };
	},
	end: (match, now) => ({ match: endMatch(match, now), notice: "Isäntä sulki kapakan. Ei kuningasta tänä iltana." }),
	skipTurn: (match, _random, now) => ({ match: skipTurn(match, now), notice: "Vuoro ohitettiin." }),

	/** Rooms from before Takahuone kept the mode, the background and each member's look on the room itself. */
	adoptOldRoom: function (stored) {
		if (!("game" in stored) || !Array.isArray(stored.members)) { return null; }
		const members = stored.members as readonly { id: string; look?: PlayerLook }[];
		if (members.some(member => member.look === undefined)) { return null; }
		return { mode: knownMode(stored.mode), batSignalBackground: stored.batSignalBackground === true, looks: Object.fromEntries(members.map(member => [member.id, member.look!])) };
	},
	testHook: {
		name: "dice",
		values: function (body) {
			const dice = Array.isArray(body.dice) ? body.dice.filter((value): value is number => Number.isInteger(value) && value >= 1 && value <= 6) : [];
			return dice.map(face => (face - 1) / 6 + 0.01);
		}
	}
};
