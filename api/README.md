# Lyra ML Prediction API

FastAPI-based machine learning prediction service for mental health assessment.

## Overview

This API provides two endpoints for mental health prediction:

1. **POST /calculate_scores** - Calculate activity scores from 18 raw behavioral features
2. **POST /predict_next_day** - Predict next-day mental health (PHQ-4 category) from 4 days of historical data

## Requirements

- Python 3.8+
- FastAPI
- XGBoost
- scikit-learn
- numpy
- joblib
- uvicorn

## Installation

1. **Navigate to API directory:**
   ```bash
   cd api
   ```

2. **Create virtual environment (recommended):**
   ```bash
   python -m venv venv

   # Activate on Windows:
   venv\Scripts\activate

   # Activate on Mac/Linux:
   source venv/bin/activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

For **`retrain_models.py`** / **`dataset_mapper.py`** only, install pandas locally: `pip install pandas`.

## Deploy for testers (HTTPS) — Render Docker (recommended)

**Vercel:** You can link this repo under your team (e.g. [tanay-shahs-projects on Vercel](https://vercel.com/tanay-shahs-projects-b9dad6b9)) with **Root Directory = `api`**, but **the build will fail**: installed dependencies (XGBoost + scikit-learn + SciPy, ~1GB) exceed Vercel’s serverless **~500MB** limit. This is a platform cap, not a bug in this repo.

**Render (free tier):** Run the same FastAPI app in a container.

1. Push this repo to GitHub (if it is not already).
2. In [Render](https://render.com) → **New +** → **Web Service** → connect the repo.
3. Set **Root Directory** to `api`.
4. **Runtime:** **Docker** (uses `api/Dockerfile`).
5. **Instance type:** Free (cold starts are slow; first `/health` may take 30–60s).
6. Deploy, then copy the service URL (e.g. `https://lyra-ml-api.onrender.com` if you name the service `lyra-ml-api`).
7. In the app, set **`PRODUCTION_ML_API_URL`** in `src/config/environment.ts` to that origin (https, no trailing slash).

**Local Docker**

```bash
cd api
docker build -t lyra-ml-api .
docker run -p 8000:8000 lyra-ml-api
```

## Running the API

### Development Mode (with auto-reload):

```bash
python -m uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

### Production Mode:

```bash
python -m uvicorn app:app --host 0.0.0.0 --port 8000
```

The API will be available at:
- **Android Emulator:** `http://10.0.2.2:8000`
- **iOS Simulator:** `http://127.0.0.1:8000`
- **Physical Device (local):** `http://<YOUR_COMPUTER_IP>:8000`
- **Production (Render / any HTTPS host):** `https://<your-service>` — used automatically in **release** app builds; **debug** builds still use localhost / emulator URLs via `getMlApiBaseUrl()` in `src/config/environment.ts`.

## API Endpoints

### 1. Health Check

```bash
GET /health
```

**Response:**
```json
{
  "status": "healthy",
  "models_loaded": true,
  "expected_features": 18,
  "expected_history_size": 24
}
```

### 2. Calculate Activity Scores (Stage 1)

```bash
POST /calculate_scores
```

**Request Body:**
```json
{
  "raw_features": [
    45,    // act_on_bike_ep_0
    120,   // act_on_foot_ep_0
    10,    // act_running_ep_0
    780,   // act_still_ep_0
    110,   // act_walking_ep_0
    0.05,  // call_rate_ratio
    360,   // loc_home_dur
    60,    // loc_leisure_dur
    120,   // loc_social_dur
    180,   // loc_study_dur
    30,    // loc_workout_dur
    0.042, // loc_home_unlock_ratio
    0.067, // loc_social_unlock_ratio
    0.067, // loc_study_unlock_ratio
    480,   // sleep_duration
    540,   // sleep_range
    0.5,   // unlock_num_duration_ratio
    450    // sleep_heathkit_dur
  ]
}
```

**Response:**
```json
{
  "status": "success",
  "calculated_scores": {
    "leisure_score": 0.65,
    "me_score": 0.72,
    "phone_score": 0.58,
    "sleep_score": 0.81,
    "social_score": 0.69
  }
}
```

