const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/admin/users — list all users
router.get('/users', authenticate, requireRole('admin'), async (req, res, next) => {
    try {
        const { role, search } = req.query;
        let query = 'SELECT id, name, email, role, avatar, streak, is_banned, created_at FROM users WHERE 1=1';
        const params = [];
        let idx = 1;
        if (role) { query += ` AND role = $${idx++}`; params.push(role); }
        if (search) { query += ` AND (name ILIKE $${idx} OR email ILIKE $${idx})`; params.push(`%${search}%`); idx++; }
        query += ' ORDER BY created_at DESC';
        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) { next(err); }
});

// PUT /api/admin/users/:id/role
router.put('/users/:id/role', authenticate, requireRole('admin'), async (req, res, next) => {
    try {
        const { role } = req.body;
        if (!['student', 'instructor', 'admin'].includes(role)) {
            return res.status(400).json({ error: 'Invalid role.' });
        }
        const result = await pool.query(
            'UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, email, role',
            [role, req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'User not found.' });
        res.json(result.rows[0]);
    } catch (err) { next(err); }
});

// PUT /api/admin/users/:id/ban
router.put('/users/:id/ban', authenticate, requireRole('admin'), async (req, res, next) => {
    try {
        const { is_banned } = req.body;
        const result = await pool.query(
            'UPDATE users SET is_banned = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, email, is_banned',
            [is_banned !== false, req.params.id]
        );
        res.json(result.rows[0]);
    } catch (err) { next(err); }
});

// POST /api/admin/announcements
router.post('/announcements', authenticate, requireRole('admin', 'instructor'), async (req, res, next) => {
    try {
        const { title, message, target_role } = req.body;
        const result = await pool.query(
            'INSERT INTO announcements (title, message, author_id, target_role) VALUES ($1, $2, $3, $4) RETURNING *',
            [title, message, req.user.id, target_role || 'all']
        );
        res.status(201).json(result.rows[0]);
    } catch (err) { next(err); }
});

// GET /api/admin/announcements
router.get('/announcements', async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT a.*, u.name as author_name FROM announcements a 
       LEFT JOIN users u ON a.author_id = u.id 
       WHERE a.is_active = true ORDER BY a.created_at DESC LIMIT 20`
        );
        res.json(result.rows);
    } catch (err) { next(err); }
});

// GET /api/admin/stats — platform stats
router.get('/stats', authenticate, requireRole('admin'), async (req, res, next) => {
    try {
        const users = await pool.query("SELECT role, COUNT(*) FROM users GROUP BY role");
        const courses = await pool.query("SELECT COUNT(*) FROM courses");
        const tests = await pool.query("SELECT COUNT(*) FROM tests");
        const attempts = await pool.query("SELECT COUNT(*) FROM test_attempts WHERE status IN ('submitted', 'auto_submitted')");

        res.json({
            users: users.rows.reduce((acc, r) => { acc[r.role] = parseInt(r.count); return acc; }, {}),
            total_courses: parseInt(courses.rows[0].count),
            total_tests: parseInt(tests.rows[0].count),
            total_attempts: parseInt(attempts.rows[0].count)
        });
    } catch (err) { next(err); }
});

module.exports = router;
