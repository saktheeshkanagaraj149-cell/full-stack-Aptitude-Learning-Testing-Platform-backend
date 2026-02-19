const express = require('express');
const { pool } = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// POST /api/attempts/start — Start a test attempt
router.post('/start', authenticate, async (req, res, next) => {
    try {
        const { test_id, device_fingerprint } = req.body;
        if (!test_id) return res.status(400).json({ error: 'test_id is required.' });

        // Check for existing active attempt
        const existing = await pool.query(
            `SELECT id FROM test_attempts WHERE user_id = $1 AND test_id = $2 AND status = 'in_progress'`,
            [req.user.id, test_id]
        );
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: 'You already have an active attempt.', attempt_id: existing.rows[0].id });
        }

        // Check for multi-device session (same user, different fingerprint, active attempt)
        const multiDevice = await pool.query(
            `SELECT id FROM test_attempts WHERE user_id = $1 AND status = 'in_progress' AND device_fingerprint != $2`,
            [req.user.id, device_fingerprint || '']
        );
        if (multiDevice.rows.length > 0) {
            return res.status(403).json({ error: 'Active session detected on another device.' });
        }

        // Get test and questions
        const test = await pool.query('SELECT * FROM tests WHERE id = $1', [test_id]);
        if (test.rows.length === 0) return res.status(404).json({ error: 'Test not found.' });

        const questions = await pool.query(
            'SELECT id, section, question_text, question_type, options, difficulty, marks, sort_order FROM questions WHERE test_id = $1 ORDER BY sort_order',
            [test_id]
        );

        let questionList = questions.rows;

        // Randomize question order if enabled
        let questionOrder = questionList.map(q => q.id);
        if (test.rows[0].randomize_questions) {
            questionOrder = shuffleArray([...questionOrder]);
        }

        // Randomize options if enabled
        if (test.rows[0].randomize_options) {
            questionList = questionList.map(q => {
                if (Array.isArray(q.options)) {
                    q.options = shuffleArray([...q.options]);
                }
                return q;
            });
        }

        // Create attempt
        const attempt = await pool.query(
            `INSERT INTO test_attempts (user_id, test_id, question_order, device_fingerprint, total_marks)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
            [req.user.id, test_id, JSON.stringify(questionOrder), device_fingerprint || '', test.rows[0].total_marks]
        );

        res.status(201).json({
            attempt: attempt.rows[0],
            test: test.rows[0],
            questions: questionList,
            question_order: questionOrder
        });
    } catch (err) {
        next(err);
    }
});

// PUT /api/attempts/:id/answer — Save answer for a question
router.put('/:id/answer', authenticate, async (req, res, next) => {
    try {
        const { question_id, answer, flagged } = req.body;

        const attempt = await pool.query(
            `SELECT * FROM test_attempts WHERE id = $1 AND user_id = $2 AND status = 'in_progress'`,
            [req.params.id, req.user.id]
        );
        if (attempt.rows.length === 0) return res.status(404).json({ error: 'Active attempt not found.' });

        const answers = attempt.rows[0].answers || {};
        answers[question_id] = { answer, flagged: flagged || false, answered_at: new Date().toISOString() };

        await pool.query(
            'UPDATE test_attempts SET answers = $1 WHERE id = $2',
            [JSON.stringify(answers), req.params.id]
        );

        res.json({ message: 'Answer saved.' });
    } catch (err) {
        next(err);
    }
});

// PUT /api/attempts/:id/warning — Log anti-cheat warning
router.put('/:id/warning', authenticate, async (req, res, next) => {
    try {
        const { type, details } = req.body;

        const attempt = await pool.query(
            `SELECT * FROM test_attempts WHERE id = $1 AND user_id = $2 AND status = 'in_progress'`,
            [req.params.id, req.user.id]
        );
        if (attempt.rows.length === 0) return res.status(404).json({ error: 'Active attempt not found.' });

        const warningLog = attempt.rows[0].warning_log || [];
        warningLog.push({ type, details, timestamp: new Date().toISOString() });
        const warnings = attempt.rows[0].warnings + 1;

        // Get test max warnings
        const test = await pool.query('SELECT max_warnings FROM tests WHERE id = $1', [attempt.rows[0].test_id]);
        const maxWarnings = test.rows[0]?.max_warnings || 3;

        let status = 'in_progress';
        if (warnings >= maxWarnings) {
            status = 'auto_submitted';
        }

        await pool.query(
            'UPDATE test_attempts SET warnings = $1, warning_log = $2, status = $3 WHERE id = $4',
            [warnings, JSON.stringify(warningLog), status, req.params.id]
        );

        res.json({ warnings, max_warnings: maxWarnings, auto_submitted: status === 'auto_submitted' });
    } catch (err) {
        next(err);
    }
});

// POST /api/attempts/:id/submit — Submit test
router.post('/:id/submit', authenticate, async (req, res, next) => {
    try {
        const { answers: finalAnswers, time_taken_seconds } = req.body;

        const attempt = await pool.query(
            `SELECT * FROM test_attempts WHERE id = $1 AND user_id = $2`,
            [req.params.id, req.user.id]
        );
        if (attempt.rows.length === 0) return res.status(404).json({ error: 'Attempt not found.' });
        if (attempt.rows[0].status !== 'in_progress') {
            return res.status(400).json({ error: 'This attempt has already been submitted.' });
        }

        // Normalize final answers from frontend (flat format: {qId: 'A'})
        // into the expected object format: {qId: {answer: 'A', flagged: false}}
        const normalizedFinal = {};
        if (finalAnswers) {
            for (const [qId, val] of Object.entries(finalAnswers)) {
                if (val && typeof val === 'object' && 'answer' in val) {
                    normalizedFinal[qId] = val; // already in correct format
                } else {
                    normalizedFinal[qId] = { answer: val, flagged: false, answered_at: new Date().toISOString() };
                }
            }
        }

        // Merge DB-stored answers with normalized final answers
        const allAnswers = { ...(attempt.rows[0].answers || {}), ...normalizedFinal };

        // Get questions with correct answers
        const questions = await pool.query(
            'SELECT * FROM questions WHERE test_id = $1',
            [attempt.rows[0].test_id]
        );

        const test = await pool.query('SELECT * FROM tests WHERE id = $1', [attempt.rows[0].test_id]);
        const negativeMarking = parseFloat(test.rows[0].negative_marking) || 0;

        // Calculate score
        let score = 0;
        let totalMarks = 0;
        const breakdown = {};

        for (const q of questions.rows) {
            totalMarks += parseFloat(q.marks);
            const studentAnswer = allAnswers[q.id];
            const section = q.section || 'general';

            if (!breakdown[section]) {
                breakdown[section] = { total: 0, correct: 0, incorrect: 0, unanswered: 0, score: 0, totalMarks: 0 };
            }
            breakdown[section].total++;
            breakdown[section].totalMarks += parseFloat(q.marks);

            if (!studentAnswer || !studentAnswer.answer) {
                breakdown[section].unanswered++;
                continue;
            }

            // Resolve letter-based answers (A/B/C/D) to actual option text
            let resolvedAnswer = studentAnswer.answer;
            if (q.question_type === 'mcq' && Array.isArray(q.options) && typeof resolvedAnswer === 'string' && /^[A-Z]$/.test(resolvedAnswer)) {
                const optIndex = resolvedAnswer.charCodeAt(0) - 65;
                if (optIndex >= 0 && optIndex < q.options.length) {
                    const opt = q.options[optIndex];
                    resolvedAnswer = typeof opt === 'object' ? opt.text : opt;
                }
            }

            const isCorrect = JSON.stringify(resolvedAnswer) === JSON.stringify(q.correct_answer);
            if (isCorrect) {
                score += parseFloat(q.marks);
                breakdown[section].correct++;
                breakdown[section].score += parseFloat(q.marks);
            } else {
                score -= negativeMarking;
                breakdown[section].incorrect++;
                breakdown[section].score -= negativeMarking;
            }
        }

        score = Math.max(0, score);
        const percentage = totalMarks > 0 ? (score / totalMarks) * 100 : 0;

        // Update attempt
        await pool.query(
            `UPDATE test_attempts 
       SET score = $1, total_marks = $2, percentage = $3, answers = $4, 
           submitted_at = NOW(), status = 'submitted', time_taken_seconds = $5
       WHERE id = $6`,
            [score, totalMarks, percentage.toFixed(2), JSON.stringify(allAnswers), time_taken_seconds || 0, req.params.id]
        );

        // Calculate percentile
        const allScores = await pool.query(
            `SELECT score FROM test_attempts WHERE test_id = $1 AND status IN ('submitted', 'auto_submitted') ORDER BY score`,
            [attempt.rows[0].test_id]
        );
        const scoresBelow = allScores.rows.filter(s => parseFloat(s.score) < score).length;
        const percentile = allScores.rows.length > 0 ? (scoresBelow / allScores.rows.length) * 100 : 100;

        // Update leaderboard
        await pool.query(
            `INSERT INTO leaderboard (user_id, test_id, course_id, score, percentage, percentile, period)
       VALUES ($1, $2, $3, $4, $5, $6, 'alltime')
       ON CONFLICT DO NOTHING`,
            [req.user.id, attempt.rows[0].test_id, test.rows[0].course_id, score, percentage.toFixed(2), percentile.toFixed(2)]
        );

        res.json({
            score,
            total_marks: totalMarks,
            percentage: parseFloat(percentage.toFixed(2)),
            percentile: parseFloat(percentile.toFixed(2)),
            breakdown,
            total_questions: questions.rows.length,
            answered: Object.keys(allAnswers).filter(k => allAnswers[k]?.answer).length
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/attempts/:id/review — Review attempt with correct answers
router.get('/:id/review', authenticate, async (req, res, next) => {
    try {
        const attempt = await pool.query(
            `SELECT ta.*, t.title as test_title, t.negative_marking, t.time_limit_minutes
       FROM test_attempts ta JOIN tests t ON ta.test_id = t.id
       WHERE ta.id = $1 AND (ta.user_id = $2 OR $3 IN ('admin', 'instructor'))`,
            [req.params.id, req.user.id, req.user.role]
        );
        if (attempt.rows.length === 0) return res.status(404).json({ error: 'Attempt not found.' });

        const questions = await pool.query(
            'SELECT * FROM questions WHERE test_id = $1 ORDER BY sort_order',
            [attempt.rows[0].test_id]
        );

        const answers = attempt.rows[0].answers || {};
        const review = questions.rows.map(q => {
            const studentAns = answers[q.id]?.answer || null;
            // Resolve letter-based answers to option text for comparison
            let resolvedAns = studentAns;
            if (studentAns && q.question_type === 'mcq' && Array.isArray(q.options) && typeof studentAns === 'string' && /^[A-Z]$/.test(studentAns)) {
                const optIndex = studentAns.charCodeAt(0) - 65;
                if (optIndex >= 0 && optIndex < q.options.length) {
                    const opt = q.options[optIndex];
                    resolvedAns = typeof opt === 'object' ? opt.text : opt;
                }
            }
            return {
                ...q,
                student_answer: studentAns,
                is_correct: resolvedAns ? JSON.stringify(resolvedAns) === JSON.stringify(q.correct_answer) : false,
                was_flagged: answers[q.id]?.flagged || false
            };
        });

        res.json({
            attempt: attempt.rows[0],
            questions: review
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/attempts/my — List user's attempts
router.get('/my/list', authenticate, async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT ta.id, ta.test_id, ta.score, ta.total_marks, ta.percentage, ta.status, ta.submitted_at, ta.time_taken_seconds,
              t.title as test_title, t.time_limit_minutes
       FROM test_attempts ta JOIN tests t ON ta.test_id = t.id
       WHERE ta.user_id = $1
       ORDER BY ta.created_at DESC`,
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) {
        next(err);
    }
});

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

module.exports = router;
