import { pageMetadata } from '@/lib/seo/metadata'
import { JsonLd } from '@/components/seo/JsonLd'
import { CatalogText, faqJsonLd } from '@/components/quiz/CatalogText'
import { Catalog } from '@/components/quiz/Catalog'
import { getCards } from '@/lib/quiz/catalog'
import { SITE } from '@/lib/site'

const TITLE = 'Все психологические тесты онлайн бесплатно: каталог'
const DESCRIPTION =
	'Каталог бесплатных тестов: личность и темперамент, стресс и эмоции, отношения, карьера, мышление, привычки и финансы. Разбор без регистрации, PDF после входа.'

export const metadata = pageMetadata({
	path: '/tests',
	title: TITLE,
	description: DESCRIPTION,
	image: '/tests/opengraph-image'
})

const ABOUT = [
	'Если интересно, какой у вас характер, начните с [теста на темперамент](/tests/temperament). За четыре минуты вы узнаете долю каждого из четырёх типов. В [тесте по модели Айзенка](/tests/eysenck) темперамент определяют по двум шкалам, экстраверсии и нейротизму.',
	'Если партнёр долго не отвечает и вы начинаете волноваться, [тест на тип привязанности](/tests/attachment-style) поможет разобраться в реакции на дистанцию. Когда хочется понять, как вы проявляете заботу, пройдите [тест на язык любви](/tests/love-language) и сравните результаты с партнёром.',
	'Если во время споров вы часто срываетесь, в [тесте на агрессию](/tests/aggression) можно отдельно посмотреть, как часто вы повышаете голос, копите обиду или злитесь на себя.',
	'Если вы устали от работы, [тест на выгорание](/tests/burnout) покажет, что изменилось в отношении к делу. Если уже думаете сменить профессию, [тест на профориентацию](/tests/career-orientation) поможет выбрать, какие занятия попробовать.',
	'Чтобы понять, в какие часы легче сосредоточиться, пройдите [тест на хронотип](/tests/chronotype). В конце вы получите пример распорядка дня.'
]

const FAQ = [
	{
		q: 'Нужно ли регистрироваться или платить за расшифровку?',
		a: 'Нет. Результат с разбором открывается сразу после последнего вопроса, бесплатно и целиком. Почта понадобится, только если захотите видеть историю на разных устройствах.'
	},
	{
		q: 'Сколько времени занимает один тест?',
		a: 'Большинство тестов занимают от 3 до 9 минут. На 30 заданий теста IQ отведите около 20 минут. Число вопросов и время указаны на карточке. Если закрыть вкладку, прогресс сохранится на этом устройстве.'
	},
	{
		q: 'Кто составил тесты?',
		a: 'Редакция SkillQuiz, по мотивам известных психологических моделей. На странице каждого теста есть раздел «Как считается результат», где написано, на что он опирается и чего не умеет.'
	},
	{
		q: 'Можно ли проходить тест повторно?',
		a: 'Да, сколько угодно. У каждого прохождения своя ссылка, поэтому результаты удобно сохранить и сравнить через месяц.'
	}
]

export default function TestsPage() {
	const cards = getCards()
	return (
		<>
			<JsonLd
				data={[
					{
						'@context': 'https://schema.org',
						'@type': 'CollectionPage',
						name: TITLE,
						description: DESCRIPTION,
						url: `${SITE.url}/tests`,
						isPartOf: { '@id': `${SITE.url}#website` },
						mainEntity: {
							'@type': 'ItemList',
							numberOfItems: cards.length,
							itemListElement: cards.map((c, i) => ({
								'@type': 'ListItem',
								position: i + 1,
								url: `${SITE.url}/tests/${c.slug}`,
								name: c.title
							}))
						}
					},
					faqJsonLd(FAQ)
				]}
			/>
			<div className='mt-8'>
				<Catalog cards={cards} />
			</div>
			<CatalogText heading='Как выбрать тест' paragraphs={ABOUT} faq={FAQ} slugs={cards.map(c => c.slug)} />
		</>
	)
}
