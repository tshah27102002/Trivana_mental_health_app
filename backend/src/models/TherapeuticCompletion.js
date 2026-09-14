import mongoose from 'mongoose';

const therapeuticCompletionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  date: {
    type: String, // YYYY-MM-DD format
    required: true,
    index: true
  },
  completedPrompts: [{
    type: String,
    required: true
  }]
}, {
  timestamps: true
});

// Compound index to ensure one record per user per day
therapeuticCompletionSchema.index({ userId: 1, date: 1 }, { unique: true });

// Static method to mark prompt as completed
therapeuticCompletionSchema.statics.markCompleted = async function(userId, promptId, date = null) {
  const completionDate = date || new Date().toISOString().split('T')[0];
  
  try {
    const completion = await this.findOneAndUpdate(
      { userId, date: completionDate },
      { 
        $addToSet: { completedPrompts: promptId } // $addToSet prevents duplicates
      },
      { 
        upsert: true, 
        new: true,
        setDefaultsOnInsert: true 
      }
    );
    
    return completion;
  } catch (error) {
    throw error;
  }
};

// Static method to get completed prompts for a date
therapeuticCompletionSchema.statics.getCompletedPrompts = async function(userId, date = null) {
  const completionDate = date || new Date().toISOString().split('T')[0];
  
  const completion = await this.findOne({ userId, date: completionDate });
  
  return completion ? completion.completedPrompts : [];
};

// Static method to check if prompt is completed today
therapeuticCompletionSchema.statics.isPromptCompleted = async function(userId, promptId, date = null) {
  const completionDate = date || new Date().toISOString().split('T')[0];
  
  const completion = await this.findOne({ 
    userId, 
    date: completionDate,
    completedPrompts: promptId 
  });
  
  return !!completion;
};

export default mongoose.model('TherapeuticCompletion', therapeuticCompletionSchema);