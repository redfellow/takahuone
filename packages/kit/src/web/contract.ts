import type { ComponentType } from "react";
import type { MemberView, RoomAction, RoomView } from "../protocol";
import type { SoundSettingsProps } from "./ui";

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
}

/** A game's part of an open room. Everything else there, such as seats, readiness and the invite link, is the kit's. */
export interface GameRoom<Match = unknown, Lobby = unknown, Action = unknown, Choice = unknown> {
	readonly texts: { readonly heading: string; readonly lede: string; readonly countdown: string };
	readonly footerCredit?: string;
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
	/** Games with a dedicated top-bar sound control can replace the kit's toggle and settings. */
	readonly SoundControl?: ComponentType<SoundSettingsProps>;
	readonly sound: {
		readonly defaultVolume?: number;
		readonly countdownOnShow?: boolean;
		setEnabled(enabled: boolean): void;
		setVolume(volume: number): void;
		countdown(reduced: boolean): void;
		start?(): void;
	};
}

/** The small part of a game that the app always loads. The room itself loads when one opens. */
export interface GameWeb<Match = unknown, Lobby = unknown> {
	readonly id: string;
	/** The class on the element around everything the game draws. Its stylesheet is nested under this class. */
	readonly rootClass: string;
	readonly documentTitle: string;
	readonly Logo: ComponentType<{ room?: RoomView<Match, Lobby>; appearance?: unknown }>;
	/** An invite view for a game with its own artwork or theme. The app supplies identity and the public appearance. */
	readonly JoinPage?: ComponentType<JoinPageProps>;
	/** The rules; inside a room also what was chosen there. */
	readonly RulesHelp: ComponentType<{ room?: RoomView<Match, Lobby> }>;
	readonly front: { readonly eyebrow: string; readonly heading: string; readonly lede: string; readonly credit: string; readonly className: string };
	readonly loadRoom: () => Promise<GameRoom>;
}

/** Checks a game's parts against its own types, then hides those types: the kit passes each game only that game's data. */
export function gameRoom<Match, Lobby, Action, Choice>(room: GameRoom<Match, Lobby, Action, Choice>): GameRoom { return room as unknown as GameRoom; }
export function gameWeb<Match, Lobby>(game: GameWeb<Match, Lobby>): GameWeb { return game as unknown as GameWeb; }
