"""
Print the laboratory report (/report) to an A4 PDF with headless Chrome.

It prints twice: the first pass finds the page where each activity starts,
writes those numbers to content/report-pages.json for the table of contents,
and the second pass prints the final PDF with them.

Start the dev server first (npm run dev), then from the project root:
  python python/tools/print_report.py [url]
Output: report/CSST106-Laboratory-Report.pdf
Requires PyMuPDF (pip install pymupdf) and Chrome or Edge.
"""
import json
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[2]
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3106/report"
OUT = ROOT / "report" / "CSST106-Laboratory-Report.pdf"
PAGES = ROOT / "content" / "report-pages.json"

CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome",
    "chromium",
]
CHROME = next((c for c in CANDIDATES if Path(c).exists() or shutil.which(c)), None)
if not CHROME:
    raise SystemExit("Chrome or Edge was not found.")

slugs = list(json.loads(PAGES.read_text(encoding="utf-8")).keys())


def render():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    # A separate profile, so an open browser window does not take over the job
    with tempfile.TemporaryDirectory() as profile:
        subprocess.run(
            [
                CHROME,
                "--headless",
                "--disable-gpu",
                "--no-first-run",
                f"--user-data-dir={profile}",
                "--no-pdf-header-footer",
                "--virtual-time-budget=30000",
                f"--print-to-pdf={OUT}",
                URL,
            ],
            check=True,
            capture_output=True,
            timeout=600,
        )


def start_pages():
    doc = pymupdf.open(OUT)
    found = {}
    for i, page in enumerate(doc):
        # Letter spacing can split words in the extracted text, so drop all whitespace
        text = "".join(page.get_text().upper().split())
        for n, slug in enumerate(slugs, 1):
            if slug not in found and f"LABORATORYACTIVITY{n:02d}" in text:
                found[slug] = i + 1
    count = doc.page_count
    doc.close()
    return {slug: found.get(slug) for slug in slugs}, count


render()
found, count = start_pages()
if PAGES.read_text(encoding="utf-8").strip() != json.dumps(found, indent=2):
    PAGES.write_text(json.dumps(found, indent=2) + "\n", encoding="utf-8")
    time.sleep(6)  # let the dev server pick up the new page numbers
    render()
    check, count = start_pages()
    if check != found:
        print("Warning: activity start pages moved between passes; run the script again.")
print(f"{OUT} ({count} pages)")
for n, slug in enumerate(slugs, 1):
    print(f"  Activity {n:02d} starts on page {found.get(slug)}")
