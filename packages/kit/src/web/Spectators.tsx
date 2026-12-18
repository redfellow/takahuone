import { useId, type ReactElement, type ReactNode } from "react";
import type { MemberView, RoomView } from "../protocol";
import { FI } from "./strings.fi";

/** Everyone who follows the match right now without a seat in it. */
export function spectatorsOf(room: RoomView, seats: readonly { personId: string; removed: boolean }[]): MemberView[] {
	return room.members.filter(member => member.online && !seats.some(seat => seat.personId === member.id && !seat.removed));
}
/** Lists those who watch the match, each with their badge in the game's own style. Draws nothing when nobody does. */
export function Spectators({ members, me, badge }: { members: readonly MemberView[]; me: string; badge: (member: MemberView) => ReactNode }): ReactElement | null {
	const title = useId();
	if (members.length === 0) { return null; }
	return <section className="spectators" aria-labelledby={title}>
		<strong id={title} className="spectators__title">{FI.table.spectators(members.length)}</strong>
		<ul className="spectators__list">{members.map(member => <li key={member.id}>{badge(member)}<span>{member.name}{member.id === me ? FI.lobby.self : ""}</span></li>)}</ul>
	</section>;
}
