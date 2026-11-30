const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

const errorHandler = (err, req, res, next) => {
  const statusCode =
    err.statusCode || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);

  if (process.env.NODE_ENV !== 'production') {
    console.error(`[API ERROR] ${req.method} ${req.originalUrl} ->`, err.message);
  }

  let message = err.message || 'Internal Server Error';
  let code = err.code || 'SERVER_ERROR';

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `Duplicate value for '${field}'. That record already exists.`;
    code = 'DUPLICATE_KEY';
  }

  if (err.name === 'ValidationError') {
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
    code = 'VALIDATION_ERROR';
  }

  res.status(statusCode >= 400 ? statusCode : 500).json({
    success: false,
    message,
    code,
  });
};

module.exports = { notFound, errorHandler };