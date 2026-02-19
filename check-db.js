require('dotenv').config();
const { Pool } = require('pg');
const p = new Pool({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    database: process.env.DB_NAME, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, ssl: { rejectUnauthorized: false },
});
async function check() {
    const q = await p.query('SELECT test_id, count(*) as cnt FROM questions GROUP BY test_id');
    console.log('\n=== QUESTIONS PER TEST ===');
    q.rows.forEach(r => console.log(`  Test ${r.test_id}: ${r.cnt} questions`));

    const t = await p.query('SELECT id, title, time_limit_minutes, total_marks FROM tests');
    console.log('\n=== TESTS ===');
    t.rows.forEach(r => console.log(`  ${r.title} | ${r.time_limit_minutes} min | ${r.total_marks} marks`));

    const a = await p.query("SELECT id, status, test_id FROM test_attempts WHERE status='in_progress'");
    console.log('\n=== ACTIVE ATTEMPTS ===');
    console.log(`  ${a.rows.length} in_progress attempts`);

    const sample = await p.query('SELECT id, question_text, question_type FROM questions LIMIT 3');
    console.log('\n=== SAMPLE QUESTIONS ===');
    sample.rows.forEach(r => console.log(`  [${r.question_type}] ${r.question_text.substring(0, 60)}...`));

    await p.end();
}
check();
