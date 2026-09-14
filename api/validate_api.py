import json
import requests
import time
import subprocess
import os

import sys
print("Starting FastAPI server in background...")
server_process = subprocess.Popen([sys.executable, "-m", "uvicorn", "app:app", "--port", "8008"])

time.sleep(3) # Wait for server to boot

BASE_URL = "http://127.0.0.1:8008"

try:
    print("Testing /health ...", end=" ")
    r = requests.get(f"{BASE_URL}/health")
    r.raise_for_status()
    print("OK")
    print(json.dumps(r.json(), indent=2))
    
    # 18 Features
    raw_features = [45, 120, 10, 780, 110, 0.05, 360, 60, 120, 180, 30, 0.042, 0.067, 0.067, 480, 540, 0.5, 450]
    print("\nTesting /calculate_scores ...", end=" ")
    r = requests.post(f"{BASE_URL}/calculate_scores", json={"raw_features": raw_features})
    r.raise_for_status()
    print("OK")
    scores_res = r.json()
    print(json.dumps(scores_res, indent=2))
    
    # Simulate 4 days of history (5 activity scores + PHQ-4) * 4
    historical_data = [
        0.5, 0.5, 0.5, 0.5, 0.5, 1,
        0.6, 0.6, 0.6, 0.6, 0.6, 1,
        0.7, 0.7, 0.7, 0.7, 0.7, 1,
        0.8, 0.8, 0.8, 0.8, 0.8, 1
    ]
    print("\nTesting /predict_next_day ...", end=" ")
    r = requests.post(f"{BASE_URL}/predict_next_day", json={"historical_data": historical_data})
    r.raise_for_status()
    print("OK")
    print(json.dumps(r.json(), indent=2))
    
    print("\nAPI Validation SUCCESS.")
    
finally:
    print("Shutting down server...")
    server_process.terminate()
