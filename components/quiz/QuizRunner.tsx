'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { CompletionCount } from '@/components/quiz/CompletionCount'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Check, Clock, ListChecks, Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { Progress as QuizProgress } from '@/components/gooseui/progress'
import { CornerBadge } from '@/components/ui/corner-badge'
import { QuizTimer } from './QuizTimer'
import { elapsedSeconds, timerNote } from '@/lib/quiz/timing'
import { answerLayout } from '@/lib/quiz/question-layout'
import type { RunnerQuiz } from '@/lib/quiz/catalog'
import { CATEGORY_UI } from '@/lib/quiz/category-ui'
import { QUIZ_ICONS } from '@/lib/quiz/quiz-icons'
import { addResult, useHistory } from '@/lib/account/history'
import { decodeAnswers, encodeAnswers } from '@/lib/quiz/codec'
import { progressKey, readProgress, type Progress } from '@/lib/quiz/progress'
import { advanceAttempt, openAttempt } from '@/lib/analytics/quiz-client'
import { parseAttempt, type Attempt } from '@/lib/analytics/attempt'
import { IS_PREVIEW } from '@/lib/site'
import { reachGoal } from '@/lib/analytics/goals'
import { questionsLabel, minutesLabel } from '@/lib/utils/pluralize'

type Phase = 'start' | 'question' | 'finishing'

/** Пауза перед автопереходом: успеть увидеть, что ответ выбран */
// Стартовая карточка не ждёт код вариантов ответа и интерактивной шкалы.
const QuestionTemplate = dynamic(
	() => import('./QuestionTemplate').then(module => module.QuestionTemplate),
	{ ssr: false }
)

const ADVANCE_DELAY = 260

/** То же условие, что у варианта compact в globals.css */
const COMPACT = '(max-width: 639px), (max-height: 500px)'

