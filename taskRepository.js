const { Pool } = require("pg");

// One shared pool lets Express reuse PostgreSQL connections efficiently.
const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function getAll() {
  const { rows } = await pool.query(
    "SELECT id, title, done FROM tasks ORDER BY id"
  );
  return rows;
}

async function getById(id) {
  const { rows } = await pool.query(
    "SELECT id, title, done FROM tasks WHERE id = $1",
    [id]
  );
  return rows[0];
}

async function create(title, done) {
  const { rows } = await pool.query(
    "INSERT INTO tasks (title, done) VALUES ($1, $2) RETURNING id, title, done",
    [title, done]
  );
  return rows[0];
}

async function update(id, title, done) {
  const { rows } = await pool.query(
    "UPDATE tasks SET title = $1, done = $2 WHERE id = $3 RETURNING id, title, done",
    [title, done, id]
  );
  return rows[0];
}

async function remove(id) {
  const result = await pool.query("DELETE FROM tasks WHERE id = $1", [id]);
  return result.rowCount > 0;
}

module.exports = { getAll, getById, create, update, remove };
