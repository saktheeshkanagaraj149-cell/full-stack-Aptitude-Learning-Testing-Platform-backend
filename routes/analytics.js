const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/analytics/performance — user performance over time
router.get('/performance', authenticate, async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT ta.id, ta.score, ta.total_marks, ta.percentage, ta.submitted_at, ta.time_taken_seconds,
              t.title as test_title, t.time_limit_minutes,
              COALESCE(json_agg(DISTINCT q.section) FILTER (WHERE q.section IS NOT NULL), '[]') as sections
       FROM test_attempts ta
       JOIN tests t ON ta.test_id = t.id
       LEFT JOIN questions q ON q.test_id = t.id
       WHERE ta.user_id = $1 AND ta.status IN ('submitted', 'auto_submitted')
       GROUP BY ta.id, t.title, t.time_limit_minutes
       ORDER BY ta.submitted_at ASC`,
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) { next(err); }
});

// GET /api/analytics/weak-areas — identify weak subjects
router.get('/weak-areas', authenticate, async (req, res, next) => {
    try {
        const attempts = await pool.query(
            `SELECT ta.answers, ta.test_id FROM test_attempts ta 
       WHERE ta.user_id = $1 AND ta.status IN ('submitted', 'auto_submitted')`,
            [req.user.id]
        );

        const sectionStats = {};
        for (const attempt of attempts.rows) {
            const questions = await pool.query(
                'SELECT id, section, correct_answer, difficulty, question_type, options FROM questions WHERE test_id = $1',
                [attempt.test_id]
            );
            const answers = attempt.answers || {};
            for (const q of questions.rows) {
                const section = q.section || 'general';
                if (!sectionStats[section]) sectionStats[section] = { total: 0, correct: 0, incorrect: 0 };
                sectionStats[section].total++;
                const studentAns = answers[q.id];
                if (studentAns?.answer) {
                    let resolvedAns = studentAns.answer;
                    if (q.question_type === 'mcq' && Array.isArray(q.options) && typeof resolvedAns === 'string' && /^[A-Z]$/.test(resolvedAns)) {
                        const optIndex = resolvedAns.charCodeAt(0) - 65;
                        if (optIndex >= 0 && optIndex < q.options.length) {
                            const opt = q.options[optIndex];
                            resolvedAns = typeof opt === 'object' ? opt.text : opt;
                        }
                    }
                    if (JSON.stringify(resolvedAns) === JSON.stringify(q.correct_answer)) {
                        sectionStats[section].correct++;
                    } else {
                        sectionStats[section].incorrect++;
                    }
                }
            }
        }

        const weakAreas = Object.entries(sectionStats)
            .map(([section, stats]) => ({
                section,
                ...stats,
                accuracy: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0
            }))
            .sort((a, b) => a.accuracy - b.accuracy);

        res.json(weakAreas);
    } catch (err) { next(err); }
});

// GET /api/analytics/student/:userId — admin/instructor view of student
router.get('/student/:userId', authenticate, async (req, res, next) => {
    try {
        if (req.user.role === 'student' && req.user.id !== req.params.userId) {
            return res.status(403).json({ error: 'Access denied.' });
        }

        const user = await pool.query(
            'SELECT id, name, email, role, streak, created_at FROM users WHERE id = $1',
            [req.params.userId]
        );
        if (user.rows.length === 0) return res.status(404).json({ error: 'User not found.' });

        const attempts = await pool.query(
            `SELECT ta.*, t.title as test_title
       FROM test_attempts ta JOIN tests t ON ta.test_id = t.id
       WHERE ta.user_id = $1 AND ta.status IN ('submitted', 'auto_submitted')
       ORDER BY ta.submitted_at DESC`,
            [req.params.userId]
        );

        const progress = await pool.query(
            `SELECT c.title as course_title, c.id as course_id,
              COUNT(l.id) as total_lessons,
              COUNT(up.id) FILTER (WHERE up.completed = true) as completed_lessons
       FROM courses c
       JOIN chapters ch ON ch.course_id = c.id
       JOIN lessons l ON l.chapter_id = ch.id
       LEFT JOIN user_progress up ON up.lesson_id = l.id AND up.user_id = $1
       GROUP BY c.id, c.title`,
            [req.params.userId]
        );

        res.json({
            user: user.rows[0],
            attempts: attempts.rows,
            course_progress: progress.rows
        });
    } catch (err) { next(err); }
});

module.exports = router;
