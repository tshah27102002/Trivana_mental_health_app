import mongoose from 'mongoose';

const lifestyleAssessmentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  
  // Individual Question Responses
  responses: {
    // Question 1: How often did you engage in physical exercise this week?
    physicalExercise: {
      answer: {
        type: String,
        enum: ['none', '1-2-times', '3-4-times', '5-6-times', 'daily'],
        required: true
      },
      score: {
        type: Number,
        min: 1,
        max: 9,
        required: true
      },
      question: {
        type: String,
        default: 'How often did you engage in physical exercise this week?'
      }
    },
    
    // Question 2: How much time did you spend on your phone this past week?
    phoneUsage: {
      answer: {
        type: String,
        enum: ['less-than-1-hour', '1-3-hours', '3-5-hours', '5-8-hours', 'more-than-8-hours'],
        required: true
      },
      score: {
        type: Number,
        min: 1,
        max: 9,
        required: true
      },
      question: {
        type: String,
        default: 'How much time did you spend on your phone this past week?'
      }
    },
    
    // Question 3: How much time did you spend alone in your room or other private space in the past week?
    aloneTime: {
      answer: {
        type: String,
        enum: ['less-than-1-hour', '1-3-hours', '3-6-hours', '6-10-hours', 'more-than-10-hours'],
        required: true
      },
      score: {
        type: Number,
        min: 1,
        max: 9,
        required: true
      },
      question: {
        type: String,
        default: 'How much time did you spend alone in your room or other private space in the past week?'
      }
    },
    
    // Question 4: How much time did you spend socializing in person this week?
    socializing: {
      answer: {
        type: String,
        enum: ['none', '1-3-hours', '3-6-hours', '6-10-hours', 'more-than-10-hours'],
        required: true
      },
      score: {
        type: Number,
        min: 1,
        max: 9,
        required: true
      },
      question: {
        type: String,
        default: 'How much time did you spend socializing in person this week?'
      }
    },
    
    // Question 5: How much time did you spend on leisure or entertainment activities in the past week?
    leisureTime: {
      answer: {
        type: String,
        enum: ['none', '1-3-hours', '3-6-hours', '6-10-hours', 'more-than-10-hours'],
        required: true
      },
      score: {
        type: Number,
        min: 1,
        max: 9,
        required: true
      },
      question: {
        type: String,
        default: 'How much time did you spend on leisure or entertainment activities in the past week?'
      }
    },
    
    // Question 6: How many hours per night did you sleep on average this past week?
    sleepHours: {
      answer: {
        type: String,
        enum: ['less-than-4', '4-5-hours', '6-7-hours', '8-9-hours', 'more-than-9'],
        required: true
      },
      score: {
        type: Number,
        min: 1,
        max: 9,
        required: true
      },
      question: {
        type: String,
        default: 'How many hours per night did you sleep on average this past week?'
      }
    }
  },
  
  // Calculated Results
  totalScore: {
    type: Number,
    min: 6,
    max: 54,
    required: function() { return this.isComplete; }
  },
  
  averageScore: {
    type: Number,
    min: 1,
    max: 9,
    required: function() { return this.isComplete; }
  },
  
  wellnessLevel: {
    type: String,
    enum: ['excellent', 'good', 'moderate', 'concerning', 'poor'],
    default: 'moderate'
  },
  
  wellnessDescription: {
    type: String,
    default: 'Your lifestyle assessment has been completed.'
  },
  
  // Recommendations based on assessment
  recommendations: [{
    type: {
      type: String,
      enum: ['immediate', 'short-term', 'long-term']
    },
    category: {
      type: String,
      enum: ['exercise', 'sleep', 'social', 'screen-time', 'balance', 'mental-health']
    },
    title: String,
    description: String,
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent']
    }
  }],
  
  // Assessment metadata
  assessmentType: {
    type: String,
    enum: ['initial', 'follow-up', 'periodic'],
    default: 'initial'
  },
  
  completionTime: {
    type: Number, // in seconds
    min: 0,
    max: 1800 // 30 minutes max
  },
  
  isComplete: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for percentage score
lifestyleAssessmentSchema.virtual('percentageScore').get(function() {
  return Math.round((this.totalScore / 54) * 100);
});

// Virtual for wellness color coding
lifestyleAssessmentSchema.virtual('wellnessColor').get(function() {
  switch(this.wellnessLevel) {
    case 'excellent': return '#10B981'; // Green
    case 'good': return '#22C55E'; // Light green
    case 'moderate': return '#F59E0B'; // Yellow
    case 'concerning': return '#EF4444'; // Red
    case 'poor': return '#7C2D12'; // Dark red
    default: return '#6B7280'; // Gray
  }
});

// Index for performance
lifestyleAssessmentSchema.index({ user: 1, createdAt: -1 });
lifestyleAssessmentSchema.index({ wellnessLevel: 1 });
lifestyleAssessmentSchema.index({ assessmentType: 1 });

