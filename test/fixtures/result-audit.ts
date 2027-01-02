import stress from '@/content/quizzes/stress-level'
import temperament from '@/content/quizzes/temperament'
import personality from '@/content/quizzes/personality-type'
import iq from '@/content/quizzes/iq'
import finance from '@/content/quizzes/financial-cushion'
import type { AnyQuiz } from '@/lib/quiz/types'

type Case = {
	name: string
	quiz: AnyQuiz
	answers: number[]
	title: string
	value?: string
}

const choices = (code: string) => Array.from(code, Number)
const stressTitles = ['Низкий уровень стресса', 'Умеренный стресс', 'Высокий уровень стресса', 'Очень высокий уровень стресса']
const stressCases: Case[] = [
	[0, 0, '0%'], [20, 0, '26,7%'], [21, 1, '28%'], [35, 1, '46,7%'],
	[36, 2, '48%'], [54, 2, '72%'], [55, 3, '73%'], [75, 3, '100%']
].map(([points, band, value]) => ({
	name: `стресс ${points}/75`,
	quiz: stress,
	answers: stress.questions.map((_, i) => Math.min(3, Math.max(0, Number(points) - 3 * i))),
	title: stressTitles[Number(band)],
	value: String(value)
}))

const temperamentCases: Case[] = [
	['0'.repeat(20), 'Сангвиник'], ['1'.repeat(20), 'Холерик'],
	['2'.repeat(20), 'Меланхолик'], ['3'.repeat(20), 'Флегматик'],
	['00000000001111111111', 'Смешанный темперамент'],
	['00000111112222233333', 'Смешанный темперамент'],
	['00000000000111111111', 'Сангвиник']
].map(([code, title]) => ({
	name: `темперамент ${code}`, quiz: temperament, answers: choices(code), title
}))

function profileAnswers(total: number) {
	const seen: Record<string, number> = {}
	return personality.questions.map(q => {
		const id = Object.keys(q.options[0].points)[0] as keyof typeof q.options[0]['points']
		const i = seen[id] ?? 0
		seen[id] = i + 1
		const score = Math.min(4, Math.max(0, total - i * 4))
		return q.options.findIndex(o => o.points[id] === score)
	})
}
const profileCases: Case[] = [0, 12, 13, 18, 23, 24, 36].map(total => ({
	name: `профиль ${total}/36 на каждой шкале`, quiz: personality, answers: profileAnswers(total),
	title: 'Ваш профиль личности'
}))

const iqTitles = ['Есть куда расти', 'Уверенная база', 'Сильная логика', 'Очень сильный результат']
const iqCases: Case[] = [0, 8, 9, 16, 17, 23, 24, 30].map(correct => ({
	name: `IQ ${correct}/30`, quiz: iq,
	answers: iq.questions.map((q, i) => i < correct ? q.correct : (q.correct + 1) % q.options.length),
	title: iqTitles[correct < 9 ? 0 : correct < 17 ? 1 : correct < 24 ? 2 : 3],
	value: `${correct} из 30`
}))

const financeTitles = ['Подушки почти нет', 'Тонкая подушка', 'Нормальная подушка', 'Надёжная подушка']
const financeCases: Case[] = [
	['0000000000', 0, '0'], ['3136320013', 0, '< 1'], ['2046331310', 1, '1'],
	['5021013020', 1, '< 3'], ['3150002412', 2, '3'], ['4151314011', 2, '< 6'],
	['3036333013', 3, '6'], ['0000000300', 3, '24'], ['0006000000', 3, '24']
].map(([code, band, value]) => ({
	name: `подушка ${code} (${value} мес.)`, quiz: finance, answers: choices(String(code)),
	title: value === '24' ? 'Предел расчёта' : financeTitles[Number(band)],
	value: `${value} мес.`
}))

export const resultAuditCases = [...stressCases, ...temperamentCases, ...profileCases, ...iqCases, ...financeCases]
