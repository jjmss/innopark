-- Skjema for InnoPark. Kjøres automatisk ved oppstart (idempotent).
-- id = API-nøkkelen brukerne har i snarveiene sine, så den må bevares ved migrering.

CREATE TABLE IF NOT EXISTS users (
	id          text PRIMARY KEY DEFAULT gen_random_uuid()::text,
	created_at  timestamptz NOT NULL DEFAULT now(),
	username    text NOT NULL,
	password    text NOT NULL,
	"contractId" text
);

CREATE TABLE IF NOT EXISTS requests (
	id          bigserial PRIMARY KEY,
	created_at  timestamptz NOT NULL DEFAULT now(),
	"user"      text REFERENCES users(id) ON DELETE CASCADE,
	type        text
);

CREATE INDEX IF NOT EXISTS requests_user_idx ON requests ("user");
