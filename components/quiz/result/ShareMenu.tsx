'use client'

import { useState } from 'react'
import {
	Popover,
	PopoverTrigger,
	PopoverContent,
	PopoverClose
} from '@/components/gooseui/popover'
import { Check, Copy, Share2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/gooseui/button'
import {
	TelegramIcon,
	VkIcon,
	WhatsappIcon
} from '@/components/ui/social-icons'
import { reachGoal } from '@/lib/analytics/goals'
import { absoluteUrl } from '@/lib/site'

const iconBtn =
	'h-11 cursor-pointer justify-start border bg-card px-3 text-sm font-semibold text-ink max-[23rem]:gap-1 max-[23rem]:px-2 max-[23rem]:text-xs'

type ShareProps = {
	quiz: string
	quizTitle: string
	result?: { url: string; text: string }
}

export function ShareMenu({ quiz, quizTitle, result }: ShareProps) {
	const [copied, setCopied] = useState(false)
	const [manual, setManual] = useState(false)
	const url = result ? result.url : absoluteUrl(`/tests/${quiz}`)
	const shareText = result ? result.text : quizTitle
	const id = result ? 'share' : 'share-quiz'
	const heading = result ? 'Поделиться результатом' : 'Поделиться тестом'
	const shared = (channel: string) =>
		reachGoal('share', { quiz, channel, target: result ? 'result' : 'test' })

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
				setManual(true)
				return
			} finally {
				input.remove()
			}
		}
		setManual(false)
		setCopied(true)
		shared('copy')
		toast.success(
			result ? 'Ссылка на результат скопирована' : 'Ссылка на тест скопирована'
		)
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
		<Popover id={id + '-options'}>
			<PopoverTrigger asChild>
				<Button
					type='button'
					variant={result ? 'outline' : 'default'}
					data-testid={id + '-open'}
					className={
						result
							? 'h-11 grow cursor-pointer bg-card px-3 font-semibold sm:grow-0'
							: 'h-10 w-fit max-w-full cursor-pointer self-start px-3 font-semibold'
					}
				>
					<Share2 className='size-4' />
					{result ? 'Поделиться' : heading}
				</Button>
			</PopoverTrigger>
			<PopoverContent
				align={result ? 'end' : 'start'}
				sideOffset={8}
				aria-label={heading}
				className='max-h-[85dvh] w-[min(20rem,85vw)] overflow-y-auto rounded-2xl bg-card text-foreground shadow-lg'
			>
				<div className='mb-2 flex items-center justify-between gap-2'>
					<strong>{heading}</strong>
					<PopoverClose asChild>
						<Button
							type='button'
							variant='ghost'
							size='icon'
							aria-label='Закрыть'
							className='shrink-0 cursor-pointer rounded-full'
						>
							<X />
						</Button>
					</PopoverClose>
				</div>
				<p className='text-sm leading-relaxed text-muted-foreground'>
					{result
						? 'Любой, у кого есть ссылка, сможет увидеть полный разбор и восстановить ответы.'
						: 'Ссылка откроет сам тест. Ваши ответы и результат останутся личными.'}
				</p>
				<div className='mt-3 grid grid-cols-2 gap-2'>
					{links.map(l => (
						<Button key={l.id} variant='secondary' asChild className={iconBtn}>
							<a
								href={l.href}
								target='_blank'
								rel='noopener noreferrer'
								onClick={() => shared(l.id)}
								data-testid={id + '-' + l.id}
							>
								<l.Icon className='size-4' />
								{l.label}
							</a>
						</Button>
					))}
					<Button
						variant='secondary'
						type='button'
						onClick={nativeShare}
						className={iconBtn}
						aria-label='Другие способы поделиться'
					>
						<Share2 className='size-4' />
						Ещё
					</Button>
					<Button
						type='button'
						onClick={copy}
						className='col-span-full h-11 cursor-pointer border font-semibold'
						data-testid={id + '-copy'}
					>
						{copied ? <Check /> : <Copy />}
						{copied ? 'Ссылка скопирована' : 'Копировать ссылку'}
					</Button>
					{manual && (
						<a
							className='col-span-full cursor-pointer break-all text-sm underline'
							href={url}
						>
							{url}
						</a>
					)}
				</div>
			</PopoverContent>
		</Popover>
	)
}
