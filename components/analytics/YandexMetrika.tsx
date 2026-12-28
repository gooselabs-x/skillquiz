'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { IS_PREVIEW, YANDEX_METRIKA_ID } from '@/lib/site'

const enabled = process.env.NODE_ENV === 'production' && !IS_PREVIEW

// Ответы закодированы в адресе результата. В отчёте достаточно названия теста.
function reportUrl(url: string) {
	return url.replace(/(\/tests\/[^/?#]+\/result)\/[^/?#]+/, '$1')
}

export default function YandexMetrika() {
	const pathname = usePathname()
	const previous = useRef<string | null>(null)

	useEffect(() => {
		if (!enabled) return
		const id = YANDEX_METRIKA_ID
		const url = reportUrl(location.href)
		if (previous.current === url) return
		const referer = previous.current ?? reportUrl(document.referrer)

		if (previous.current === null) {
			// Очередь собирает переходы и цели до загрузки внешнего скрипта.
			const queue: unknown[][] = []
			window.ym ??= Object.assign(function enqueue(...args: unknown[]) {
				queue.push(args)
			}, { a: queue, l: Date.now() })
			window.ym(id, 'init', {
				// Даже с defer счётчик запрашивает настройки (nohit) с адресом страницы.
				url,
				referrer: referer,
				defer: true,
				ssr: true,
				webvisor: true,
				clickmap: true,
				ecommerce: 'dataLayer',
				accurateTrackBounce: true,
				trackLinks: true
			})
		}
		window.ym?.(id, 'hit', url, {
			title: document.title,
			referer
		})
		previous.current = url
	}, [pathname])

	if (!enabled) return null
	return (
		<>
			<Script src={`https://mc.yandex.ru/metrika/tag.js?id=${YANDEX_METRIKA_ID}`} strategy='lazyOnload' />
			<noscript>
				<div>
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src={`https://mc.yandex.ru/watch/${YANDEX_METRIKA_ID}`}
						style={{ position: 'absolute', left: '-625rem' }}
						alt=''
					/>
				</div>
			</noscript>
		</>
	)
}
