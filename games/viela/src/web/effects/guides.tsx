import { useLayoutEffect, useState, type ReactElement, type RefObject } from "react";
import { zoomOf } from "@takahuone/kit/web";

interface Guide { pub: number; d: string }

/** The curve from an option button up to the pub it would advance, in coordinates relative to `host`. */
export function guidePath(from: { x: number; y: number }, to: { x: number; y: number }): string {
	const lift = Math.max(40, (from.y - to.y) * 0.45);
	return `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} C ${from.x.toFixed(1)} ${(from.y - lift).toFixed(1)}, ${to.x.toFixed(1)} ${(to.y + lift).toFixed(1)}, ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

function guidesFor(host: HTMLElement, option: number, pubs: readonly number[]): Guide[] {
	const button = host.querySelector(`[data-option="${option}"]`);
	if (!button) { return []; }
	const base = host.getBoundingClientRect();
	const zoom = zoomOf(host);
	function inHost(x: number, y: number): { x: number; y: number } { return { x: (x - base.left) / zoom, y: (y - base.top) / zoom }; }
	const start = button.getBoundingClientRect();
	const from = inHost(start.left + start.width / 2, start.top);
	return [...new Set(pubs)].flatMap(function (pub) {
		const target = host.querySelector(`.pub--${pub} .pint--preview`) ?? host.querySelector(`.pub--${pub} .pub__sign`);
		if (!target) { return []; }
		const end = target.getBoundingClientRect();
		return [{ pub, d: guidePath(from, inHost(end.left + end.width / 2, end.bottom)) }];
	});
}

/** Glowing lines from the pointed or focused option to the pubs it would advance. */
export function Guides({ host, option, pubs }: { host: RefObject<HTMLElement | null>; option: number | null; pubs: readonly number[] }): ReactElement {
	const [guides, setGuides] = useState<Guide[]>([]);
	const key = pubs.join(",");
	useLayoutEffect(function () {
		setGuides(option === null || !host.current ? [] : guidesFor(host.current, option, key ? key.split(",").map(Number) : []));
	}, [host, option, key]);
	return <svg className="guides" aria-hidden="true">
		{guides.map(guide => <path key={guide.pub} className="guides__line" data-pub={guide.pub} d={guide.d} />)}
	</svg>;
}
