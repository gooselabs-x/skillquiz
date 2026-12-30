import { createElement, type ReactElement } from 'react'
import { AlertTriangle, Info, Timer, Users } from 'lucide-react'
import { FigureView } from '@/components/quiz/FigureView'
import type { QuizResult } from './blocks'
import { CATEGORY_UI } from './category-ui'
import { resultArt } from './result-art'
import { QUIZ_ICONS } from './quiz-icons'

export const pdfFontFiles = {
	regular: 'Montserrat-Regular.ttf',
	semibold: 'Montserrat-SemiBold.ttf',
	heading: 'MontserratAlternates-SemiBold.ttf'
}

export type PdfArtwork = Record<string, string>
export type PdfSource = { element: ReactElement; size: number } | { src: string }

/** Используем те же иконки и геометрию, что и на экране. Ключи привязаны к исходному номеру задания. */
export function pdfSources(result: QuizResult) {
	const sources: Record<string, PdfSource> = {}
	const icon = (id: string, Icon: typeof Info, color = '#111111') => {
		sources[id] = { element: createElement(Icon, { size: 96, color }), size: 96 }
	}
	icon('hero', QUIZ_ICONS[result.quiz] ?? CATEGORY_UI[result.category].icon)
	const art = resultArt(result.quiz, result.category, result.blocks)
	for (const block of result.blocks) {
		if (block.type === 'timing') icon('timer', Timer)
		if (block.type === 'comparison') icon('people', Users)
		if (block.type === 'strengths' && art.strengths) {
			sources.strengths = { src: art.strengths.still }
			sources.growth = { src: art.growth.still }
		}
		if (block.type === 'recommendations' && art.recommendations) {
			sources.recommendations = { src: art.recommendations.still }
		}
		if (block.type === 'disclaimer') {
			if (block.data.seekHelp) icon('notice', AlertTriangle, '#d76317')
			else icon('notice', Info, '#55514a')
		}
		if (block.type !== 'answerReview') continue
		for (const item of block.data.items) {
			for (const key of ['figure', 'yourFigure', 'correctFigure'] as const) {
				const figure = item[key]
				if (!figure || (key === 'correctFigure' && item.correct)) continue
				sources[item.n + key] = figure.type === 'image' ? { src: figure.src } : {
					element: createElement(FigureView, { figure, label: item.question }),
					size: figure.type === 'matrix' ? 480 : 240
				}
			}
		}
	}
	return sources
}

export function svgForPdf(markup: string, size: number) {
	return markup.replace(/^<svg\b([^>]*)>/, (_, attrs: string) => {
		const rest = attrs.replace(/ (?:width|height|xmlns)="[^"]*"/g, '')
		return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"${rest}>`
	})
}
