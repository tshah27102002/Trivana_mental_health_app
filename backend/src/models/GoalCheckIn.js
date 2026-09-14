import mongoose from 'mongoose';

const goalCheckInSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  goal: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Goal',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  note: {
    type: String,
    trim: true,
    maxlength: [500, 'Note cannot exceed 500 characters'],
    default: ''
  },
  gemsAwarded: {
    type: Number,
    default: 0,
    min: 0
  },
  xpAwarded: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

goalCheckInSchema.index({ user: 1, goal: 1, date: 1 }, { unique: true });
goalCheckInSchema.index({ goal: 1, date: -1 });

const GoalCheckIn = mongoose.model('GoalCheckIn', goalCheckInSchema);
export default GoalCheckIn;
