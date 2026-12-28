import { ATTRIBUTION_PARAMS } from '@/lib/leads/attribution'
import { IS_PREVIEW, SITE } from '@/lib/site'

export const dynamic = 'force-static'

export function GET() {
	// Результаты открыты для обхода, чтобы роботы видели noindex и OG-картинки.
	// Старый фильтр /tests?category=psychology больше не меняет каталог.
	// В блоге category по-прежнему переключает рубрику.
	const rules = IS_PREVIEW
		? 'User-agent: *\nDisallow: /'
		: `User-agent: *
Allow: /
Disallow: /api/
Clean-param: ${ATTRIBUTION_PARAMS.join('&')} /
Clean-param: category /tests

Sitemap: ${SITE.url}/sitemap.xml`

	return new Response(rules + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
