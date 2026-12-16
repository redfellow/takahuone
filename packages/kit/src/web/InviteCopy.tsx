import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import { FI } from "./strings.fi";

export function InviteCopy({ roomId, compact = false, onError }: { roomId: string; compact?: boolean; onError: (message: string) => void }): ReactElement {
	const [copied, setCopied] = useState(false);
	const timeout = useRef<number | undefined>(undefined);
	const attempt = useRef(0);
	const statusId = useId();
	const start = `${location.origin}/r/`;
	const url = start + roomId;
	useEffect(function () {
		return function () {
			attempt.current += 1;
			window.clearTimeout(timeout.current);
		};
	}, [url]);

	async function copy(): Promise<void> {
		const current = ++attempt.current;
		window.clearTimeout(timeout.current);
		try {
			await navigator.clipboard.writeText(url);
			if (current !== attempt.current) { return; }
			setCopied(true);
			timeout.current = window.setTimeout(() => setCopied(false), 2000);
		}
		catch {
			if (current !== attempt.current) { return; }
			setCopied(false);
			onError(FI.error.copyLink(url));
		}
	}

	if (compact) {
		return <>
			<button type="button" className="button button--quiet button--compact invite-copy__compact" data-copied={copied} onClick={() => void copy()}>
				<span className="invite-copy__text" aria-hidden={copied}>{FI.session.copyInvite}</span>
				<span className="invite-copy__text" aria-hidden={!copied}>{FI.session.linkCopied}</span>
			</button>
			<span className="invite-copy__announcement" role="status">{copied && FI.session.linkCopied}</span>
		</>;
	}
	return <div className="invite-copy">
		<span className="invite-copy__label">{FI.lobby.invite}</span>
		<button type="button" className="invite-copy__button" data-copied={copied} onClick={() => void copy()} aria-label={url} aria-describedby={statusId} title={url}>
			<code><span className="invite-copy__start">{start}</span><span className="invite-copy__end">{roomId}</span></code>
		</button>
		<span id={statusId} className="invite-copy__status" role="status">{copied ? FI.lobby.inviteCopied : FI.lobby.inviteHint}</span>
	</div>;
}
