import asyncHandler from '../utils/asyncHandler.js';
import ChatSession from '../models/ChatSession.js';
import WeeklyReport from '../models/WeeklyReport.js';
import { validationResult } from 'express-validator';
import { awardActivityReward } from '../utils/rewardHelpers.js';
import logger from '../config/logger.js';
// import ollamaService from '../services/ollamaService.js';

// @desc    Start a new chat session
// @route   POST /api/chat/sessions
// @access  Private
export const startChatSession = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { platform = 'mobile', version = '1.0.0' } = req.body;
  const userId = req.user._id;

  // Check if user has an active session
  const activeSession = await ChatSession.findOne({
    userId,
    isActive: true
  });

  if (activeSession) {
    return res.status(200).json({
      success: true,
      message: 'Active session found',
      data: {
        session: activeSession
      }
    });
  }

  // Generate unique session ID
  const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // Create new chat session
  const session = await ChatSession.create({
    sessionId,
    userId,
    startTime: new Date(),
    metadata: {
      platform,
      version,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    }
  });

  res.status(201).json({
    success: true,
    message: 'Chat session started successfully',
    data: {
      session
    }
  });
});

// @desc    End a chat session
// @route   PUT /api/chat/sessions/:sessionId/end
// @access  Private
export const endChatSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const userId = req.user._id;

  const session = await ChatSession.findOne({
    sessionId,
    userId,
    isActive: true
  });

  if (!session) {
    return res.status(404).json({
      success: false,
      message: 'Active chat session not found'
    });
  }

  await session.endSession();

  // Award rewards for chat session completion
  // Only award if session lasted at least 3 minutes (180 seconds)
  const duration = session.metadata?.duration || 0;
  let rewardData = null;

  if (duration >= 180) {
    try {
      rewardData = await awardActivityReward(
        userId,
        'chat',
        session._id
      );
      logger.info(
        `Awarded rewards for chat session: +${rewardData.gemsEarned} gems, +${rewardData.xpEarned} XP`
      );
    } catch (rewardError) {
      logger.warn(
        `Failed to award rewards for chat session ${session._id}: ${rewardError.message}`
      );
      // Don't fail the request if rewards fail
    }
  }

  res.status(200).json({
    success: true,
    message: 'Chat session ended successfully',
    data: {
      session,
      rewards: rewardData
        ? {
            gemsEarned: rewardData.gemsEarned,
            xpEarned: rewardData.xpEarned,
            multiplier: rewardData.multiplier,
            leveledUp: rewardData.leveledUp,
            levelUpBonus: rewardData.levelUpBonus,
            newLevel: rewardData.newLevel,
            newTier: rewardData.newTier,
            totalGems: rewardData.totalGems,
            totalXP: rewardData.totalXP,
            streakBonus: rewardData.streakBonus,
            newAchievements: rewardData.newAchievements,
            completedQuests: rewardData.completedQuests,
            streakInfo: rewardData.streakInfo
          }
        : null
    }
  });
});

// @desc    Add message to chat session
// @route   POST /api/chat/sessions/:sessionId/messages
// @access  Private
export const addMessage = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { sessionId } = req.params;
  const userId = req.user._id;
  const { id, text, sender, type = 'text', metadata = {} } = req.body;

  // Debug: Check if session exists at all
  const anySession = await ChatSession.findOne({ sessionId });
  console.log(`Debug - Session exists: ${!!anySession}, SessionId: ${sessionId}, UserId: ${userId}`);
  
  if (anySession) {
    console.log(`Debug - Session details: userId=${anySession.userId}, isActive=${anySession.isActive}`);
  }

  const session = await ChatSession.findOne({
    sessionId,
    userId,
    isActive: true
  });

  if (!session) {
    return res.status(404).json({
      success: false,
      message: 'Active chat session not found'
    });
  }

  const messageData = {
    id,
    text,
    sender,
    timestamp: new Date(),
    type,
    metadata
  };

  await session.addMessage(messageData);

  res.status(201).json({
    success: true,
    message: 'Message added successfully',
    data: {
      message: messageData,
      session: {
        sessionId: session.sessionId,
        topics: session.topics,
        crisis: session.crisis
      }
    }
  });
});

