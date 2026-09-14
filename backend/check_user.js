import mongoose from 'mongoose';
const MONGODB_URI = "mongodb+srv://admin:admin@cluster0.fffbhha.mongodb.net/Trivana-backend";
async function checkUser() {
  try {
    await mongoose.connect(MONGODB_URI);
    const user = await mongoose.connection.collection('users').findOne({ email: "tshah27102002@gmail.com".toLowerCase().trim() });
    console.log("User doc:", user);
  } catch(e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
checkUser();
