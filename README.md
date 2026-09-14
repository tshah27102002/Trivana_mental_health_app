# Trivana — Mental Health Companion App

A React Native mental health application for college students. Trivana combines on-device AI, passive sensing, gamified engagement, and evidence-based therapeutic tools into a private-first wellness experience.

---

## Features

### Vana — On-Device AI Companion
- **Conversational support** powered by Qwen2.5-3B-Instruct running entirely on the device (no cloud calls during chat)
- **RAG context pipeline** — MiniLM-L6-v2 embeddings index ~24 chunks of the user's behavioral, health, and journaling data for semantically-relevant responses
- Privacy-first: health and chat data never leave the device during inference

### Wellness Cards
- Proactive mental-health nudges triggered at key moments (after journaling, mindfulness sessions, mood check-ins)
- Model-generated insight, benefit, and encouragement text via Qwen2.5-3B
- 10 comfort animal SVGs (bear, cat, owl, deer, turtle, bunny, elephant, butterfly, fox, puppy)
- 5 card types: grounding (5-4-3-2-1 inline), breathing, gratitude, educational, affirmation
- 16 activity routes covering all major app features
- See [docs/WELLNESS_CARDS.md](docs/WELLNESS_CARDS.md) for full documentation

### Therapeutic Journaling
- **Standard journal** — mood-tagged free-text entries
- **Gratitude journal** — structured gratitude prompts
- **Therapeutic journal** — CBT-style guided prompts (cognitive restructuring, values clarification, etc.)
- **Advanced journal** — in-depth multi-section entries
- All entries indexed to the on-device RAG vector store

### Mindfulness & Breathing
- Guided breathing exercises (Box, 4-7-8, Coherent, etc.)
- Guided and unguided meditation sessions
- Mindful walking sessions with step tracking
- All sessions saved to SQLite and indexed to RAG

### Goals & Habits
- Daily and weekly habit goals with category breakdown
- Streak tracking per goal
- Check-in confirmation with optional notes
- Goal completion triggers RAG context refresh and wellness probe

### Gamification & Rewards
- XP and level system with tier progression
- Gem currency earned by completing activities
- Daily, weekly, and monthly quests
- Achievement system with rarity tiers (common → legendary)
- Leaderboard with friends

### Mental Health Assessments
- **PHQ-4** — validated 4-question weekly screening for anxiety and depression
- Anxiety and depression subscale scores
- Results stored locally and surfaced in Vana's context

### Passive Sensing & Data Collection
- HealthKit (iOS) / Health Connect (Android) integration
- Accelerometer-based activity recognition
- Location context (home / study / social / workout — never raw coordinates)
- Phone usage tracking (screen time, unlock count, top apps)
- Sleep detection via smart sleep tracker

### ML Predictions
- Next-day PHQ-4 score prediction using XGBoost (FastAPI service)
- 18 raw features → 5 activity scores → prediction

---

## Architecture

```
Trivana/
├── backend/                    # Node.js Express API (MongoDB)
│   ├── src/
│   │   ├── controllers/       # Request handlers
│   │   ├── models/            # Mongoose models (User, Goals, Rewards, …)
│   │   ├── routes/            # API routes
│   │   ├── middleware/        # Auth, validation, rate limiting
│   │   └── services/          # Business logic
│   └── package.json
├── src/                        # React Native frontend
│   ├── components/            # UI components (WellnessCard, chat, journal…)
│   ├── screens/               # All app screens
│   │   ├── auth/              # Login, Register, Verification
│   │   ├── main/              # Dashboard, Journal, Chat, Breathing, PHQ-4
│   │   ├── mindfulness/       # Meditation, MindfulWalking
│   │   ├── onboarding/        # Welcome, Profile Setup, Preferences
│   │   └── rewards/           # Leaderboard, Achievements, Quests
│   ├── services/              # ~50 services (RAG, AI, sensors, health, data)
│   ├── contexts/              # React context providers
│   ├── navigation/            # React Navigation (Root → Main tabs)
│   ├── config/                # Environment, network, prompts
│   └── theme/                 # Colors, typography
├── ios/                        # iOS native project
├── android/                    # Android native project
└── docs/                       # Architecture and feature documentation
```

### Navigation Structure

```
RootNavigator
├── Auth (Login, Register, Onboarding)
└── Main (Bottom Tabs)
    ├── Dashboard
    ├── RAGChat (Vana)
    ├── Journal (List → NewEntry, Gratitude, Therapeutic, Advanced, Read)
    ├── Mindfulness (Home → Meditation, MindfulWalking, Breathing)
    ├── Rewards (Home → Leaderboard, Achievements, Quests)
    └── Profile (Profile → Edit, Permissions, Progress, TherapyHistory)
```

### On-Device AI Stack

| Component | Technology |
|-----------|-----------|
| LLM | Qwen2.5-3B-Instruct-Q4_K_M via `llama.rn` |
| Embeddings | MiniLM-L6-v2 via `@xenova/transformers` |
| Vector store | In-memory cosine similarity (`OnDeviceRAGService`) |
| Local database | SQLite via `UnifiedDatabaseService` |

### Backend Stack

