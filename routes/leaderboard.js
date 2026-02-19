const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/leaderboard — global or test-specific leaderboard
router.get('/', async (req, res, next) => {
    try {
        const { test_id, course_id, period, limit } = req.query;
        const maxResults = parseInt(limit) || 20;

        let query = `
      SELECT DISTINCT ON (ta.user_id) 
        ta.user_id, u.name, u.avatar, u.streak,
        ta.score, ta.total_marks, ta.percentage, ta.time_taken_seconds, ta.submitted_at
      FROM test_attempts ta
      JOIN users u ON ta.user_id = u.id
      WHERE ta.status IN ('submitted', 'auto_submitted')
    `;
        const params = [];
        let idx = 1;

        if (test_id) {
            query += ` AND ta.test_id = $${idx++}`;
            params.push(test_id);
        }
        if (course_id) {
            query += ` AND ta.test_id IN (SELECT id FROM tests WHERE course_id = $${idx++})`;
            params.push(course_id);
        }
        if (period === 'weekly') {
            query += ` AND ta.submitted_at >= NOW() - INTERVAL '7 days'`;
        } else if (period === 'monthly') {
            query += ` AND ta.submitted_at >= NOW() - INTERVAL '30 days'`;
        }

        query += ` ORDER BY ta.user_id, ta.percentage DESC, ta.time_taken_seconds ASC`;

        // Wrap in subquery to sort and limit
        query = `SELECT *, ROW_NUMBER() OVER (ORDER BY percentage DESC, time_taken_seconds ASC) as rank 
             FROM (${query}) sub LIMIT $${idx}`;
        params.push(maxResults);

        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        next(err);
    }
});

// GET /api/leaderboard/my-rank — current user's rank
router.get('/my-rank', authenticate, async (req, res, next) => {
    try {
        const { test_id } = req.query;
        let testFilter = '';
        const params = [req.user.id];

        if (test_id) {
            testFilter = 'AND ta.test_id = $2';
            params.push(test_id);
        }

        const result = await pool.query(
            `SELECT user_id, score, percentage,
        RANK() OVER (ORDER BY percentage DESC, time_taken_seconds ASC) as rank
       FROM (
         SELECT DISTINCT ON (ta.user_id) ta.user_id, ta.score, ta.percentage, ta.time_taken_seconds
         FROM test_attempts ta
         WHERE ta.status IN ('submitted', 'auto_submitted') ${testFilter}
         ORDER BY ta.user_id, ta.percentage DESC
       ) sub`,
            params
        );

        const myRow = result.rows.find(r => r.user_id === req.user.id);
        res.json({
            rank: myRow ? parseInt(myRow.rank) : null,
            total_participants: result.rows.length,
            score: myRow?.score || 0,
            percentage: myRow?.percentage || 0
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
