import type { GaugeData } from './blocks'

type RGB = [number, number, number]

export const resultFills: Record<'mint' | 'yellow' | 'red', RGB> = {
	mint: [221, 248, 237],
	yellow: [255, 245, 211],
	red: [255, 209, 209]
}

export function gaugeStyles(segments: GaugeData['segments']) {
	// У шкал без оценки (например, интроверсия) нет «хорошего» и «плохого» края.
	const neutral = segments.every(s => s.tone === 'neutral')
	const hasWarning = segments.some(s => s.tone === 'warn')
	const palette: Record<GaugeData['segments'][number]['tone'], RGB> = {
		good: resultFills.mint,
		neutral: resultFills.yellow,
		warn: resultFills.red,
		alert: resultFills.red
	}
	return segments.map(({ tone, active }) => ({
		color: neutral
			? active
				? ([78, 93, 128] as RGB)
				: ([196, 204, 218] as RGB)
			: palette[tone],
		striped: hasWarning && tone === 'alert'
	}))
}
