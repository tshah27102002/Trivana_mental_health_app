import axios from 'axios';
async function run() {
  try {
    const resAuth = await axios.post('https://backend-alpha-sand-68.vercel.app/api/auth/login', {
      email: 'tshah27102002@gmail.com',
      password: 'Password123!'
    });
    
    const token = resAuth.data.data.tokens.accessToken;
    console.log("Token acquired:", token.substring(0, 20) + "...");
    
    const endpoints = [
      '/users/profile',
      '/rewards/profile',
      '/rewards/today-completed',
      '/rewards/achievements'
    ];

    for (const ep of endpoints) {
      console.log(`\nCalling ${ep}...`);
      try {
        const res = await axios.get(`https://backend-alpha-sand-68.vercel.app/api${ep}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        console.log(`Success ${ep}:`, Object.keys(res.data.data).join(', '));
      } catch (e) {
        if (e.response) {
          console.log(`Failed ${ep}:`, e.response.status, e.response.data);
        } else {
          console.log(`Error ${ep}:`, e.message);
        }
      }
    }

  } catch(e) {
    if (e.response) {
      console.log("Failed login:", e.response.status, e.response.data);
    } else {
      console.log("Error login:", e.message);
    }
  }
}
run();
