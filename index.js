require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const server = http.createServer(app);

// Socket.io setup
const VERCEL_URL = 'https://full-stack-aptitude-learning-testin-three.vercel.app';
const allowedOrigins = [
    process.env.CLIENT_URL,
    VERCEL_URL,
    'http://localhost:5173',
].filter(Boolean);

const corsOptions = {
    origin: (origin, callback) => {
        // Allow: no origin (curl/mobile), localhost, any *.vercel.app, or explicit CLIENT_URL
        if (!origin ||
            allowedOrigins.includes(origin) ||
            /\.vercel\.app$/.test(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
};

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ['GET', 'POST']
    }
});

// Middleware
app.use(cors(corsOptions));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Make io accessible in routes
app.set('io', io);

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/courses', require('./routes/courses'));
app.use('/api/tests', require('./routes/tests'));
app.use('/api/attempts', require('./routes/attempts'));
app.use('/api/leaderboard', require('./routes/leaderboard'));
app.use('/api/progress', require('./routes/progress'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/analytics', require('./routes/analytics'));

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handler
app.use(errorHandler);

// Socket.io events
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Join test room for real-time leaderboard
    socket.on('join-test', (testId) => {
        socket.join(`test-${testId}`);
        console.log(`Socket ${socket.id} joined test-${testId}`);
    });

    socket.on('leave-test', (testId) => {
        socket.leave(`test-${testId}`);
    });

    // Leaderboard update broadcast
    socket.on('score-update', (data) => {
        io.to(`test-${data.testId}`).emit('leaderboard-update', data);
    });

    // Timer sync
    socket.on('timer-sync', (data) => {
        socket.emit('timer-response', { serverTime: Date.now() });
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`\n🚀 AptIQ Server running on http://localhost:${PORT}`);
    console.log(`📡 Socket.io ready for real-time updates`);
    console.log(`📊 API docs: http://localhost:${PORT}/api/health\n`);
});

module.exports = { app, server, io };
