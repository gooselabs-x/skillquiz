/** Координаты в шагах шкалы. Притяжение не сдвигает границы между ответами. */
export function magnet(x: number, strength = 0.84) {
	// sin(kπ) в JS может слегка сместить даже точную середину между ответами.
	if (Number.isInteger(2 * x)) return x
	return x - (strength * Math.sin(2 * Math.PI * x)) / (2 * Math.PI)
}

export const SNAP_MS = 115

export function ease(t: number) {
	return 1 - (1 - Math.min(1, Math.max(0, t))) ** 3
}
