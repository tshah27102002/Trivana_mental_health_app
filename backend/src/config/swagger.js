import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

// Swagger definition
const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'Trivana Mental Health API',
    version: '2.0.0',
    description: 'AI-powered mental health support API with comprehensive features for wellness tracking, therapeutic journaling, crisis intervention, and personalized mental health support.',
    contact: {
      name: 'Trivana Development Team',
      email: 'support@trivana-mentalhealth.com',
    },
    license: {
      name: 'MIT',
      url: 'https://opensource.org/licenses/MIT',
    },
  },
  servers: [
    {
      url: 'https://backend-alpha-sand-68.vercel.app',
      description: 'Production server',
    },
    {
      url: 'http://localhost:5000',
      description: 'Development server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'User ID',
          },
          email: {
            type: 'string',
            format: 'email',
            description: 'User email address',
          },
          firstName: {
            type: 'string',
            description: 'User first name',
          },
          lastName: {
            type: 'string',
            description: 'User last name',
          },
          isVerified: {
            type: 'boolean',
            description: 'Email verification status',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            description: 'Account creation date',
          },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
          },
          message: {
            type: 'string',
          },
          user: {
            $ref: '#/components/schemas/User',
          },
          token: {
            type: 'string',
          },
          refreshToken: {
            type: 'string',
          },
        },
      },
      JournalEntry: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          title: {
            type: 'string',
          },
          content: {
            type: 'string',
          },
          mood: {
            type: 'integer',
            minimum: 1,
            maximum: 10,
          },
          tags: {
            type: 'array',
            items: {
              type: 'string',
            },
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      TherapeuticSession: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
          },
          category: {
            type: 'string',
            enum: ['emotion_processing', 'stress_management', 'goal_setting', 'relationship_health', 'mindfulness'],
          },
          responses: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                answer: { type: 'string' },
              },
            },
          },
          aiInsights: {
            type: 'string',
          },
          moodBefore: {
            type: 'integer',
            minimum: 1,
            maximum: 10,
          },
          moodAfter: {
            type: 'integer',
            minimum: 1,
            maximum: 10,
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      ChatMessage: {
        type: 'object',
        properties: {
          message: {
            type: 'string',
            description: 'User message to the AI assistant',
          },
        },
        required: ['message'],
      },
      ChatResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
          },
          response: {
            type: 'string',
            description: 'AI assistant response',
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
      Error: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: false,
          },
          message: {
            type: 'string',
            description: 'Error message',
          },
          error: {
            type: 'string',
            description: 'Detailed error information (development only)',
          },
        },
      },
    },
  },
};

// Options for the swagger docs
const options = {
  swaggerDefinition,
  // Paths to files containing OpenAPI definitions
  apis: ['./src/routes/*.js', './src/controllers/*.js', './src/app.js'],
};

// Initialize swagger-jsdoc
const swaggerSpec = swaggerJSDoc(options);

export { swaggerUi, swaggerSpec };