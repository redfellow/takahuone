/** Head position in each character painting: centre x and y as fractions of the painting's width and height, and the crop diameter as a fraction of its width. `npm run portraits` cuts each head into `public/coasters/heads/` from these. */
export const HEAD_CROPS: Readonly<Record<string, readonly [number, number, number]>> = {
	harvaaja: [0.505, 0.369, 0.267],
	kiltti: [0.539, 0.16, 0.375],
	tilasto: [0.5, 0.339, 0.85],
	murre: [0.62, 0.3, 0.75],
	lurkki: [0.52, 0.34, 0.5625],
	viilaaja: [0.47, 0.25, 0.65],
	nippeli: [0.53, 0.337, 0.356],
	pamppu: [0.538, 0.222, 0.49],
	minttu: [0.46, 0.145, 0.4],
	buttmuncher: [0.56, 0.255, 0.56],
	kisse: [0.55, 0.322, 0.9],
	tuhtikki: [0.51, 0.26, 0.725],
	sandels: [0.49, 0.19, 0.5],
	hattu: [0.493, 0.216, 0.494],
	jansu: [0.49, 0.253, 0.7],
	pontti: [0.49, 0.27, 0.73],
	zoolie: [0.5, 0.358, 1],
	matrixx: [0.49, 0.265, 0.74],
	karva: [0.5, 0.405, 0.9],
	olot: [0.5, 0.446, 0.96],
	laura: [0.504, 0.35, 0.94]
} as const;
/** Each painting is 480 × 672 pixels. */
export const PAINTING_SIZE = { width: 480, height: 672 } as const;
/** Heads are square, sharp on a 3× screen at the largest coaster window. */
export const HEAD_SIZE = 256;
