import { CATEGORY_UI } from './category-ui'
import type { CategoryId } from './categories'
import type { DisclaimerData, ResultBlock } from './blocks'

export const RESULT_ICONS = [
	'lightning',
	'growth',
	'target',
	'medal',
	'heart',
	'brain',
	'shield',
	'chat',
	'idea',
	'puzzle',
	'timer',
	'search',
	'sprout',
	'chart',
	'compass',
	'flag'
] as const

type Icon = (typeof RESULT_ICONS)[number]
type Pair = readonly [strengths: Icon, growth: Icon]

const byCategory: Record<CategoryId, Pair> = {
	personality: ['puzzle', 'compass'],
	emotions: ['shield', 'sprout'],
	relationships: ['heart', 'chat'],
	career: ['medal', 'target'],
	thinking: ['brain', 'idea'],
	productivity: ['lightning', 'timer'],
	finance: ['chart', 'growth']
}

const byQuiz = new Map<string, Pair>([
	['stress-level', ['lightning', 'growth']],
	['emotional-intelligence', ['heart', 'sprout']],
	['communication-style', ['chat', 'target']],
	['career-orientation', ['compass', 'flag']],
	['work-motivation', ['lightning', 'target']],
	['work-life-balance', ['shield', 'timer']],
	['iq', ['brain', 'puzzle']],
	['creativity', ['idea', 'sprout']],
	['cognitive-biases', ['search', 'brain']],
	['time-management', ['timer', 'flag']],
	['risk-profile', ['shield', 'chart']]
])

function files(icon: Icon | 'warning') {
	const path = '/images/result-icons/' + icon
	return {
		still: path + '.webp',
		webp: path + '-loop.webp',
		avif: path + '-loop.avif'
	}
}

export const comparisonIcon = files('chart')

export type ResultIconFiles = ReturnType<typeof files>
export function categoryArt(category: CategoryId): ResultIconFiles {
	const path = '/images/figures/' + CATEGORY_UI[category].figure
	return { still: path + '-still.webp', webp: path + '-180.webp', avif: path + '.avif' }
}

export const CARD_TITLES = {
	strengths: 'Сильные\nстороны',
	growth: 'Зоны\nроста'
} as const

export type ResultArt = { notice?: ResultIconFiles } & (
	| {
			strengths: ResultIconFiles
			growth: ResultIconFiles
			recommendations?: never
	  }
	| { recommendations?: ResultIconFiles; strengths?: never; growth?: never }
)

export function usesWarningIcon(data: DisclaimerData) {
	return data.kind === 'finance' || data.seekHelp
}

/** Страница, печать и PDF используют одну и ту же иллюстрацию для каждого блока. */
export function resultArt(
	slug: string,
	category: CategoryId,
	blocks: ResultBlock[]
): ResultArt {
	const notice = blocks.some(
		block => block.type === 'disclaimer' && usesWarningIcon(block.data)
	)
		? files('warning')
		: undefined
	const [strengths, growth] = byQuiz.get(slug) ?? byCategory[category]
	if (blocks.some(block => block.type === 'strengths')) {
		return { notice, strengths: files(strengths), growth: files(growth) }
	}
	if (!blocks.some(block => block.type === 'recommendations')) return { notice }
	return {
		notice,
		recommendations: files(category === 'finance' ? 'target' : growth)
	}
}