### 3. Predict Next Day (Stage 2)

```bash
POST /predict_next_day
```

**Request Body:**
```json
{
  "historical_data": [
    // Day 1
    0.65, 0.72, 0.58, 0.81, 0.69, 2,
    // Day 2
    0.68, 0.75, 0.60, 0.79, 0.71, 2,
    // Day 3
    0.63, 0.70, 0.62, 0.77, 0.68, 2,
    // Day 4
    0.66, 0.73, 0.59, 0.80, 0.70, 2
  ]
}
```

Format: `[leisure, me, phone, sleep, social, phq4]` × 4 days = 24 values

**Response:**
```json
{
  "status": "success",
  "predicted_scores": {
    "leisure_score": 0.67,
    "me_score": 0.74,
    "phone_score": 0.61,
    "sleep_score": 0.82,
    "social_score": 0.71
  },
  "predicted_phq4_category": 1
}
```

**PHQ-4 Categories:**
- `0`: Normal (0-2)
- `1`: Mild (3-5)
- `2`: Moderate (6-8)
- `3`: Severe (9-12)

## Testing the API

### Using cURL:

**Health Check:**
```bash
curl http://localhost:8000/health
```

**Calculate Scores:**
```bash
curl -X POST http://localhost:8000/calculate_scores \
  -H "Content-Type: application/json" \
  -d '{
    "raw_features": [45, 120, 10, 780, 110, 0.05, 360, 60, 120, 180, 30, 0.042, 0.067, 0.067, 480, 540, 0.5, 450]
  }'
```

### Using the Mobile App:

1. Open the ML Data Dashboard screen
2. Collect data for at least 4 days
3. Tap **"Test API"** button to verify connection
4. Tap **"Run Prediction"** button to generate prediction

## Model Files

The following pre-trained model files must be present in the `api/` directory:

- `leisure_weight.pkl` - Leisure activity importance weights
- `me_weight.pkl` - Personal time importance weights
- `phone_weight.pkl` - Phone usage importance weights
- `sleep_weight.pkl` - Sleep importance weights
- `social_weight.pkl` - Social interaction importance weights
- `min_max_scaler_stage1.pkl` - Feature normalization scaler
- `all_feature_list.pkl` - Feature name ordering
- `phq_model_xgb.pkl` - XGBoost PHQ-4 prediction model
- `phq_preprocessor.pkl` - Preprocessing pipeline

## Troubleshooting

### API Not Connecting from Mobile App

**Android Emulator:**
- Make sure you're using `http://10.0.2.2:8000` (not localhost)
- Run: `adb reverse tcp:8000 tcp:8000` if still not working

**iOS Simulator:**
- Should work with `http://127.0.0.1:8000`

**Physical Device:**
- Both devices must be on same WiFi network
- Use your computer's IP address (e.g., `http://192.168.1.100:8000`)
- Update `ML_API_BASE_URL` in `MLPredictionService.ts`

### Model Loading Errors

If you see "Model loading failed" errors:

1. Verify all `.pkl` files are in the `api/` directory
2. Check file permissions
3. Ensure compatible Python/scikit-learn/XGBoost versions

### CORS Errors

CORS is already configured to allow all origins in development. If you still see CORS errors:

1. Verify the CORS middleware is properly configured in `app.py`
2. Check browser/app console for specific CORS error messages
3. Ensure you're making requests to the correct URL

## API Documentation

When the server is running, visit:
- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc

## Production Deployment

For production deployment, consider:

1. **Security:**
   - Restrict CORS to specific origins
   - Add authentication/API keys
   - Use HTTPS

2. **Performance:**
   - Use multiple workers: `uvicorn app:app --workers 4`
   - Deploy behind nginx or similar reverse proxy
   - Consider caching for repeated predictions

3. **Monitoring:**
   - Add logging
   - Set up health check monitoring
   - Track API usage metrics

## Development

To modify the API:

1. Edit `app.py`
2. Server auto-reloads if running with `--reload` flag
3. Test changes using `/health` and `/docs` endpoints
4. Update mobile app if API contract changes

## License

Part of the Lyra Mental Health App project.
