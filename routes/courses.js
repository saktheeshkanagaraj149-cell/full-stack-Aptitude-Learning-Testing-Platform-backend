const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/courses — list all courses
router.get('/', async (req, res, next) => {
    try {
        const { category, difficulty, search } = req.query;
        let query = `
      SELECT c.*, u.name as instructor_name,
        (SELECT COUNT(*) FROM chapters ch WHERE ch.course_id = c.id) as chapter_count,
        (SELECT COUNT(*) FROM lessons l JOIN chapters ch ON l.chapter_id = ch.id WHERE ch.course_id = c.id) as lesson_count
      FROM courses c
      LEFT JOIN users u ON c.instructor_id = u.id
      WHERE c.is_published = true
    `;
        const params = [];
        let idx = 1;

        if (category) {
            query += ` AND c.category = $${idx++}`;
            params.push(category);
        }
        if (difficulty) {
            query += ` AND c.difficulty = $${idx++}`;
            params.push(difficulty);
        }
        if (search) {
            query += ` AND (c.title ILIKE $${idx} OR c.description ILIKE $${idx})`;
            params.push(`%${search}%`);
            idx++;
        }
        query += ' ORDER BY c.created_at DESC';

        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        next(err);
    }
});

// GET /api/courses/:id — course detail with chapters & lessons
router.get('/:id', async (req, res, next) => {
    try {
        const courseResult = await pool.query(
            `SELECT c.*, u.name as instructor_name 
       FROM courses c LEFT JOIN users u ON c.instructor_id = u.id 
       WHERE c.id = $1`, [req.params.id]
        );
        if (courseResult.rows.length === 0) {
            return res.status(404).json({ error: 'Course not found.' });
        }

        const chapters = await pool.query(
            `SELECT ch.*, 
        (SELECT json_agg(l ORDER BY l.sort_order) FROM lessons l WHERE l.chapter_id = ch.id) as lessons
       FROM chapters ch 
       WHERE ch.course_id = $1 
       ORDER BY ch.sort_order`, [req.params.id]
        );

        const course = courseResult.rows[0];
        course.chapters = chapters.rows;

        res.json(course);
    } catch (err) {
        next(err);
    }
});

// POST /api/courses — create course (instructor/admin)
router.post('/', authenticate, requireRole('instructor', 'admin'), async (req, res, next) => {
    try {
        const { title, category, description, thumbnail, difficulty } = req.body;
        if (!title || !category) {
            return res.status(400).json({ error: 'Title and category are required.' });
        }

        const result = await pool.query(
            `INSERT INTO courses (title, category, description, thumbnail, instructor_id, difficulty) 
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [title, category, description || '', thumbnail || '/thumbnails/default.png', req.user.id, difficulty || 'beginner']
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// PUT /api/courses/:id
router.put('/:id', authenticate, requireRole('instructor', 'admin'), async (req, res, next) => {
    try {
        const { title, category, description, thumbnail, difficulty, is_published } = req.body;
        const result = await pool.query(
            `UPDATE courses 
       SET title = COALESCE($1, title), category = COALESCE($2, category), 
           description = COALESCE($3, description), thumbnail = COALESCE($4, thumbnail),
           difficulty = COALESCE($5, difficulty), is_published = COALESCE($6, is_published),
           updated_at = NOW()
       WHERE id = $7 RETURNING *`,
            [title, category, description, thumbnail, difficulty, is_published, req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'Course not found.' });
        res.json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// DELETE /api/courses/:id
router.delete('/:id', authenticate, requireRole('admin'), async (req, res, next) => {
    try {
        await pool.query('DELETE FROM courses WHERE id = $1', [req.params.id]);
        res.json({ message: 'Course deleted.' });
    } catch (err) {
        next(err);
    }
});

// ===== CHAPTERS =====

// POST /api/courses/:courseId/chapters
router.post('/:courseId/chapters', authenticate, requireRole('instructor', 'admin'), async (req, res, next) => {
    try {
        const { title, sort_order } = req.body;
        const result = await pool.query(
            'INSERT INTO chapters (course_id, title, sort_order) VALUES ($1, $2, $3) RETURNING *',
            [req.params.courseId, title, sort_order || 0]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// PUT /api/courses/chapters/:id
router.put('/chapters/:id', authenticate, requireRole('instructor', 'admin'), async (req, res, next) => {
    try {
        const { title, sort_order } = req.body;
        const result = await pool.query(
            'UPDATE chapters SET title = COALESCE($1, title), sort_order = COALESCE($2, sort_order) WHERE id = $3 RETURNING *',
            [title, sort_order, req.params.id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// ===== LESSONS =====

// GET /api/courses/lessons/:id
router.get('/lessons/:id', async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT l.*, ch.title as chapter_title, ch.course_id,
        (SELECT title FROM lessons WHERE chapter_id = l.chapter_id AND sort_order = l.sort_order - 1 LIMIT 1) as prev_lesson_title,
        (SELECT id FROM lessons WHERE chapter_id = l.chapter_id AND sort_order = l.sort_order - 1 LIMIT 1) as prev_lesson_id,
        (SELECT title FROM lessons WHERE chapter_id = l.chapter_id AND sort_order = l.sort_order + 1 LIMIT 1) as next_lesson_title,
        (SELECT id FROM lessons WHERE chapter_id = l.chapter_id AND sort_order = l.sort_order + 1 LIMIT 1) as next_lesson_id
       FROM lessons l 
       JOIN chapters ch ON l.chapter_id = ch.id
       WHERE l.id = $1`,
            [req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'Lesson not found.' });
        res.json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

// POST /api/courses/:chapterId/lessons
router.post('/:chapterId/lessons', authenticate, requireRole('instructor', 'admin'), async (req, res, next) => {
    try {
        const { title, content, type, video_url, sort_order, duration_minutes } = req.body;
        const result = await pool.query(
            `INSERT INTO lessons (chapter_id, title, content, type, video_url, sort_order, duration_minutes) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [req.params.chapterId, title, content || '', type || 'text', video_url, sort_order || 0, duration_minutes || 10]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