// @desc    Update mood for session
// @route   PUT /api/chat/sessions/:sessionId/mood
// @access  Private
export const updateMood = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { sessionId } = req.params;
  const userId = req.user._id;
  const { mood, notes } = req.body;

  const session = await ChatSession.findOne({
    sessionId,
    userId,
    isActive: true
  });

  if (!session) {
    return res.status(404).json({
      success: false,
      message: 'Active chat session not found'
    });
  }

  // Set initial or final mood
  if (!session.mood.initial) {
    session.mood.initial = mood;
  } else {
    session.mood.final = mood;
  }

  if (notes) {
    session.mood.notes = notes;
  }

  await session.save();

  res.status(200).json({
    success: true,
    message: 'Mood updated successfully',
    data: {
      mood: session.mood
    }
  });
});

// @desc    Add crisis intervention
// @route   POST /api/chat/sessions/:sessionId/interventions
// @access  Private
export const addCrisisIntervention = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { sessionId } = req.params;
  const userId = req.user._id;
  const { type, effective } = req.body;

  const session = await ChatSession.findOne({
    sessionId,
    userId,
    isActive: true
  });

  if (!session) {
    return res.status(404).json({
      success: false,
      message: 'Active chat session not found'
    });
  }

  session.crisis.interventions.push({
    type,
    timestamp: new Date(),
    effective
  });

  await session.save();

  res.status(201).json({
    success: true,
    message: 'Crisis intervention added successfully',
    data: {
      intervention: session.crisis.interventions[session.crisis.interventions.length - 1]
    }
  });
});

// @desc    Get user's chat sessions
// @route   GET /api/chat/sessions
// @access  Private
export const getUserChatSessions = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { page = 1, limit = 10, active } = req.query;

  const query = { userId };
  if (active !== undefined) {
    query.isActive = active === 'true';
  }

  const options = {
    page: parseInt(page, 10),
    limit: parseInt(limit, 10),
    sort: { startTime: -1 },
    populate: {
      path: 'userId',
      select: 'firstName lastName'
    }
  };

  const sessions = await ChatSession.paginate(query, options);

  res.status(200).json({
    success: true,
    data: sessions
  });
});

// @desc    Get specific chat session
// @route   GET /api/chat/sessions/:sessionId
// @access  Private
export const getChatSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const userId = req.user._id;

  const session = await ChatSession.findOne({
    sessionId,
    userId
  }).populate('userId', 'firstName lastName');

  if (!session) {
    return res.status(404).json({
      success: false,
      message: 'Chat session not found'
    });
  }

  res.status(200).json({
    success: true,
    data: {
      session
    }
  });
});

// @desc    Get user analytics
// @route   GET /api/chat/analytics
// @access  Private
export const getUserAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { timeframe = 7 } = req.query;

  const analytics = await ChatSession.getUserAnalytics(userId, parseInt(timeframe, 10));

  if (!analytics || analytics.length === 0) {
    return res.status(200).json({
      success: true,
      message: 'No analytics data available',
      data: {
        analytics: null
      }
    });
  }

  res.status(200).json({
    success: true,
    data: {
      analytics: analytics[0],
      timeframeDays: parseInt(timeframe, 10)
    }
  });
});

// @desc    Generate weekly report
// @route   POST /api/chat/reports/weekly
// @access  Private
export const generateWeeklyReport = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { weekStart, weekEnd } = req.body;

  const startDate = weekStart ? new Date(weekStart) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const endDate = weekEnd ? new Date(weekEnd) : new Date();

  // Check if report already exists for this week
  const existingReport = await WeeklyReport.findOne({
    userId,
    weekStart: startDate,
    weekEnd: endDate
  });

  if (existingReport) {
    return res.status(200).json({
      success: true,
      message: 'Weekly report already exists',
      data: {
        report: existingReport
      }
    });
  }

  const report = await WeeklyReport.generateWeeklyReport(userId, startDate, endDate);

  if (!report) {
    return res.status(200).json({
      success: true,
      message: 'No sessions found for the specified week',
      data: {
        report: null
      }
    });
  }

  res.status(201).json({
    success: true,
    message: 'Weekly report generated successfully',
    data: {
      report
    }
  });
});

