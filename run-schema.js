// Run schema on Supabase - strips psql-only commands
require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: { rejectUnauthorized: false },
});

async function runSchema() {
    let sql = fs.readFileSync('schema.sql', 'utf8');

    // Remove psql-only commands
    sql = sql.split('\n').filter(line => {
        const trimmed = line.trim();
        return !trimmed.startsWith('DROP DATABASE') &&
            !trimmed.startsWith('CREATE DATABASE') &&
            !trimmed.startsWith('\\c');
    }).join('\n');

    try {
        await pool.query(sql);
        console.log('✅ Schema applied successfully!');
        console.log('✅ Tables + seed data created on Supabase');
    } catch (err) {
        console.error('❌ Error:', err.message);
        if (err.message.includes('already exists')) {
            console.log('ℹ️  Tables may already exist. Try dropping them first or running on a fresh database.');
        }
    } finally {
        await pool.end();
    }
}

runSchema();
