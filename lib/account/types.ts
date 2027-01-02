/** Одно прохождение теста. Сам результат восстанавливается из кода (lib/quiz/codec.ts) */
export interface HistoryEntry {
	quiz: string
	code: string
	/** Когда пройден, мс. null: до появления кабинета, даты тогда не записывали */
	at: number | null
}

/** Короткий итог для списка в кабинете */
export interface ResultSummary {
	title: string
	/** «62%», «18 из 20», «4,5 мес.» или null, если у вида теста нет числа */
	value: string | null
	/** 0–100: по нему видно изменение между попытками. null, если сравнивать нечего */
	percent: number | null
}

/** Строка истории с итогом. summary = null: тест изменился, старый код к нему не подходит */
export interface HistoryRow extends HistoryEntry {
	summary: ResultSummary | null
}

/** Сколько прохождений храним в браузере и в кабинете и принимаем за один запрос */
export const MAX_ENTRIES = 300

/** Редакция согласия из app/consent/account. Меняется вместе с текстом */
export const CONSENT_VERSION = '2027-01-02'

export const AVATARS = ['star', 'curl', 'bloom', 'knot', 'trefoil'] as const
export const COVERS = ['#ffbf00', '#cab6ff', '#a2dfef', '#a5e5c4', '#ffb9cf'] as const

export interface Profile {
	name: string
	bio: string
	avatar: (typeof AVATARS)[number] | 'photo'
	cover: (typeof COVERS)[number]
	photoVersion: string | null
	saved: string[]
}

export const DEFAULT_PROFILE: Profile = {
	name: '',
	bio: '',
	avatar: 'star',
	cover: COVERS[0],
	photoVersion: null,
	saved: []
}

export type ProfileChange =
	(Pick<Profile, 'name' | 'bio' | 'avatar' | 'cover'> & { photo?: string }) | { quiz: string; saved: boolean }