// Calculate total score and wellness level before validation
lifestyleAssessmentSchema.pre('validate', function() {
  if (this.responses) {
    const scores = [
      this.responses.physicalExercise?.score || 0,
      this.responses.phoneUsage?.score || 0,
      this.responses.aloneTime?.score || 0,
      this.responses.socializing?.score || 0,
      this.responses.leisureTime?.score || 0,
      this.responses.sleepHours?.score || 0
    ];
    
    this.totalScore = scores.reduce((sum, score) => sum + score, 0);
    this.averageScore = parseFloat((this.totalScore / 6).toFixed(1));
    
    // Determine wellness level based on balanced lifestyle indicators
    if (this.totalScore <= 20) {
      this.wellnessLevel = 'poor';
      this.wellnessDescription = 'Your lifestyle patterns indicate areas that need immediate attention for better well-being.';
    } else if (this.totalScore <= 30) {
      this.wellnessLevel = 'concerning';
      this.wellnessDescription = 'Several lifestyle areas could benefit from improvement to enhance your overall wellness.';
    } else if (this.totalScore <= 40) {
      this.wellnessLevel = 'moderate';
      this.wellnessDescription = 'You have a balanced lifestyle with some areas that could be optimized.';
    } else if (this.totalScore <= 48) {
      this.wellnessLevel = 'good';
      this.wellnessDescription = 'You maintain healthy lifestyle habits with minor areas for improvement.';
    } else {
      this.wellnessLevel = 'excellent';
      this.wellnessDescription = 'You demonstrate excellent lifestyle habits that support optimal well-being.';
    }
    
    // Generate recommendations
    this.recommendations = this.generateRecommendations();
  }
});

// Also keep the pre-save hook as backup
lifestyleAssessmentSchema.pre('save', function(next) {
  if (this.responses && (!this.totalScore || this.totalScore === 0)) {
    const scores = [
      this.responses.physicalExercise?.score || 0,
      this.responses.phoneUsage?.score || 0,
      this.responses.aloneTime?.score || 0,
      this.responses.socializing?.score || 0,
      this.responses.leisureTime?.score || 0,
      this.responses.sleepHours?.score || 0
    ];
    
    this.totalScore = scores.reduce((sum, score) => sum + score, 0);
    this.averageScore = parseFloat((this.totalScore / 6).toFixed(1));
  }
  next();
});

// Method to generate personalized recommendations
lifestyleAssessmentSchema.methods.generateRecommendations = function() {
  const recommendations = [];
  const responses = this.responses;
  
  // Exercise recommendations
  if (responses.physicalExercise?.score <= 3) {
    recommendations.push({
      type: 'immediate',
      category: 'exercise',
      title: 'Increase Physical Activity',
      description: 'Try to incorporate 30 minutes of physical activity daily, even if it\'s just walking.',
      priority: 'high'
    });
  }
  
  // Phone usage recommendations
  if (responses.phoneUsage?.score >= 7) {
    recommendations.push({
      type: 'short-term',
      category: 'screen-time',
      title: 'Reduce Screen Time',
      description: 'Consider implementing screen-free hours, especially before bedtime.',
      priority: 'medium'
    });
  }
  
  // Social interaction recommendations
  if (responses.socializing?.score <= 3) {
    recommendations.push({
      type: 'short-term',
      category: 'social',
      title: 'Increase Social Interaction',
      description: 'Schedule regular social activities or join group activities on campus.',
      priority: 'medium'
    });
  }
  
  // Alone time balance
  if (responses.aloneTime?.score >= 7) {
    recommendations.push({
      type: 'immediate',
      category: 'balance',
      title: 'Balance Alone Time',
      description: 'Try to balance solitary activities with social interactions for better mental health.',
      priority: 'medium'
    });
  }
  
  // Sleep recommendations
  if (responses.sleepHours?.score <= 3 || responses.sleepHours?.score >= 8) {
    recommendations.push({
      type: 'immediate',
      category: 'sleep',
      title: 'Optimize Sleep Schedule',
      description: 'Aim for 7-9 hours of quality sleep per night with a consistent sleep schedule.',
      priority: 'high'
    });
  }
  
  // Leisure balance
  if (responses.leisureTime?.score <= 2) {
    recommendations.push({
      type: 'short-term',
      category: 'balance',
      title: 'Include Leisure Activities',
      description: 'Make time for relaxation and enjoyable activities to prevent burnout.',
      priority: 'medium'
    });
  } else if (responses.leisureTime?.score >= 8) {
    recommendations.push({
      type: 'long-term',
      category: 'balance',
      title: 'Balance Leisure and Productivity',
      description: 'Consider balancing leisure time with productive activities and goal-setting.',
      priority: 'low'
    });
  }
  
  // Overall wellness recommendations
  if (this.wellnessLevel === 'poor' || this.wellnessLevel === 'concerning') {
    recommendations.push({
      type: 'immediate',
      category: 'mental-health',
      title: 'Consider Professional Support',
      description: 'Your lifestyle patterns suggest you might benefit from speaking with a counselor or wellness coach.',
      priority: 'high'
    });
  }
  
  return recommendations;
};

// Static method to get wellness distribution
lifestyleAssessmentSchema.statics.getWellnessDistribution = async function() {
  return await this.aggregate([
    {
      $group: {
        _id: '$wellnessLevel',
        count: { $sum: 1 }
      }
    },
    {
      $project: {
        wellnessLevel: '$_id',
        count: 1,
        _id: 0
      }
    }
  ]);
};

export default mongoose.model('LifestyleAssessment', lifestyleAssessmentSchema);