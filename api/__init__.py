# filepath: api/__init__.py
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
JOBS_ROOT = PROJECT_ROOT / "jobs"
