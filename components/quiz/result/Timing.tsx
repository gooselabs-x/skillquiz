'use client'

import { studies, studyNote, timerNote, timingSummary } from '@/lib/quiz/timing'
import { useResultStats, useResultTime } from './Comparison'

export function Timing() {
	const stats = useResultStats()
	const { own, mean, note } = timingSummary(useResultTime(), stats)
	return (
		<div className='space-y-3 text-sm leading-relaxed text-muted-foreground'>
			{(own || mean) && (
				<dl className='flex flex-wrap gap-x-10 gap-y-2'>
					{own && <div>
						<dt>Ваше время</dt>
						<dd className='font-heading text-2xl font-bold text-foreground tabular-nums' data-testid='result-duration'>{own}</dd>
					</div>}
					{mean && <div>
						<dt>Среднее по SkillQuiz</dt>
						<dd className='font-heading text-2xl font-bold text-foreground tabular-nums' data-testid='result-mean'>{mean}</dd>
					</div>}
				</dl>
			)}
			<p>{own && timerNote + ' '}{stats === undefined ? 'Загружаем статистику…' : note}</p>
			<div className='space-y-1 border-t pt-3'>
				{studies.map(({ label, url, text }) => (
					<p key={url}>
						<a className='cursor-pointer font-semibold text-ink underline underline-offset-2' href={url} target='_blank' rel='noopener noreferrer'>{label}</a>
						{' — '}{text}
					</p>
				))}
				<p>{studyNote}</p>
			</div>
		</div>
	)
}
