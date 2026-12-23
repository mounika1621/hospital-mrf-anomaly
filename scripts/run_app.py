"""One-command launcher for FastAPI backend (port 8000) and React Vite frontend (port 5173).

Usage:
    python scripts/run_app.py
"""
from __future__ import annotations

import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "frontend"


def main() -> None:
    npm_cmd = shutil.which("npm") or "npm"
    if not (FRONTEND / "node_modules").exists():
        print("Installing frontend dependencies...")
        subprocess.check_call([npm_cmd, "install"], cwd=str(FRONTEND))

    print("Starting FastAPI backend on http://127.0.0.1:8000 ...")
    backend = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=str(ROOT),
    )
    time.sleep(2)

    print("Starting React/Vite frontend on http://127.0.0.1:5173 ...")
    frontend = subprocess.Popen(
        [npm_cmd, "run", "dev", "--", "--host", "127.0.0.1", "--port", "5173"],
        cwd=str(FRONTEND),
    )

    print("\nApp is running! Open http://127.0.0.1:5173 in your browser. Press Ctrl+C to stop both servers.")
    try:
        backend.wait()
    except KeyboardInterrupt:
        print("\nShutting down...")
        frontend.terminate()
        backend.terminate()


if __name__ == "__main__":
    main()
