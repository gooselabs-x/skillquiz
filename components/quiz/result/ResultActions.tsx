'use client'

import { useState } from 'react'
import { ShareMenu } from './ShareMenu'
import { Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/gooseui/button'
import type { QuizResult } from '@/lib/quiz/blocks'
import { reachGoal } from '@/lib/analytics/goals'
import { useResultStats, useResultTime } from './Comparison'

interface Props {
	result: QuizResult
	quizTitle: string
	url: string
	shareText: string
}

export function ResultActions({ result, quizTitle, url, shareText }: Props) {
	const stats = useResultStats()
	const durationSec = useResultTime()
	const [pdfBusy, setPdfBusy] = useState(false)

	const downloadPdf = async () => {
		setPdfBusy(true)
		try {
			const { downloadResultPdf } = await import('@/lib/quiz/pdf')
			await downloadResultPdf(
				result,
				{ quizTitle, url, date: new Date(), stats, durationSec },
				`skillquiz-${result.quiz}.pdf`
			)
			reachGoal('pdf_download', { quiz: result.quiz })
		} catch (e) {
			console.error(e)
			toast.error('Не получилось собрать PDF. Попробуйте ещё раз.')
		} finally {
			setPdfBusy(false)
		}
	}

	return (
		<div data-testid='result-actions' data-no-print>
			<div className='flex flex-wrap gap-2'>
				<Button
					onClick={downloadPdf}
					disabled={pdfBusy}
					className='h-11 grow cursor-pointer border px-3 font-semibold sm:grow-0'
					data-testid='download-pdf'
				>
					{pdfBusy ? (
						<Loader2 className='size-5 animate-spin' />
					) : (
						<Download className='size-5' aria-hidden='true' />
					)}
					Скачать PDF
				</Button>
				<ShareMenu
					quiz={result.quiz}
					quizTitle={quizTitle}
					result={{ url, text: shareText }}
				/>
			</div>
		</div>
	)
}