// @desc    Get user's weekly reports
// @route   GET /api/chat/reports
// @access  Private
export const getUserWeeklyReports = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { limit = 12 } = req.query;

  const reports = await WeeklyReport.getUserReports(userId, parseInt(limit, 10));

  res.status(200).json({
    success: true,
    data: {
      reports
    }
  });
});

// @desc    Get specific weekly report
// @route   GET /api/chat/reports/:reportId
// @access  Private
export const getWeeklyReport = asyncHandler(async (req, res) => {
  const { reportId } = req.params;
  const userId = req.user._id;

  const report = await WeeklyReport.findOne({
    _id: reportId,
    userId
  }).populate('sessions').populate('userId', 'firstName lastName');

  if (!report) {
    return res.status(404).json({
      success: false,
      message: 'Weekly report not found'
    });
  }

  res.status(200).json({
    success: true,
    data: {
      report
    }
  });
});

// @desc    Complete recommendation
// @route   PUT /api/chat/reports/:reportId/recommendations/:index/complete
// @access  Private
export const completeRecommendation = asyncHandler(async (req, res) => {
  const { reportId, index } = req.params;
  const userId = req.user._id;

  const report = await WeeklyReport.findOne({
    _id: reportId,
    userId
  });

  if (!report) {
    return res.status(404).json({
      success: false,
      message: 'Weekly report not found'
    });
  }

  try {
    await report.completeRecommendation(parseInt(index, 10));
    
    res.status(200).json({
      success: true,
      message: 'Recommendation marked as completed',
      data: {
        recommendation: report.recommendations[index]
      }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// @desc    Export user session data
// @route   GET /api/chat/export
// @access  Private
export const exportUserData = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { startDate, endDate, format = 'json' } = req.query;

  const query = { userId };
  if (startDate || endDate) {
    query.startTime = {};
    if (startDate) query.startTime.$gte = new Date(startDate);
    if (endDate) query.startTime.$lte = new Date(endDate);
  }

  const sessions = await ChatSession.find(query)
    .sort({ startTime: -1 })
    .populate('userId', 'firstName lastName email');

  // Create anonymized export
  const exportData = {
    exportDate: new Date().toISOString(),
    userId: `user_${userId.toString().slice(-8)}`,
    sessionCount: sessions.length,
    sessions: sessions.map(session => ({
      id: session.sessionId,
      date: session.startTime,
      duration: session.metadata.duration,
      messageCount: session.metadata.messageCount,
      topics: session.topics,
      moodInitial: session.mood.initial,
      moodFinal: session.mood.final,
      crisisDetected: session.crisis.detected,
      crisisLevel: session.crisis.level,
      interventions: session.crisis.interventions.map(i => ({
        type: i.type,
        timestamp: i.timestamp,
        effective: i.effective
      })),
      assessmentTriggers: session.assessmentTriggers
    }))
  };

  if (format === 'csv') {
    // Convert to CSV format
    const csv = convertToCSV(exportData.sessions);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=chat-sessions.csv');
    return res.send(csv);
  }

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename=chat-data.json');
  res.status(200).json(exportData);
});

// Helper function to convert data to CSV
function convertToCSV(sessions) {
  const headers = [
    'Session ID',
    'Date',
    'Duration (seconds)',
    'Message Count',
    'Topics',
    'Initial Mood',
    'Final Mood',
    'Crisis Detected',
    'Crisis Level'
  ];

  const rows = sessions.map(session => [
    session.id,
    session.date,
    session.duration || 0,
    session.messageCount,
    session.topics.join(';'),
    session.moodInitial || '',
    session.moodFinal || '',
    session.crisisDetected,
    session.crisisLevel
  ]);

  return [headers, ...rows].map(row => row.join(',')).join('\n');
}

// @desc    Get crisis sessions (Admin only)
// @route   GET /api/chat/admin/crisis-sessions
// @access  Private/Admin
export const getCrisisSessions = asyncHandler(async (req, res) => {
  const { timeframe = 24 } = req.query;

  const crisisSessions = await ChatSession.getCrisisSessions(parseInt(timeframe, 10));

  res.status(200).json({
    success: true,
    data: {
      sessions: crisisSessions,
      count: crisisSessions.length,
      timeframeHours: parseInt(timeframe, 10)
    }
  });
});

// @desc    Get reports requiring professional review (Admin only)
// @route   GET /api/chat/admin/review-required
// @access  Private/Admin
export const getReportsForReview = asyncHandler(async (req, res) => {
  const reports = await WeeklyReport.getReportsForReview();

  res.status(200).json({
    success: true,
    data: {
      reports,
      count: reports.length
    }
  });
});

// @desc    Complete professional review (Admin only)
// @route   PUT /api/chat/admin/reports/:reportId/review
// @access  Private/Admin
export const completeProfessionalReview = asyncHandler(async (req, res) => {
  const { reportId } = req.params;
  const { notes } = req.body;
  const reviewerId = req.user._id;

  const report = await WeeklyReport.findById(reportId);

  if (!report) {
    return res.status(404).json({
      success: false,
      message: 'Weekly report not found'
    });
  }

  await report.completeProfessionalReview(reviewerId, notes);

  res.status(200).json({
    success: true,
    message: 'Professional review completed successfully',
    data: {
      report
    }
  });
});

// @desc    Generate AI response using Ollama
// @route   POST /api/chat/generate
// @access  Private
export const generateAIResponse = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { message, sessionId, conversationHistory = [] } = req.body;
  const userId = req.user ? req.user._id : null;

  // Check if Ollama service is ready, if not use fallback
  // if (!ollamaService.isReady()) {
    // Return a fallback response using the existing pattern-based system
    const fallbackResponse = generateFallbackResponse(message);
    
    return res.status(200).json({
      success: true,
      data: {
        response: fallbackResponse,
        metadata: {
          source: 'pattern_fallback',
          model: 'rule_based',
          confidence: 0.7,
          timestamp: new Date()
        },
        fallback: true
      }
    });
  // }

  // try {
    // Generate response using Ollama
    // const response = await ollamaService.generateResponse(message, conversationHistory);
    
    // If session ID is provided and user is authenticated, add the interaction to the session
    if (sessionId && userId) {
      const session = await ChatSession.findOne({
        sessionId,
        userId,
        isActive: true
      });

      if (session) {
        // Add user message
        await session.addMessage({
          id: `msg_${Date.now()}_user`,
          text: message,
          sender: 'user',
          timestamp: new Date(),
          type: 'text'
        });

        // Add AI response
        await session.addMessage({
          id: `msg_${Date.now()}_ai`,
          text: fallbackResponse,
          sender: 'vana',
          timestamp: new Date(),
          type: 'text',
          metadata: {
            source: 'pattern_fallback',
            model: 'rule_based',
            confidence: 0.7
          }
        });
      }
    }

    // res.status(200).json({
    //   success: true,
    //   data: {
    //     response: response.text,
    //     metadata: {
    //       source: response.source,
    //       model: response.model,
    //       confidence: response.confidence,
    //       timestamp: response.timestamp
    //     }
    //   }
    // });
  // } catch (error) {
  //   console.error('Error generating AI response:', error);
    
  //   // Return fallback response
  //   res.status(500).json({
  //     success: false,
  //     message: 'Failed to generate AI response',
  //     data: {
  //       fallback: true,
  //       error: error.message,
  //       response: "I'm sorry, I'm having trouble responding right now. Please try again, and if the problem persists, you can always reach out to campus counseling services. 💙"
  //     }
  //   });
  // }
});

// @desc    Get AI service status
// @route   GET /api/chat/ai/status
// @access  Private
export const getAIStatus = asyncHandler(async (req, res) => {
  try {
    // const status = await ollamaService.getHealthStatus();
    // const modelInfo = await ollamaService.getModelInfo();
    
    res.status(200).json({
      success: true,
      data: {
        service: { status: 'disabled', message: 'Ollama service disabled' },
        model: { name: 'pattern_fallback', version: '1.0.0' },
        ready: false
      }
    });
  } catch (error) {
    console.error('Error getting AI status:', error);
    // Return fallback status instead of error
    res.status(200).json({
      success: true,
      data: {
        ready: false,
        service: { 
          service: 'unavailable', 
          model: 'not ready',
          url: process.env.OLLAMA_URL || 'http://localhost:11434'
        },
        model: { 
          name: 'fallback',
          ready: false,
          error: 'AI service not available'
        },
        error: error.message,
        fallback: true
      }
    });
  }
});

// @desc    Initialize Ollama service
// @route   POST /api/chat/ai/initialize
// @access  Private
export const initializeAIService = asyncHandler(async (req, res) => {
  // try {
    // const result = await ollamaService.initialize();
    
    // if (result) {
      res.status(200).json({
        success: true,
        message: 'AI service disabled - using fallback responses',
        data: {
          ready: false,
          service: 'pattern_fallback'
        }
      });
    // } else {
    //   res.status(500).json({
    //     success: false,
    //     message: 'Failed to initialize AI service',
    //     data: {
    //       ready: false,
    //       service: 'ollama'
    //     }
    //   });
    // }
  // } catch (error) {
  //   console.error('Error initializing AI service:', error);
  //   res.status(500).json({
  //     success: false,
  //     message: 'Failed to initialize AI service',
  //     data: {
  //       ready: false,
  //       error: error.message
  //     }
  //   });
  // }
});

// Enhanced fallback response generator with more variety and context awareness
function generateFallbackResponse(userMessage) {
  const message = userMessage.toLowerCase().trim();
  
  // Crisis responses (highest priority)
  const crisisKeywords = ['suicide', 'kill myself', 'end it all', 'hurt myself', 'self-harm'];
  if (crisisKeywords.some(keyword => message.includes(keyword))) {
    return "I'm very concerned about you right now. Your life has value, and there are people who want to help. Please reach out to someone immediately:\n\n• National Suicide Prevention Lifeline: 988\n• Crisis Text Line: Text HOME to 741741\n• Campus Counseling Center\n• Emergency Services: 911\n\nYou don't have to go through this alone.";
  }
  
  // Anxiety responses (multiple variations)
  if (message.includes('anxious') || message.includes('anxiety') || message.includes('worried') || message.includes('panic')) {
    const anxietyResponses = [
      "I understand that anxiety can feel overwhelming. Remember that these feelings are temporary and manageable. Let's try the 5-4-3-2-1 grounding technique:\n\n• 5 things you can see\n• 4 things you can touch\n• 3 things you can hear\n• 2 things you can smell\n• 1 thing you can taste\n\nThis can help bring you back to the present moment.",
      "Anxiety can be really challenging, but you're not alone in this feeling. Try taking a deep breath with me - in for 4 counts, hold for 4, out for 4. Sometimes focusing on your breathing can help calm that anxious energy. What's making you feel most anxious right now?",
      "I hear that you're feeling anxious, and that's completely valid. Anxiety is your mind's way of trying to protect you, even when it doesn't feel helpful. Let's work together to find some relief. Have you noticed what tends to trigger these feelings?",
      "When anxiety hits, it can feel like everything is spinning out of control. But right now, in this moment, you are safe. Let's focus on what you can control. Take a moment to feel your feet on the ground and notice your surroundings. What's one small thing that usually helps you feel calmer?"
    ];
    return anxietyResponses[Math.floor(Math.random() * anxietyResponses.length)];
  }
  
  // Depression/sadness responses (multiple variations)
  if (message.includes('sad') || message.includes('depressed') || message.includes('down') || message.includes('hopeless')) {
    const sadnessResponses = [
      "I'm sorry you're going through a difficult time. Your feelings are valid and important. Remember that sadness is temporary, even when it feels overwhelming. You have the strength to get through this. Would you like to talk about what's troubling you?",
      "It takes courage to acknowledge when we're struggling with sadness. I'm here to listen without judgment. These heavy feelings won't last forever, even though they feel so intense right now. What's been weighing on your heart?",
      "I can hear the pain in your words, and I want you to know that it's okay to not be okay sometimes. Sadness is a natural part of being human. You don't have to carry this alone. What would feel most supportive for you right now?",
      "When we're feeling down, it can be hard to see beyond the darkness. But you reached out today, and that shows incredible strength. Every small step counts. What's one tiny thing that might bring you even a moment of comfort today?"
    ];
    return sadnessResponses[Math.floor(Math.random() * sadnessResponses.length)];
  }
  
  // Stress responses (multiple variations)
  if (message.includes('stress') || message.includes('overwhelmed') || message.includes('pressure')) {
    const stressResponses = [
      "Stress can feel really overwhelming, but you're not alone in this. Let's break things down into manageable pieces. What's causing you the most stress right now? Remember, you have the strength to work through this one step at a time.",
      "I understand that you're feeling stressed. When everything feels like too much, it helps to remember that you don't have to solve everything at once. What's the most urgent thing on your mind right now? Let's tackle that first.",
      "Feeling overwhelmed is your mind's way of saying you're carrying a lot right now. That's understandable. Let's take a step back and prioritize. What's one thing you could let go of or ask for help with today?",
      "Stress is exhausting, both mentally and physically. Your body and mind are working hard right now. Have you been able to take care of your basic needs - eating, sleeping, moving your body? Sometimes addressing the basics can help us handle stress better."
    ];
    return stressResponses[Math.floor(Math.random() * stressResponses.length)];
  }
  
  // Academic stress (multiple variations)
  if (message.includes('exam') || message.includes('test') || message.includes('study') || message.includes('grade') || message.includes('homework')) {
    const academicResponses = [
      "Academic pressure is really common among students. Remember that your worth isn't defined by your grades. Here are some strategies that might help:\n\n• Break large tasks into smaller, manageable pieces\n• Take regular breaks (try the Pomodoro Technique)\n• Don't forget to take care of your basic needs\n• Reach out to professors during office hours\n\nWhat specific academic challenge are you facing?",
      "School stress can feel all-consuming, but you're definitely not alone in feeling this way. Many students struggle with academic pressure. What's feeling most overwhelming about your studies right now? Sometimes talking through it can help clarify next steps.",
      "Academic challenges are tough, and it's normal to feel stressed about school. Remember that learning is a process, and setbacks are part of growth. What subject or assignment is causing you the most concern? Let's think about some strategies together.",
      "College can be academically demanding, and it's okay to feel overwhelmed sometimes. Your mental health is just as important as your grades. Have you been able to balance study time with self-care? What's been your biggest academic stressor lately?"
    ];
    return academicResponses[Math.floor(Math.random() * academicResponses.length)];
  }
  
  // Sleep issues (multiple variations)
  if (message.includes('sleep') || message.includes('tired') || message.includes('insomnia') || message.includes('can\'t sleep')) {
    const sleepResponses = [
      "Good sleep is so important for your mental and physical well-being. Here are some evidence-based strategies:\n\n• Keep a consistent bedtime routine\n• Avoid screens 1 hour before bed\n• Keep your room cool and dark\n• Try progressive muscle relaxation\n• Limit caffeine after 2 PM\n\nHow has your sleep been lately?",
      "Sleep troubles can be really frustrating and exhausting. Your mind and body need that rest to function well. What's been keeping you awake? Sometimes identifying the cause can help us find the right solution.",
      "When we can't sleep, it affects everything - our mood, energy, and ability to cope with stress. Have you noticed any patterns in your sleep difficulties? Are you having trouble falling asleep, staying asleep, or both?",
      "Sleep issues are more common than you might think, especially among students. Stress, caffeine, screens, and irregular schedules can all impact sleep. What does your typical evening routine look like? There might be some simple changes that could help."
    ];
    return sleepResponses[Math.floor(Math.random() * sleepResponses.length)];
  }
  
  // Positive/good mood responses
  if (message.includes('good') || message.includes('great') || message.includes('happy') || message.includes('excited')) {
    const positiveResponses = [
      "It's wonderful to hear that you're feeling good! Those positive moments are so important to notice and celebrate. What's contributing to this good mood today?",
      "I'm glad you're having a good day! It's lovely when things feel lighter. Positive emotions are just as important to acknowledge as difficult ones. What's been going well for you?",
      "That's fantastic! It's beautiful to hear joy in your words. These good moments can help sustain us through tougher times. What's making you feel so positive today?",
      "How wonderful! Good days are gifts to be savored. I'm curious - what's bringing you happiness or excitement right now? Sometimes sharing good news makes it even better."
    ];
    return positiveResponses[Math.floor(Math.random() * positiveResponses.length)];
  }
  
  // Greeting responses
  if (message.includes('hello') || message.includes('hi ') || message.includes('hey') || message.startsWith('hi') || message.includes('how are you') || message.includes('good morning') || message.includes('good afternoon') || message.includes('good evening')) {
    const greetingResponses = [
      "Hello! I'm Vana, and I'm glad you're here. I'm doing well, thank you for asking. I'm here to listen and support you. How are you feeling today?",
      "Hi there! It's nice to connect with you. I'm here and ready to listen to whatever is on your mind. What brings you here today?",
      "Hello! I'm Vana, your wellness companion. Thank you for reaching out - that takes courage. I'm here to provide support and a listening ear. How can I help you today?",
      "Hi! I'm doing well and I'm here for you. It's wonderful that you've taken this step to check in on your mental health. What's been on your mind lately?"
    ];
    return greetingResponses[Math.floor(Math.random() * greetingResponses.length)];
  }
  
  // Relationship/social issues
  if (message.includes('friend') || message.includes('relationship') || message.includes('lonely') || message.includes('social')) {
    const socialResponses = [
      "Relationships and social connections can be complex and sometimes challenging. It sounds like you're navigating something difficult in your social world. Would you like to talk about what's been happening with your relationships?",
      "Social situations and relationships can bring up a lot of emotions. It's normal to struggle with these connections sometimes. What's been on your mind about your relationships or social life?",
      "Human connections are so important, but they can also be sources of stress or confusion. I'm here to listen to whatever you're experiencing with friends, family, or relationships. What's been weighing on you?",
      "Feeling lonely or having relationship troubles can be really painful. These connections matter so much to our wellbeing. What's been challenging for you in your social or relationship life?"
    ];
    return socialResponses[Math.floor(Math.random() * socialResponses.length)];
  }
  
  // General support responses with more variety
  const supportResponses = [
    "Thank you for sharing that with me. I'm here to support you on your wellness journey. Your thoughts and feelings matter, and I'm glad you're taking time to check in with yourself. Is there anything specific you'd like to talk about?",
    "I appreciate you opening up to me. That takes courage, and I want you to know that I'm here to listen without judgment. Your experiences are valid and important. What would feel most helpful for you right now?",
    "I'm here to listen and support you through whatever you're experiencing. Every person's journey is unique, and I'm honored that you're sharing yours with me. How are you feeling in this moment?",
    "It's brave of you to reach out. I'm here to help you navigate whatever you're experiencing, whether that's big challenges or just everyday ups and downs. What's on your mind today?",
    "I'm glad you're here and taking time for your mental health. That's a really important step. I'm here to provide a safe space for you to share whatever is on your heart or mind. What brings you here today?",
    "Thank you for trusting me with your thoughts. I'm here to listen, support, and help you process whatever you're going through. Your wellbeing matters, and so do you. What would be most helpful to explore right now?"
  ];
  
  return supportResponses[Math.floor(Math.random() * supportResponses.length)];
}