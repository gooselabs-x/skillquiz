'use client'

import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'
import { Badge } from '@/components/gooseui/badge'
import { elapsedSeconds, formatTime } from '@/lib/quiz/timing'

export function QuizTimer({ startedAt }: { startedAt: number }) {
	const [seconds, setSeconds] = useState(() => elapsedSeconds(startedAt, Date.now()))
	useEffect(() => {
		const tick = () => setSeconds(elapsedSeconds(startedAt, Date.now()))
		const id = setInterval(tick, 500)
		document.addEventListener('visibilitychange', tick)
		return () => {
			clearInterval(id)
			document.removeEventListener('visibilitychange', tick)
		}
	}, [startedAt])
	return (
		<Badge role='timer' aria-label='Прошло времени' aria-live='off' data-testid='quiz-timer'
			className='gap-1.5 border-border bg-card text-sm font-semibold text-foreground tabular-nums [&>svg]:size-4'>
			<Timer aria-hidden='true' />
			{formatTime(seconds)}
		</Badge>
	)
}
