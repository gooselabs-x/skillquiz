import { describe, expect, it } from 'vitest'
import { QUIZZES } from '@/content/quizzes'
import { resultHighlights } from '@/content/result-highlights'
import { highlightParts } from '@/lib/quiz/highlights'

describe('Маркер в расшифровках', () => {
	for (const q of QUIZZES) {
		const outcomes = q.kind === 'typology' ? q.types : 'bands' in q ? q.bands : null
		if (!outcomes) continue
		it(q.slug, () => {
			const seen = new Set<string>()
			for (const outcome of Object.values(outcomes)) {
				const marks = outcome.description.flatMap((p: string) => {
					const parts = highlightParts(q.slug, p)
					expect(parts.map(part => part.text).join('')).toBe(p)
					return parts.filter(part => part.marked)
				})
				expect(marks.length).toBeGreaterThan(0)
				for (const mark of marks) seen.add(mark.text)
			}
			expect(seen).toEqual(new Set(resultHighlights[q.slug]))
		})
	}
})
