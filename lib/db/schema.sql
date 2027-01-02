-- Анонимные результаты для сравнения «у вас выше, чем у N% прошедших».
-- Без персональных данных: только тест, метрики, код ответов и время.
-- Применяется автоматически при первом обращении к БД (lib/db/index.ts).
CREATE TABLE IF NOT EXISTS quiz_results (
	id BIGSERIAL PRIMARY KEY,
	quiz TEXT NOT NULL,
	kind TEXT NOT NULL,
	main REAL,
	scales JSONB NOT NULL DEFAULT '{}'::jsonb,
	type TEXT,
	answers TEXT NOT NULL,
	duration_sec INTEGER,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quiz_results_quiz_idx ON quiz_results (quiz, created_at DESC);

-- Личные кабинеты (lib/account). Адрес почты не храним: email_hash это HMAC адреса
-- с ключом ACCOUNT_SECRET. Без ключа по базе не узнать, чьи это результаты.
CREATE TABLE IF NOT EXISTS accounts (
	id BIGSERIAL PRIMARY KEY,
	email_hash TEXT NOT NULL UNIQUE,
	-- Когда и на какую редакцию текста человек дал согласие
	consent_at TIMESTAMPTZ NOT NULL,
	consent_version TEXT NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Коды входа: одна строка на адрес, новый код заменяет старый
CREATE TABLE IF NOT EXISTS account_codes (
	email_hash TEXT PRIMARY KEY,
	code_hash TEXT NOT NULL,
	attempts INTEGER NOT NULL DEFAULT 0,
	expires_at TIMESTAMPTZ NOT NULL,
	sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	-- Сколько писем ушло на адрес с начала текущего часа
	sent_count INTEGER NOT NULL DEFAULT 1,
	window_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS account_sessions (
	token_hash TEXT PRIMARY KEY,
	account_id BIGINT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
	expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS account_sessions_account_idx ON account_sessions (account_id);

-- Прохождения из кабинета. С quiz_results не связаны
CREATE TABLE IF NOT EXISTS account_results (
	id BIGSERIAL PRIMARY KEY,
	account_id BIGINT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
	quiz TEXT NOT NULL,
	code TEXT NOT NULL,
	-- NULL: пройден до появления кабинета, дату браузер не знал
	taken_at TIMESTAMPTZ,
	UNIQUE NULLS NOT DISTINCT (account_id, quiz, code, taken_at)
);
-- Одна запись на открытие теста. Продолжение обновляет ту же попытку.
-- Без ответов, кода результата, адресов страниц и идентификатора кабинета.
CREATE TABLE IF NOT EXISTS quiz_attempts (
	quiz TEXT NOT NULL,
	attempt UUID NOT NULL,
	participant UUID,
	source TEXT NOT NULL,
	device TEXT NOT NULL,
	total INTEGER NOT NULL,
	revision INTEGER NOT NULL,
	question INTEGER NOT NULL,
	answered INTEGER NOT NULL,
	resumes INTEGER NOT NULL,
	backs INTEGER NOT NULL,
	changes INTEGER NOT NULL,
	restarted BOOLEAN NOT NULL,
	opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	started_at TIMESTAMPTZ,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	finished_at TIMESTAMPTZ,
	duration_sec INTEGER,
	PRIMARY KEY (quiz, attempt)
);
CREATE INDEX IF NOT EXISTS quiz_attempts_opened_idx ON quiz_attempts (opened_at);
CREATE INDEX IF NOT EXISTS quiz_attempts_people_idx ON quiz_attempts (quiz, participant) WHERE finished_at IS NOT NULL;

-- По статьям храним суммарное число просмотров и одну оценку на ключ голосования.
CREATE TABLE IF NOT EXISTS blog_views (
	post_id TEXT PRIMARY KEY,
	views BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS blog_ratings (
	post_id TEXT NOT NULL,
	vote_id UUID NOT NULL,
	score SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
	PRIMARY KEY (post_id, vote_id)
);

-- Закрытый профиль. Фото и закладки удаляются вместе с кабинетом.
CREATE TABLE IF NOT EXISTS account_profiles (
	account_id BIGINT PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
	name TEXT NOT NULL DEFAULT '',
	bio TEXT NOT NULL DEFAULT '',
	avatar TEXT NOT NULL DEFAULT 'star',
	cover TEXT NOT NULL DEFAULT '#ffbf00',
	photo BYTEA,
	photo_version UUID,
	saved TEXT[] NOT NULL DEFAULT '{}'
);
