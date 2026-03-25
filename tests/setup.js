// tests/setup.js
require('dotenv').config({ path: '.env.test' });

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret';
process.env.CSRF_SECRET = 'test_csrf_secret_32_chars_at_least';
process.env.SESSION_SECRET = 'test_session_secret';
