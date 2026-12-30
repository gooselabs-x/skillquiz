'use client'

import {
	createContext,
	useContext,
	useEffect,
	useState,
	type ReactNode
} from 'react'
import { useHistory } from '@/lib/account/history'
import { Users } from 'lucide-react'
import type { ComparisonData } from '@/lib/quiz/blocks'
import { comparisonSummary } from '@/lib/quiz/comparison'
import type { StatsResponse } from '@/lib/quiz/stats-types'

// undefined — запрос идёт, null — статистику получить не удалось.
const TimeContext = createContext<number | undefined>(undefined)
export const useResultTime = () => useContext(TimeContext)
const StatsContext = createContext<StatsResponse | null | undefined>(undefined)
export const useResultStats = () => useContext(StatsContext)

export function ResultStats({
	quiz,
	code,
	exampleDurationSec,
	enabled,
	children
}: {
	quiz: string
	code: string
	exampleDurationSec?: number
	enabled: boolean
	children: ReactNode
}) {
	const { entries } = useHistory()
	const duration = exampleDurationSec ?? entries.find(e => e.quiz === quiz && e.code === code)?.durationSec
	const [stats, setStats] = useState<StatsResponse | null>()
	useEffect(() => {
		if (!enabled) return
		const controller = new AbortController()
		const timeout = setTimeout(() => controller.abort(), 8000)
		let active = true
		fetch(`/api/stats?${new URLSearchParams({ quiz, code })}`, {
			signal: controller.signal
		})
			.then(r => (r.ok ? r.json() : null))
			.then(data => {
				if (active) setStats(data)
			})
			.catch(() => {
				if (active) setStats(null)
			})
			.finally(() => clearTimeout(timeout))
		return () => {
			active = false
			clearTimeout(timeout)
			controller.abort()
		}
	}, [quiz, code, enabled])
	return (
		<TimeContext.Provider value={duration}>
			<StatsContext.Provider value={stats}>{children}</StatsContext.Provider>
		</TimeContext.Provider>
	)
}

export function Comparison({ data }: { data: ComparisonData }) {
	const stats = useResultStats()
	const { rows, share, note } = comparisonSummary(data, stats)
	return (
		<section
			className='rounded-3xl border bg-card p-5 sm:p-7'
			data-testid='result-comparison'
		>
			<h2 className='flex items-center gap-2 text-xl sm:text-2xl'>
				<Users className='size-5 shrink-0 text-ink' aria-hidden='true' />
				Сравнение с другими
			</h2>
			{share && (
				<p className='mt-4 text-lg'>
					Тип «{share.title}» встречается в{' '}
					<strong className='text-ink'>{share.value}%</strong> результатов.
				</p>
			)}
			{rows.length > 0 && (
				<ul className='mt-4 space-y-5'>
					{rows.map(({ key, label, value }) => (
						<li key={key}>
							<p className='flex flex-wrap justify-between gap-1 font-medium'>
								{label}
								<strong className='text-ink' data-testid='comparison-percent'>
									{value}-й процентиль
								</strong>
							</p>
							<div
								className='relative mt-2 h-3.5 rounded-full border bg-gradient-to-r from-card to-primary'
								aria-hidden='true'
							>
								<span
									className='absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border bg-primary'
									style={{ left: `${value}%` }}
								/>
							</div>
						</li>
					))}
				</ul>
			)}
			<p
				className='mt-3 text-sm leading-relaxed text-muted-foreground'
				role='status'
			>
				{stats === undefined ? 'Загружаем статистику…' : note}
			</p>
			{data.kind === 'level' && !rows.length && (
				<div className='mt-5 rounded-2xl bg-primary/20 p-4 text-sm leading-relaxed'>
					<h3 className='mb-1.5 text-base'>Чем процент отличается от процентиля?</h3>
					<p><strong>Процент</strong> показывает, какую часть баллов по шкале вы набрали.</p>
					<p className='mt-2'><strong>Процентиль</strong> показывает ваше место среди других участников. Например, 50-й процентиль — середина группы.</p>
				</div>
			)}
		</section>
	)
}
