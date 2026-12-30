'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { BurgerButton } from '@/components/gooseui/burger-button'
import { Button } from '@/components/gooseui/button'
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger
} from '@/components/gooseui/sheet'
import { ICON_BUTTON, ICON_BUTTON_HOVER } from '@/components/ui/icon-button'
import { cn } from '@/lib/utils'

type MenuLink = {
	href: string
	label: string
	icon?: ReactNode
	active?: boolean
}

type Props = {
	brand: ReactNode
	links: MenuLink[]
	groups?: { title: string; links: MenuLink[] }[]
}

function MenuLinks({
	links,
	label,
	wrap = false
}: {
	links: MenuLink[]
	label: string
	wrap?: boolean
}) {
	return (
		<nav
			aria-label={label}
			className={cn('flex gap-0.5', wrap ? 'flex-wrap' : 'flex-col')}
		>
			{links.map(({ href, label, icon, active }) => (
				<SheetClose key={href} asChild>
					<Link
						href={href}
						aria-current={active ? 'page' : undefined}
						className={cn(
							'control-hover flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius)] px-3 py-2',
							icon ? 'text-base font-medium leading-snug' : 'font-semibold',
							active && 'bg-primary/25 text-ink'
						)}
					>
						{icon && (
							<span aria-hidden='true' className='shrink-0 text-base'>
								{icon}
							</span>
						)}
						{label}
					</Link>
				</SheetClose>
			))}
		</nav>
	)
}

export function MobileNavigation({ brand, links, groups = [] }: Props) {
	const [open, setOpen] = useState(false)
	const trigger = useRef<HTMLButtonElement>(null)
	const id = useId()

	// При повороте телефона на широком экране появляется обычная навигация.
	useEffect(() => {
		if (!open) return
		const desktop = matchMedia('(min-width: 48rem)')
		const closeOnDesktop = () => {
			if (desktop.matches) setOpen(false)
		}
		desktop.addEventListener('change', closeOnDesktop)
		return () => desktop.removeEventListener('change', closeOnDesktop)
	}, [open])

	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetTrigger asChild>
				<BurgerButton
					ref={trigger}
					open={open}
					aria-controls={id}
					aria-haspopup='dialog'
					labels={{ open: 'Открыть меню', close: 'Закрыть меню' }}
					className={cn(ICON_BUTTON, ICON_BUTTON_HOVER, 'md:hidden')}
				/>
			</SheetTrigger>
			<SheetContent
				id={id}
				side='right'
				aria-describedby={undefined}
				showCloseButton={false}
				className='w-[min(22rem,88vw)] gap-0 overflow-hidden border-y-0 border-r-0 pr-[var(--safe-r)]'
				onClose={event => {
					// WebKit может вернуть фокус внутрь уже закрытой панели.
					if (
						!event.currentTarget.open &&
						event.currentTarget.contains(document.activeElement)
					)
						trigger.current?.focus({ preventScroll: true })
				}}
			>
				<SheetHeader className='h-16 shrink-0 flex-row items-center justify-between px-4 py-0'>
					<SheetTitle className='sr-only'>Меню</SheetTitle>
					<SheetClose asChild>
						<Link
							href='/'
							aria-label='На главную'
							className='flex cursor-pointer items-center gap-1.5 font-wordmark text-lg'
						>
							{brand}
						</Link>
					</SheetClose>
					<SheetClose asChild>
						<Button
							variant='outline'
							size='icon'
							aria-label='Закрыть меню'
							className='size-10 rounded-full bg-card shadow-none'
						>
							<X aria-hidden='true' className='size-5' />
						</Button>
					</SheetClose>
				</SheetHeader>
				<div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-1 pb-[calc(1rem+var(--safe-b))]'>
					<MenuLinks links={links} label='Мобильная навигация' wrap />
					{groups.map(group => (
						<div key={group.title} className='mt-3 border-t pt-3'>
							<p className='mb-1 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase'>
								{group.title}
							</p>
							<MenuLinks links={group.links} label={group.title} />
						</div>
					))}
				</div>
			</SheetContent>
		</Sheet>
	)
}