export function QuizRunner({ quiz }: { quiz: RunnerQuiz }) {
	const router = useRouter()
	const total = quiz.questions.length
	const [phase, setPhase] = useState<Phase>('start')
	const [answers, setAnswers] = useState<Array<number | null>>(() => Array(total).fill(null))
	const [index, setIndex] = useState(0)
	const [direction, setDirection] = useState<'fwd' | 'back'>('fwd')
	const [resumed, setResumed] = useState(false)
	const [pending, setPending] = useState<number | null>(null)
	const { entries } = useHistory()
	const [startedAt, setStartedAt] = useState(0)
	const rootRef = useRef<HTMLDivElement>(null)
	const attempt = useRef<Attempt | undefined>(undefined)
	const previousSelection = useRef<number | null | undefined>(undefined)
	const opened = useRef<string | null>(null)
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

	// Восстановление: обновили страницу посреди теста — продолжаем с того же вопроса
	useEffect(() => {
		if (opened.current === quiz.slug) return
		opened.current = quiz.slug
		const restart = new URLSearchParams(window.location.search).get('restart') === '1'
		const saved = readProgress(quiz.slug, total, !!quiz.timing)
		const previous = parseAttempt(saved?.attempt, total)
		if (restart) {
			if (previous) advanceAttempt(quiz.slug, previous, { restarted: true })
			try { localStorage.removeItem(progressKey(quiz.slug)) } catch { /* Хранилище отключено */ }
			window.history.replaceState(null, '', window.location.pathname)
		}
		if (restart || !saved) {
			attempt.current = advanceAttempt(quiz.slug, openAttempt(quiz.slug), {})
		} else {
			attempt.current = advanceAttempt(quiz.slug, previous ?? openAttempt(quiz.slug), {
				question: saved.index + 1,
				answered: saved.answers.filter(a => a !== null).length,
				resumes: (previous?.resumes ?? 0) + 1
			})
			try {
				localStorage.setItem(progressKey(quiz.slug), JSON.stringify({ ...saved, attempt: attempt.current }))
			} catch { /* Продолжаем без хранилища */ }
			setAnswers(saved.answers)
			setIndex(saved.index)
			setStartedAt(saved.startedAt)
			setPhase('question')
			setResumed(true)
		}
	}, [quiz.slug, quiz.timing, total])

	// Пока идёт тест, справочный текст под ним прячем (см. globals.css)
	useEffect(() => {
		if (phase === 'question') document.body.dataset.quizActive = '1'
		else delete document.body.dataset.quizActive
		return () => {
			delete document.body.dataset.quizActive
		}
	}, [phase])

	useEffect(() => () => {
		if (timer.current) clearTimeout(timer.current)
	}, [])

	const save = useCallback(
		(nextAnswers: Array<number | null>, nextIndex: number, startTime = startedAt) => {
			try {
				const p: Progress = { v: 1, answers: nextAnswers, index: nextIndex, startedAt: startTime, attempt: attempt.current }
				localStorage.setItem(progressKey(quiz.slug), JSON.stringify(p))
			} catch {
				// приватный режим Safari: работаем без сохранения
			}
		},
		[quiz.slug, startedAt]
	)

	const scrollToTop = () => {
		const el = rootRef.current
		if (!el) return
		// На маленьком экране шапка на время вопросов не липнет, место под неё не нужно
		const compact = window.matchMedia(COMPACT).matches
		const offset = compact ? 8 : 72
		const top = el.getBoundingClientRect().top + window.scrollY - offset
		if (Math.abs(window.scrollY - top) > 8) window.scrollTo({ top, behavior: compact ? 'instant' : 'smooth' })
	}

	// Начали или продолжили тест: вопрос сразу встаёт к верху экрана
	useEffect(() => {
		if (phase !== 'question') return
		const frame = requestAnimationFrame(scrollToTop)
		return () => cancelAnimationFrame(frame)
	}, [phase])

	// Следующий вопрос начинается с начала, даже если к ответу пришлось листать.
	// На компьютере не трогаем прокрутку, пока верх карточки на экране
	useEffect(() => {
		if (phase !== 'question') return
		if (window.matchMedia(COMPACT).matches || (rootRef.current?.getBoundingClientRect().top ?? 0) < 0) scrollToTop()
	}, [index, phase])

	const start = () => {
		const now = Date.now()
		if (attempt.current?.question) {
			advanceAttempt(quiz.slug, attempt.current, { restarted: true })
			attempt.current = openAttempt(quiz.slug)
		}
		attempt.current = advanceAttempt(quiz.slug, attempt.current, { question: 1 })
		setStartedAt(now)
		const empty = Array(total).fill(null)
		previousSelection.current = undefined
		setAnswers(empty)
		setIndex(0)
		setDirection('fwd')
		setResumed(false)
		setPhase('question')
		save(empty, 0, now)
		reachGoal('test_start', { quiz: quiz.slug })
	}

	const finish = useCallback(
		(final: number[], endedAt = Date.now()) => {
			setPhase('finishing')
			const code = encodeAnswers(final)
			const durationSec = elapsedSeconds(startedAt, endedAt)
			// Анонимная статистика для сравнения. Автотесты (webdriver) не пишем
			if (!navigator.webdriver && !IS_PREVIEW) {
				const snapshot = advanceAttempt(quiz.slug, attempt.current, {}, true)
				fetch('/api/results', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ quiz: quiz.slug, code, durationSec, attempt: snapshot }),
					credentials: 'omit',
					referrerPolicy: 'no-referrer',
					keepalive: true
				}).catch(() => undefined)
			}
			reachGoal('test_complete', { quiz: quiz.slug })
			try {
				localStorage.removeItem(progressKey(quiz.slug))
			} catch {
				// без сохранения
			}
			addResult(quiz.slug, code, quiz.timing ? durationSec : undefined)
			router.push(`/tests/${quiz.slug}/result/${code}`)
		},
		[quiz.slug, quiz.timing, router, startedAt]
	)

	const isSlider = answerLayout(quiz.questions[index]) === 'slider'
	const choose = useCallback(
		(option: number) => {
			if (pending !== null || phase !== 'question') return
			const answeredAt = Date.now()
			const next = answers.slice()
			next[index] = option
			setAnswers(next)
			setResumed(false)
			if (isSlider) {
				// Сохраняем положение сразу, но отправляем прогресс только при переходе.
				if (previousSelection.current === undefined) previousSelection.current = answers[index]
				save(next, index)
				return
			}
			setPending(option)
			const isLast = index === total - 1
			const nextIndex = isLast ? index : index + 1
			const last = attempt.current
			attempt.current = advanceAttempt(quiz.slug, last, {
				question: nextIndex + 1,
				answered: next.filter(a => a !== null).length,
				changes: (last?.changes ?? 0) + Number(answers[index] !== null && answers[index] !== option)
			}, isLast)
			save(next, nextIndex)
			timer.current = setTimeout(() => {
				setPending(null)
				if (isLast) {
					const firstEmpty = next.findIndex(a => a === null)
					if (firstEmpty >= 0) {
						setDirection('back')
						setIndex(firstEmpty)
						return
					}
					finish(next as number[], answeredAt)
				} else {
					setDirection('fwd')
					setIndex(nextIndex)
				}
			}, ADVANCE_DELAY)
		},
		[answers, finish, index, isSlider, pending, phase, quiz.slug, save, total]
	)

	// При возврате считаем только итоговую правку ответа, а не каждый шаг ползунка.
	const sliderChanges = useCallback(() => {
		const previous = previousSelection.current
		previousSelection.current = undefined
		return (attempt.current?.changes ?? 0) + Number(previous != null && previous !== answers[index])
	}, [answers, index])

	const back = useCallback(() => {
		if (pending !== null) return
		if (index === 0) {
			if (quiz.timing && answers.every(a => a === null)) {
				try {
					localStorage.removeItem(progressKey(quiz.slug))
				} catch {
					// Без доступа к хранилищу достаточно сбросить экран
				}
			}
			setPhase('start')
			return
		}
		attempt.current = advanceAttempt(quiz.slug, attempt.current, {
			question: index,
			answered: answers.filter(a => a !== null).length,
			changes: sliderChanges(),
			backs: (attempt.current?.backs ?? 0) + 1
		})
		setDirection('back')
		setIndex(index - 1)
		save(answers, index - 1)
	}, [answers, index, pending, quiz.slug, quiz.timing, save, sliderChanges])

	const forward = useCallback(() => {
		if (answers[index] === null || pending !== null) return
		const isLast = index === total - 1
		attempt.current = advanceAttempt(quiz.slug, attempt.current, {
			question: isLast ? total : index + 2,
			answered: answers.filter(a => a !== null).length,
			changes: sliderChanges()
		}, isLast)
		if (isLast) {
			if (answers.every(a => a !== null)) finish(answers as number[])
			return
		}
		setDirection('fwd')
		setIndex(index + 1)
		save(answers, index + 1)
	}, [answers, finish, index, pending, quiz.slug, save, sliderChanges, total])

	// Клавиатура: цифры выбирают вариант, стрелка влево — назад
	useEffect(() => {
		if (phase !== 'question') return
		const onKey = (e: KeyboardEvent) => {
			if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
			const onRange = e.target instanceof HTMLInputElement && e.target.type === 'range'
			if (isSlider && e.key === 'Enter' && (e.target === document.body || onRange)) {
				e.preventDefault()
				if (!e.repeat) forward()
				return
			}
			if (onRange && e.key === 'ArrowLeft') return
			const n = Number(e.key)
			if (n >= 1 && n <= quiz.questions[index].options.length) choose(n - 1)
			if (e.key === 'ArrowLeft') back()
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [back, choose, forward, index, isSlider, phase, quiz.questions])

	const answeredCount = answers.filter(a => a !== null).length

	if (phase === 'start') {
		const ui = CATEGORY_UI[quiz.category]
		// Вопросы могли измениться, старый код тогда уже не открыть
		const last = entries.find(e => e.quiz === quiz.slug && decodeAnswers(quiz, e.code))
		return (
			<div
				ref={rootRef}
				className='sm:relative sm:flex sm:flex-col sm:overflow-hidden sm:rounded-3xl sm:border sm:bg-card sm:p-10'
				data-testid='quiz-start'
			>
				<div className='relative overflow-hidden rounded-3xl border bg-card p-4 min-[23rem]:p-5 sm:contents'>
					<CornerBadge icon={QUIZ_ICONS[quiz.slug] ?? ui.icon} color={ui.color} />
					<p className='flex flex-wrap items-center gap-x-3 gap-y-1 pr-14 text-sm font-semibold text-ink max-sm:min-h-8 sm:tracking-wide sm:uppercase'>
						<span className='text-xs min-[23rem]:text-sm sm:hidden'>
							Тест · {quiz.minutes} мин · {questionsLabel(total)}
						</span>
						<span className='hidden sm:contents'>
							<span>Тест</span>
							<span aria-hidden='true'>·</span>
							<span className='inline-flex items-center gap-1 normal-case'>
								<Clock className='size-4' aria-hidden='true' />
								{minutesLabel(quiz.minutes)}
							</span>
							<span aria-hidden='true'>·</span>
							<span className='inline-flex items-center gap-1 normal-case'>
								<ListChecks className='size-4' aria-hidden='true' />
								{questionsLabel(total)}
							</span>
						</span>
						<CompletionCount slug={quiz.slug} detailed />
					</p>
					<h1 className='mt-4 text-2xl leading-tight text-balance [overflow-wrap:anywhere] max-sm:hyphens-auto sm:text-4xl lg:text-5xl'>{quiz.title}</h1>
					<p className='mt-2 font-heading leading-snug text-muted-foreground sm:mt-3 sm:text-2xl'>{quiz.question}</p>
					<div className='mt-4 flex flex-col gap-3 sm:order-1 sm:mt-8 sm:flex-row sm:items-center'>
						<Button size='lg' className='h-12 w-full border text-base font-semibold sm:h-14 sm:w-auto sm:px-10 sm:has-[>svg]:px-10' onClick={start} data-testid='quiz-begin'>
							Начать тест
							<ArrowRight className='size-5' aria-hidden='true' />
						</Button>
						{last && (
							<Button asChild size='lg' variant='secondary' className='h-12 w-full border bg-primary/20 text-base font-semibold text-ink sm:h-14 sm:w-auto'>
								<Link href={`/tests/${quiz.slug}/result/${last.code}`}>Мой прошлый результат</Link>
							</Button>
						)}
					</div>
					<p className='mt-3 text-xs text-muted-foreground sm:order-2 sm:mt-4'>{quiz.timing ? timerNote : 'Бесплатно и без регистрации. Прогресс сохраняется, тест можно продолжить позже'}</p>
				</div>
				{/* На телефоне список идёт отдельным блоком под стартовой карточкой. */}
				<div className='mt-6 sm:mt-7'>
					<p className='font-semibold'>После прохождения вы узнаете:</p>
					<ul className='mt-3 space-y-2.5 max-sm:text-sm'>
						{quiz.learn.map(item => (
							<li key={item} className='flex gap-3 leading-relaxed'>
								<Check className='mt-1 h-4 w-4 shrink-0 text-ink' aria-hidden='true' />
								<span>{item}</span>
							</li>
						))}
					</ul>
				</div>
			</div>
		)
	}

	if (phase === 'finishing') {
		return (
			<div
				ref={rootRef}
				className='flex min-h-[420px] flex-col items-center justify-center rounded-3xl border border-border bg-card p-10 text-center'
				role='status'
				data-testid='quiz-finishing'
			>
				<Loader2 className='h-10 w-10 animate-spin text-ink' aria-hidden='true' />
				<p className='mt-4 font-heading text-xl font-bold'>Считаем результат</p>
				<p className='mt-2 text-sm text-muted-foreground'>Пара секунд, и откроется подробный разбор</p>
			</div>
		)
	}

	const q = quiz.questions[index]
	const selected = pending ?? answers[index]
	const progress = Math.round((answeredCount / total) * 100)

	return (
		<div ref={rootRef} className='rounded-3xl border border-border bg-card p-5 shadow-sm [overflow-anchor:none] sm:p-8 compact:px-4 compact:pt-3 compact:pb-1 short:pt-2 short:pb-0 tiny:px-3 tiny:pt-2 tiny:pb-0' data-testid='quiz-question'>
			<div className='flex flex-wrap items-center justify-between gap-3 text-sm'>
				<span className='min-w-0 flex-1 truncate font-semibold text-muted-foreground compact:hidden'>{quiz.title}</span>
				{quiz.timing && <QuizTimer key={startedAt} startedAt={startedAt} />}
				<span className='shrink-0 font-semibold tabular-nums compact:order-1' data-testid='quiz-counter'>
					{index + 1} из {total}
				</span>
				<QuizProgress value={progress} aria-label='Прогресс теста' className='h-3.5 basis-full border bg-card compact:flex-1 compact:basis-0' />
			</div>

			{resumed && index > 0 && (
				<p className='mt-4 rounded-xl border bg-primary/25 px-3 py-2 text-sm text-ink compact:mt-2 compact:py-1 compact:text-xs'>
					Продолжаем<span className='compact:hidden'> с того места, где вы остановились</span>.{' '}
					<Button type='button' variant='link' className='h-auto p-0 font-semibold text-ink underline underline-offset-2' onClick={start}>
						Начать заново
					</Button>
				</p>
			)}

			<div key={index} className={direction === 'fwd' ? 'q-in-right' : 'q-in-left'}>
				<QuestionTemplate question={q} selected={selected} onChoose={choose} />
			</div>

			<div className='mt-6 flex items-center justify-between gap-3 compact:mt-1 short:mt-0 tiny:mt-0'>
				<Button variant='ghost' onClick={back} className='h-11 px-3 font-semibold text-ink' data-testid='quiz-back'>
					<ArrowLeft className='mr-1.5 h-4 w-4' aria-hidden='true' />
					Назад
				</Button>
				{(isSlider || answers[index] !== null) && pending === null ? (
					<Button disabled={answers[index] === null} onClick={forward} className='h-11 border font-semibold' data-testid='quiz-forward'>
						{index === total - 1 ? 'К результату' : 'Дальше'}
						<ArrowRight className='ml-1.5 h-4 w-4' aria-hidden='true' />
					</Button>
				) : (
					<Button
						type='button'
						variant='ghost'
						onClick={start}
						className='h-11 gap-1.5 text-sm text-ink hover:underline'
					>
						<RotateCcw className='h-3.5 w-3.5' aria-hidden='true' />
						Сначала
					</Button>
				)}
			</div>
		</div>
	)
}
