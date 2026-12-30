import { getDb } from '../lib/db'
import { quizReport } from '../lib/analytics/report'
import { getQuiz } from '../lib/quiz/catalog'

async function main() {
	const args = process.argv.slice(2)
	const [period, slug] = args.filter(arg => arg !== '--json')
	const days = Number(period ?? 28)
	if (!Number.isInteger(days) || days < 1 || days > 3650 || (slug && !getQuiz(slug))) {
		throw new Error('Использование: pnpm analytics:quizzes [дни] [slug] [--json]')
	}
	if (!process.env.DATABASE_URL) throw new Error('Укажите DATABASE_URL для базы SkillQuiz')
	const db = await getDb()
	try {
		const report = await quizReport(db, days, slug)
		if (args.includes('--json')) return console.log(JSON.stringify(report))
		if (!report.quizzes.length) return console.log('За выбранный период попыток нет')
		console.table(report.quizzes.map(r => ({
			Тест: r.quiz, Открыли: r.opened, 'Не начали': r.never_started, Начали: r.started,
			Активны: r.in_progress, Прервали: r.abandoned, Заново: r.restarted, Вернулись: r.resumed,
			Закончили: r.finished, 'Старт, %': r.start_pct, 'Завершение, %': r.finish_pct,
			'Медиана, с': r.median_sec
		})))
		if (report.exits.length) {
			console.log('Незавершённые попытки без активности более суток')
			console.table(report.exits)
		}
		if (slug) {
			for (const section of [report.daily, report.devices, report.sources]) {
				console.table(section.map(r => ({
					Срез: r.day ?? r.device ?? r.source, Стартов: r.started, Завершений: r.finished,
					'Дошли, %': r.finish_pct, 'Шаг назад': r.went_back, 'Меняли ответ': r.changed_answer,
					'Участников на старте': r.people_started, 'На финише': r.people_finished
				})))
			}
		}
	} finally { await db.end() }
}
void main()
