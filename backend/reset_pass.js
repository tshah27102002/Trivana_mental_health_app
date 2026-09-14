import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
const MONGODB_URI = "mongodb+srv://admin:admin@cluster0.fffbhha.mongodb.net/Trivana-backend";
async function reset() {
  try {
    await mongoose.connect(MONGODB_URI);
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('Password123!', salt);
    await mongoose.connection.collection('users').updateOne(
      { email: "tshah27102002@gmail.com".toLowerCase().trim() },
      { $set: { password: hashedPassword } }
    );
    console.log("Password reset successfully");
  } catch(e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
reset();
