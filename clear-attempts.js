require('dotenv').config();
const { Pool } = require('pg');
const p = new Pool({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    database: process.env.DB_NAME, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, ssl: { rejectUnauthorized: false },
});
p.query("UPDATE test_attempts SET status='abandoned' WHERE status='in_progress'")
    .then(r => { console.log('Cleared', r.rowCount, 'stale attempts'); p.end(); })
    .catch(e => { console.error(e.message); p.end(); });
