import { useState, type ReactElement } from "react";
import type { GameOption, RoomAction, RoomView } from "../protocol";
import type { GameWeb } from "./contract";
import { FI } from "./strings.fi";
import { GameName } from "./GameName";
import { Modal } from "./ui";

interface GameSwitchProps {
	room: RoomView;
	games: readonly GameWeb[];
	command: (action: RoomAction) => Promise<void>;
	busy: boolean;
	askConfirmation: (question: string, accept: () => void) => void;
}
/** The host's way to move the whole room to another hosted game. It asks first only when the change would send someone away from the table. */
export function GameSwitch({ room, games, command, busy, askConfirmation }: GameSwitchProps): ReactElement | null {
	const [open, setOpen] = useState(false);
	const choices = games.filter(web => web.id !== room.gameId).flatMap(function (web) {
		const option = room.games.find(candidate => candidate.id === web.id);
		return option ? [{ web, option }] : [];
	});
	if (choices.length === 0) { return null; }
	function pick(web: GameWeb, option: GameOption): void {
		setOpen(false);
		const computers = option.computers ? 0 : room.members.filter(member => member.computer).length;
		const seated = room.members.filter(member => member.seated && (option.computers || !member.computer)).length;
		const standing = Math.max(0, seated - option.seats.max);
		function change(): void { void command({ kind: "set-game", gameId: web.id }); }
		if (computers > 0 || standing > 0) { askConfirmation(FI.switchGame.confirm(web.card.name, computers, standing), change); }
		else { change(); }
	}
	return <>
		<button type="button" className="button button--quiet button--compact game-switch__open" disabled={busy} onClick={() => setOpen(true)}>{FI.switchGame.open}</button>
		{open && <Modal close={() => setOpen(false)}>
			<div className="game-switch">
				<h2 className="game-switch__title">{FI.switchGame.title}</h2>
				<p className="game-switch__lede">{FI.switchGame.lede}</p>
				<ul className="game-switch__list">{choices.map(({ web, option }) => <li key={web.id}>
					<button type="button" className="game-switch__game" style={{ background: web.card.look.ground }} disabled={busy} onClick={() => pick(web, option)}>
						<img className="game-switch__image" style={{ background: "none" }} src={web.card.image} alt="" />
						<span className="game-switch__text">
							<strong className="game-switch__name"><GameName card={web.card} /></strong>
							<span className="game-switch__description">{web.card.description}</span>
							<small className="game-switch__seats">{FI.switchGame.seats(option.seats.min, option.seats.max)}{option.computers ? ` · ${FI.switchGame.computers}` : ""}</small>
						</span>
					</button>
				</li>)}</ul>
			</div>
		</Modal>}
	</>;
}
