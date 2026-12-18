import { useEffect, useRef, useState, type ReactElement } from "react";
import type { AccountState, GameHistoryTally, PersonalHistoryPage, PersonalResult, PlayerProfile } from "@takahuone/kit/protocol";
import { InternalLink, TakahuoneBrand } from "@takahuone/kit/web";
import { GAMES, GAMES_BY_ID } from "./games";
import { accountRequest, collectGuestHistory, googleIdentity, guestHistory, importGuestHistory } from "./profile-api";
import { FI } from "./strings.fi";
import { ProfileDefaults } from "./ProfileDefaults";
import { Toasts } from "./Toasts";

const COPY = FI.profile;

function ResultList({ results }: { results: readonly PersonalResult[] }): ReactElement {
	return <ul className="profile__results">{results.map(function (result) {
		const date = new Date(result.endedAt);
		return <li key={result.matchId} className="profile__result">
			<div><strong>{GAMES_BY_ID.get(result.gameId)?.card.name ?? result.gameId}</strong>
				<time dateTime={date.toISOString()}>{date.toLocaleString("fi-FI", { dateStyle: "medium", timeStyle: "short" })}</time></div>
			<p>{result.opponents.map(person => person.computer ? COPY.computer(person.name) : person.name).join(", ")}</p>
			<span className="profile__outcome" data-outcome={result.outcome}>{COPY.outcomes[result.outcome]}</span>
		</li>;
	})}</ul>;
}

function HistoryTallies({ tallies }: { tallies: readonly GameHistoryTally[] }): ReactElement {
	const byGame = new Map(tallies.map(tally => [tally.gameId, tally]));
	return <table className="profile__tallies" aria-label={COPY.gameTallies}>
		<thead><tr>
			<th scope="col">{COPY.game}</th>
			<th scope="col" className="profile__tally--win">{COPY.wins}</th>
			<th scope="col" className="profile__tally--loss">{COPY.losses}</th>
		</tr></thead>
		<tbody>{GAMES.map(function ({ id, card }) {
			const tally = byGame.get(id);
			return <tr key={id}>
				<th scope="row">{card.name}</th>
				<td><span className="profile__tally-count profile__tally--win">{tally?.wins ?? 0}</span></td>
				<td><span className="profile__tally-count profile__tally--loss">{tally?.losses ?? 0}</span></td>
			</tr>;
		})}</tbody>
	</table>;
}

function GoogleButton({ clientId, signedIn, report }: { clientId: string; signedIn: (profile: PlayerProfile) => void; report: (error: string) => void }): ReactElement {
	const container = useRef<HTMLDivElement>(null);
	useEffect(function () {
		let active = true;
		async function render(): Promise<void> {
			try {
				const identity = await googleIdentity();
				if (!active) { return; }
				const { nonce } = await accountRequest<{ nonce: string }>("/challenge", "POST");
				if (!active || !container.current) { return; }
				identity.initialize({ client_id: clientId, nonce, use_fedcm_for_button: true, callback: function ({ credential }) {
					if (!active) { return; }
					async function verify(): Promise<void> {
						try {
							const result = await accountRequest<{ profile: PlayerProfile }>("/google", "POST", { credential });
							if (active) { signedIn(result.profile); }
						}
						catch { if (active) { report(COPY.googleFailed); } }
					}
					void verify();
				} });
				container.current.replaceChildren();
				identity.renderButton(container.current, { theme: "outline", size: "large", locale: "fi" });
			}
			catch { if (active) { report(COPY.googleFailed); } }
		}
		void render();
		return function () { active = false; };
	}, [clientId, signedIn, report]);
	return <div ref={container} className="profile__google" />;
}

