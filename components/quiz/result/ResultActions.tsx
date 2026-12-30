'use client'

import { useState } from 'react'
import { Check, Copy, Loader2, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/gooseui/button'
import {
	PdfIcon,
	TelegramIcon,
	VkIcon,
	WhatsappIcon
} from '@/components/ui/social-icons'
import type { QuizResult } from '@/lib/quiz/blocks'
import { reachGoal } from '@/lib/analytics/goals'
import { useResultStats, useResultTime } from './Comparison'

interface Props {
	result: QuizResult
	quizTitle: string
	url: string
	shareText: string
}

const iconBtn = 'h-11 border bg-card px-4 text-sm font-semibold text-ink'

export function ResultActions({ result, quizTitle, url, shareText }: Props) {
	const stats = useResultStats()
	const durationSec = useResultTime()
	const [sharing, setSharing] = useState(false)
	const [pdfBusy, setPdfBusy] = useState(false)
	const [copied, setCopied] = useState(false)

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

	const shared = (channel: string) =>
		reachGoal('share', { quiz: result.quiz, channel })

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(url)
		} catch {
			const input = document.createElement('textarea')
			input.value = url
			document.body.appendChild(input)
			try {
				input.select()
				if (!document.execCommand('copy')) throw new Error('copy')
			} catch {
				toast.error('Скопируйте ссылку из адресной строки браузера.')
				return
			} finally {
				input.remove()
			}
		}
		setCopied(true)
		shared('copy')
		toast.success('Ссылка на результат скопирована')
		setTimeout(() => setCopied(false), 2000)
	}

	const nativeShare = async () => {
		if (!navigator.share) return copy()
		try {
			await navigator.share({ title: quizTitle, text: shareText, url })
			shared('native')
		} catch (error) {
			if (!(error instanceof Error && error.name === 'AbortError')) await copy()
		}
	}

	const enc = encodeURIComponent
	const links = [
		{
			id: 'telegram',
			label: 'Telegram',
			Icon: TelegramIcon,
			href: `https://t.me/share/url?url=${enc(url)}&text=${enc(shareText)}`
		},
		{
			id: 'vk',
			label: 'VK',
			Icon: VkIcon,
			href: `https://vk.com/share.php?url=${enc(url)}&title=${enc(shareText)}`
		},
		{
			id: 'whatsapp',
			label: 'WhatsApp',
			Icon: WhatsappIcon,
			href: `https://wa.me/?text=${enc(`${shareText} ${url}`)}`
		}
	]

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
						<PdfIcon className='size-5' />
					)}
					Скачать PDF
				</Button>
				<Button
					type='button'
					variant='outline'
					aria-expanded={sharing}
					aria-controls='share-options'
					onClick={() => setSharing(!sharing)}
					className='h-11 grow cursor-pointer bg-card px-3 font-semibold sm:grow-0'
					data-testid='share-open'
				>
					<Share2 className='size-4' />
					Поделиться
				</Button>
			</div>
			<div hidden={!sharing} id='share-options' className='mt-4'>
				<p className='text-sm leading-relaxed text-muted-foreground'>
					Любой, у кого есть ссылка, сможет увидеть полный разбор и восстановить
					ответы.
				</p>
				<div className='mt-3 flex flex-wrap gap-2'>
					{links.map(l => (
						<Button key={l.id} variant='secondary' asChild className={iconBtn}>
							<a
								href={l.href}
								target='_blank'
								rel='noopener noreferrer'
								onClick={() => shared(l.id)}
								data-testid={`share-${l.id}`}
							>
								<l.Icon className='size-4' />
								{l.label}
							</a>
						</Button>
					))}
					<Button
						variant='secondary'
						type='button'
						onClick={copy}
						className={iconBtn}
						data-testid='share-copy'
					>
						{copied ? (
							<Check className='h-4 w-4 text-success' />
						) : (
							<Copy className='h-4 w-4' />
						)}
						Копировать ссылку
					</Button>
					<Button
						variant='secondary'
						type='button'
						onClick={nativeShare}
						className={`${iconBtn} sm:hidden`}
						aria-label='Другие способы поделиться'
					>
						<Share2 className='h-4 w-4' />
						Ещё
					</Button>
				</div>
			</div>
		</div>
	)
}
