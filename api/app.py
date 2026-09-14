import joblib
import numpy as np
import warnings
import json
import random
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

warnings.filterwarnings('ignore')

# Resolve artifacts relative to this file (cwd differs on Vercel / local)
_ARTIFACT_DIR = os.path.dirname(os.path.abspath(__file__))


def _artifact_path(filename: str) -> str:
    return os.path.join(_ARTIFACT_DIR, filename)


app = FastAPI(title="PHQ Prediction API")
BASE_DIR = Path(__file__).resolve().parent

# CORS configuration - Allow React Native app to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],  # Allow all HTTP methods
    allow_headers=["*"],  # Allow all headers
)

WIN_SIZE = 4
NUM_TARGET_COLS = 6 
EXPECTED_HISTORY_INPUT_SIZE = WIN_SIZE * NUM_TARGET_COLS

weights = {}
min_max_scaler_s1 = None
all_feature_list = None
model_s2 = None
preprocessor_s2 = None

EXPECTED_RAW_FEATURE_ORDER = [
    'act_on_bike_ep_0', 'act_on_foot_ep_0', 'act_running_ep_0', 'act_still_ep_0', 'act_walking_ep_0', 
    'call_rate_ratio', 
    'loc_home_dur', 'loc_leisure_dur', 'loc_social_dur', 'loc_study_dur', 'loc_workout_dur', 
    'loc_home_unlock_ratio', 'loc_social_unlock_ratio', 'loc_study_unlock_ratio', 
    'sleep_duration', 'sleep_range', 
    'unlock_num_duration_ratio', 
    'sleep_heathkit_dur'
]

_RAW_ORDER_INDEX = {name: i for i, name in enumerate(EXPECTED_RAW_FEATURE_ORDER)}


def _reordered_feature_matrix(raw_features: list[float]) -> np.ndarray:
    """Build shape (1, n_cols) in the column order expected by min_max_scaler_s1."""
    if all_feature_list is None:
        raise HTTPException(status_code=500, detail="Stage 1 scaler feature list not loaded.")
    row = np.zeros((1, len(all_feature_list)), dtype=np.float64)
    for j, feat in enumerate(all_feature_list):
        if feat not in _RAW_ORDER_INDEX:
            raise HTTPException(status_code=500, detail=f"Unknown feature in model list: {feat}")
        row[0, j] = raw_features[_RAW_ORDER_INDEX[feat]]
    return row


def load_artifacts():
    global weights, min_max_scaler_s1, model_s2, preprocessor_s2, all_feature_list
    try:
        weights['leisure'] = joblib.load(_artifact_path('leisure_weight.pkl'))
        weights['me'] = joblib.load(_artifact_path('me_weight.pkl'))
        weights['phone'] = joblib.load(_artifact_path('phone_weight.pkl'))
        weights['sleep'] = joblib.load(_artifact_path('sleep_weight.pkl'))
        weights['social'] = joblib.load(_artifact_path('social_weight.pkl'))
        min_max_scaler_s1 = joblib.load(_artifact_path('min_max_scaler_stage1.pkl'))
        all_feature_list = joblib.load(_artifact_path('all_feature_list.pkl'))
        model_s2 = joblib.load(_artifact_path('phq_model_xgb_new.pkl'))
        preprocessor_s2 = joblib.load(_artifact_path('phq_preprocessor_new.pkl'))
    except FileNotFoundError as e:
        raise RuntimeError(f"Model loading failed due to missing file: {e}")
    except Exception as e:
        raise RuntimeError(f"An unexpected error occurred during model loading: {e}")
load_artifacts()


class DailyRawInput(BaseModel):
    raw_features: list[float]

class HistoryInput(BaseModel):
    historical_data: list[float]


def calculate_score(normalized_map, weight_dict):
    score = 0
    for feature, imp in weight_dict.items():
        if feature in normalized_map:
            value = normalized_map[feature]
            score += imp * float(value)
    return score

@app.get("/")
def read_root():
    """Root endpoint - API information"""
    return {
        "name": "PHQ Prediction API",
        "version": "1.0.0",
        "status": "running",
        "endpoints": {
            "health": "/health",
            "calculate_scores": "POST /calculate_scores",
            "predict_next_day": "POST /predict_next_day",
            "kaggle_sample": "GET /kaggle_sample"
        }
    }

