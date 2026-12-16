import { GameError, requireCondition } from "@takahuone/kit";
import type { GameServer } from "@takahuone/kit/server";
import { gameActionSchema, lobbyChoiceSchema, PLAYER_ICON_COLOURS, PLAYER_ICON_SHAPES, ROACHLIKE_SEATS, type LobbyChoice, type LobbyView } from "./protocol";
import {
	applyAction, chooseComputerAction, chooseComputerPrediction, createMatch, DEFAULT_THEME, endMatch,
	GameError as RulesError, getSeat, lastClaim, projectMatch, recap, removeSeat, replacePerson,
	type GameAction, type Match
} from "./rules/index";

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
function assignIcon(lobby: LobbyView, personId: string): void {
	const taken = Object.values(lobby.icons);
	const shapeUses = PLAYER_ICON_SHAPES.map(() => 0);
	for (const icon of taken) { shapeUses[icon.shape]!++; }
	const shape = shapeUses.indexOf(Math.min(...shapeUses));
	const colourUses = PLAYER_ICON_COLOURS.map(() => 0);
	const usedColours = new Set<number>();
	for (const icon of taken) {
		usedColours.add(icon.colour);
		if (icon.shape === shape) { colourUses[icon.colour]!++; }
	}
	const fewest = Math.min(...colourUses);
	const unused = colourUses.findIndex((uses, colour) => uses === fewest && !usedColours.has(colour));
	lobby.icons[personId] = { shape, colour: unused < 0 ? colourUses.indexOf(fewest) : unused };
}

export const roachlike: GameServer<Match, LobbyView, GameAction, LobbyChoice> = {
	id: "roachlike",
	seats: ROACHLIKE_SEATS,
	actionSchema: gameActionSchema,
	choiceSchema: lobbyChoiceSchema,
	ownChoices: new Set(),
	notices: { welcome: "Tervetuloa pöytään.", lobby: "Uusi peli, samat huonot ystävät. Ilmoittaudu valmiiksi." },
	newLobby: () => ({ theme: { ...DEFAULT_THEME }, history: [], icons: {} }),
	restoreLobby: stored => stored,
	welcome: assignIcon,
	seat: function (lobby, personId) {
		if (!lobby.icons[personId]) { assignIcon(lobby, personId); }
	},
	leave: function (lobby, personId) { delete lobby.icons[personId]; },
	choose: function (lobby, choice, context, match) {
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
	viewLobby: lobby => lobby,
	publicAppearance: lobby => ({ theme: lobby.theme }),
	start: (id, people, lobby, random, now) => ({ match: rules(() => createMatch(id, people, random, now, lobby.theme)), notice: "Kortit jaettu. Älä luota kehenkään." }),
	apply: (match, seatId, action, _random, now) => ({ match: rules(() => applyAction(match, seatId, action, now)) }),
	viewMatch: projectMatch,
	seatsOf: match => match.seats,
	activeSeat: requiredSeat,
	isEnded: match => match.phase === "ended",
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
