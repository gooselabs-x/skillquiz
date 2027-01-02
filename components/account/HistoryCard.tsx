import { useState } from 'react'
import Link from 'next/link'
import { Bookmark, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/gooseui/button'
import { DetailsAccordionItem } from '@/components/gooseui/details-accordion'
import { Toggle } from '@/components/gooseui/toggle'
import { ICON_BUTTON, ICON_BUTTON_HOVER } from '@/components/ui/icon-button'
import { entryKey, removeResult, restoreResult, updateProfile } from '@/lib/account/history'
import type { HistoryEntry, ResultSummary } from '@/lib/account/types'
import type { QuizCard } from '@/lib/quiz/catalog'
import { CATEGORY_UI } from '@/lib/quiz/category-ui'
import { QUIZ_ICONS } from '@/lib/quiz/quiz-icons'
import { cn } from '@/lib/utils'

/** Итоги по ключу прохождения. Нет ключа: ещё не загрузились. null: тест изменился, код к нему не подходит */
export type Summaries = Map<string, ResultSummary | null>

const DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }

function formatDay(at: number | null): string {
	if (at === null) return 'Дата не записана'
	const date = new Date(at)
	const thisYear = date.getFullYear() === new Date().getFullYear()
	return date.toLocaleDateString('ru-RU', thisYear ? DAY : { ...DAY, year: 'numeric' })
}

const resultHref = ({ quiz, code }: HistoryEntry) => `/tests/${quiz}/result/${code}`

function Bar({ percent, color }: { percent: number; color: string }) {
	return (
		<span className='block h-3 overflow-hidden rounded-full border bg-background' aria-hidden='true'>
			<span className='block h-full' style={{ width: `${percent}%`, backgroundColor: color }} />
		</span>
	)
}

function RemoveButton({ entry, title }: { entry: HistoryEntry; title: string }) {
	const [busy, setBusy] = useState(false)
	const remove = async () => {
		if (busy) return
		setBusy(true)
		try {
			await removeResult(entry)
			toast('Результат удалён', { action: { label: 'Вернуть', onClick: () => restoreResult(entry) } })
		} catch (error) {
			toast.error((error as Error).message)
		} finally {
			setBusy(false)
		}
	}
	return (
		<Button
			variant='ghost'
			size='icon'
			type='button'
			onClick={remove}
			// Не disabled: с ним кнопка теряет фокус, и с клавиатуры не повторить, если удалить не вышло
			aria-disabled={busy}
			className={cn(ICON_BUTTON, ICON_BUTTON_HOVER, 'size-11 aria-disabled:opacity-50')}
		>
			<Trash2 aria-hidden='true' />
			{/* Не aria-label: ym-hide-content прячет от Вебвизора текст, а атрибуты нет */}
			<span className='sr-only'>
				Удалить результат: {title}, {formatDay(entry.at)}
			</span>
		</Button>
	)
}

interface Props {
	card: QuizCard
	/** Сначала новые */
	attempts: HistoryEntry[]
	summaries: Summaries
	loading: boolean
	saved: boolean
}

