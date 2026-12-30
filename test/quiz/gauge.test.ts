import { expect, it } from 'vitest'
import type { GaugeData } from '@/lib/quiz/blocks'
import { gaugeStyles, resultFills } from '@/lib/quiz/gauge'

function levels(...tones: GaugeData['segments'][number]['tone'][]) {
	return tones.map((tone, index) => ({
		tone,
		label: String(index),
		active: index === 1,
		from: (index * 100) / tones.length,
		to: ((index + 1) * 100) / tones.length
	}))
}

it('четыре уровня различимы при трёх цветах заливки', () => {
	const styles = gaugeStyles(levels('good', 'neutral', 'warn', 'alert'))
	expect(styles).toEqual([
		{ color: resultFills.mint, striped: false },
		{ color: resultFills.yellow, striped: false },
		{ color: resultFills.red, striped: false },
		{ color: resultFills.red, striped: true }
	])
	expect(
		gaugeStyles(levels('good', 'neutral', 'alert')).some(s => s.striped)
	).toBe(false)
})

it('нейтральная шкала выделяет выбранную позицию без оценочных цветов', () => {
	const [left, active, right] = gaugeStyles(
		levels('neutral', 'neutral', 'neutral')
	)
	expect(left).toEqual(right)
	expect(active.color).not.toEqual(left.color)
	expect(Object.values(resultFills)).not.toContainEqual(active.color)
})
