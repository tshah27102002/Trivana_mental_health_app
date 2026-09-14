import mongoose from 'mongoose';

const stressAssessmentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  
  // Individual Question Responses
  responses: {
    // Question 1: How often do you feel stressed or overwhelmed?
    stressFrequency: {
      answer: {
        type: String,
        enum: ['never', 'rarely', 'sometimes', 'often', 'always'],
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
        default: 'How often do you feel stressed or overwhelmed?'
      }
    },
    
    // Question 2: How often does stress affect your sleep?
    sleepImpact: {
      answer: {
        type: String,
        enum: ['none', 'mild', 'moderate', 'severe', 'extreme'],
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
        default: 'How often does stress affect your sleep?'
      }
    },
    
    // Question 3: How easy is it for you to cope with daily challenges?
    copingAbility: {
      answer: {
        type: String,
        enum: ['very-easy', 'easy', 'moderate', 'difficult', 'very-difficult'],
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
        default: 'How easy is it for you to cope with daily challenges?'
      }
    },
    
    // Question 4: How would you rate your social support system?
    socialSupport: {
      answer: {
        type: String,
        enum: ['excellent', 'good', 'fair', 'poor', 'very-poor'],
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
        default: 'How would you rate your social support system?'
      }
    },
    
    // Question 5: Overall, how well do you feel you manage stress?
    stressManagement: {
      answer: {
        type: String,
        enum: ['very-well', 'well', 'okay', 'poorly', 'very-poorly'],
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
        default: 'Overall, how well do you feel you manage stress?'
      }
    }
  },
  
  // Calculated Results
  totalScore: {
    type: Number,
    min: 5,
    max: 45,
    required: true
  },
  
  averageScore: {
    type: Number,
    min: 1,
    max: 9,
    required: true
  },
  
  riskLevel: {
    type: String,
    enum: ['low', 'moderate', 'high', 'critical'],
    required: true
  },
  
  riskDescription: {
    type: String,
    required: true
  },
  
  // Recommendations based on assessment
  recommendations: [{
    type: {
      type: String,
      enum: ['immediate', 'short-term', 'long-term']
    },
    category: {
      type: String,
      enum: ['stress-management', 'sleep-hygiene', 'social-support', 'professional-help', 'lifestyle']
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
    min: 30,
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
stressAssessmentSchema.virtual('percentageScore').get(function() {
  return Math.round((this.totalScore / 45) * 100);
});

// Virtual for risk color coding
stressAssessmentSchema.virtual('riskColor').get(function() {
  switch(this.riskLevel) {
    case 'low': return '#22C55E'; // Green
    case 'moderate': return '#F59E0B'; // Yellow
    case 'high': return '#EF4444'; // Red
    case 'critical': return '#7C2D12'; // Dark red
    default: return '#6B7280'; // Gray
  }
});

// Index for performance
stressAssessmentSchema.index({ user: 1, createdAt: -1 });
stressAssessmentSchema.index({ riskLevel: 1 });
stressAssessmentSchema.index({ assessmentType: 1 });

// Calculate total score and risk level before saving
stressAssessmentSchema.pre('save', function(next) {
  if (this.responses) {
    const scores = [
      this.responses.stressFrequency?.score || 0,
      this.responses.sleepImpact?.score || 0,
      this.responses.copingAbility?.score || 0,
      this.responses.socialSupport?.score || 0,
      this.responses.stressManagement?.score || 0
    ];
    
    this.totalScore = scores.reduce((sum, score) => sum + score, 0);
    this.averageScore = parseFloat((this.totalScore / 5).toFixed(1));
    
    // Determine risk level
    if (this.totalScore <= 15) {
      this.riskLevel = 'low';
      this.riskDescription = 'Your stress levels appear to be well-managed. Continue with your current coping strategies.';
    } else if (this.totalScore <= 25) {
      this.riskLevel = 'moderate';
      this.riskDescription = 'You\'re experiencing moderate stress. Consider implementing additional stress management techniques.';
    } else if (this.totalScore <= 35) {
      this.riskLevel = 'high';
      this.riskDescription = 'Your stress levels are concerning. We recommend seeking support and implementing stress reduction strategies.';
    } else {
      this.riskLevel = 'critical';
      this.riskDescription = 'Your stress levels require immediate attention. Please consider reaching out to a mental health professional.';
    }
    
    // Generate recommendations
    this.recommendations = this.generateRecommendations();
  }
  next();
});

// Method to generate personalized recommendations
stressAssessmentSchema.methods.generateRecommendations = function() {
  const recommendations = [];
  const responses = this.responses;
  
  // Sleep-related recommendations
  if (responses.sleepImpact?.score >= 5) {
    recommendations.push({
      type: 'immediate',
      category: 'sleep-hygiene',
      title: 'Improve Sleep Quality',
      description: 'Establish a regular sleep schedule, avoid screens before bed, and create a calming bedtime routine.',
      priority: responses.sleepImpact.score >= 7 ? 'high' : 'medium'
    });
  }
  
  // Social support recommendations
  if (responses.socialSupport?.score >= 5) {
    recommendations.push({
      type: 'short-term',
      category: 'social-support',
      title: 'Build Support Network',
      description: 'Connect with friends, family, or join student support groups. Consider counseling services.',
      priority: responses.socialSupport.score >= 7 ? 'high' : 'medium'
    });
  }
  
  // Coping strategies
  if (responses.copingAbility?.score >= 5) {
    recommendations.push({
      type: 'immediate',
      category: 'stress-management',
      title: 'Learn Coping Techniques',
      description: 'Practice deep breathing, mindfulness, or progressive muscle relaxation techniques.',
      priority: 'medium'
    });
  }
  
  // Critical level recommendations
  if (this.riskLevel === 'critical') {
    recommendations.push({
      type: 'immediate',
      category: 'professional-help',
      title: 'Seek Professional Support',
      description: 'Contact your campus counseling center or a mental health professional immediately.',
      priority: 'urgent'
    });
  }
  
  // General wellness for high stress
  if (this.totalScore >= 25) {
    recommendations.push({
      type: 'long-term',
      category: 'lifestyle',
      title: 'Lifestyle Modifications',
      description: 'Regular exercise, healthy eating, and time management can significantly reduce stress levels.',
      priority: 'medium'
    });
  }
  
  return recommendations;
};

// Static method to get risk distribution
stressAssessmentSchema.statics.getRiskDistribution = async function() {
  return await this.aggregate([
    {
      $group: {
        _id: '$riskLevel',
        count: { $sum: 1 }
      }
    },
    {
      $project: {
        riskLevel: '$_id',
        count: 1,
        _id: 0
      }
    }
  ]);
};

export default mongoose.model('StressAssessment', stressAssessmentSchema);