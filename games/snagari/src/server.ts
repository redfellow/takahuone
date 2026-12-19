// Snägäri as the kit's server sees it: the rules, the players' looks and the computer sellers.
import { requireCondition } from "@takahuone/kit";
import type { ChoiceContext, GameServer, MatchOutcome, MatchResult } from "@takahuone/kit/server";
import { CHARACTERS, gameActionSchema, lobbyChoiceSchema, PLAYER_COLOURS, type LobbyChoice, type LobbyView, type PlayerLook } from "./protocol";
import { CARDS } from "./rules/cards";
import { chooseAction, type ComputerLevel } from "./rules/computer";
import { activeSeat, applyAction, createMatch, endMatch, isEnded, MAX_SEATS, MIN_SEATS, removeSeat, skipTurn, type GameAction, type Match } from "./rules/index";
import { viewFor } from "./rules/view";

interface Lobby { looks: Record<string, PlayerLook>; computers: ComputerLevel }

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
	// The footer changes while the table still shows the bell, so it does not tell who won.
	if (after.endReason === "finished") { return "Luukku kiinni! Pomo laskee illan haukut."; }
	const result = after.results.length > before.results.length ? after.results.at(-1) : undefined;
	if (result) { return `${after.seats.find(seat => seat.id === result.scoldedId)!.name} sai haukut. Uusi kierros!`; }
	return undefined;
}

/** The random numbers that make the shuffle leave the cards `top` on top of the deck. Cards are dealt from its end. */
function randomsFor(top: readonly number[]): number[] {
	const ids = CARDS.map(card => card.id);
	const wanted = [...ids.filter(id => !top.includes(id)), ...[...top].reverse()];
	const randoms: number[] = [];
	for (let index = ids.length - 1; index > 0; index--) {
		const other = ids.indexOf(wanted[index]!);
		randoms.push((other + 0.5) / (index + 1));
		[ids[index], ids[other]] = [ids[other]!, ids[index]!];
	}
	return randoms;
}

export const snagari: GameServer<Match, Lobby, GameAction, LobbyChoice> = {
	id: "snagari",
	seats: { min: MIN_SEATS, max: MAX_SEATS },
	actionSchema: gameActionSchema,
	choiceSchema: lobbyChoiceSchema,
	ownChoices: new Set<LobbyChoice["kind"]>(["set-character", "use-coaster"]),
	notices: { welcome: "Tervetuloa vuoroon. Esiliina naulasta, luukku aukeaa kohta.", lobby: "Rasva on taas kuumaa. Ilmoittaudu valmiiksi." },

	newLobby: () => ({ looks: {}, computers: "easy" }),
	restoreLobby: stored => ({ looks: stored.looks, computers: stored.computers === "hard" ? "hard" : "easy" }),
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
		if (choice.kind === "set-computers") {
			requireCondition(context.host, "Vain isäntä voi valita tietokonemyyjien tason.");
			requireCondition(!context.playing, "Tietokonemyyjien tason voi vaihtaa vain aulassa.");
			lobby.computers = choice.level;
			return {};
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
	readyKey: () => "snagari",
	viewLobby: (lobby, viewer): LobbyView => ({ looks: lobby.looks, characterChoices: characterChoices(lobby, viewer), ownCoaster: viewer.coasterId ?? null, computers: lobby.computers }),

	start: (id, people, lobby, random, now) => ({ match: createMatch(id, people, random, now, lobby.computers), notice: "Luukku auki! Jono ulottuu jo taksitolpalle." }),
	apply: function (match, seatId, action, random, now) {
		const next = applyAction(match, seatId, action, random, now);
		return { match: next, notice: noticeOf(match, next) };
	},
	viewMatch: viewFor,
	seatsOf: match => match.seats,
	activeSeat,
	isEnded,
	matchResult: function (match): MatchResult | null {
		if (match.endedAt === null) { return null; }
		const win = match.winnerSeatIds.length > 1 ? "shared-win" : "win";
		const participants = match.seats.map(function (seat) {
			let outcome: MatchOutcome = "unfinished";
			if (seat.removed) { outcome = "left"; }
			else if (match.endReason === "finished") { outcome = match.winnerSeatIds.includes(seat.id) ? win : "loss"; }
			return { personId: seat.personId, name: seat.name, outcome };
		});
		return { matchId: match.id, endedAt: match.endedAt, participants };
	},
	lastActionAt: match => match.turn.lastActionAt,
	removeSeat: function (match, seatId, random, now) {
		const next = removeSeat(match, seatId, random, now);
		const name = match.seats.find(seat => seat.id === seatId)?.name ?? "";
		return next.endReason === "too-few-players"
			? { kind: "ended", match: next, notice: `${name} poistettiin. Luukulla ei ole enää tarpeeksi väkeä.` }
			: { kind: "removed", match: next, notice: `${name} poistettiin pelistä. Kierros jaettiin uudelleen.` };
	},
	end: (match, now) => ({ match: endMatch(match, now), notice: "Isäntä sulki luukun kesken illan." }),
	skipTurn: function (match, random, now) {
		const next = skipTurn(match, random, now);
		return { match: next, notice: noticeOf(match, next) ?? "Vuoro ohitettiin." };
	},
	computers: {
		names: ["🤖 Grilli-Gunnar", "🤖 Sinappi-Sirkka", "🤖 Ketsuppi-Keke", "🤖 Majoneesi-Maija", "🤖 Rasva-Raimo", "🤖 Kurkku-Kaarina", "🤖 Pihvi-Pirjo", "🤖 Sipuli-Seppo"],
		fallbackName: index => `🤖 Pikakeitin ${index}`,
		/** A turn takes one or two actions, and people need a moment to follow each. */
		delayMs: 2400,
		action: (match, personId) => chooseAction(viewFor(match, personId), match.computers ?? "easy")
	},
	testHook: {
		name: "snagari-cards",
		/** Puts the cards with these ids on top of the next deck, in order: first the players' cards by seat, then the draws. With `match`, the next match also starts from the first seat with the first food of each dish. */
		values: function (body) {
			const top = Array.isArray(body.cards) ? [...new Set(body.cards.filter((id): id is number => typeof id === "number" && CARDS.some(card => card.id === id)))] : [];
			return [...(body.match === true ? [0, 0, 0, 0, 0] : []), ...randomsFor(top)];
		}
	}
};
