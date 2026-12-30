import type { GaugeData } from './blocks'

// У шкал без оценки (например, интроверсия) нет «хорошего» и «плохого» края.
type RGB = [number, number, number]
export function gaugeColors(segments: GaugeData['segments']): RGB[] {
	const neutral = segments.every(s => s.tone === 'neutral')
	const palette: Record<GaugeData['segments'][number]['tone'], RGB> = {
		good: [60, 184, 125],
		neutral: [255, 213, 65],
		warn: [244, 99, 99],
		alert: [182, 32, 63]
	}
	return segments.map(s => neutral ? (s.active ? [78, 93, 128] : [196, 204, 218]) : palette[s.tone])
}
