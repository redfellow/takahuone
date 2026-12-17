import type { ImgHTMLAttributes, ReactElement } from "react";

export function coasterUrl(id: string): string { return `/api/coasters/${encodeURIComponent(id)}`; }

export function CoasterImage({ coasterId, fallback, ...props }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "onError"> & { coasterId?: string; fallback: string }): ReactElement {
	return <img {...props} src={coasterId ? coasterUrl(coasterId) : fallback} onError={function ({ currentTarget }) {
		if (currentTarget.getAttribute("src") !== fallback) { currentTarget.src = fallback; }
	}} />;
}
