const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const connectDB = require('./config/db');
const { mountStaticFolders, projectRoot, rootIndexHasContent } = require('./config/static');
const healthRoute = require('./routes/health');
const authRoute = require('./routes/auth');
const adminRoute = require('./routes/admin');
const studentsRoute = require('./routes/students');
const teachersRoute = require('./routes/teachers');
const parentsRoute = require('./routes/parents');
const usersRoute = require('./routes/users');
const sessionsRoute = require('./routes/sessions');
const subjectsRoute = require('./routes/subjects');
const classesRoute = require('./routes/classes');
const classSubjectsRoute = require('./routes/classSubjects');

const app = express();

// TEMPORARY: restrict origins before launch
app.use(cors({ origin: true }));
// TEMPORARY: replace unsafe-inline with nonces before launch
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
      connectSrc: ["'self'", 'http://localhost:5000']
    }
  }
}));
app.use(express.json({ limit: '10kb' }));

app.use('/api/v1', healthRoute);
app.use('/api/v1/auth', authRoute);
app.use('/api/v1/admin', adminRoute);
app.use('/api/v1/students', studentsRoute);
app.use('/api/v1/teachers', teachersRoute);
app.use('/api/v1/parents', parentsRoute);
app.use('/api/v1/users', usersRoute);
app.use('/api/v1/sessions', sessionsRoute);
app.use('/api/v1/subjects', subjectsRoute);
app.use('/api/v1/classes', classesRoute);
app.use('/api/v1/class-subjects', classSubjectsRoute);

mountStaticFolders(app);

app.get('/', (req, res) => {
  const indexPath = path.join(projectRoot, 'index.html');
  if (rootIndexHasContent(indexPath)) return res.sendFile(indexPath);
  return res.redirect('/html/login.html');
});

app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

app.use((req, res) => {
  res.status(404).type('html').send('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Not Found</title></head><body><h1>404 Not Found</h1></body></html>');
});

app.use((error, req, res, next) => {
  const duplicateField = error.code === 11000 && error.keyPattern
    ? Object.keys(error.keyPattern)[0]
    : '';
  const duplicateLabel = {
    email: 'Email',
    phone: 'Phone number',
    phoneNumber: 'Phone number',
    regNo: 'This registration number is already used',
    registrationNumber: 'This registration number is already used',
    studentId: 'Student ID',
    staffId: 'Staff ID',
    loginId: 'Login ID'
  }[duplicateField];
  const status = error.code === 11000
    ? 409
    : error.name === 'ValidationError' || error.name === 'CastError'
      ? 400
      : Number.isInteger(error.status) && error.status >= 400 && error.status < 600
        ? error.status
        : 500;
  const message = status === 500
    ? 'Internal server error'
    : error.type === 'entity.parse.failed'
      ? 'Request body must contain valid JSON'
      : status === 409 && duplicateLabel
        ? duplicateLabel === 'This registration number is already used'
          ? duplicateLabel
          : `${duplicateLabel} is already in use.`
        : error.name === 'ValidationError'
          ? error.message
          : error.name === 'CastError'
            ? 'A supplied ID or value is not valid.'
            : error.message;
  if (status === 500) console.error(`Request failed: ${error.message}`);
  res.status(status).json({ success: false, message });
});

async function startServer() {
  await connectDB();

  const port = process.env.PORT || 5000;
  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`Server failed to start: ${error.message}`);
    process.exit(1);
  });
}

module.exports = app;
