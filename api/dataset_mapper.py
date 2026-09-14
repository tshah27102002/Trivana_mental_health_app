import json
import os
import pandas as pd
import numpy as np

# Try to use arxiv package if user doesn't have the massive 4GB Kaggle zip extracted
try:
    import arxiv
    HAS_ARXIV_LIB = True
except ImportError:
    HAS_ARXIV_LIB = False

KAGGLE_FILE = 'arxiv-metadata-oai-snapshot.json'
OUTPUT_CSV = 'arxiv_synthetic_sensor_data.csv'

EXPECTED_FEATURES = [
    'act_on_bike_ep_0', 'act_on_foot_ep_0', 'act_running_ep_0', 'act_still_ep_0', 'act_walking_ep_0', 
    'call_rate_ratio', 
    'loc_home_dur', 'loc_leisure_dur', 'loc_social_dur', 'loc_study_dur', 'loc_workout_dur', 
    'loc_home_unlock_ratio', 'loc_social_unlock_ratio', 'loc_study_unlock_ratio', 
    'sleep_duration', 'sleep_range', 
    'unlock_num_duration_ratio', 
    'sleep_heathkit_dur'
]

def generate_synthetic_features(paper):
    """
    Maps a single arXiv paper's metadata to the 18 ML dashboard sensor features.
    This creates a deterministic but synthetic mapping.
    """
    title = paper.get('title', '')
    abstract = paper.get('abstract', '')
    authors = paper.get('authors_parsed', []) if 'authors_parsed' in paper else paper.get('authors', [])
    categories = paper.get('categories', '').split()
    
    # 1. Title length -> walking/running features
    # Longer titles map to more "walking", shorter to "running"
    title_len = len(title)
    act_walking_ep_0 = min(title_len * 2.5, 300)
    act_running_ep_0 = max(0, 100 - title_len)
    
    # 2. Abstract length -> sleep features
    # Longer abstract implies longer "sleep"
    abs_len = len(abstract)
    sleep_duration = min(abs_len, 600)  # max 10 hours
    sleep_heathkit_dur = sleep_duration * 0.95
    sleep_range = sleep_duration + np.random.randint(10, 60)
    
    # 3. Number of authors -> social features
    num_authors = len(authors) if isinstance(authors, list) else len(str(authors).split(','))
    loc_social_dur = min(num_authors * 30, 240)
    loc_social_unlock_ratio = min(num_authors * 0.05, 0.5)
    
    # 4. Number of categories -> study/work features
    num_categories = len(categories)
    loc_study_dur = min(num_categories * 60, 360)
    loc_study_unlock_ratio = min(num_categories * 0.08, 0.4)
    
    # 5. Word count heuristics -> phone usage 
    word_count = len(abstract.split())
    call_rate_ratio = min(word_count / 1000.0, 1.0)
    unlock_num_duration_ratio = min(word_count / 500.0, 1.0)
    
    # Fill remaining logically or deterministically using hash of ID
    paper_id = str(paper.get('id', '0'))
    id_hash = hash(paper_id) % 100
    
    act_on_bike_ep_0 = id_hash
    act_on_foot_ep_0 = act_walking_ep_0 + act_running_ep_0
    act_still_ep_0 = max(0, 1440 - (act_on_foot_ep_0 + act_on_bike_ep_0 + sleep_duration))
    
    loc_home_dur = max(0, 1440 - (loc_social_dur + loc_study_dur + id_hash))
    loc_leisure_dur = id_hash * 2
    loc_workout_dur = id_hash
    loc_home_unlock_ratio = 0.1 + (id_hash / 1000.0)

    # Note: Returning a dictionary mapping
    return {
        'act_on_bike_ep_0': float(act_on_bike_ep_0),
        'act_on_foot_ep_0': float(act_on_foot_ep_0),
        'act_running_ep_0': float(act_running_ep_0),
        'act_still_ep_0': float(act_still_ep_0),
        'act_walking_ep_0': float(act_walking_ep_0),
        
        'call_rate_ratio': float(call_rate_ratio),
        
        'loc_home_dur': float(loc_home_dur),
        'loc_leisure_dur': float(loc_leisure_dur),
        'loc_social_dur': float(loc_social_dur),
        'loc_study_dur': float(loc_study_dur),
        'loc_workout_dur': float(loc_workout_dur),
        
        'loc_home_unlock_ratio': float(loc_home_unlock_ratio),
        'loc_social_unlock_ratio': float(loc_social_unlock_ratio),
        'loc_study_unlock_ratio': float(loc_study_unlock_ratio),
        
        'sleep_duration': float(sleep_duration),
        'sleep_range': float(sleep_range),
        'unlock_num_duration_ratio': float(unlock_num_duration_ratio),
        'sleep_heathkit_dur': float(sleep_heathkit_dur)
    }

def fetch_arxiv_api(num_papers=300):
    print(f"Fetching {num_papers} papers from arXiv API for synthesis...")
    search = arxiv.Search(
        query="cs.AI OR cs.LG OR stat.ML",
        max_results=num_papers,
        sort_by=arxiv.SortCriterion.SubmittedDate
    )
    
    papers = []
    for result in search.results():
        papers.append({
            'id': result.entry_id,
            'title': result.title,
            'abstract': result.summary,
            'authors': [a.name for a in result.authors],
            'categories': " ".join(result.categories)
        })
    return papers

def load_kaggle_json(filepath, limit=300):
    print(f"Loading first {limit} papers from {filepath}...")
    papers = []
    with open(filepath, 'r') as f:
        for _ in range(limit):
            line = f.readline()
            if not line: break
            papers.append(json.loads(line))
    return papers

def main():
    papers = []
    
    # Approach 1: Try Kaggle file if it exists
    if os.path.exists(KAGGLE_FILE):
        papers = load_kaggle_json(KAGGLE_FILE, limit=300)
    # Approach 2: Use API 
    elif HAS_ARXIV_LIB:
        papers = fetch_arxiv_api(num_papers=300)
    else:
        print("ERROR: Kaggle JSON not found, and 'arxiv' pip module not installed.")
        print("Please run: pip install arxiv")
        return

    print(f"Successfully loaded {len(papers)} papers. Mapping to synthetic features...")
    
    mapped_features = []
    full_data = [] # For JSON export
    for p in papers:
        features = generate_synthetic_features(p)
        mapped_features.append(features)
        
        # Combine original text data with features for the unified JSON served to the app
        combined_record = {
            'kaggle_title': p.get('title', 'Unknown Title'),
            'kaggle_abstract': p.get('abstract', 'No abstract available.'),
            # Ensure it is a consistent string format
            'kaggle_authors': ", ".join(p.get('authors', [])) if isinstance(p.get('authors', []), list) else str(p.get('authors', '')),
        }
        combined_record.update(features)
        full_data.append(combined_record)
        
    df = pd.DataFrame(mapped_features)
    
    # We will simulate PHQ-4 categories (0, 1, 2, 3) 
    df['simulated_phq4'] = pd.cut(df['sleep_duration'], bins=[-1, 200, 400, 600, 9999], labels=[3, 2, 1, 0]).fillna(1).astype(int)
    
    df.to_csv(OUTPUT_CSV, index=False)
    print(f"Saved mapped dataset to {OUTPUT_CSV}")

    # Save the expanded JSON to be served via API
    with open('arxiv_data_with_features.json', 'w') as f:
        json.dump(full_data, f, indent=2)
    print("Saved combined data to arxiv_data_with_features.json")

if __name__ == '__main__':
    main()
