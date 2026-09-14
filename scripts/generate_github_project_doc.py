#!/usr/bin/env python3

from __future__ import annotations

import json
import re
import subprocess
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime
from pathlib import Path
from typing import Any


OWNER = "Priyanshu9898"
ROOT = Path(__file__).resolve().parents[1]
DOCS_DIR = ROOT / "docs"
OUTPUT_MD = DOCS_DIR / "github_projects_selected_summary.md"
OUTPUT_JSON = DOCS_DIR / "github_projects_selected_summary.json"

GRAPHQL_QUERY = """
query($login:String!) {
  user(login:$login) {
    repositories(
      first:90
      ownerAffiliations:OWNER
      orderBy:{field:UPDATED_AT,direction:DESC}
    ) {
      nodes {
        name
        url
        description
        isPrivate
        visibility
        updatedAt
        stargazerCount
      }
    }
  }
}
""".strip()

EXTRA_REPOS = [
    "Frontend-Assignment",
    "End-to-End-Malicious-URL-Detection",
    "GIPHY-Search-App",
    "SkillShare-A-Course-Website",
    "Stackoverflow-question-quality-detection",
    "OS--Page-Replacement-Algorithm-Simulator",
]

SECTION_LABELS = {
    "page_1": "Page 1 Repositories",
    "page_2": "Page 2 Repositories",
    "page_3_selected": "Selected Page 3 Repositories",
}

JS_PACKAGE_MAP = {
    "react": "React",
    "next": "Next.js",
    "express": "Express",
    "mongodb": "MongoDB",
    "mongoose": "Mongoose",
    "firebase": "Firebase",
    "firebase-admin": "Firebase Admin",
    "@supabase/supabase-js": "Supabase",
    "@supabase/auth-helpers-nextjs": "Supabase",
    "@prisma/client": "Prisma",
    "prisma": "Prisma",
    "tailwindcss": "Tailwind CSS",
    "bootstrap": "Bootstrap",
    "react-bootstrap": "React-Bootstrap",
    "@reduxjs/toolkit": "Redux Toolkit",
    "redux": "Redux",
    "framer-motion": "Framer Motion",
    "@clerk/nextjs": "Clerk",
    "clerk": "Clerk",
    "axios": "Axios",
    "nodemailer": "Nodemailer",
    "multer": "Multer",
    "cloudinary": "Cloudinary",
    "bcryptjs": "bcryptjs",
    "jsonwebtoken": "JWT",
    "razorpay": "Razorpay",
    "recharts": "Recharts",
    "flowbite-react": "Flowbite React",
    "@chakra-ui/react": "Chakra UI",
    "chakra-ui": "Chakra UI",
    "openai": "OpenAI API",
    "@google/generative-ai": "Google Gemini API",
    "tsparticles": "tsParticles",
    "three": "Three.js",
}

TOPIC_MAP = {
    "reactjs": "React",
    "react": "React",
    "nextjs": "Next.js",
    "nextjs13": "Next.js",
    "nextjs14": "Next.js",
    "tailwindcss": "Tailwind CSS",
    "expressjs": "Express",
    "nodejs": "Node.js",
    "mongodb": "MongoDB",
    "mongoose": "Mongoose",
    "firebase": "Firebase",
    "firebase-authentication": "Firebase Auth",
    "supabase": "Supabase",
    "prisma": "Prisma",
    "shadcn-ui": "shadcn/ui",
    "clerk": "Clerk",
    "framer-motion": "Framer Motion",
    "bootstrap": "Bootstrap",
    "bootstrap5": "Bootstrap 5",
    "material-ui": "Material UI",
    "flowbite-react": "Flowbite React",
    "api": "API integration",
    "python": "Python",
    "flask": "Flask",
    "streamlit": "Streamlit",
    "beautifulsoup4": "BeautifulSoup",
    "puppeteer": "Puppeteer",
    "opencv": "OpenCV",
    "sklearn": "scikit-learn",
    "pytorch": "PyTorch",
    "timm": "timm",
    "huggingface": "Hugging Face",
    "huggingface-transformers": "Hugging Face Transformers",
    "machine-learning": "Machine Learning",
    "deep-learning": "Deep Learning",
    "computer-vision": "Computer Vision",
    "recommendation-system": "Recommendation Systems",
    "nlp": "NLP",
    "text-classification": "Text Classification",
    "text-processing": "Text Processing",
    "dvc": "DVC",
    "dvc-pipeline": "DVC",
    "mlflow": "MLflow",
    "aws": "AWS",
    "azure": "Azure",
    "gemini-pro": "Google Gemini",
    "genai": "Generative AI",
    "dashboard": "Admin Dashboard",
    "jsonwebtoken": "JWT",
    "bcryptjs": "bcryptjs",
    "cloudinary": "Cloudinary",
    "multer": "Multer",
    "nodemailer": "Nodemailer",
    "razorpay": "Razorpay",
}

