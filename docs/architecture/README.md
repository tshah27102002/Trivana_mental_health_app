# Trivana Paper Architecture Diagrams

These diagrams are code-derived summaries of the current Trivana system and are intended for paper writing, thesis figures, and presentation material.

They are based on the current implementation in:

- `App.tsx`
- `src/navigation/`
- `src/contexts/`
- `src/services/`
- `backend/src/app.js`
- `api/app.py`

## Diagram Files

- `system-overview.mmd`
  - Recommended caption: `Figure 1. End-to-end system architecture of the Trivana mental health platform.`
- `on-device-ai-engine.mmd`
  - Recommended caption: `Figure 2. On-device AI engine used by Vana for retrieval-augmented conversational support and proactive wellness cards.`
- `predictive-ml-pipeline.mmd`
  - Recommended caption: `Figure 3. Cloud-assisted predictive PHQ-4 pipeline integrating mobile sensing, feature engineering, and FastAPI inference.`

## Scope Covered

- React Native mobile app
- Auth and onboarding
- Dashboard and mood check-ins
- Journaling system
- Mindfulness system
- Goals, rewards, quests, and leaderboard
- Passive sensing and background collection
- On-device Qwen + RAG engine
- Wellness card recommendation engine
- Cloud Node.js backend
- FastAPI ML prediction service

## Notes

- The diagrams intentionally separate:
  - on-device private AI inference
  - cloud application backend
  - hosted predictive ML inference
- The Vana chat path is on-device.
- The PHQ-4 prediction path is cloud-assisted through the hosted FastAPI API.
- These are editable Mermaid source files so they can be exported later as SVG or PNG for a paper.
