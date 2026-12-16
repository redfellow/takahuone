import { useEffect, useState, type ReactElement } from "react";
import type { Recap, Resolution, Score } from "../rules/index";
import { FI } from "./strings.fi";
import { themeFor, type ThemeDefinition } from "./themes";

export function RoundDetails({ resolution, names, theme }: { resolution: Resolution; names: Record<string, string>; theme: ThemeDefinition }): ReactElement {
	return <div className="round-details"><p>Kortti oli <strong>{theme.labels[resolution.card.creature]}</strong>. {resolution.cancelled ? FI.round.cancelled : FI.table.takesCard(names[resolution.penaltyPersonId] ?? FI.history.defaultPlayer)}</p>{resolution.claims.map((claim, index) => <div key={index}><strong>{names[claim.senderPersonId]}: {theme.labels[claim.creature]}</strong><span> {claim.creature === resolution.card.creature ? FI.round.trueClaim : FI.round.falseClaim}</span>{!resolution.cancelled && <div className="round-details__predictions">{claim.predictions.map(p => <span key={p.personId}>{p.believes === (claim.creature === resolution.card.creature) ? "✓" : "✕"} {names[p.personId]}: {p.believes ? FI.table.believe : FI.table.disbelieve}</span>)}{!claim.predictions.length && <small>{FI.round.noPredictions}</small>}</div>}</div>)}</div>;
}
type AchievementText = { title: string; copy: string; reason: string | ((count: number) => string) };
function achievementReason(key: string, item: Recap, personIds: readonly string[]): string {
	const selected = item.scores.filter(score => personIds.includes(score.personId));
	const award = FI.history.awards[key as keyof typeof FI.history.awards] as AchievementText | undefined;
	if (key === "bluffs") { return typeof award?.reason === "function" ? award.reason(Math.max(0, ...selected.map(score => score.bluffs))) : award?.reason ?? ""; }
	if (key === "catches") { return typeof award?.reason === "function" ? award.reason(Math.max(0, ...selected.map(score => score.catches))) : award?.reason ?? ""; }
	if (key === "correct") { return typeof award?.reason === "function" ? award.reason(Math.max(0, ...selected.map(score => score.correct))) : award?.reason ?? ""; }
	if (key === "chain") { return typeof award?.reason === "function" ? award.reason(Math.max(...item.resolutions.map(resolution => resolution.claims.length))) : award?.reason ?? ""; }
	return typeof award?.reason === "function" ? award.reason(Math.max(...item.resolutions.map(resolution => resolution.claims.length))) : award?.reason ?? "Saavutus myönnettiin tämän ottelun tapahtumien perusteella.";
}
function recapPlayerStats(item: Recap, score: Score): { answersCorrect: number; answersSubmitted: number; bluffCallsCorrect: number; bluffCallsWrong: number; bluffsPassed: number; bluffsCaught: number } {
	const answers = item.resolutions.filter(resolution => !resolution.cancelled && resolution.receiverPersonId === score.personId);
	const sent = item.resolutions.filter(resolution => !resolution.cancelled && resolution.claims.at(-1)?.senderPersonId === score.personId);
	return {
		answersCorrect: score.answersCorrect ?? answers.filter(function (resolution) { const final = resolution.claims.at(-1)!; return resolution.receiverBelieves === (final.creature === resolution.card.creature); }).length,
		answersSubmitted: score.answersSubmitted ?? answers.length,
		bluffCallsCorrect: score.bluffCallsCorrect ?? answers.filter(function (resolution) { const final = resolution.claims.at(-1)!; return !resolution.receiverBelieves && final.creature !== resolution.card.creature; }).length,
		bluffCallsWrong: score.bluffCallsWrong ?? answers.filter(function (resolution) { const final = resolution.claims.at(-1)!; return !resolution.receiverBelieves && final.creature === resolution.card.creature; }).length,
		bluffsPassed: score.bluffs,
		bluffsCaught: score.bluffsCaught ?? sent.filter(function (resolution) { const final = resolution.claims.at(-1)!; return !resolution.receiverBelieves && final.creature !== resolution.card.creature; }).length
	};
}
export function History({ items }: { items: Recap[] }): ReactElement {
	const [selected, setSelected] = useState(items.at(-1)?.id ?? "");
	const [shownRounds, setShownRounds] = useState(10);
	const item = items.find(i => i.id === selected) ?? items.at(-1);
	const theme = themeFor(item?.theme);
	useEffect(function () { setShownRounds(10); }, [item?.id]);
	const rounds = item ? item.resolutions.map((resolution, index) => ({ resolution, number: index + 1 })).reverse() : [];
	return <section className={`history ${theme.className}`}><h2>{theme.historyTitle}</h2>{!item ? <p>{FI.history.empty}</p> : <>{items.length > 1 && <label className="history__select">{FI.history.select}<select value={item.id} onChange={e => setSelected(e.target.value)}>{[...items].reverse().map((r, i) => <option key={r.id} value={r.id}>{FI.history.game(items.length - i, new Date(r.startedAt).toLocaleString("fi-FI"), r.loserName ?? FI.history.cancelled)}</option>)}</select></label>}<p><strong>{item.loserName ? FI.history.loser(item.loserName) : FI.history.endedNoLoser}</strong> {FI.history.resolvedCards(item.resolutions.filter(r => !r.cancelled).length)}</p><div className="scores"><table><thead><tr><th>{FI.history.player}</th><th>{FI.history.guesses}</th><th>{FI.history.bluffCalls}</th><th>{FI.history.ownBluffs}</th></tr></thead><tbody>{[...item.scores].map(function (score) { const stats = recapPlayerStats(item, score); return <tr key={score.personId}><td>{score.name}</td><td><strong>{stats.answersCorrect}/{stats.answersSubmitted}</strong><small>{stats.answersSubmitted ? `${Math.round(stats.answersCorrect / stats.answersSubmitted * 100)} %` : "—"}</small></td><td><strong>{stats.bluffCallsCorrect} / {stats.bluffCallsWrong}</strong><small>{FI.history.rightWrong}</small></td><td><strong>{stats.bluffsPassed} / {stats.bluffsCaught}</strong><small>{FI.history.passedCaught}</small></td></tr>; })}</tbody></table></div><div className="awards">{item.awards.map(function (a) { const baseAward = FI.history.awards[a.key as keyof typeof FI.history.awards] as AchievementText; const award = { ...baseAward, ...theme.achievementCopy[a.key] }; return <article key={a.key}><span className="eyebrow">{a.personIds.map(id => item.scores.find(s => s.personId === id)?.name ?? FI.history.defaultPlayer).join(" & ")}</span><h3>{award.title}</h3><p>{award.copy}</p><footer>{achievementReason(a.key, item, a.personIds)}</footer></article>; })}</div><section className="history__rounds"><h3>{theme.roundHistoryTitle}</h3>{rounds.slice(0, shownRounds).map(function ({ resolution: round, number }) { return <details key={round.id}><summary>{number}. {theme.labels[round.card.creature]} · {round.cancelled ? FI.history.cancelled : FI.history.gotCard(item.scores.find(s => s.personId === round.penaltyPersonId)?.name ?? FI.history.defaultPlayer)}</summary><RoundDetails resolution={round} names={Object.fromEntries(item.scores.map(s => [s.personId, s.name]))} theme={theme} /></details>; })}{shownRounds < rounds.length && <button className="button button--quiet history__more" onClick={() => setShownRounds(count => Math.min(count + 10, rounds.length))}>{FI.history.showMore(rounds.length - shownRounds)}</button>}</section></>}</section>;
}
