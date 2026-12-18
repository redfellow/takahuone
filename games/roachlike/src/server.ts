import { GameError, requireCondition } from "@takahuone/kit";
import type { ChoiceContext, GameServer, MatchOutcome, MatchResult } from "@takahuone/kit/server";
import { gameActionSchema, lobbyChoiceSchema, PLAYER_COLOURS, PORTRAITS, ROACHLIKE_SEATS, type LobbyChoice, type LobbyView, type PlayerCoaster } from "./protocol";
import {
	applyAction, chooseComputerAction, chooseComputerPrediction, createMatch, DEFAULT_THEME, endMatch,
	GameError as RulesError, getSeat, lastClaim, projectMatch, recap, removeSeat, replacePerson,
	type GameAction, type Match, type Recap, type ThemeRef
} from "./rules/index";

interface Lobby { theme: ThemeRef; history: Recap[]; coasters: Record<string, PlayerCoaster> }

const computerNames = ["🤖 Ruttunen", "🤖 Virtanen", "🤖 Servola", "🤖 Laakeri", "🤖 Raksutin", "🤖 Vieterä", "🤖 Koneisto", "🤖 Roottori"] as const;

function rules<Result>(run: () => Result): Result {
	try { return run(); }
	catch (error) {
		if (error instanceof RulesError) { throw new GameError(error.message); }
		throw error;
	}
}
function requiredSeat(match: Match): Match["seats"][number] {
	const id = match.challenge ? lastClaim(match.challenge).receiverId : match.activeSeatId;
	return match.seats.find(seat => seat.id === id)!;
}
/** The portraits in the order they are given out: those that are not also cards of Herrasmiespokeri come first. */
const GIVEN = PORTRAITS.map((_, index) => (index + 8) % PORTRAITS.length);
/** The least-used value of `values` that no seated player holds. */
function pickFree(values: readonly number[], seated: readonly number[], all: readonly number[]): number {
	const free = values.filter(value => !seated.includes(value));
	const uses = free.map(value => all.filter(taken => taken === value).length);
	return free[uses.indexOf(Math.min(...uses))]!;
}
function coastersOf(lobby: Lobby, people: readonly string[]): PlayerCoaster[] { return people.map(id => lobby.coasters[id]).filter(coaster => coaster !== undefined); }
function assignCoaster(lobby: Lobby, members: readonly string[], seated: readonly string[]): PlayerCoaster {
	const near = coastersOf(lobby, seated);
	const all = coastersOf(lobby, members);
	return {
		portrait: pickFree(GIVEN, near.map(coaster => coaster.portrait), all.map(coaster => coaster.portrait)),
		colour: pickFree(PLAYER_COLOURS.map((_, index) => index), near.map(coaster => coaster.colour), all.map(coaster => coaster.colour))
	};
}
function portraitChoices(lobby: Lobby, { personId, seated, playing }: ChoiceContext): number[] {
	if (playing || !seated.includes(personId)) { return []; }
	const taken = coastersOf(lobby, seated.filter(id => id !== personId)).map(coaster => coaster.portrait);
	return PORTRAITS.map((_, index) => index).filter(index => !taken.includes(index));
}
/** Rooms saved before players had coasters hold a drawn icon for each member instead. */
function restoreLobby(stored: Lobby & { icons?: Record<string, unknown> }): Lobby {
	const { icons, ...lobby } = stored;
	if (!icons) { return lobby; }
	const restored: Lobby = { ...lobby, coasters: {} };
	for (const personId of Object.keys(icons)) {
		const others = Object.keys(restored.coasters);
		restored.coasters[personId] = assignCoaster(restored, others, others.slice(-(ROACHLIKE_SEATS.max - 1)));
	}
	return restored;
}