export function Profile({ account, onProfile }: { account: AccountState; onProfile: (value: PlayerProfile | null) => void }): ReactElement {
	// The lobby the player came from.
	const [table] = useState(() => new URLSearchParams(location.search).get("poyta") ?? "");
	const [local, setLocal] = useState(guestHistory);
	const [results, setResults] = useState<PersonalResult[]>([]);
	const [more, setMore] = useState(false);
	const [tallies, setTallies] = useState<GameHistoryTally[] | null>(null);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [busy, setBusy] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const { clientId, profile } = account;
	const signedIn = profile !== null;

	useEffect(function () {
		let active = true;
		async function load(): Promise<void> {
			try {
				const collected = await collectGuestHistory();
				if (active) { setLocal(collected); }
			}
			catch { if (active) { setError(FI.error.connection); } }
		}
		void load();
		return function () { active = false; };
	}, [signedIn]);
	useEffect(function () {
		let active = true;
		if (signedIn) {
			async function load(): Promise<void> {
				try {
					const page = await accountRequest<PersonalHistoryPage>("/history");
					if (active) { setResults(page.results); setTallies(page.tallies); setMore(page.results.length === 50); }
				}
				catch { if (active) { setError(FI.error.connection); } }
			}
			void load();
		}
		else { setResults([]); setTallies(null); setMore(false); }
		return function () { active = false; };
	}, [signedIn]);

	async function loadMore(): Promise<void> {
		const last = results.at(-1);
		if (!last) { return; }
		const params = new URLSearchParams({ endedAt: String(last.endedAt), matchId: last.matchId });
		const page = await accountRequest<PersonalHistoryPage>(`/history?${params}`);
		setResults(previous => [...previous, ...page.results]);
		setTallies(page.tallies);
		setMore(page.results.length === 50);
	}

	async function importResults(): Promise<void> {
		try {
			const { confirmed, remaining } = await importGuestHistory(local);
			setLocal(remaining);
			const page = await accountRequest<PersonalHistoryPage>("/history");
			setResults(page.results);
			setTallies(page.tallies);
			setMore(page.results.length === 50);
			setNotice(COPY.imported(confirmed));
			if (remaining.length) { setError(COPY.importFailed); }
		}
		finally { setLocal(guestHistory()); }
	}

	async function manageAccount(remove: boolean): Promise<void> {
		await accountRequest(remove ? "" : "/sign-out", remove ? "DELETE" : "POST");
		setNotice(remove ? COPY.deleted : COPY.signedOut);
		setDeleting(false);
		onProfile(null);
	}

	async function perform(action: () => Promise<void>): Promise<void> {
		setBusy(true); setError(""); setNotice("");
		try { await action(); }
		catch (error) { setError(error instanceof Error ? error.message : FI.error.connection); }
		finally { setBusy(false); }
	}

	const shown = signedIn ? results : [...local].sort((a, b) => b.result.endedAt - a.result.endedAt).map(entry => entry.result);
	return <div className="front profile">
		<header className="front__header"><TakahuoneBrand /><nav className="front__nav"><InternalLink href="/">{COPY.home}</InternalLink>{table && <InternalLink className="front__button" href={`/r/${encodeURIComponent(table)}`}>{COPY.backToTable}</InternalLink>}</nav></header>
		<main className="front__main profile__main">
			<h1>{COPY.title}</h1>
			{table && <p className="profile__table">{COPY.seatKept}</p>}
			{!signedIn && <section className="front__panel profile__panel" aria-labelledby="profile-account">
				<h2 id="profile-account">{COPY.account}</h2><p>{COPY.signInHelp}</p>
				{clientId ? <GoogleButton clientId={clientId} signedIn={onProfile} report={setError} /> : <p>{COPY.unavailable}</p>}
			</section>}
			{profile && <ProfileDefaults profile={profile} busy={busy} update={onProfile} report={setNotice} fail={setError} perform={perform} />}
			{signedIn && local.length > 0 && <section className="front__panel profile__panel" aria-labelledby="profile-import">
				<h2 id="profile-import">{COPY.importHeading}</h2><p>{COPY.importHelp(local.length)}</p>
				<details><summary>{COPY.preview}</summary><ResultList results={local.map(entry => entry.result)} /></details>
				<button className="front__button" disabled={busy} onClick={() => void perform(importResults)}>{COPY.importButton}</button>
			</section>}
			<section className="front__panel profile__panel" aria-labelledby="profile-history">
				<h2 id="profile-history">{signedIn ? COPY.history : COPY.guestHistory}</h2>
				{signedIn && tallies && <HistoryTallies tallies={tallies} />}
				{shown.length ? <ResultList results={shown} /> : <p>{COPY.empty}</p>}
				{signedIn && more && <button className="front__button" disabled={busy} onClick={() => void perform(loadMore)}>{COPY.more}</button>}
			</section>
			{signedIn && <section className="front__panel profile__panel" aria-labelledby="profile-session">
				<h2 id="profile-session">{COPY.account}</h2>
				<div className="profile__actions">
					<button className="front__button front__button--quiet" disabled={busy} onClick={() => void perform(() => manageAccount(false))}>{COPY.signOut}</button>
					<button className="profile__quiet" disabled={busy} onClick={() => setDeleting(!deleting)}>{deleting ? COPY.cancel : COPY.deleteAccount}</button>
				</div>
				{deleting && <div className="profile__delete">
					<p>{COPY.deleteHelp}</p><button className="profile__quiet" disabled={busy} onClick={() => void perform(() => manageAccount(true))}>{COPY.confirmDelete}</button>
				</div>}
			</section>}
		</main>
		<Toasts notice={notice} error={error} clearNotice={() => setNotice("")} clearError={() => setError("")} />
	</div>;
}
