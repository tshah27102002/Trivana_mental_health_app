import mongoose from 'mongoose';
const MONGODB_URI = "mongodb+srv://admin:admin@cluster0.fffbhha.mongodb.net/Trivana-backend";
async function verifyUser() {
  await mongoose.connect(MONGODB_URI);
  console.log("Connected to DB");
  const result = await mongoose.connection.collection('users').updateOne(
    { email: "test_vercel_123@test.com" },
    { $set: { isEmailVerified: true, profileCompletionStep: 'completed' } }
  );
  console.log("Updated:", result);
  process.exit(0);
}
verifyUser().catch(console.error);
