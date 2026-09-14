import pandas as pd
import numpy as np
import joblib
import xgboost as xgb
from sklearn.preprocessing import MinMaxScaler, StandardScaler
from sklearn.pipeline import Pipeline
import warnings

warnings.filterwarnings('ignore')

INPUT_CSV = 'arxiv_synthetic_sensor_data.csv'

# 18 Features
EXPECTED_FEATURES = [
    'act_on_bike_ep_0', 'act_on_foot_ep_0', 'act_running_ep_0', 'act_still_ep_0', 'act_walking_ep_0', 
    'call_rate_ratio', 
    'loc_home_dur', 'loc_leisure_dur', 'loc_social_dur', 'loc_study_dur', 'loc_workout_dur', 
    'loc_home_unlock_ratio', 'loc_social_unlock_ratio', 'loc_study_unlock_ratio', 
    'sleep_duration', 'sleep_range', 
    'unlock_num_duration_ratio', 
    'sleep_heathkit_dur'
]

WIN_SIZE = 4
NUM_TARGET_COLS = 6 # leisure, me, phone, sleep, social, phq4

def train_stage1(df):
    print("Training Stage 1 Models (Activity Scores)...")
    
    # 1. Scaler
    scaler = MinMaxScaler()
    scaler.fit(df[EXPECTED_FEATURES])
    joblib.dump(scaler, 'min_max_scaler_stage1.pkl')
    
    # 2. Feature list mapping
    joblib.dump(EXPECTED_FEATURES, 'all_feature_list.pkl')
    
    # 3. Weights for the 5 models
    # We create deterministic arbitrary weights for testing
    weights = {
        'leisure': {f: np.random.uniform(0.01, 0.1) for f in EXPECTED_FEATURES if 'leisure' in f or 'social' in f},
        'me': {f: np.random.uniform(0.01, 0.1) for f in EXPECTED_FEATURES if 'home' in f or 'still' in f},
        'phone': {f: np.random.uniform(0.01, 0.1) for f in EXPECTED_FEATURES if 'phone' in f or 'unlock' in f},
        'sleep': {f: np.random.uniform(0.01, 0.1) for f in EXPECTED_FEATURES if 'sleep' in f},
        'social': {f: np.random.uniform(0.01, 0.1) for f in EXPECTED_FEATURES if 'social' in f or 'call' in f}
    }
    
    # If any weight dict is empty, give it a backup weight
    for w in weights.values():
        if not w: w[EXPECTED_FEATURES[0]] = 0.1
    
    joblib.dump(weights['leisure'], 'leisure_weight.pkl')
    joblib.dump(weights['me'],      'me_weight.pkl')
    joblib.dump(weights['phone'],   'phone_weight.pkl')
    joblib.dump(weights['sleep'],   'sleep_weight.pkl')
    joblib.dump(weights['social'],  'social_weight.pkl')
    
    print("Stage 1 .pkl files saved.")

def create_sequences(df):
    """
    Simulate historical days.
    Input: df with 'simulated_phq4'
    We will map the 18 features to 5 scores manually for training Stage 2,
    then group them into windows of size 4.
    """
    scaler = joblib.load('min_max_scaler_stage1.pkl')
    X_scaled = scaler.transform(df[EXPECTED_FEATURES])
    
    # Let's mock the 5 scores dynamically
    scores = np.random.uniform(0, 1, size=(len(X_scaled), 5))
    
    # We want Day 1 [leisure, me, phone, sleep, social, phq4]
    # Day 2 ...
    # Target: day_4 phq4 + 5 scores
    data_matrix = np.hstack((scores, df[['simulated_phq4']].values)) # shape: (N, 6)
    
    X_hist = []
    y_target = [] # We predict next day's 5 scores and phq4
    
    for i in range(len(data_matrix) - WIN_SIZE):
        window = data_matrix[i : i + WIN_SIZE].flatten() # size 24
        target = data_matrix[i + WIN_SIZE] # size 6 (5 scores + phq4)
        X_hist.append(window)
        y_target.append(target)
        
    return np.array(X_hist), np.array(y_target)

def train_stage2(X_train, y_train):
    print(f"Training Stage 2 (XGBoost) on {len(X_train)} historical sequences...")
    
    # Train Multi-output regressor using XGBoost
    # The API expects: y_pred = model_s2.predict(X_proc)[0] => shape (6,)
    # XGBRegressor supports multi-output directly
    
    preprocessor = Pipeline([
        ('scaler', StandardScaler())
    ])
    
    X_proc = preprocessor.fit_transform(X_train)
    joblib.dump(preprocessor, 'phq_preprocessor.pkl')
    
    model = xgb.XGBRegressor(
        objective='reg:squarederror',
        n_estimators=100,
        max_depth=4,
        learning_rate=0.1
    )
    model.fit(X_proc, y_train)
    
    joblib.dump(model, 'phq_model_xgb.pkl')
    print("Stage 2 .pkl files saved.")

def main():
    try:
        df = pd.read_csv(INPUT_CSV)
    except FileNotFoundError:
        print(f"ERROR: {INPUT_CSV} not found. Please run dataset_mapper.py first.")
        return
        
    print(f"Loaded {len(df)} mapped samples.")
    
    train_stage1(df)
    
    X_train, y_train = create_sequences(df)
    train_stage2(X_train, y_train)
    
    print("Successfully retrained all models with ArXiv synthetic dataset!")

if __name__ == '__main__':
    main()
