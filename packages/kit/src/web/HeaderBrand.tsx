import type { MouseEvent, ReactElement, ReactNode } from "react";
import { FI } from "./strings.fi";
import { InternalLink } from "./ui";

export function TakahuoneBrand({ onClick }: { onClick?: (event: MouseEvent<HTMLAnchorElement>) => void }): ReactElement {
	return <InternalLink className="takahuone-brand" href="/" onClick={onClick}>
		<img src="/favicon.svg" width={28} height={28} alt="" />
		<span>{FI.brand.name}</span>
	</InternalLink>;
}

export function HeaderBrand({ children, onHome, onLobby, busy }: { children: ReactNode; onHome?: (event: MouseEvent<HTMLAnchorElement>) => void; onLobby?: () => void; busy?: boolean }): ReactElement {
	return <div className="header-brand">
		<TakahuoneBrand onClick={onHome} />
		<div className="header-brand__game">
			{onLobby ? <button type="button" className="header-brand__lobby" onClick={onLobby} disabled={busy} aria-label={FI.session.backToLobby} title={FI.session.backToLobby}>{children}</button> : children}
		</div>
	</div>;
}
