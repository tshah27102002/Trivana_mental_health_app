import mongoose from 'mongoose';

const goalSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required'],
    index: true
  },
  title: {
    type: String,
    required: [true, 'Goal title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters'],
    default: ''
  },
  category: {
    type: String,
    required: true,
    enum: {
      values: ['social', 'fitness', 'academic', 'mindfulness', 'self-care', 'custom'],
      message: '{VALUE} is not a valid category'
    }
  },
  frequency: {
    type: {
      type: String,
      required: true,
      enum: ['daily', 'weekly', 'custom']
    },
    days: {
      type: [Number],
      validate: {
        validator: function(v) {
          return v.every(d => d >= 0 && d <= 6);
        },
        message: 'Days must be between 0 (Sun) and 6 (Sat)'
      }
    }
  },
  reminderTime: {
    type: String,
    default: '08:00'
  },
  status: {
    type: String,
    enum: ['active', 'paused', 'archived'],
    default: 'active',
    index: true
  },
  currentStreak: {
    type: Number,
    default: 0,
    min: 0
  },
  longestStreak: {
    type: Number,
    default: 0,
    min: 0
  },
  icon: {
    type: String,
    default: ''
  },
  color: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

goalSchema.index({ user: 1, status: 1 });

const Goal = mongoose.model('Goal', goalSchema);
export default Goal;
