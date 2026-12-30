import { MIN_SAMPLE, type StatsResponse } from './stats-types'

export function elapsedSeconds(start: number, end: number) {
	return Math.max(0, Math.floor((end - start) / 1000))
}

export function formatTime(seconds: number) {
	const pad = (n: number) => String(n).padStart(2, '0')
	const hours = Math.floor(seconds / 3600)
	return (hours ? hours + ':' : '') + pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60)
}

export function timeStats(seconds: Array<number | null>) {
	const valid = seconds.filter((s): s is number => s !== null && Number.isInteger(s) && s > 0 && s < 6 * 3600)
	const count = valid.length
	const meanSec = count >= MIN_SAMPLE ? Math.round(valid.reduce((a, b) => a + b, 0) / count) : null
	return { count, meanSec }
}

export const studies = [
	{ label: 'ICAR (2025)', url: 'https://www.mdpi.com/2079-3200/13/12/154', text: '30 матриц, среднее время 9 мин 57 с.' },
	{ label: 'Матрицы Равена (2023)', url: 'https://www.mdpi.com/2079-3200/11/6/120', text: '18 заданий, медиана 11 мин 17 с.' }
]
export const studyNote = 'Оба замера относятся к матрицам. В SkillQuiz есть ещё ряды, словесные задачи и вращение фигур, поэтому время нельзя сравнивать напрямую.'
export const timerNote = 'Секундомер учитывает перерывы. Скорость не влияет на балл.'

export function timingSummary(durationSec?: number, stats?: StatsResponse | null) {
	const time = stats?.time
	const own = durationSec !== undefined && Number.isSafeInteger(durationSec) && durationSec >= 0
		? formatTime(durationSec) : null
	const mean = time?.meanSec != null ? formatTime(time.meanSec) : null
	const note = !time || stats?.offline
		? 'Среднее время SkillQuiz сейчас недоступно.'
		: mean ? `Число замеров в SkillQuiz составляет ${time.count}.`
			: `Среднее время SkillQuiz появится после ${MIN_SAMPLE} замеров. Пока собрано ${time.count} из ${MIN_SAMPLE}.`
	return { own, mean, note }
}
