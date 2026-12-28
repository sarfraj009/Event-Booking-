const express = require('express');
const http = require('node:http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const multer = require('multer');

dotenv.config();

const authRoutes = require('./routes/auth');
const eventRoutes = require('./routes/events');
const bookingRoutes = require('./routes/bookings');
const paymentRoutes = require('./routes/payments');
const ticketRoutes = require('./routes/tickets');
const userRoutes = require('./routes/users');
const Booking = require('./models/Booking');
const { cleanupCancelledBookings } = require('./controllers/bookingController');

const app = express();

app.set('trust proxy', 1);

/* =========================
   CORS CONFIGURATION
========================= */

const normalizeOrigin = (url) => (url ? url.trim().replace(/\/+$/, '') : '');

const envAllowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const allowedOrigins = [
  'https://event-booking-psi-nine.vercel.app',
  'https://event-booking-git-main-my-project-e2b8.vercel.app',
  'https://event-booking-pkj75czez-my-project-e2b8.vercel.app',
  'https://event-booking-m1hjtqimh-my-project-e2b8.vercel.app',
  'http://localhost:5173',
  ...envAllowedOrigins
];

app.use((req, res, next) => {
  const origin = normalizeOrigin(req.headers.origin);

  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }

  res.setHeader('Access-Control-Allow-Credentials', 'true');

  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET,POST,PUT,DELETE,PATCH,OPTIONS'
  );

  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type,Authorization'
  );

  // Handle browser preflight request
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

/* =========================
   SECURITY & MIDDLEWARE
========================= */

app.use(helmet());

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false
  })
);

app.use(express.json({ limit: '10mb' }));

app.use(
  express.urlencoded({
    extended: true,
    limit: '10mb'
  })
);

/* =========================
   MULTIPART REQUEST HANDLER
========================= */

app.use((req, res, next) => {
  if (req.originalUrl.includes('/api/events')) {
    if (
      req.headers['content-type'] &&
      req.headers['content-type'].includes('multipart/form-data')
    ) {
      return next();
    }
  }

  return next();
});

/* =========================
   ROUTES
========================= */

app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/users', userRoutes);

/* =========================
   HEALTH CHECK
========================= */

app.get('/', (req, res) => {
  res.status(200).send('Eventora API is running');
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'eventora-api',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

/* =========================
   DATABASE CONNECTION
========================= */

mongoose
  .connect(
    process.env.MONGO_URI || 'mongodb://localhost:27017/eventora'
  )
  .then(() => {
    console.log('MongoDB Connected');

    cleanupCancelledBookings();

    setInterval(
      cleanupCancelledBookings,
      60 * 60 * 1000
    );
  })
  .catch((err) => {
    console.error('MongoDB Connection Error:', err);
  });

/* =========================
   SERVER
========================= */

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);
const io = new Server(server, {
  path: '/socket.io/',
  cors: {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
        return cb(null, true);
      }
      return cb(null, true);
    },
    credentials: true
  }
});

app.set('io', io);

io.on('connection', (socket) => {
  socket.on('disconnect', () => {});
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT} (with Socket.io)`);
});

/* =========================
   ERROR HANDLER
========================= */

app.use((error, req, res, next) => {
  console.error(error);

  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode
      ? error.message
      : 'Internal server error'
  });
});