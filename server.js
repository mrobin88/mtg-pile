const express = require('express');
const path = require('path');
const favicon = require('serve-favicon');
const logger = require('morgan');
const cors = require('cors');
const fs = require('fs');

const app = express();

app.use(logger('dev'));
app.use(express.json());

// A native build (Capacitor) serves the app from capacitor://localhost on iOS
// and http://localhost on Android, so requests to this API are cross-origin.
// The browser build is same-origin and does not need this.
//
// CORS_ORIGINS is a comma-separated allowlist. Without it, the Capacitor
// origins are allowed so a local native build works out of the box.
const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = configuredOrigins.length
  ? configuredOrigins
  : ['capacitor://localhost', 'http://localhost', 'http://localhost:3000'];

app.use(
  cors({
    origin(origin, callback) {
      // Requests with no Origin header (curl, same-origin) are always allowed.
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      // Passing `false` omits the CORS headers and lets the request proceed to
      // the route, where it fails the browser's check. Passing an Error instead
      // would surface as a 500, which is misleading for a rejected origin.
      return callback(null, false);
    },
    credentials: true,
  }),
);

require('dotenv').config();
const mongoose = require('./config/database');

const userRouter = require('./routes/api/users');
const cardRouter = require('./routes/api/pile');

// Health check endpoint for production testing
app.get('/api/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({
    status: 'ok',
    database: dbStatus,
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

// API routes
app.use('/api/users', userRouter);
app.use('/api/pile', cardRouter);

// Check if we're in production (build folder exists)
const isProduction = process.env.NODE_ENV === 'production' || fs.existsSync(path.join(__dirname, 'build'));

if (isProduction) {
  // Production: Serve the React build (don't build on server)
  app.use(favicon(path.join(__dirname, 'build', 'favicon.ico')));
  app.use(express.static(path.join(__dirname, 'build')));
  
  app.get('/*', function(req, res) {
    res.sendFile(path.join(__dirname, 'build', 'index.html'));
  });
} else {
  // Development: Just serve API routes, let React dev server handle frontend
  app.get('/', function(req, res) {
    res.json({ message: 'MTG Pile API Server - Frontend running on React dev server' });
  });
}

const port = process.env.PORT || 3001;

app.listen(port, function() {
  console.log(`Express app running on port ${port}`)
});