PYTHON_HINTS = {
    "flask": "Flask",
    "streamlit": "Streamlit",
    "fastapi": "FastAPI",
    "django": "Django",
    "pandas": "pandas",
    "numpy": "NumPy",
    "scikit-learn": "scikit-learn",
    "sklearn": "scikit-learn",
    "tensorflow": "TensorFlow",
    "torch": "PyTorch",
    "pytorch": "PyTorch",
    "transformers": "Hugging Face Transformers",
    "huggingface": "Hugging Face",
    "timm": "timm",
    "mlflow": "MLflow",
    "dvc": "DVC",
    "opencv": "OpenCV",
    "beautifulsoup4": "BeautifulSoup",
    "bs4": "BeautifulSoup",
    "bentoml": "BentoML",
    "google-generativeai": "Google Gemini API",
    "google.genai": "Google Gemini API",
    "openai": "OpenAI API",
}

KEYWORD_HINTS = {
    "auth": "authentication flows",
    "jwt": "authentication flows",
    "payment": "payment integration",
    "razorpay": "payment integration",
    "upload": "file upload pipelines",
    "cloudinary": "media processing",
    "admin": "admin workflows",
    "dashboard": "analytics/dashboard design",
    "train": "model training",
    "inference": "model inference",
    "dvc": "MLOps pipelines",
    "mlflow": "experiment tracking",
    "docker": "containerization",
    "aws": "cloud deployment",
    "azure": "cloud deployment",
    "mongodb": "data persistence",
    "prisma": "data modeling",
    "firebase": "backend-as-a-service",
    "supabase": "backend-as-a-service",
    "react": "component-driven UI",
    "next": "SSR/full-stack React patterns",
    "express": "API design",
    "flask": "API/service design",
    "go": "backend API design",
    "scrap": "data collection",
    "recommend": "recommendation logic",
    "classif": "predictive modeling",
}

GENERIC_HEADINGS = {
    "getting started",
    "overview",
    "installation",
    "features",
    "introduction",
    "usage",
    "demo",
    "readme",
    "learn more",
    "deploy on vercel",
    "using npm",
    "using yarn",
    "using pnpm",
    "android",
    "ios",
    "now what?",
    "troubleshooting",
}

GENERIC_README_PREFIXES = (
    "this is a next.js project bootstrapped with create-next-app",
    "this is a new react native project",
    "this is a plasmo extension project bootstrapped with plasmo init",
    "open http://localhost",
    "first, run the development server",
    "step 1: start metro",
    "step 2: start your application",
    "for more details, see",
    "you can start editing the page by modifying",
    "this project uses next/font to automatically optimize and load",
    "note: make sure you have completed the set up your environment guide",
    "npm run dev",
    "yarn dev",
    "pnpm dev",
    "bun dev",
    "to learn more about next.js, take a look at the following resources",
    "first, you will need to run metro",
    "next.js documentation - learn about next.js features and api",
    "next.js documentation learn about next.js features and api",
    "to start the metro dev server",
    "npm start",
    "yarn start",
    "bundle install",
    "you can check out the next.js github repository",
    "the easiest way to deploy your next.js app is to use the vercel platform",
    "with metro running, open a new terminal window",
    "for ios, remember to install cocoapods dependencies",
)

METRIC_KEYWORDS = re.compile(
    r"\b("
    r"accuracy|precision|recall|f1|auc|roc|rmse|mae|mape|loss|score|"
    r"dataset|images|classes|epochs|records|samples|stars?|users?|"
    r"courses?|reviews?|questions?|algorithms?|pages?"
    r")\b",
    re.IGNORECASE,
)
NUMBER_RE = re.compile(r"\b\d+(?:\.\d+)?%?\b")


def run_command(args: list[str], allow_error: bool = False) -> str:
    result = subprocess.run(args, capture_output=True, text=True, cwd=ROOT)
    if result.returncode and not allow_error:
        raise RuntimeError(
            f"Command failed ({result.returncode}): {' '.join(args)}\n{result.stderr.strip()}"
        )
    return result.stdout


