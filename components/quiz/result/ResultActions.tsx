'use client'

import { useState } from 'react'
import { ShareMenu } from './ShareMenu'
import { Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/gooseui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/gooseui/dialog'
import { AuthPanel } from '@/components/gooseui/auth-panel'
import { LoginForm } from '@/components/account/LoginForm'
import { downloadResultPdf } from '@/lib/quiz/pdf-browser'
import { reachGoal } from '@/lib/analytics/goals'
import { useResultTime } from './Comparison'

interface Props {
	quiz: string
	code: string
	quizTitle: string
	url: string
	shareText: string
}

export function ResultActions({ quiz, code, quizTitle, url, shareText }: Props) {
	const [prompt, setPrompt] = useState<'login' | 'unavailable' | null>(null)
	const durationSec = useResultTime()
	const [pdfBusy, setPdfBusy] = useState(false)

	const downloadPdf = async () => {
		setPdfBusy(true)
		try {
			const outcome = await downloadResultPdf(quiz, code, durationSec)
			if (outcome === 'downloaded') reachGoal('pdf_download', { quiz })
			else setPrompt(outcome)
		} catch (error) {
			toast.error(
				error instanceof Error && !(error instanceof TypeError) ? error.message : 'Не получилось скачать PDF. Попробуйте ещё раз.'
			)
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
					{pdfBusy ? <Loader2 className='size-5 animate-spin' /> : <Download className='size-5' aria-hidden='true' />}
					Скачать PDF
				</Button>
				<ShareMenu quiz={quiz} quizTitle={quizTitle} result={{ url, text: shareText }} />
			</div>
			<Dialog
				open={prompt !== null}
				onOpenChange={open => {
					if (!open) setPrompt(null)
				}}
			>
				<DialogContent className='ym-hide-content max-h-[90dvh] gap-0 overflow-y-auto rounded-3xl bg-card p-5 sm:max-w-md sm:p-8'>
					<AuthPanel
						embedded
						heading='div'
						title={
							<DialogTitle className='pr-8 text-left text-2xl leading-tight'>
								{prompt === 'unavailable'
									? 'Вход временно недоступен'
									: 'Войдите, чтобы скачать PDF'}
							</DialogTitle>
						}
						description={
							<DialogDescription className='leading-relaxed'>
								{prompt === 'unavailable'
									? 'Попробуйте позже. Сохраните ссылку на результат, чтобы вернуться к нему без повторного прохождения.'
									: 'Подтвердите почту кодом из письма. PDF скачается автоматически.'}
							</DialogDescription>
						}
						footer={
							prompt === 'login' &&
							'При первом входе создадим кабинет и перенесём в него результаты из этого браузера.'
						}
					>
						{prompt === 'login' && (
							<LoginForm
								onSignIn={() => {
									setPrompt(null)
									void downloadPdf()
								}}
							/>
						)}
					</AuthPanel>
				</DialogContent>
			</Dialog>
		</div>
	)
}
