/**
 * Engangs-migrering: kopierer `users` og `requests` fra Supabase til Postgres.
 *
 * Bruk:
 *   SUPABASE_PROJECT_URL=https://xxxx.supabase.co \
 *   SUPABASE_SERVICE_KEY=eyJ... \
 *   DATABASE_URL=postgres://innopark:pass@host:5432/innopark \
 *   node scripts/migrate-from-supabase.js
 *
 * - Bruker-id-er (= API-nøkler i snarveiene) bevares uendret.
 * - Passordene kopieres kryptert som de er, så AES_SECRET_KEY må være den samme i ny app.
 * - Trygt å kjøre flere ganger (users: ON CONFLICT DO NOTHING, requests hoppes over hvis de finnes).
 */
import { pool, migrate } from "../lib/db.js";

const SUPABASE_URL = process.env.SUPABASE_PROJECT_URL?.replace(/\/$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY || !process.env.DATABASE_URL) {
	console.error("Mangler SUPABASE_PROJECT_URL, SUPABASE_SERVICE_KEY eller DATABASE_URL");
	process.exit(1);
}

const PAGE = 1000;

const fetchAll = async (table) => {
	const rows = [];
	for (let offset = 0; ; offset += PAGE) {
		const url = `${SUPABASE_URL}/rest/v1/${table}?select=*&order=created_at.asc&limit=${PAGE}&offset=${offset}`;
		const res = await fetch(url, {
			headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
		});
		if (!res.ok) {
			throw new Error(`Henting av ${table} feilet: ${res.status} ${await res.text()}`);
		}
		const page = await res.json();
		rows.push(...page);
		if (page.length < PAGE) break;
	}
	return rows;
};

const main = async () => {
	await migrate();

	const users = await fetchAll("users");
	console.log(`Fant ${users.length} brukere i Supabase`);

	const client = await pool.connect();
	try {
		await client.query("BEGIN");

		let inserted = 0;
		for (const u of users) {
			const { rowCount } = await client.query(
				`INSERT INTO users (id, created_at, username, password, "contractId")
				 VALUES ($1, COALESCE($2::timestamptz, now()), $3, $4, $5)
				 ON CONFLICT (id) DO NOTHING`,
				[String(u.id), u.created_at ?? null, u.username, u.password, u.contractId != null ? String(u.contractId) : null]
			);
			inserted += rowCount;
			console.log(`  ${rowCount ? "+" : "="} ${u.id} (${u.username})`);
		}
		console.log(`Satt inn ${inserted} nye brukere (${users.length - inserted} fantes fra før)`);

		const { rows: existing } = await client.query("SELECT count(*)::int AS n FROM requests");
		if (existing[0].n > 0) {
			console.log(`requests har allerede ${existing[0].n} rader – hopper over`);
		} else {
			let requests = [];
			try {
				requests = await fetchAll("requests");
			} catch (err) {
				console.warn(`Kunne ikke hente requests (${err.message}) – hopper over`);
			}
			const userIds = new Set(users.map((u) => String(u.id)));
			let n = 0;
			for (const r of requests) {
				if (!userIds.has(String(r.user))) continue;
				await client.query(
					`INSERT INTO requests (created_at, "user", type) VALUES (COALESCE($1::timestamptz, now()), $2, $3)`,
					[r.created_at ?? null, String(r.user), r.type]
				);
				n++;
			}
			console.log(`Satt inn ${n} requests`);
		}

		await client.query("COMMIT");
		console.log("Ferdig ✔");
	} catch (err) {
		await client.query("ROLLBACK");
		throw err;
	} finally {
		client.release();
		await pool.end();
	}
};

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