def gh_api_json(path_or_flag: str, *extra_args: str, allow_error: bool = False) -> Any:
    args = ["gh", "api"]
    if path_or_flag.startswith("-"):
        args.append(path_or_flag)
    else:
        args.append(path_or_flag)
    args.extend(extra_args)
    output = run_command(args, allow_error=allow_error)
    return json.loads(output) if output.strip() else None


def gh_api_raw(path: str) -> str:
    return run_command(
        ["gh", "api", "-H", "Accept: application/vnd.github.raw+json", path],
        allow_error=False,
    )


def gh_api_raw_optional(path: str) -> str | None:
    try:
        return gh_api_raw(path)
    except RuntimeError:
        return None


def gh_api_json_optional(path: str) -> Any:
    try:
        return gh_api_json(path)
    except RuntimeError:
        return None


def fetch_repo_pages() -> list[dict[str, Any]]:
    payload = json.dumps({"query": GRAPHQL_QUERY, "variables": {"login": OWNER}})
    output = run_command(["gh", "api", "graphql", "--input", "-"], allow_error=False)
    # Fallback for older gh versions that do not accept stdin for graphql.
    if not output.strip():
        output = run_command(
            ["gh", "api", "graphql", "-f", f"query={GRAPHQL_QUERY}", "-F", f"login={OWNER}"]
        )
    else:
        return json.loads(output)["data"]["user"]["repositories"]["nodes"]
    return json.loads(output)["data"]["user"]["repositories"]["nodes"]


def fetch_first_ninety_names() -> list[str]:
    output = run_command(
        ["gh", "api", "graphql", "-f", f"query={GRAPHQL_QUERY}", "-F", f"login={OWNER}"]
    )
    data = json.loads(output)
    nodes = data["data"]["user"]["repositories"]["nodes"]
    return [node["name"] for node in nodes]


def select_repositories() -> list[dict[str, Any]]:
    first_ninety = fetch_first_ninety_names()
    selected_names = first_ninety[:60]
    for repo_name in EXTRA_REPOS:
        if repo_name not in selected_names:
            selected_names.append(repo_name)

    selections: list[dict[str, Any]] = []
    for index, repo_name in enumerate(selected_names, start=1):
        if index <= 30:
            section = "page_1"
        elif index <= 60:
            section = "page_2"
        else:
            section = "page_3_selected"
        selections.append({"repo_name": repo_name, "section": section, "order": index})
    return selections


def list_repo_root(owner: str, repo_name: str) -> list[dict[str, Any]]:
    contents = gh_api_json_optional(f"repos/{owner}/{repo_name}/contents")
    if isinstance(contents, list):
        return contents
    return []


def parse_package_json(raw_text: str | None) -> dict[str, Any]:
    if not raw_text:
        return {"dependencies": [], "dev_dependencies": []}
    try:
        package = json.loads(raw_text)
    except json.JSONDecodeError:
        return {"dependencies": [], "dev_dependencies": []}
    dependencies = sorted((package.get("dependencies") or {}).keys())
    dev_dependencies = sorted((package.get("devDependencies") or {}).keys())
    return {"dependencies": dependencies, "dev_dependencies": dev_dependencies}


def parse_requirements(raw_text: str | None) -> list[str]:
    if not raw_text:
        return []
    packages: list[str] = []
    for line in raw_text.splitlines():
        cleaned = line.strip()
        if not cleaned or cleaned.startswith("#"):
            continue
        cleaned = re.split(r"[<>=~!\[]", cleaned, maxsplit=1)[0].strip()
        if cleaned:
            packages.append(cleaned.lower())
    return sorted(set(packages))


def parse_pyproject(raw_text: str | None) -> list[str]:
    if not raw_text:
        return []
    packages: set[str] = set()
    for match in re.finditer(r'["\']([A-Za-z0-9_.-]+)["\']', raw_text):
        packages.add(match.group(1).lower())
    return sorted(packages)


