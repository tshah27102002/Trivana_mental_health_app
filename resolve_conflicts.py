import os
import re

def resolve_file_keep_head(filepath):
    try:
        with open(filepath, 'r') as f:
            content = f.read()
    except Exception as e:
        print(f"Error reading {filepath}: {e}")
        return

    # Regular expression to match Git conflict markers
    # It captures the HEAD content (group 1) and discards the origin/main content
    pattern = re.compile(r'<<<<<<< HEAD\n(.*?)(?:\|\|\|\|\|\|\| .*?\n.*?)?=======\n(.*?)(?:>>>>>>> origin/main\n?)', re.DOTALL)
    
    new_content, count = pattern.subn(r'\1', content)
    
    if count > 0:
        with open(filepath, 'w') as f:
            f.write(new_content)
        print(f"Resolved {count} conflicts in {filepath} (kept HEAD).")
    else:
        print(f"No conflicts found in {filepath} with the specified markers.")

files_to_resolve = [
    ".gitignore",
    "android/.settings/org.eclipse.buildship.core.prefs",
    "api/.dockerignore",
    "api/Dockerfile",
    "api/app.py",
    "api/requirements.txt",
    "src/config/environment.ts",
    "src/screens/MLDataDashboardScreen.tsx",
    "src/services/MLPredictionService.ts"
]

for file in files_to_resolve:
    resolve_file_keep_head(file)

