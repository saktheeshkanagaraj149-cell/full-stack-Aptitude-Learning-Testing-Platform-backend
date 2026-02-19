const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/tests — list all published tests
router.get('/', async (req, res, next) => {
    try {
        const { course_id } = req.query;
        let query = `
      SELECT t.*, c.title as course_title, u.name as instructor_name,
        (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) as question_count,
        (SELECT COUNT(*) FROM test_attempts ta WHERE ta.test_id = t.id AND ta.status = 'submitted') as attempt_count
      FROM tests t
      LEFT JOIN courses c ON t.course_id = c.id
      LEFT JOIN users u ON t.instructor_id = u.id
      WHERE t.is_published = true
    `;
        const params = [];
        if (course_id) {
            query += ' AND t.course_id = $1';
            params.push(course_id);
        }
        query += ' ORDER BY t.created_at DESC';
        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        next(err);
    }
});

// GET /api/tests/:id — test detail with questions (for instructors/admin, or during attempt)
router.get('/:id', authenticate, async (req, res, next) => {
    try {
        const testResult = await pool.query('SELECT * FROM tests WHERE id = $1', [req.params.id]);
        if (testResult.rows.length === 0) return res.status(404).json({ error: 'Test not found.' });

        const test = testResult.rows[0];

        // Only include questions for instructor/admin or if student has an active attempt
        if (['instructor', 'admin'].includes(req.user.role)) {
            const questions = await pool.query(
                'SELECT * FROM questions WHERE test_id = $1 ORDER BY sort_order', [req.params.id]
            );
            test.questions = questions.rows;
        }

        // Check if current user has active attempt
        const activeAttempt = await pool.query(
            `SELECT id FROM test_attempts WHERE user_id = $1 AND test_id = $2 AND status = 'in_progress'`,
            [req.user.id, req.params.id]
        );
        test.has_active_attempt = activeAttempt.rows.length > 0;
        test.active_attempt_id = activeAttempt.rows[0]?.id || null;

        // Check past attempts count
        const pastAttempts = await pool.query(
            `SELECT COUNT(*) FROM test_attempts WHERE user_id = $1 AND test_id = $2 AND status IN ('submitted', 'auto_submitted')`,
            [req.user.id, req.params.id]
        );
        test.past_attempt_count = parseInt(pastAttempts.rows[0].count);

        res.json(test);
    } catch (err) {
        next(err);
    }
});

// POST /api/tests — create test (instructor/admin)
router.post('/', authenticate, requireRole('instructor', 'admin'), async (req, res, next) => {
    try {
        const { title, description, course_id, time_limit_minutes, negative_marking, randomize_questions, randomize_options, sections, total_marks, pass_percentage, webcam_required, max_warnings, timer_type } = req.body;
        if (!title) return res.status(400).json({ error: 'Title is required.' });

        const result = await pool.query(
            `INSERT INTO tests (title, description, course_id, instructor_id, time_limit_minutes, negative_marking, randomize_questions, randomize_options, sections, total_marks, pass_percentage, webcam_required, max_warnings, timer_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
            [title, description, course_id, req.user.id, time_limit_minutes || 30, negative_marking || 0, randomize_questions !== false, randomize_options !== false, JSON.stringify(sections || []), total_marks || 0, pass_percentage || 40, webcam_required || false, max_warnings || 3, timer_type || 'full']
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// PUT /api/tests/:id
router.put('/:id', authenticate, requireRole('instructor', 'admin'), async (req, res, next) => {
    try {
        const { title, description, time_limit_minutes, negative_marking, randomize_questions, randomize_options, sections, total_marks, pass_percentage, is_published, webcam_required, max_warnings } = req.body;
        const result = await pool.query(
            `UPDATE tests SET title=COALESCE($1,title), description=COALESCE($2,description), 
       time_limit_minutes=COALESCE($3,time_limit_minutes), negative_marking=COALESCE($4,negative_marking),
       randomize_questions=COALESCE($5,randomize_questions), randomize_options=COALESCE($6,randomize_options),
       sections=COALESCE($7,sections), total_marks=COALESCE($8,total_marks), 
       pass_percentage=COALESCE($9,pass_percentage), is_published=COALESCE($10,is_published),
       webcam_required=COALESCE($11,webcam_required), max_warnings=COALESCE($12,max_warnings),
       updated_at=NOW() WHERE id=$13 RETURNING *`,
            [title, description, time_limit_minutes, negative_marking, randomize_questions, randomize_options, sections ? JSON.stringify(sections) : null, total_marks, pass_percentage, is_published, webcam_required, max_warnings, req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'Test not found.' });
        res.json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// DELETE /api/tests/:id
router.delete('/:id', authenticate, requireRole('admin'), async (req, res, next) => {
    try {
        await pool.query('DELETE FROM tests WHERE id = $1', [req.params.id]);
        res.json({ message: 'Test deleted.' });
    } catch (err) {
        next(err);
    }
});

// ===== QUESTIONS =====

// POST /api/tests/:testId/questions
router.post('/:testId/questions', authenticate, requireRole('instructor', 'admin'), async (req, res, next) => {
    try {
        const { section, question_text, question_type, options, correct_answer, explanation, difficulty, marks, sort_order } = req.body;
        const result = await pool.query(
            `INSERT INTO questions (test_id, section, question_text, question_type, options, correct_answer, explanation, difficulty, marks, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
            [req.params.testId, section || 'general', question_text, question_type || 'mcq', JSON.stringify(options || []), JSON.stringify(correct_answer), explanation, difficulty || 'medium', marks || 1, sort_order || 0]
        );

        // Update total marks on test
        await pool.query(
            `UPDATE tests SET total_marks = (SELECT COALESCE(SUM(marks),0) FROM questions WHERE test_id = $1) WHERE id = $1`,
            [req.params.testId]
        );

        res.status(201).json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// POST /api/tests/:testId/questions/bulk — CSV-like bulk import
router.post('/:testId/questions/bulk', authenticate, requireRole('instructor', 'admin'), async (req, res, next) => {
    try {
        const { questions } = req.body;
        if (!Array.isArray(questions)) return res.status(400).json({ error: 'questions must be an array.' });

        const inserted = [];
        for (const q of questions) {
            const result = await pool.query(
                `INSERT INTO questions (test_id, section, question_text, question_type, options, correct_answer, explanation, difficulty, marks, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
                [req.params.testId, q.section || 'general', q.question_text, q.question_type || 'mcq', JSON.stringify(q.options || []), JSON.stringify(q.correct_answer), q.explanation, q.difficulty || 'medium', q.marks || 1, q.sort_order || 0]
            );
            inserted.push(result.rows[0]);
        }

        await pool.query(
            `UPDATE tests SET total_marks = (SELECT COALESCE(SUM(marks),0) FROM questions WHERE test_id = $1) WHERE id = $1`,
            [req.params.testId]
        );

        res.status(201).json({ message: `${inserted.length} questions imported.`, questions: inserted });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
