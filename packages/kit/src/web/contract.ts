import type { ComponentType } from "react";
import type { MemberView, RoomAction, RoomView, SeatLimits } from "../protocol";

/** What a game's lobby controls and top bar get from the room. */
export interface ControlProps<Match = unknown, Lobby = unknown, Action = unknown, Choice = unknown> {
	room: RoomView<Match, Lobby>;
	command: (action: RoomAction<Action, Choice>) => Promise<void>;
	/** True while a command is on its way or the connection is down: controls are disabled. */
	busy: boolean;
	/** True while the command on its way only changes a setting, so controls need not look disabled for that moment. */
	changingRoomSetting: boolean;
}
export interface JoinPageProps {
	name: string;
	setName: (name: string) => void;
	join: () => void;
	error: string;
	appearance: unknown;
}
export interface TableProps<Match = unknown, Lobby = unknown, Action = unknown, Choice = unknown> extends Omit<ControlProps<Match, Lobby, Action, Choice>, "changingRoomSetting"> {
	reduced: boolean;
	/** Local clock offset to server time, in milliseconds. */
	serverOffset: number;
	askConfirmation: (question: string, accept: () => void) => void;
	/** The viewer wants the game explained while it is played. Only a game with a `tutorial` needs it. */
	tutorial: boolean;
	stopTutorial: () => void;
}

/** A game's part of an open room. Everything else there, such as seats, readiness and the invite link, is the kit's. */
export interface GameRoom<Match = unknown, Lobby = unknown, Action = unknown, Choice = unknown> {
	readonly texts: { readonly heading: string; readonly lede: string; readonly countdown: string };
	readonly footerCredit?: string;
	/** The rules in a few lines, for the lobby. */
	readonly quickRules?: readonly string[];
	/** The game's table shows a tutorial when `tutorial` in its props is on. */
	readonly tutorial?: boolean;
	/** A member's picture beside their name in the lobby. */
	readonly Badge: ComponentType<{ room: RoomView<Match, Lobby>; member: MemberView; size: "normal" | "small" }>;
	/** Each player's own choices, under the list of players. */
	readonly PlayerChoices?: ComponentType<ControlProps<Match, Lobby, Action, Choice>>;
	/** Choices about the whole table, beside the list of players. */
	readonly TableChoices: ComponentType<ControlProps<Match, Lobby, Action, Choice>>;
	readonly LobbyActions?: ComponentType<ControlProps<Match, Lobby, Action, Choice>>;
	/** The game's own items in the top bar, after the connection status. */
	readonly TopbarItems: ComponentType<ControlProps<Match, Lobby, Action, Choice>>;
	/** Mounted while the room has a match, running or ended. */
	readonly Table: ComponentType<TableProps<Match, Lobby, Action, Choice>>;
	/** A hook that returns more class names for the page, or an empty string. */
	readonly useRoomClass: (room: RoomView<Match, Lobby>) => string;
	readonly sound: {
		/** A slider with a zero setting is the only audio control for these games. */
		readonly volumeOnly?: boolean;
		readonly defaultVolume?: number;
		readonly countdownOnShow?: boolean;
		setEnabled(enabled: boolean): void;
		setVolume(volume: number): void;
		previewVolume(volume: number): void;
		countdown(reduced: boolean): void;
		start?(): void;
	};
}

/** How a game is shown outside its own pages, so that friends tell the games apart at a glance. */
export interface GameCard {
	readonly name: string; readonly description: string; readonly seats: SeatLimits; readonly image: string;
	/** The name in two parts, as in the game's logo. The second one has the accent colour. */
	readonly title: readonly [string, string];
	readonly look: {
		/** The game's own colours: the background, the lines on it, and the text. Ordinary light text must be readable on the background. */
		readonly ground: string; readonly line: string; readonly ink: string; readonly accent: string;
		readonly font: string; readonly weight: number; readonly uppercase?: boolean;
		/** Evens out a font that looks smaller than the others. */
		readonly scale?: number;
		/** A picture of the name, for a logo whose letters are drawn rather than set in a font. It is shown in place of the text. */
		readonly wordmark?: string;
	};
}

/** The small part of a game that the app always loads. The room itself loads when one opens. */
export interface GameWeb<Match = unknown, Lobby = unknown> {
	readonly id: string;
	/** The class on the element around everything the game draws. Its stylesheet is nested under this class. */
	readonly rootClass: string;
	readonly documentTitle: string;
	readonly favicon: string;
	readonly Logo: ComponentType<{ room?: RoomView<Match, Lobby>; appearance?: unknown }>;
	/** The game's invite view. The app supplies identity and the public appearance. */
	readonly JoinPage: ComponentType<JoinPageProps>;
	/** The rules; inside a room also what was chosen there. */
	readonly RulesHelp: ComponentType<{ room?: RoomView<Match, Lobby> }>;
	readonly card: GameCard;
	readonly loadRoom: () => Promise<GameRoom>;
}

/** Checks a game's parts against its own types, then hides those types: the kit passes each game only that game's data. */
export function gameRoom<Match, Lobby, Action, Choice>(room: GameRoom<Match, Lobby, Action, Choice>): GameRoom { return room as unknown as GameRoom; }
export function gameWeb<Match, Lobby>(game: GameWeb<Match, Lobby>): GameWeb { return game as unknown as GameWeb; }
