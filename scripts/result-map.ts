import { writeFileSync } from 'node:fs'
import { QUIZZES } from '../content/quizzes'
import { buildResult } from '../lib/quiz/engine'
import { exampleAnswers } from '../lib/quiz/example'
import { resolveResultPlan, SLOT_TITLES } from '../lib/quiz/templates'

const rows = QUIZZES.map(quiz => {
	const plan = resolveResultPlan(quiz)
	const { blocks } = buildResult(quiz, exampleAnswers(quiz))
	const visuals = blocks.flatMap(block => {
		if (block.type === 'gauge') return ['Шкала']
		if (block.type !== 'scaleChart') return []
		const { chart, focusId, items, title } = block.data
		const view = focusId ? 'интерактивный радар' :
			{ bars: 'полосы', radar: 'радар', 'radar-bars': 'радар и полосы' }[chart]
		return [`${title} (${view}, ${items.length})`]
	})
	const reviews = blocks.filter(b => b.type === 'answerReview')
	const extras = (quiz.template?.add ?? []).map(item => item.title)
	return {
		quiz, plan,
		row: [
			`[${quiz.title}](../content/quizzes/${quiz.slug}.ts)`,
			quiz.kind, plan.pattern, visuals.join(' · ') || 'Нет',
			reviews.map(b => b.data.topic?.label ?? 'Все задания').join(', ') || 'Нет',
			extras.join(', ') || 'Нет'
		]
	}
})

const lines = [
	'# Карта результатов SkillQuiz', '',
	`Всего тестов: ${rows.length}. Для обновления карты по примерам ответов запустите \`pnpm results:map\`. [Правила настройки](quiz-architecture.md#переопределение-шаблона).`,
	'', '## Общие блоки и различия', '',
	'| Шаблон | Тестов | Порядок блоков без дополнительных списков |',
	'|---|---:|---|'
]
for (const pattern of new Set(rows.map(r => r.plan.pattern))) {
	const group = rows.filter(r => r.plan.pattern === pattern)
	const orders = new Set(group.map(r => r.plan.slots.map(slot => SLOT_TITLES[slot]).join(' → ')))
	lines.push(`| ${pattern} | ${group.length} | ${[...orders].join('<br>')} |`)
}
lines.push('', '## Состав по тестам', '',
	'Число в скобках показывает количество осей или строк. PDF сохраняет вид диаграмм и рисунки заданий. Сравнение с другими зависит от статистики и в список графиков не входит.',
	'', '| Тест | Подсчёт | Шаблон | Графики | Разбор заданий | Дополнительные списки |', '|---|---|---|---|---|---|')
for (const { row } of rows.sort((a, b) => a.plan.pattern.localeCompare(b.plan.pattern))) {
	lines.push('| ' + row.map(value => value.replaceAll('|', '\\|')).join(' | ') + ' |')
}
writeFileSync('docs/result-map.md', lines.join('\n') + '\n')
