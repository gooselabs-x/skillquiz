'use client'

import {
	createContext,
	useContext,
	useEffect,
	useState,
	type ReactNode
} from 'react'
import { useHistory } from '@/lib/account/history'
import { ComparisonDots } from './ComparisonDots'
import { formatDescription } from '@/lib/utils'
import Image from 'next/image'
import { AnimatedSources } from '@/components/global/AnimatedSources'
import { Card, CardContent } from '@/components/gooseui/card'
import { comparisonIcon, type ResultIconFiles } from '@/lib/quiz/result-art'
import { pluralizeRu } from '@/lib/utils/pluralize'
import type { ComparisonData } from '@/lib/quiz/blocks'
import { comparisonSummary } from '@/lib/quiz/comparison'
import { ShareMenu } from './ShareMenu'
import { MIN_SAMPLE, type StatsResponse } from '@/lib/quiz/stats-types'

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
	const duration =
		exampleDurationSec ??
		entries.find(e => e.quiz === quiz && e.code === code)?.durationSec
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
	return <ComparisonPanel data={data} stats={stats} />
}

function DotRow({ value, total, children }: { value: number; total?: number; children: ReactNode }) {
	return (
		<div className='grid items-center gap-x-5 gap-y-3 @min-[27rem]/compare:grid-cols-[minmax(0,1fr)_min(33%,9.5rem)] @min-[40rem]/compare:grid-cols-[minmax(0,1fr)_min(43%,23rem)]'>
			<div className='flex min-w-0 flex-col items-start gap-2 leading-snug text-balance'>{children}</div>
			<ComparisonDots value={value} total={total} />
		</div>
	)
}

export function ComparisonPanel({ data, stats, files = comparisonIcon }: {
	data: ComparisonData
	stats?: StatsResponse | null
	files?: ResultIconFiles
}) {
	const { rows, share, note } = comparisonSummary(data, stats)
	const online = stats && !stats.offline
	const total = online ? stats.total ?? stats.count : 0
	const left = online ? MIN_SAMPLE - stats.count : 0
	const title = data.quiz === 'stress-level' ? 'Тест на стресс прошли' : 'Этот тест прошли'
	const mark = 'bg-transparent bg-[linear-gradient(transparent_58%,var(--color-primary)_58%_92%,transparent_92%)] text-inherit dark:bg-none dark:text-primary'
	return (
		<section className='@container/compare' data-testid='result-comparison'>
			<Card className='h-full gap-0 overflow-hidden rounded-3xl p-0 shadow-none'>
				<div className='flex items-center justify-between gap-2 border-b bg-primary px-5 py-4 text-primary-foreground @min-[32rem]/compare:px-7'>
					<h2 className='text-xl leading-tight text-balance @min-[32rem]/compare:text-2xl'>
						{online ? title : 'Сравнение с участниками'}
						{online && <strong className='mt-1 block text-[clamp(2rem,7.8cqi,2.85rem)] leading-tight tracking-tight'>
							{total.toLocaleString('ru-RU')} {pluralizeRu(total, ['раз', 'раза', 'раз'])}
						</strong>}
					</h2>
					<picture className='w-[clamp(4rem,20cqi,6.25rem)] shrink-0' aria-hidden>
						<AnimatedSources still={files.still} webp={{ large: files.webp }} avif={{ large: files.avif }} />
						<Image unoptimized alt='' width={100} height={100} src={files.webp} />
					</picture>
				</div>
				<CardContent className='flex flex-1 flex-col justify-center gap-5 p-5 @min-[32rem]/compare:px-7'>
					{left > 0 && (
						<DotRow value={MIN_SAMPLE - left} total={MIN_SAMPLE}>
							<strong className='font-heading text-xl tracking-tight'>
								Ещё <mark className={mark + ' text-4xl'}>{left}</mark> {pluralizeRu(left, ['прохождение', 'прохождения', 'прохождений'])}
							</strong>
							<p>Сравнение появится после {MIN_SAMPLE} прохождений</p>
							<div data-no-print><ShareMenu quiz={data.quiz} quizTitle={data.quizTitle} /></div>
						</DotRow>
					)}
					{share && (
						<DotRow value={share.value}>
							<p className='text-lg'>Тип «{share.title}» встречается в <strong className={mark}>{share.value}%</strong> результатов</p>
						</DotRow>
					)}
					{rows.map(({ key, label, value, lead, percent, end }) => (
						<DotRow key={key} value={value}>
							{data.metrics.length > 1 && <h3 className='font-semibold'>{label}</h3>}
							<p className='text-lg'>
								{lead}{' '}
								<strong className='block font-heading text-xl tracking-tight'>
									<mark className={mark + ' text-3xl'} data-testid='comparison-percent'>{percent}</mark>{' '}
									{formatDescription(end)}
								</strong>
							</p>
						</DotRow>
					))}
					{left <= 0 && (
						<p className='text-sm leading-relaxed text-balance text-muted-foreground' role='status'>
							{stats === undefined ? 'Загружаем статистику…' : formatDescription(note)}
						</p>
					)}
				</CardContent>
			</Card>
		</section>
	)
}
