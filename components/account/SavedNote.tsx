'use client'

import Link from 'next/link'
import { ArrowRight, CircleCheck } from 'lucide-react'
import { Button } from '@/components/gooseui/button'
import { reachGoal } from '@/lib/analytics/goals'
import { useHistory } from '@/lib/account/history'

/** По ссылке можно пройти тест самому, не стирая начатое прохождение. */
export function SavedNote({ quiz, code }: { quiz: string; code: string }) {
	const { account, entries } = useHistory()
	const saved = entries.some(e => e.quiz === quiz && e.code === code)
	if (!saved) {
		return (
			<Button asChild variant='link' className='mt-1 h-11 p-0 font-semibold text-ink' data-no-print>
				<Link href={`/tests/${quiz}`} data-testid='result-try' onClick={() => reachGoal('result_try', { quiz })}>
					Пройти этот тест
					<ArrowRight className='size-4' aria-hidden='true' />
				</Link>
			</Button>
		)
	}
	return (
		<p className='mt-1 flex min-h-11 items-center gap-2 text-sm text-muted-foreground' data-testid='result-saved' data-no-print>
			<CircleCheck className='size-4 shrink-0 text-success' aria-hidden='true' />
			<span>
				{account === null ? 'Результат сохранён в браузере. ' : 'Результат сохранён в '}
				<Link href='/account' className='cursor-pointer font-semibold text-foreground underline underline-offset-2'>
					{account === null ? 'Войти в кабинет' : 'личном кабинете'}
				</Link>
			</span>
		</p>
	)
}
