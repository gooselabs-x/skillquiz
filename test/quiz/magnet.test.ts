import { describe, expect, it } from 'vitest'
import { ease, magnet, SNAP_MS } from '@/lib/quiz/magnet'

describe('Классический магнит', () => {
	it('повторяет выбранное движение и плавно доводит за 115 мс', () => {
		expect(magnet(1.25)).toBeCloseTo(1.11631, 5)
		expect(magnet(1.75)).toBeCloseTo(1.88369, 5)
		expect(SNAP_MS).toBe(115)
		expect([0, 0.5, 1, 1.1].map(ease)).toEqual([0, 0.875, 1, 1])
	})

	it('движется вперёд без скачков на границах и сохраняет ближайший ответ', () => {
		let previous = 0
		for (let i = 0; i <= 600; i++) {
			const raw = i / 100
			const shown = magnet(raw)
			expect(shown).toBeGreaterThanOrEqual(previous)
			expect(shown - previous).toBeLessThan(0.02)
			expect(Math.round(shown)).toBe(Math.round(raw))
			previous = shown
		}
	})
})
