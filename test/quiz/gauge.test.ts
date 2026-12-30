import { expect, it } from 'vitest'
import type { GaugeData } from '@/lib/quiz/blocks'
import { gaugeColors, resultFills } from '@/lib/quiz/gauge'

function levels(...tones: GaugeData['segments'][number]['tone'][]) {
	return tones.map((tone, index) => ({
		tone,
		label: String(index),
		active: index === 1,
		from: (index * 100) / tones.length,
		to: ((index + 1) * 100) / tones.length
	}))
}

it('два верхних уровня шкалы используют одну сплошную красную заливку', () => {
	expect(gaugeColors(levels('good', 'neutral', 'warn', 'alert'))).toEqual([
		resultFills.mint,
		resultFills.yellow,
		resultFills.red,
		resultFills.red
	])
})

it('нейтральная шкала выделяет выбранную позицию без оценочных цветов', () => {
	const [left, active, right] = gaugeColors(
		levels('neutral', 'neutral', 'neutral')
	)
	expect(left).toEqual(right)
	expect(active).not.toEqual(left)
	expect(Object.values(resultFills)).not.toContainEqual(active)
})
