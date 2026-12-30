const angles: Record<string, [number, number]> = {
	warning: [52, 16],
	target: [64, 46],
	idea: [-32, 89],
	timer: [94, -32],
	sprout: [-72, 65],
	growth: [-105, 28],
	heart: [-104, -36],
	chart: [-92, 47],
	flag: [-108, -30]
}

export function springPose(id: string, position: number) {
	const [yaw, pitch] = angles[id] ?? [107, 32]
	return { yaw: position * yaw, pitch: position * pitch }
}

// Periodic tilt and lift. Adjacent icons move in different phases.
export function loopPose(id: string, index: number, phase: number) {
	const t = phase * Math.PI * 2 + index * 1.28
	const [yaw, pitch] = angles[id] ?? [107, 32]
	return {
		yaw: yaw * 0.235 * Math.sin(t),
		pitch: pitch * 0.255 * Math.cos(t) + (id === 'sprout' ? 8 : 0),
		lift: (id === 'warning' ? 0.018 : 0.048) * Math.sin(t * 2 - 0.5)
	}
}
