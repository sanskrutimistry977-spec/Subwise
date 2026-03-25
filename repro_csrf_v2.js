const { generateCsrfToken } = require('./middleware/csrfMiddleware');

try {
    const mockReq = { 
        sessionID: 'test-session',
        cookies: {} 
    };
    const mockRes = {
        cookie: () => {},
        locals: {}
    };

    console.log('Generating token using actual middleware...');
    const token = generateCsrfToken(mockReq, mockRes);
    console.log('Token generated:', token);
} catch (err) {
    console.error('Error caught:');
    console.error(err);
}
