const axios = require('axios');

async function testLogin() {
  try {
    const res = await axios.get('http://localhost:3000/login');
    console.log('--- GET /login ---');
    console.log('Status:', res.status);
    console.log('Headers:', res.headers);
    
    const setCookie = res.headers['set-cookie'];
    console.log('Set-Cookie:', setCookie);
    
    // Find x-csrf-token cookie
    const csrfCookie = setCookie ? setCookie.find(c => c.startsWith('x-csrf-token=')) : null;
    console.log('CSRF Cookie Found:', csrfCookie);
    
  } catch (err) {
    console.error('Error fetching /login:', err.message);
  }
}

testLogin();