/** Пройденный тест: последний итог, прошлый раз и все попытки */
export function HistoryCard({ card, attempts, summaries, loading, saved }: Props) {
	const { color, icon } = CATEGORY_UI[card.category]
	const Icon = QUIZ_ICONS[card.slug] ?? icon
	const [saving, setSaving] = useState(false)
	async function bookmark(value: boolean) {
		setSaving(true)
		try {
			await updateProfile({ quiz: card.slug, saved: value })
		} catch (error) {
			toast.error((error as Error).message)
		} finally {
			setSaving(false)
		}
	}
	const [last, previous] = attempts
	const summary = summaries.get(entryKey(last))
	const before = previous && summaries.get(entryKey(previous))

	return (
		<article
			className='relative flex flex-col overflow-hidden rounded-3xl border bg-card p-5 sm:p-6'
			data-testid='history-card'
		>
			<div className='flex items-start gap-3'>
				<span
					className='grid size-11 shrink-0 place-items-center rounded-2xl border border-neutral-950 text-neutral-950'
					style={{ backgroundColor: color }}
				>
					<Icon className='size-5' aria-hidden='true' />
				</span>
				<div className='min-w-0 flex-1'>
					<h3 className='text-base text-balance'>{card.title}</h3>
					<p className='mt-1 text-sm text-muted-foreground'>{formatDay(last.at)}</p>
				</div>
				<Toggle
					size='icon'
					pressed={saved}
					disabled={saving}
					onPressedChange={bookmark}
					className='-mt-1 -mr-2 size-11 shrink-0 rounded-full hover:bg-muted data-[state=on]:bg-transparent data-[state=on]:text-foreground'
				>
					<Bookmark className={cn('size-5', saved && 'fill-primary')} aria-hidden='true' />
					<span className='sr-only'>Сохранить в закладках: {card.title}</span>
				</Toggle>
			</div>

			{summary && (
				<>
					<div className='mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1'>
						<p className='font-heading text-xl leading-snug font-bold text-balance'>{summary.title}</p>
						{summary.value && <p className='font-heading text-xl font-bold tabular-nums'>{summary.value}</p>}
					</div>
					{summary.percent !== null && (
						<div className='mt-3'>
							<Bar percent={summary.percent} color={color} />
						</div>
					)}
				</>
			)}
			{summary === null && (
				<p className='mt-4 text-sm leading-relaxed'>
					Вопросы в этом тесте с тех пор изменились, и старый разбор уже не открыть. Пройдите тест ещё раз
				</p>
			)}
			{summary === undefined && loading && (
				<div
					className='mt-4 h-7 w-2/3 animate-pulse rounded-lg bg-muted motion-reduce:animate-none'
					aria-hidden='true'
				/>
			)}
			{before && (
				<p className='mt-3 text-sm text-muted-foreground'>
					Прошлый раз: {before.value ?? before.title}, {formatDay(previous.at).toLowerCase()}
				</p>
			)}

			<div className='@container mt-auto pt-5'>
				<div className='flex flex-wrap items-center gap-2'>
					{summary !== null && (
						<Button asChild className='h-11 px-4 font-semibold @max-sm:w-full'>
							<Link href={resultHref(last)} prefetch={false}>
								Открыть разбор
							</Link>
						</Button>
					)}
					<Button asChild variant='outline' className='h-11 px-4 font-semibold @max-sm:flex-1'>
						<Link href={`/tests/${card.slug}`} prefetch={false}>
							Пройти ещё раз
						</Link>
					</Button>
					{attempts.length === 1 && (
						<span className='ml-auto'>
							<RemoveButton entry={last} title={card.title} />
						</span>
					)}
				</div>
			</div>

			{attempts.length > 1 && (
				<DetailsAccordionItem
					title={`Все попытки: ${attempts.length}`}
					className='mt-5 border-t pt-1 [&>summary]:px-0 [&>summary]:font-semibold [&>div]:p-0 [&>div]:text-foreground'
				>
					<ul className='space-y-3 pt-1'>
						{attempts.map(entry => {
							const result = summaries.get(entryKey(entry))
							const line = (
								<>
									<span className='flex flex-wrap items-baseline justify-between gap-x-3 text-sm'>
										<span className='text-muted-foreground'>{formatDay(entry.at)}</span>
										<span className='font-semibold'>
											{result?.value ?? result?.title ?? (result === null ? 'Не открыть' : '')}
										</span>
									</span>
									{result && result.percent !== null && (
										<span className='mt-1.5 block'>
											<Bar percent={result.percent} color={color} />
										</span>
									)}
								</>
							)
							return (
								<li key={entryKey(entry)} className='flex items-center gap-3'>
									{result === null ? (
										<span className='min-w-0 flex-1'>{line}</span>
									) : (
										<Link
											href={resultHref(entry)}
											prefetch={false}
											className='min-w-0 flex-1 hover:underline hover:underline-offset-4'
										>
											{line}
										</Link>
									)}
									<RemoveButton entry={entry} title={card.title} />
								</li>
							)
						})}
					</ul>
				</DetailsAccordionItem>
			)}
		</article>
	)
}
