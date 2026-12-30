import {
	Banknote,
	Brain,
	Briefcase,
	Clock,
	Dna,
	HeartHandshake,
	Waves,
	type LucideIcon
} from 'lucide-react'
import type { CategoryId } from './categories'

/**
 * Внешний вид раздела: иконка, цвет и фигура для шапки каталога.
 * На страницах разделов, тестов и результатов этот же цвет задаёт акцент кнопок.
 */
export const CATEGORY_UI: Record<
	CategoryId,
	{ icon: LucideIcon; color: string; figure: string }
> = {
	personality: { figure: 'trefoil', icon: Dna, color: '#C9B6FF' },
	emotions: { figure: 'wave', icon: Waves, color: '#9ADCFF' },
	relationships: {
		figure: 'links',
		icon: HeartHandshake,
		color: '#FFB0CF'
	},
	career: { figure: 'star', icon: Briefcase, color: '#FF9138' },
	thinking: { figure: 'knot', icon: Brain, color: '#9CE6C3' },
	productivity: {
		figure: 'infinity',
		icon: Clock,
		color: '#FF9E7D'
	},
	finance: { figure: 'curl', icon: Banknote, color: '#CBE56B' }
}

/** Жёлтый со знака: для страниц без раздела */
export const BRAND_YELLOW = '#FFBE00'
/** Светлый фон картинок каталога и блога */
export const PAPER = '#F3F0EA'
