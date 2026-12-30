'use client'

import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { Logo, Wordmark } from '@/components/global/Logo'
import { CATEGORY_UI } from '@/lib/quiz/category-ui'
import { MobileNavigation } from '@/components/ui/mobile-navigation'
import type { CategoryId } from '@/lib/quiz/categories'
import { ACCOUNT_ITEM, NAV_ITEMS } from './nav'

interface Props {
	categories: Array<{ id: CategoryId; title: string }>
}

export function MobileMenu({ categories }: Props) {
	const pathname = usePathname()
	return (
		<MobileNavigation
			key={pathname}
			brand={
				<>
					<Logo size={32} />
					<Wordmark />
				</>
			}
			links={[...NAV_ITEMS, ACCOUNT_ITEM].map(({ href, label, match }) => ({
				href,
				label,
				active: match(pathname)
			}))}
			groups={[
				{
					title: 'Категории',
					links: categories.map(({ id, title }) => {
						const href = `/tests/category/${id}`
						const { figure, color } = CATEGORY_UI[id]
						return {
							href,
							label: title,
							icon: (
								<Image
									src={`/images/figures/${figure}-still.webp`}
									alt=''
									width={36}
									height={36}
									unoptimized
									className='size-9 rounded-xl border border-neutral-950'
									style={{ backgroundColor: color }}
								/>
							),
							active: pathname === href
						}
					})
				}
			]}
		/>
	)
}
