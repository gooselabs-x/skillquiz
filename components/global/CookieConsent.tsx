import Link from 'next/link'
import { CookieConsent as GooseCookieConsent } from '@/components/gooseui/cookie-consent'

export function CookieConsent() {
	return (
		<GooseCookieConsent
			storageKey='cookieConsent'
			variant='bar'
			delay={1000}
			labels={{
				title: (
					<>
						Используем{' '}
						<Link href='/privacy#cookies' className='cursor-pointer underline underline-offset-2'>
							cookie
						</Link>{' '}
						для аналитики
					</>
				),
				description: null,
				accept: 'Принять',
				decline: '',
				close: 'Закрыть'
			}}
			className='pointer-events-none'
		/>
	)
}
