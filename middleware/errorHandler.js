const errorHandler = (err, req, res, next) => {
    console.error('Error:', err.message);
    console.error('Stack:', err.stack);

    if (err.name === 'ValidationError') {
        return res.status(400).json({ error: err.message });
    }

    if (err.code === '23505') {
        return res.status(409).json({ error: 'A record with this information already exists.' });
    }

    if (err.code === '23503') {
        return res.status(400).json({ error: 'Referenced record does not exist.' });
    }

    res.status(err.status || 500).json({
        error: err.message || 'Internal server error',
    });
};

module.exports = errorHandler;
