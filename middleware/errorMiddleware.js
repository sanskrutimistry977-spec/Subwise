/**
 * Global Error Handler — catches all errors passed via next(error)
 * Must be registered LAST in server.js (after all routes)
 */
const errorMiddleware = (err, req, res, next) => {
  console.error('❌ Error:', err.stack || err.message);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Something went wrong. Please try again.';

  const isApiRequest =
    req.path.startsWith('/api/') ||
    req.path.startsWith('/subscriptions/api/') ||
    req.path.startsWith('/analytics/api/') ||
    (req.path.startsWith('/notifications/') && (req.path.includes('/read') || req.path.includes('/data'))) ||
    req.headers['accept']?.includes('application/json') ||
    req.headers['content-type']?.includes('application/json');

  if (isApiRequest) {
    return res.status(statusCode).json({
      success: false,
      message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
  }

  // Use landing layout if user not authenticated (avoids sidebar crash)
  const layout = res.locals.user ? 'layouts/main' : 'layouts/landing';
  res.status(statusCode).render('error', { title: `Error ${statusCode}`, message, statusCode, layout });
};

const notFound = (req, res, next) => {
  const layout = res.locals.user ? 'layouts/main' : 'layouts/landing';
  res.status(404).render('error', {
    title: '404 Not Found',
    message: 'The page you are looking for does not exist.',
    statusCode: 404,
    layout
  });
};

module.exports = { errorMiddleware, notFound };