| Component | Technology |
|-----------|-----------|
| API server | Node.js + Express |
| Database | MongoDB (Mongoose) |
| Auth | JWT with refresh token rotation |
| ML endpoint | Python FastAPI + XGBoost |
| Deployment | Vercel (serverless) |

---

## Quick Start

### Prerequisites

| Requirement | Version | Notes |
|-------------|---------|-------|
| Node.js | ≥18.0.0 | Required for backend and Metro |
| MongoDB | ≥5.0 | Local or Atlas cloud |
| Xcode | ≥15.0 | iOS development (macOS only) |
| Android Studio | Latest | Android development |
| Ruby | 3.3.x | iOS CocoaPods (via rbenv) |
| CocoaPods | ≥1.16 | iOS dependencies |

### Installation

```bash
# 1. Clone
git clone https://github.com/PictureResearch/MentalHealth_App.git
cd MentalHealth_App

# 2. React Native dependencies
npm install

# 3. Backend dependencies
cd backend && npm install && cd ..

# 4. iOS: CocoaPods
eval "$(rbenv init -)"
rbenv shell 3.3.0
cd ios && pod install && cd ..
```

---

## Running the Application

### Terminal 1 — Backend

```bash
cd backend
npm run dev
# API available at http://localhost:8080/api
```

### Terminal 2 — Metro Bundler

```bash
npm start
```

### Terminal 3 — Device

```bash
# Android
npm run android

# iOS Simulator
npm run ios

# iOS Physical Device (sign in Xcode first)
npx react-native run-ios --device "Your iPhone Name"
```

---

## Network Configuration

The app auto-detects the backend URL. Edit `src/config/networkDetection.ts`:

```typescript
export const NETWORK_IPS = {
  HOME: '192.168.1.83',       // Home WiFi — update this
  LIBRARY: '10.154.56.12',    // University network
  HOTSPOT: '172.20.10.2',     // Mobile hotspot
  LOCAL: 'localhost'
};
```

| Platform | Address |
|----------|---------|
| iOS Simulator | `localhost` |
| Android Emulator | `10.0.2.2` |
| Physical device | Your computer's LAN IP |

---

## Environment Variables

### Backend (`backend/.env`)

```bash
NODE_ENV=development
PORT=8080
MONGODB_URI=mongodb://localhost:27017/trivana-backend
JWT_SECRET=your-jwt-secret
JWT_EXPIRE=7d
JWT_REFRESH_SECRET=your-refresh-secret
JWT_REFRESH_EXPIRE=30d
SENDGRID_API_KEY=your-sendgrid-key
FROM_EMAIL=noreply@trivana.com
CLIENT_URL=http://localhost:19006
APP_NAME=Trivana Mental Health
```

---

## Key Services

| Service | Purpose |
|---------|---------|
| `WellnessCardGeneratorService` | Qwen-powered card generation with AsyncStorage cache |
| `WellnessProbeService` | Distress scoring, rate limiting, trigger coordination |
| `DataSummarizationService` | 24-chunk RAG data pipeline |
| `RAGIndexManager` | Debounced vector index rebuild |
| `OnDeviceRAGService` | MiniLM-L6-v2 vector store, cosine similarity search |
| `DataContextBuilder` | ~800-token context assembly for Qwen |
| `QwenModelService` | llama.rn inference, streaming |
| `UnifiedDatabaseService` | SQLite CRUD for all local data (12 tables) |
| `ImprovedHealthKitService` | HealthKit integration (iOS) |
| `AndroidHealthConnectService` | Health Connect integration (Android) |
| `goalNotificationService` | @notifee goal reminder notifications |

---

## Common Commands

```bash
npm start                          # Start Metro
npm run android                    # Run on Android
npm run ios                        # Run on iOS
npm run clean                      # Clean build caches
npm start -- --reset-cache         # Reset Metro cache
cd ios && pod install && cd ..     # Reinstall iOS pods
cd android && ./gradlew clean      # Clean Android build
```

---

## Troubleshooting

**Network error on Android** — Update `src/config/networkDetection.ts` with your machine's LAN IP.

**Icons show as question marks (iOS)** — Ensure `Info.plist` includes `UIAppFonts`. Reinstall pods and clean build.

**"Sandbox is not in sync"**
```bash
cd ios && rm -rf Pods Podfile.lock && pod install && cd ..
```

**Metro can't resolve module**
```bash
npm start -- --reset-cache
```

**Android build failure**
```bash
cd android && ./gradlew clean && cd ..
npm run android
```

---

## Documentation

| Document | Description |
|----------|-------------|
| [docs/WELLNESS_CARDS.md](docs/WELLNESS_CARDS.md) | Wellness card pipeline, comfort animals, trigger points, activity routing |
| [docs/RAG_PIPELINE.md](docs/RAG_PIPELINE.md) | RAG context pipeline, data chunks, rebuild triggers, Qwen integration |
| [backend/README.md](backend/README.md) | Backend API endpoints, deployment, environment variables |
| [API Docs (Swagger)](http://localhost:8080/api/docs) | Interactive API documentation |

---

## Security Notes

- Never commit `.env` files
- Use strong JWT secrets in production
- Enable HTTPS in production
- Configure CORS for production origins
- All on-device AI inference and health data remain on device
