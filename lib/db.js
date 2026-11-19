import pg from "pg";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { decrypt, encrypt } from "./encryption.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const pool = new pg.Pool({
	connectionString: process.env.DATABASE_URL,
	ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});

pool.on("error", (err) => {
	console.error("Postgres pool error", err);
});

export const migrate = async () => {
	const sql = await fs.readFile(path.join(__dirname, "..", "db", "schema.sql"), "utf8");
	await pool.query(sql);
};

export const getUserByApiKey = async (apiKey) => {
	if (!apiKey) {
		return null;
	}

	try {
		const { rows } = await pool.query("SELECT * FROM users WHERE id = $1 LIMIT 1", [String(apiKey)]);
		const user = rows[0];
		if (!user) {
			return null;
		}

		user.password = decrypt(user.password);
		return user;
	} catch (err) {
		console.error("getUserByApiKey failed", err);
		return null;
	}
};

export const createUser = async ({ username, password, contractId }) => {
	const { rows } = await pool.query(
		`INSERT INTO users (username, password, "contractId") VALUES ($1, $2, $3) RETURNING *`,
		[username, encrypt(password), String(contractId)]
	);
	return rows[0];
};

export const request = async (apiKey, type) => {
	try {
		await pool.query(`INSERT INTO requests ("user", type) VALUES ($1, $2)`, [apiKey, type]);
	} catch (err) {
		console.error("Failed to log request", err);
	}
};

export default pool;