def cleanup_markdown(text: str) -> str:
    cleaned = text
    cleaned = re.sub(r"<!--.*?-->", " ", cleaned, flags=re.DOTALL)
    cleaned = re.sub(r"```.*?```", " ", cleaned, flags=re.DOTALL)
    cleaned = re.sub(r"`([^`]+)`", r"\1", cleaned)
    cleaned = re.sub(r"[*_]{1,3}", "", cleaned)
    cleaned = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", cleaned)
    cleaned = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", cleaned)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = re.sub(r"(^|\s)#+\s*", " ", cleaned)
    cleaned = re.sub(r"(^|\s)-\s+", " ", cleaned)
    cleaned = re.sub(r"(^|\s)>\s*", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def extract_heading(readme_text: str | None) -> str | None:
    if not readme_text:
        return None
    for line in readme_text.splitlines():
        stripped = line.strip().lstrip("\ufeff")
        if stripped.startswith("#"):
            heading = stripped.lstrip("#").strip()
            if heading and len(heading) <= 120:
                cleaned = cleanup_markdown(heading)
                lowered = cleaned.lower()
                if (
                    len(cleaned) >= 4
                    and lowered not in GENERIC_HEADINGS
                    and not lowered.startswith("step ")
                    and not lowered.startswith("learn more")
                    and not lowered.startswith("or using ")
                    and not lowered.startswith("using ")
                    and not lowered.startswith("congratulations")
                ):
                    return cleaned
    return None


def is_default_readme_paragraph(text: str | None) -> bool:
    if not text:
        return True
    lowered = cleanup_markdown(text).lower()
    if any(lowered.startswith(prefix) for prefix in GENERIC_README_PREFIXES):
        return True
    if "next.js" in lowered and any(
        marker in lowered
        for marker in [
            "documentation",
            "deployment",
            "github repository",
            "learn next.js",
            "vercel platform",
        ]
    ):
        return True
    if "react native" in lowered and any(
        marker in lowered
        for marker in [
            "metro",
            "run your android",
            "run your ios",
            "yarn start",
            "npm run android",
            "npm run ios",
        ]
    ):
        return True
    if any(marker in lowered for marker in ["cocoapods", "ruby bundler", "pod install"]):
        return True
    if re.fullmatch(r"(npm|yarn|pnpm|bun)(\s+run)?\s+[a-z0-9:-]+", lowered):
        return True
    return False


def extract_first_paragraph(readme_text: str | None) -> str | None:
    if not readme_text:
        return None
    paragraphs: list[str] = []
    current: list[str] = []
    for raw_line in readme_text.splitlines():
        line = raw_line.strip().lstrip("\ufeff")
        if not line:
            if current:
                paragraphs.append(" ".join(current))
                current = []
            continue
        if line.startswith("#") or line.startswith("![") or line.startswith("[!["):
            continue
        if re.fullmatch(r"[-|: ]+", line):
            continue
        if line.startswith("```"):
            continue
        current.append(line)
    if current:
        paragraphs.append(" ".join(current))
    for paragraph in paragraphs:
        cleaned = cleanup_markdown(paragraph)
        lowered = cleaned.lower()
        if not cleaned:
            continue
        if "install" in lowered and "npm" in lowered:
            continue
        if cleaned.startswith("http"):
            continue
        if is_default_readme_paragraph(cleaned):
            continue
        if re.fullmatch(
            r"(npm|yarn|pnpm|bun)\s+(run\s+)?dev(\s+(npm|yarn|pnpm|bun)\s+(run\s+)?dev)*",
            cleaned.lower(),
        ):
            continue
        return cleaned
    return None


def extract_metrics(readme_text: str | None) -> list[str]:
    if not readme_text:
        return []
    candidates: list[str] = []
    sentences = re.split(r"(?<=[.!?])\s+", cleanup_markdown(readme_text))
    for sentence in sentences:
        lowered = sentence.lower()
        if "npm install" in lowered or "pip install" in lowered or "git clone" in lowered:
            continue
        if any(noisy in lowered for noisy in ["grader", "submission", "rubric", "table ", "table 2"]):
            continue
        if sentence.count("|"):
            continue
        if len(sentence) > 180:
            continue
        if re.search(r"\b\d+\.\s*$", sentence):
            continue
        if NUMBER_RE.search(sentence) and METRIC_KEYWORDS.search(sentence):
            candidates.append(sentence.strip())
    unique: list[str] = []
    seen: set[str] = set()
    for sentence in candidates:
        key = sentence.lower()
        if key in seen:
            continue
        seen.add(key)
        unique.append(sentence)
        if len(unique) == 2:
            break
    return unique


def normalized_name(repo_name: str) -> str:
    return re.sub(r"[-_]+", " ", repo_name).strip()


def contains_hint(text: str, needle: str) -> bool:
    if not needle:
        return False
    if any(char in needle for char in [" ", "-", "/"]):
        return needle in text
    return re.search(rf"\b{re.escape(needle)}\b", text) is not None


def is_generic_description(repo_name: str, description: str | None) -> bool:
    if not description:
        return True
    cleaned_description = re.sub(r"[^a-z0-9]+", "", description.lower())
    cleaned_name = re.sub(r"[^a-z0-9]+", "", repo_name.lower())
    return cleaned_description == cleaned_name or len(description.strip()) < 8


def add_stack_item(items: list[str], seen: set[str], label: str) -> None:
    if not label or label in seen:
        return
    seen.add(label)
    items.append(label)


def detect_stack(repo: dict[str, Any]) -> list[str]:
    stack: list[str] = []
    seen: set[str] = set()
    languages = repo.get("language_names", [])
    root_names = set(repo.get("root_names", []))
    package_info = repo.get("package_info", {})
    dependencies = set(package_info.get("dependencies", [])) | set(
        package_info.get("dev_dependencies", [])
    )
    python_deps = set(repo.get("python_dependencies", []))
    topics = {topic.lower() for topic in repo.get("topics", [])}
    readme_lower = (repo.get("readme_text") or "").lower()

    for language in languages:
        add_stack_item(stack, seen, language)

    if "package.json" in root_names:
        add_stack_item(stack, seen, "npm")
    if "Dockerfile" in root_names or "docker-compose.yml" in root_names:
        add_stack_item(stack, seen, "Docker")
    if "go.mod" in root_names:
        add_stack_item(stack, seen, "Go modules")
    if {"android", "ios"} & root_names:
        add_stack_item(stack, seen, "React Native")
    if any(name.endswith(".ipynb") for name in root_names) or "Jupyter Notebook" in languages:
        add_stack_item(stack, seen, "Jupyter Notebook")

    for package_name, label in JS_PACKAGE_MAP.items():
        if package_name in dependencies:
            add_stack_item(stack, seen, label)

    for topic in topics:
        label = TOPIC_MAP.get(topic)
        if label:
            add_stack_item(stack, seen, label)

    for dependency in python_deps:
        label = PYTHON_HINTS.get(dependency)
        if label:
            add_stack_item(stack, seen, label)

    readme_hints = {
        "mern": ["MongoDB", "Express", "React", "Node.js"],
        "streamlit": ["Streamlit"],
        "flask": ["Flask"],
        "tensorflow": ["TensorFlow"],
        "pytorch": ["PyTorch"],
        "hugging face": ["Hugging Face"],
        "next.js": ["Next.js"],
        "firebase": ["Firebase"],
        "supabase": ["Supabase"],
        "beautifulsoup": ["BeautifulSoup"],
        "opencv": ["OpenCV"],
        "mlflow": ["MLflow"],
        "dvc": ["DVC"],
    }
    for needle, labels in readme_hints.items():
        if needle in readme_lower:
            for label in labels:
                add_stack_item(stack, seen, label)
    if "react native" in readme_lower:
        add_stack_item(stack, seen, "React Native")

    if "Node.js" not in seen and (
        "Express" in seen or "React" in seen or "Next.js" in seen or "npm" in seen
    ):
        add_stack_item(stack, seen, "Node.js")

    return stack[:12]


def infer_project_summary(repo: dict[str, Any]) -> str:
    repo_name = repo["repo_name"]
    description = (repo.get("description") or "").strip()
    readme_paragraph = repo.get("readme_paragraph")
    usable_readme = readme_paragraph if not is_default_readme_paragraph(readme_paragraph) else None
    topics = [topic.lower() for topic in repo.get("topics", [])]
    display_name = repo.get("proper_name") or normalized_name(repo_name)
    lower_name = repo_name.lower()
    context = " ".join(
        [repo_name.lower(), description.lower(), " ".join(topics), (usable_readme or "").lower()]
    )

    if not is_generic_description(repo_name, description):
        if usable_readme and usable_readme.lower() not in description.lower():
            return f"{description}. {usable_readme}"
        return description

    if "mental-health" in lower_name:
        return f"{display_name} is a mental-health-focused product experience centered on wellness, user support, and guided care workflows."
    if "neuro-rehab" in lower_name:
        return f"{display_name} is a rehabilitation-oriented frontend for patient care, therapy flows, or recovery support experiences."

    if usable_readme:
        return usable_readme

    if any(word in context for word in ["doctor", "medicine", "disease", "rehab", "mental-health"]):
        return f"{display_name} is a health-tech application or applied AI project focused on diagnosis, care, rehabilitation, or mental-health workflows."
    if any(word in context for word in ["course", "skillshare", "learning"]):
        return f"{display_name} is an education-focused product for course discovery, delivery, or admin workflows."
    if any(word in context for word in ["giphy", "gif"]):
        return f"{display_name} is a GIF discovery application centered on search, trending content, and user access flows."
    if any(word in context for word in ["stackoverflow", "question quality"]):
        return f"{display_name} is a question quality classification project aimed at predicting or screening Stack Overflow post quality."
    if any(word in context for word in ["prompt", "genai", "llm", "chatbot", "gemini", "openai", "summarization"]):
        return f"{display_name} is an AI-assisted application exploring generative, summarization, or conversational workflows."
    if any(word in context for word in ["url", "malicious", "classification", "prediction", "detection"]):
        return f"{display_name} is an applied machine learning project focused on detection, classification, or prediction workflows."
    if any(word in context for word in ["dashboard", "analytics"]):
        return f"{display_name} is a dashboard-oriented application for managing, monitoring, or visualizing domain data."
    if any(word in context for word in ["portfolio", "landing", "website", "frontend", "design"]):
        return f"{display_name} is a web experience project focused on frontend implementation and presentation."
    if "portfolio" in lower_name:
        return f"{display_name} is a personal portfolio site showcasing projects and profile information."
    if "landing-page" in lower_name or "landing" in lower_name:
        return f"{display_name} is a marketing-style landing page built to present a product or brand."
    if "dashboard" in lower_name:
        return f"{display_name} is a dashboard-oriented application for monitoring or managing domain data."
    if "assignment" in lower_name:
        return f"{display_name} is an assignment repository focused on frontend or backend implementation practice."
    if "scraper" in lower_name:
        return f"{display_name} is a scraping or data collection project for extracting structured information from websites."
    if "api" in lower_name:
        return f"{display_name} is an API-focused project centered on backend service design."
    if "classification" in lower_name or "detection" in lower_name or "prediction" in lower_name:
        return f"{display_name} is an applied machine learning project focused on predictive or classification workflows."
    if "recommend" in lower_name or "search" in lower_name:
        return f"{display_name} is a recommendation or search experience built around user-facing discovery flows."
    if "weather" in lower_name:
        return f"{display_name} is a weather-focused application with forecasting or weather data visualization features."
    if "chat" in lower_name or "prompt" in lower_name or "ai" in lower_name:
        return f"{display_name} is an AI-assisted application exploring generative or conversational workflows."
    if "flask" in topics or "machine-learning" in topics or "deep-learning" in topics:
        return f"{display_name} is a machine learning project supported by a lightweight web or API interface."
    if "reactjs" in topics or "nextjs" in topics or "nextjs14" in topics:
        return f"{display_name} is a modern web application built around component-driven frontend patterns."
    return f"{display_name} is a software project summarized from GitHub metadata and repository structure."


def understanding_statement(repo: dict[str, Any]) -> str:
    stack = {item.lower() for item in repo.get("tech_stack", [])}
    topics = {topic.lower() for topic in repo.get("topics", [])}
    root_names = {name.lower() for name in repo.get("root_names", [])}
    summary = " ".join(
        [
            repo.get("summary", ""),
            repo.get("readme_text") or "",
            " ".join(repo.get("root_names", [])),
            " ".join(repo.get("topics", [])),
        ]
    ).lower()

    has_frontend = any(item in stack for item in {"react", "next.js", "typescript", "javascript"})
    has_backend = any(item in stack for item in {"express", "flask", "go", "fastapi"}) or bool(
        root_names & {"backend", "api", "server"}
    ) or any(phrase in summary for phrase in ["backend api", "backend service", "rest api", "server-side"])
    has_data = any(item in stack for item in {"mongodb", "prisma", "supabase", "firebase"})
    has_ml = any(
        token in stack or token in topics
        for token in {
            "machine learning",
            "deep learning",
            "computer vision",
            "nlp",
            "pytorch",
            "tensorflow",
            "scikit-learn",
        }
    ) or any(word in summary for word in ["machine learning", "deep learning", "computer vision", "transformer", "nlp"]) or (
        any(word in summary for word in ["classification", "prediction", "detection", "recommender", "recommendation"])
        and any(item in stack for item in {"python", "jupyter notebook", "pytorch", "tensorflow", "scikit-learn"})
    )
    has_mlops = any(item in stack or item in topics for item in {"dvc", "mlflow", "aws", "azure", "docker"})
    has_product_ops = any(word in summary for word in ["auth", "dashboard", "admin", "payment", "upload"])
    has_mobile = "react native" in stack or "react native" in summary

    capabilities: list[str] = []
    for needle, label in KEYWORD_HINTS.items():
        if contains_hint(summary, needle) and label not in capabilities:
            capabilities.append(label)

    if has_mobile and (has_product_ops or has_data):
        level = "Advanced cross-platform product understanding"
    elif has_ml and (has_frontend or has_backend) and (has_data or has_mlops or has_product_ops):
        level = "Advanced end-to-end product understanding"
    elif has_frontend and has_backend and (has_data or has_product_ops):
        level = "Advanced full-stack understanding"
    elif has_ml and (has_frontend or has_backend):
        level = "Intermediate to advanced applied ML understanding"
    elif has_ml:
        level = "Intermediate applied ML understanding"
    elif has_frontend and has_backend:
        level = "Intermediate full-stack understanding"
    elif has_frontend or has_backend:
        level = "Foundational to intermediate application understanding"
    else:
        level = "Foundational implementation understanding"

    highlights = capabilities[:3]
    if not highlights:
        if has_frontend and has_backend:
            highlights = ["UI delivery", "service integration", "feature implementation"]
        elif has_ml:
            highlights = ["model experimentation", "data workflows", "prediction logic"]
        elif has_mobile:
            highlights = ["cross-platform app delivery", "mobile UI implementation", "feature integration"]
        elif has_frontend:
            highlights = ["frontend implementation", "component structure", "interaction design"]
        else:
            highlights = ["core implementation patterns", "project scaffolding", "domain experimentation"]
    return f"{level}: demonstrates {', '.join(highlights)}."


def quantified_results(repo: dict[str, Any]) -> list[str]:
    language_count = len(repo.get("language_names", []))
    topic_count = len(repo.get("topics", []))
    metrics = repo.get("metric_lines", [])
    results: list[str] = []
    if metrics:
        for line in metrics:
            results.append(f"Documented metric: {line}")
    else:
        results.append("No explicit KPI or model benchmark was documented in the accessible repo materials.")
    results.append(
        "GitHub signals: "
        f"{repo.get('stargazers_count', 0)} stars, "
        f"{language_count} tracked languages, "
        f"{topic_count} GitHub topics, "
        f"updated {format_date(repo.get('updated_at'))}."
    )
    return results


def format_date(value: str | None) -> str:
    if not value:
        return "unknown date"
    return datetime.fromisoformat(value.replace("Z", "+00:00")).strftime("%B %d, %Y")


def title_case_section(section_key: str) -> str:
    return SECTION_LABELS[section_key]


def choose_basis(repo: dict[str, Any]) -> str:
    if repo.get("readme_text"):
        return "README + repo metadata + root file structure"
    if repo.get("description"):
        return "Repo metadata + root file structure (summary partially inferred)"
    return "Repo metadata and file structure only (summary inferred)"


def fetch_repo_details(selection: dict[str, Any]) -> dict[str, Any]:
    repo_name = selection["repo_name"]
    base = f"repos/{OWNER}/{repo_name}"

    repo_meta = gh_api_json(base)
    languages = gh_api_json_optional(f"{base}/languages") or {}
    root_entries = list_repo_root(OWNER, repo_name)
    root_names = sorted(entry["name"] for entry in root_entries if isinstance(entry, dict) and "name" in entry)

    readme_text = gh_api_raw_optional(f"{base}/readme")

    package_info = {"dependencies": [], "dev_dependencies": []}
    python_dependencies: list[str] = []
    if "package.json" in root_names:
        package_info = parse_package_json(gh_api_raw_optional(f"{base}/contents/package.json"))
    if "requirements.txt" in root_names:
        python_dependencies.extend(
            parse_requirements(gh_api_raw_optional(f"{base}/contents/requirements.txt"))
        )
    if "pyproject.toml" in root_names:
        python_dependencies.extend(parse_pyproject(gh_api_raw_optional(f"{base}/contents/pyproject.toml")))
    if "environment.yml" in root_names:
        python_dependencies.extend(
            parse_requirements(gh_api_raw_optional(f"{base}/contents/environment.yml"))
        )
    if "go.mod" in root_names:
        go_mod = gh_api_raw_optional(f"{base}/contents/go.mod")
        if go_mod:
            python_dependencies.extend(
                [match.group(1).lower() for match in re.finditer(r"^\s*require\s+([^\s]+)", go_mod, re.MULTILINE)]
            )

    proper_name = extract_heading(readme_text) or normalized_name(repo_name)
    readme_paragraph = extract_first_paragraph(readme_text)
    topics = repo_meta.get("topics") or []
    language_names = list(languages.keys())

    repo = {
        "repo_name": repo_name,
        "proper_name": proper_name,
        "url": repo_meta["html_url"],
        "visibility": repo_meta["visibility"].upper(),
        "is_private": repo_meta["private"],
        "description": repo_meta.get("description"),
        "updated_at": repo_meta.get("updated_at"),
        "created_at": repo_meta.get("created_at"),
        "stargazers_count": repo_meta.get("stargazers_count", 0),
        "forks_count": repo_meta.get("forks_count", 0),
        "watchers_count": repo_meta.get("watchers_count", 0),
        "topics": topics,
        "homepage": repo_meta.get("homepage"),
        "root_names": root_names,
        "readme_text": readme_text,
        "readme_paragraph": readme_paragraph,
        "language_names": language_names,
        "language_bytes": languages,
        "package_info": package_info,
        "python_dependencies": sorted(set(python_dependencies)),
        "section": selection["section"],
        "order": selection["order"],
    }
    repo["tech_stack"] = detect_stack(repo)
    repo["summary"] = infer_project_summary(repo)
    repo["software_understanding"] = understanding_statement(repo)
    repo["metric_lines"] = extract_metrics(readme_text)
    repo["quantified_results"] = quantified_results(repo)
    repo["basis"] = choose_basis(repo)
    return repo


def build_markdown(repos: list[dict[str, Any]]) -> str:
    total = len(repos)
    private_count = sum(1 for repo in repos if repo["is_private"])
    public_count = total - private_count

    top_topics = Counter()
    for repo in repos:
        for topic in repo.get("topics", []):
            top_topics[topic] += 1
    common_topics = ", ".join(topic for topic, _count in top_topics.most_common(12)) or "none"

    lines: list[str] = []
    lines.append("# GitHub Project Summary")
    lines.append("")
    lines.append(f"Generated on March 3, 2026 for `{OWNER}`.")
    lines.append("")
    lines.append("## Scope")
    lines.append("")
    lines.append(
        "- Selection includes all repositories visible on GitHub pages 1 and 2 in updated order, plus the explicitly requested page-3 repositories."
    )
    lines.append(f"- Total repositories covered: {total}")
    lines.append(f"- Public repositories in this selection: {public_count}")
    lines.append(f"- Private repositories in this selection: {private_count}")
    lines.append(f"- Common technology themes in this selection: {common_topics}")
    lines.append("")
    lines.append("## Reading Guide")
    lines.append("")
    lines.append(
        "- `What it is` uses repository descriptions when available and falls back to README or metadata-based inference."
    )
    lines.append(
        "- `Software understanding` summarizes the strongest engineering skills the project demonstrates."
    )
    lines.append(
        "- `Quantified results` prefers documented metrics; when none are present, it falls back to GitHub-level signals."
    )
    lines.append(
        "- `Basis` shows whether a summary came from README content or was inferred from metadata and file structure."
    )
    lines.append("")

    grouped: dict[str, list[dict[str, Any]]] = {"page_1": [], "page_2": [], "page_3_selected": []}
    for repo in repos:
        grouped[repo["section"]].append(repo)

    for section_key in ["page_1", "page_2", "page_3_selected"]:
        lines.append(f"## {title_case_section(section_key)}")
        lines.append("")
        for repo in grouped[section_key]:
            lines.append(f"### {repo['proper_name']}")
            lines.append("")
            lines.append(f"- Repository: [{repo['repo_name']}]({repo['url']})")
            lines.append(f"- Visibility: {repo['visibility'].title()}")
            lines.append(f"- What it is: {repo['summary']}")
            lines.append(
                "- Tech stack: "
                + (", ".join(repo["tech_stack"]) if repo["tech_stack"] else "Not clearly documented")
            )
            lines.append(f"- Software understanding: {repo['software_understanding']}")
            lines.append("- Quantified results:")
            for result in repo["quantified_results"]:
                lines.append(f"  - {result}")
            lines.append(f"- Basis: {repo['basis']}")
            lines.append("")
    return "\n".join(lines)


def main() -> None:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)

    selections = select_repositories()

    repos: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=6) as executor:
        futures = [executor.submit(fetch_repo_details, selection) for selection in selections]
        for future in as_completed(futures):
            repos.append(future.result())

    repos.sort(key=lambda item: item["order"])

    markdown = build_markdown(repos)
    OUTPUT_MD.write_text(markdown, encoding="utf-8")
    OUTPUT_JSON.write_text(json.dumps(repos, indent=2), encoding="utf-8")

    print(f"Wrote {OUTPUT_MD}")
    print(f"Wrote {OUTPUT_JSON}")


if __name__ == "__main__":
    main()
