'use client'

import type { ReactNode } from 'react'
import { reachGoal } from '@/lib/analytics/goals'

/** Передаём только публичные слаги, без адреса личного результата. */
export function ResultLinkItem({
	children,
	quiz,
	destination,
	goal
}: {
	children: ReactNode
	quiz: string
	destination: string
	goal: 'result_article' | 'result_next_test'
}) {
	return (
		<li
			onClickCapture={event => {
				if (event.target instanceof Element && event.target.closest('a'))
					reachGoal(goal, { quiz, destination })
			}}
		>
			{children}
		</li>
	)
}
