// Home categories and result illustrations share an 8 × 8 sheet, at rest on frame 12.
export const restFrame = 12

export function createSpring() {
	let position = 0,
		velocity = 0
	return (active: boolean, seconds: number) => {
		const goal = active ? 0.31 : 0
		for (let dt = Math.min(seconds, 0.04); dt > 0; dt -= 1 / 120) {
			const step = Math.min(dt, 1 / 120)
			velocity += ((goal - position) * 220 - velocity * 13) * step
			position += velocity * step
		}
		const settled =
			Math.abs(goal - position) <= 0.0005 && Math.abs(velocity) <= 0.005
		if (settled) {
			position = goal
			velocity = 0
		}
		const frame = Math.max(
			0,
			Math.min(63, restFrame + Math.round(position * 125))
		)
		return { frame, settled, position }
	}
}
