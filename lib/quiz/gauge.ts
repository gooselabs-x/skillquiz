import type { GaugeData } from './blocks'

type RGB = [number, number, number]

export const resultFills: Record<'mint' | 'yellow' | 'red', RGB> = {
	mint: [221, 248, 237],
	yellow: [255, 245, 211],
	red: [255, 209, 209]
}

export function gaugeColors(segments: GaugeData['segments']): RGB[] {
	// У шкал без оценки (например, интроверсия) нет «хорошего» и «плохого» края.
	if (segments.every(s => s.tone === 'neutral')) {
		return segments.map(({ active }) =>
			active ? [78, 93, 128] : [196, 204, 218]
		)
	}
	const palette: Record<GaugeData['segments'][number]['tone'], RGB> = {
		good: resultFills.mint,
		neutral: resultFills.yellow,
		warn: resultFills.red,
		alert: resultFills.red
	}
	return segments.map(s => palette[s.tone])
}
