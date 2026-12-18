import { useEffect, useRef, type ReactElement } from "react";
import { FI } from "./strings.fi";

const NOTICE_MS = 6000;

interface Props { notice: string; error: string; clearNotice: () => void; clearError: () => void }
/** Short messages over the page's lower edge. A notice goes away by itself; an error stays until it is closed or the next action. */
export function Toasts({ notice, error, clearNotice, clearError }: Props): ReactElement {
	const clear = useRef(clearNotice);
	clear.current = clearNotice;
	useEffect(function () {
		if (!notice) { return; }
		const timer = setTimeout(() => clear.current(), NOTICE_MS);
		return function () { clearTimeout(timer); };
	}, [notice]);
	return <div className="toasts">
		{error && <div className="toast toast--error">
			<p role="alert">{error}</p>
			<button className="toast__close" aria-label={FI.profile.closeError} onClick={clearError}>×</button>
		</div>}
		{notice && <div className="toast"><p role="status">{notice}</p></div>}
	</div>;
}
