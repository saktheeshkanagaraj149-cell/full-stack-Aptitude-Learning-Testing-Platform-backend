const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/progress/course/:courseId — user progress for a course
router.get('/course/:courseId', authenticate, async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT l.id as lesson_id, l.title, l.type, ch.title as chapter_title, ch.id as chapter_id,
              COALESCE(up.completed, false) as completed, up.bookmarked, up.notes, up.last_accessed
       FROM lessons l
       JOIN chapters ch ON l.chapter_id = ch.id
       LEFT JOIN user_progress up ON l.id = up.lesson_id AND up.user_id = $1
       WHERE ch.course_id = $2
       ORDER BY ch.sort_order, l.sort_order`,
            [req.user.id, req.params.courseId]
        );

        const totalLessons = result.rows.length;
        const completedLessons = result.rows.filter(r => r.completed).length;
        const percentage = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

        res.json({ lessons: result.rows, total: totalLessons, completed: completedLessons, percentage });
    } catch (err) {
        next(err);
    }
});

// POST /api/progress/complete — mark lesson as complete
router.post('/complete', authenticate, async (req, res, next) => {
    try {
        const { lesson_id } = req.body;
        await pool.query(
            `INSERT INTO user_progress (user_id, lesson_id, completed, completed_at, last_accessed)
       VALUES ($1, $2, true, NOW(), NOW())
       ON CONFLICT (user_id, lesson_id) 
       DO UPDATE SET completed = true, completed_at = NOW(), last_accessed = NOW()`,
            [req.user.id, lesson_id]
        );
        res.json({ message: 'Lesson marked as complete.' });
    } catch (err) {
        next(err);
    }
});

// POST /api/progress/bookmark
router.post('/bookmark', authenticate, async (req, res, next) => {
    try {
        const { lesson_id, bookmarked } = req.body;
        await pool.query(
            `INSERT INTO user_progress (user_id, lesson_id, bookmarked, last_accessed)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (user_id, lesson_id) 
       DO UPDATE SET bookmarked = $3, last_accessed = NOW()`,
            [req.user.id, lesson_id, bookmarked !== false]
        );
        res.json({ message: 'Bookmark updated.' });
    } catch (err) {
        next(err);
    }
});

// PUT /api/progress/notes
router.put('/notes', authenticate, async (req, res, next) => {
    try {
        const { lesson_id, notes } = req.body;
        await pool.query(
            `INSERT INTO user_progress (user_id, lesson_id, notes, last_accessed)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (user_id, lesson_id) 
       DO UPDATE SET notes = $3, last_accessed = NOW()`,
            [req.user.id, lesson_id, notes]
        );
        res.json({ message: 'Notes saved.' });
    } catch (err) {
        next(err);
    }
});

// GET /api/progress/bookmarks — all bookmarked lessons
router.get('/bookmarks', authenticate, async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT l.id, l.title, l.type, ch.title as chapter_title, c.title as course_title, c.id as course_id
       FROM user_progress up
       JOIN lessons l ON up.lesson_id = l.id
       JOIN chapters ch ON l.chapter_id = ch.id
       JOIN courses c ON ch.course_id = c.id
       WHERE up.user_id = $1 AND up.bookmarked = true
       ORDER BY up.last_accessed DESC`,
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) {
        next(err);
    }
});

// GET /api/progress/continue — last accessed lessons
router.get('/continue', authenticate, async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT l.id, l.title, l.type, ch.title as chapter_title, c.title as course_title, c.id as course_id, up.last_accessed
       FROM user_progress up
       JOIN lessons l ON up.lesson_id = l.id
       JOIN chapters ch ON l.chapter_id = ch.id
       JOIN courses c ON ch.course_id = c.id
       WHERE up.user_id = $1 AND up.completed = false
       ORDER BY up.last_accessed DESC LIMIT 5`,
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) {
        next(err);
    }
});

// GET /api/progress/stats — overall user stats
router.get('/stats', authenticate, async (req, res, next) => {
    try {
        const lessons = await pool.query(
            'SELECT COUNT(*) FILTER (WHERE completed = true) as completed, COUNT(*) as total FROM user_progress WHERE user_id = $1',
            [req.user.id]
        );
        const tests = await pool.query(
            `SELECT COUNT(*) as total, COALESCE(AVG(percentage),0) as avg_score, COALESCE(MAX(percentage),0) as best_score
       FROM test_attempts WHERE user_id = $1 AND status IN ('submitted', 'auto_submitted')`,
            [req.user.id]
        );
        const user = await pool.query('SELECT streak FROM users WHERE id = $1', [req.user.id]);

        res.json({
            lessons_completed: parseInt(lessons.rows[0].completed) || 0,
            total_lessons_started: parseInt(lessons.rows[0].total) || 0,
            tests_taken: parseInt(tests.rows[0].total) || 0,
            avg_score: parseFloat(tests.rows[0].avg_score).toFixed(1),
            best_score: parseFloat(tests.rows[0].best_score).toFixed(1),
            streak: user.rows[0]?.streak || 0
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