export const roachlike: GameServer<Match, Lobby, GameAction, LobbyChoice> = {
	id: "roachlike",
	seats: ROACHLIKE_SEATS,
	actionSchema: gameActionSchema,
	choiceSchema: lobbyChoiceSchema,
	ownChoices: new Set<LobbyChoice["kind"]>(["set-coaster", "use-coaster"]),
	notices: { welcome: "Tervetuloa pöytään.", lobby: "Uusi peli, samat huonot ystävät. Ilmoittaudu valmiiksi." },
	newLobby: () => ({ theme: { ...DEFAULT_THEME }, history: [], coasters: {} }),
	restoreLobby,
	welcome: function (lobby, personId, members, seated, profileLook) {
		const coaster = assignCoaster(lobby, members, seated);
		const preferred = PORTRAITS.findIndex(id => id === profileLook?.builtin);
		if (preferred >= 0 && !coastersOf(lobby, seated).some(other => other.portrait === preferred)) { coaster.portrait = preferred; }
		if (profileLook?.coasterId) { coaster.coasterId = profileLook.coasterId; }
		lobby.coasters[personId] = coaster;
	},
	seat: function (lobby, personId, members, seated) {
		const others = seated.filter(id => id !== personId);
		const coaster = lobby.coasters[personId];
		const clash = !coaster || coastersOf(lobby, others).some(other => other.portrait === coaster.portrait || other.colour === coaster.colour);
		if (clash) {
			const next = assignCoaster(lobby, members.filter(id => id !== personId), others);
			if (coaster?.coasterId) { next.coasterId = coaster.coasterId; }
			lobby.coasters[personId] = next;
		}
	},
	leave: function (lobby, personId) { delete lobby.coasters[personId]; },
	choose: function (lobby, choice, context, match) {
		if (choice.kind === "set-coaster") {
			requireCondition(!context.playing && context.seated.includes(context.personId), "Valitse lasinalunen istumalla pöytään aulassa.");
			requireCondition(portraitChoices(lobby, context).includes(choice.portrait), "Toinen pelaaja valitsi jo tämän lasinalusen.");
			const coaster = lobby.coasters[context.personId]!;
			coaster.portrait = choice.portrait;
			delete coaster.coasterId;
			return {};
		}
		if (choice.kind === "use-coaster") {
			requireCondition(!context.playing && context.seated.includes(context.personId), "Valitse lasinalunen istumalla pöytään aulassa.");
			requireCondition(context.coasterId !== undefined, "Lisää ensin oma lasinalunen profiiliisi.");
			lobby.coasters[context.personId]!.coasterId = context.coasterId;
			return {};
		}
		requireCondition(context.host && context.countdownAt === null, "Vain isäntä voi vaihtaa teemaa lähtölaskennan ulkopuolella.");
		const theme = { id: choice.themeId, version: 1 };
		lobby.theme = theme;
		const entry = match && lobby.history.find(item => item.id === match.id);
		if (entry) { entry.theme = theme; }
		return {
			...(match && { match: { ...match, theme } }),
			notice: theme.id === "herrasmiespokeri" ? "Herrasmiespokeri on katettu." : "Örkkipokka on katettu."
		};
	},
	readyKey: () => "roachlike", // Changing the look does not change the rules everyone agreed to.
	viewLobby: (lobby, viewer): LobbyView => ({ ...lobby, portraitChoices: portraitChoices(lobby, viewer), ownCoaster: viewer.coasterId ?? null }),
	publicAppearance: lobby => ({ theme: lobby.theme }),
	start: (id, people, lobby, random, now) => ({ match: rules(() => createMatch(id, people, random, now, lobby.theme)), notice: "Kortit jaettu. Älä luota kehenkään." }),
	apply: (match, seatId, action, _random, now) => ({ match: rules(() => applyAction(match, seatId, action, now)) }),
	viewMatch: projectMatch,
	seatsOf: match => match.seats,
	activeSeat: requiredSeat,
	isEnded: match => match.phase === "ended",
	matchResult: function (match): MatchResult | null {
		if (match.endedAt === null) { return null; }
		const participants = match.people.map(function (person) {
			const seat = match.seats.find(seat => !seat.removed && seat.personId === person.id);
			let outcome: MatchOutcome = "unfinished";
			if (!seat) { outcome = "left"; }
			else if (match.loserSeatId !== null) { outcome = seat.id === match.loserSeatId ? "loss" : "win"; }
			return { personId: person.id, name: seat?.name ?? person.name, outcome };
		});
		return { matchId: match.id, endedAt: match.endedAt, participants };
	},
	lastActionAt: match => match.startedAt, // Roachlike uses the replacement prompt clock, not the skip-turn clock.
	removeSeat: function (match, seatId, random, now) {
		if (match.seats.filter(seat => !seat.removed).length <= 3) { return { kind: "waiting" }; }
		return rules(function () {
			const name = getSeat(match, seatId).name;
			const next = removeSeat(match, seatId, random, now);
			return { kind: next.phase === "ended" ? "ended" : "removed", match: next, notice: `${name} poistettiin. Käden kortit jaettiin uudelleen.` };
		});
	},
	end: (match, now) => ({ match: endMatch(match, now) }),
	replacement: {
		promptKey: match => `${match.phase}:${match.challenge?.id ?? ""}:${match.challenge?.claims.length ?? 0}:${requiredSeat(match).id}`,
		isResponse: action => action.type !== "predict",
		replace: (match, seatId, person) => ({ match: rules(() => replacePerson(match, seatId, person)) })
	},
	computers: {
		names: computerNames,
		fallbackName: index => `🤖 Kusetusbotti ${index}`,
		action: (match, personId) => rules(() => chooseComputerAction(match, personId)),
		prediction: chooseComputerPrediction
	},
	history: {
		record: function (lobby, match) { lobby.history.push(recap(match)); },
		hasEntries: lobby => lobby.history.length > 0
	}
};
