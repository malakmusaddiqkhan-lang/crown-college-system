const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const COLLEGE_INFO = require('./constants/collegeInfo');
const { ACADEMIC_WINGS, PROGRAMS_BY_WING } = require('./constants/academics');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const academicRoutes = require('./routes/academicRoutes');
const accountantRoutes = require('./routes/accountantRoutes');
const dmcRoutes = require('./routes/dmcRoutes');
const omrRoutes = require('./routes/omrRoutes');
const gatePassRoutes = require('./routes/gatePassRoutes');
const performanceRoutes = require('./routes/performanceRoutes');
const certificateRoutes = require('./routes/certificateRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const leaveRoutes = require('./routes/leaveRoutes');
const homeworkSubmissionRoutes = require('./routes/homeworkSubmissionRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(async (req, res, next) => {
  try {
    await connectDB();
    return next();
  } catch (err) {
    return next(err);
  }
});

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: `${COLLEGE_INFO.name} API is running.`,
    college: COLLEGE_INFO,
    academics: { ACADEMIC_WINGS, PROGRAMS_BY_WING },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/academics', academicRoutes);
app.use('/api/accountant', accountantRoutes);
app.use('/api/dmc', dmcRoutes);
app.use('/api/omr', omrRoutes);
app.use('/api/gate-passes', gatePassRoutes);
app.use('/api/performance', performanceRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/homework-submissions', homeworkSubmissionRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;