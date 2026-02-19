const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const { authenticate, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
    try {
        const { name, email, password, role } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ error: 'Name, email, and password are required.' });
        }

        const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: 'Email already registered.' });
        }

        const password_hash = await bcrypt.hash(password, 10);
        const userRole = role && ['student', 'instructor'].includes(role) ? role : 'student';

        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash, role) 
       VALUES ($1, $2, $3, $4) 
       RETURNING id, name, email, role, avatar, streak, created_at`,
            [name, email, password_hash, userRole]
        );

        const user = result.rows[0];
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({ user, token });
    } catch (err) {
        next(err);
    }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const user = result.rows[0];
        if (user.is_banned) {
            return res.status(403).json({ error: 'Your account has been suspended.' });
        }

        const validPassword = await bcrypt.compare(password, user.password_hash);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        // Update streak
        const today = new Date().toISOString().split('T')[0];
        const lastLogin = user.last_login_date ? new Date(user.last_login_date).toISOString().split('T')[0] : null;
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

        let newStreak = user.streak;
        if (lastLogin === yesterday) {
            newStreak += 1;
        } else if (lastLogin !== today) {
            newStreak = 1;
        }

        await pool.query(
            'UPDATE users SET last_login_date = CURRENT_DATE, streak = $1 WHERE id = $2',
            [newStreak, user.id]
        );

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        const { password_hash, ...userWithoutPassword } = user;
        userWithoutPassword.streak = newStreak;

        res.json({ user: userWithoutPassword, token });
    } catch (err) {
        next(err);
    }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT u.id, u.name, u.email, u.role, u.avatar, u.streak, u.created_at, u.last_login_date,
              COALESCE(json_agg(json_build_object('id', b.id, 'name', b.name, 'icon', b.icon, 'earned_at', ub.earned_at)) 
              FILTER (WHERE b.id IS NOT NULL), '[]') AS badges
       FROM users u
       LEFT JOIN user_badges ub ON u.id = ub.user_id
       LEFT JOIN badges b ON ub.badge_id = b.id
       WHERE u.id = $1
       GROUP BY u.id`,
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// PUT /api/auth/profile
router.put('/profile', authenticate, async (req, res, next) => {
    try {
        const { name, avatar } = req.body;
        const updates = [];
        const values = [];
        let idx = 1;

        if (name) { updates.push(`name = $${idx++}`); values.push(name); }
        if (avatar) { updates.push(`avatar = $${idx++}`); values.push(avatar); }
        updates.push(`updated_at = NOW()`);

        if (values.length === 0) {
            return res.status(400).json({ error: 'Nothing to update.' });
        }

        values.push(req.user.id);
        const result = await pool.query(
            `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx} 
       RETURNING id, name, email, role, avatar, streak, created_at`,
            values
        );

        res.json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