@app.get("/health")
def health_check():
    """Health check endpoint - verify API is running and models are loaded"""
    models_loaded = all([
        weights.get('leisure') is not None,
        weights.get('me') is not None,
        weights.get('phone') is not None,
        weights.get('sleep') is not None,
        weights.get('social') is not None,
        min_max_scaler_s1 is not None,
        model_s2 is not None,
        preprocessor_s2 is not None,
        all_feature_list is not None
    ])

    return {
        "status": "healthy" if models_loaded else "unhealthy",
        "models_loaded": models_loaded,
        "expected_features": len(EXPECTED_RAW_FEATURE_ORDER),
        "expected_history_size": EXPECTED_HISTORY_INPUT_SIZE
    }

@app.get("/kaggle_sample")
def get_kaggle_sample():
    """Returns a random record from the generated arxiv/kaggle JSON dataset"""
    json_path = _artifact_path('arxiv_data_with_features.json')
    if not os.path.exists(json_path):
        raise HTTPException(status_code=404, detail="arxiv_data_with_features.json not found. Run dataset_mapper.py first.")
    
    with json_path.open('r') as f:
        data = json.load(f)
        
    if not data:
        raise HTTPException(status_code=404, detail="Dataset is empty.")
        
    sample = random.choice(data)
    
    # Extract the ordered features for easy frontend insertion
    ordered_features = [sample.get(f, 0.0) for f in EXPECTED_RAW_FEATURE_ORDER]
    
    return {
        "status": "success",
        "metadata": {
            "title": sample.get('kaggle_title', ''),
            "authors": sample.get('kaggle_authors', ''),
            "abstract": sample.get('kaggle_abstract', '')
        },
        "raw_features_ordered": ordered_features,
        "feature_dict": {k: sample[k] for k in EXPECTED_RAW_FEATURE_ORDER if k in sample}
    }

@app.post("/calculate_scores")
def calculate_daily_scores(data: DailyRawInput):
    if len(data.raw_features) != len(EXPECTED_RAW_FEATURE_ORDER):
        raise HTTPException(status_code=400, detail=f"Input size mismatch. Expected {len(EXPECTED_RAW_FEATURE_ORDER)} features, received {len(data.raw_features)}.")
    raw_input_reordered = _reordered_feature_matrix(data.raw_features)
    normalized_features_array = min_max_scaler_s1.transform(raw_input_reordered)[0]
    normalized_feature_map = {name: val for name, val in zip(all_feature_list, normalized_features_array)}
    scores = {
        'leisure_score': calculate_score(normalized_feature_map, weights['leisure']),
        'me_score': calculate_score(normalized_feature_map, weights['me']),
        'phone_score': calculate_score(normalized_feature_map, weights['phone']),
        'sleep_score': calculate_score(normalized_feature_map, weights['sleep']),
        'social_score': calculate_score(normalized_feature_map, weights['social']),
    }
    for key, value in scores.items():
        scores[key] = max(0.0, min(1.0, value))
    return {
        "status": "success",
        "calculated_scores": scores
    }

@app.post("/predict_next_day")
def predict_next_day_scores(data: HistoryInput):
    if model_s2 is None or preprocessor_s2 is None:
        raise HTTPException(status_code=500, detail="Stage 2 model not loaded.")
    input_data = np.array(data.historical_data).reshape(1, -1)
    if input_data.shape[1] != EXPECTED_HISTORY_INPUT_SIZE:
        raise HTTPException(status_code=400, detail=f"Input size mismatch. Expected {EXPECTED_HISTORY_INPUT_SIZE} history values (4 days * 6 scores).")
    X_proc = preprocessor_s2.transform(input_data)
    y_pred = model_s2.predict(X_proc)[0]
    phq4_pred_raw = y_pred[5]
    phq4_pred_int = np.clip(np.round(phq4_pred_raw).astype(int), 0, 3)
    activity_scores = {
        'leisure_score': float(y_pred[0]),
        'me_score': float(y_pred[1]),
        'phone_score': float(y_pred[2]),
        'sleep_score': float(y_pred[3]),
        'social_score': float(y_pred[4]),
    }
    return {
        "status": "success",
        "predicted_scores": activity_scores,
        "predicted_phq4_category": int(phq4_pred_int)
    }
