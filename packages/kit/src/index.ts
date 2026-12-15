/** What every game's rules need from the kit: a person, a random source and errors the players can read. */
export interface Person { id: string; name: string }
export type Random = () => number;

/** A refusal whose Finnish message is shown to the player as it is. */
export class GameError extends Error {
	public override name = "GameError";
}
export function requireCondition(condition: unknown, message: string): asserts condition {
	if (!condition) { throw new GameError(message); }
}
