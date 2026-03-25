const { doubleCsrf } = require('csrf-csrf');

try {
    const { generateCsrfToken } = doubleCsrf({
        getSecret: () => 'supersecret',
        cookieName: '_csrf',
        cookieOptions: {
            httpOnly: true,
            sameSite: 'lax',
            secure: false,
            path: '/',
        },
        getSessionIdentifier: (req) => req.sessionID || 'anonymous-session',
        getTokenFromRequest: (req) => req.body._csrf || req.headers['x-csrf-token'],
    });

    const mockReq = { sessionID: 'test-session' };
    const mockRes = {
        cookie: () => {},
        locals: {}
    };

    console.log('Generating token...');
    const token = generateCsrfToken(mockReq, mockRes);
    console.log('Token generated:', token);
} catch (err) {
    console.error('Error caught:');
    console.error(err);
}
