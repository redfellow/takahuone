/** Head position in each character painting: centre x and y as fractions of the painting's width and height, and the crop diameter as a fraction of its width. `npm run portraits` cuts each head into `public/coasters/heads/` from these. */
export const HEAD_CROPS: Readonly<Record<string, readonly [number, number, number]>> = {
	harvaaja: [0.52, 0.385, 0.36],
	kiltti: [0.56, 0.16, 0.3],
	tilasto: [0.5, 0.379, 1],
	murre: [0.63, 0.3, 0.5],
	lurkki: [0.52, 0.34, 0.45],
	viilaaja: [0.56, 0.25, 0.42],
	nippeli: [0.53, 0.35, 0.3],
	pamppu: [0.56, 0.19, 0.36],
	minttu: [0.46, 0.145, 0.4],
	buttmuncher: [0.56, 0.255, 0.56],
	kisse: [0.605, 0.279, 0.778],
	tuhtikki: [0.51, 0.218, 0.58],
	sandels: [0.49, 0.201, 0.49],
	hattu: [0.493, 0.216, 0.494],
	jansu: [0.49, 0.253, 0.7],
	pontti: [0.49, 0.27, 0.73],
	zoolie: [0.539, 0.286, 0.799],
	matrixx: [0.49, 0.265, 0.74]
} as const;
/** Each painting is 480 × 672 pixels. */
export const PAINTING_SIZE = { width: 480, height: 672 } as const;
/** Heads are square, sharp on a 3× screen at the largest coaster window. */
export const HEAD_SIZE = 256;
