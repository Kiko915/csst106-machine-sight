"""
Lab 6, Part 2: collect jeepney photographs for the custom dataset.

Searches Wikimedia Commons' "Jeepneys" category tree (the province
subcategories and below), keeps freely licensed JPEGs, and downloads a
960 px wide copy of each with its author and license recorded in
sources.csv, so every image in the dataset can be credited.

  python python/tools/fetch_jeepney_images.py list            # write candidates.json
  python python/tools/fetch_jeepney_images.py download 300    # download 300 of them

Standard library only. Output goes to python/datasets/jeepney/raw/.
"""
import csv
import html
import json
import random
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://commons.wikimedia.org/w/api.php"
UA = "CSST106-lab-dataset/1.0 (educational coursework script)"
ROOT = Path(__file__).resolve().parents[1] / "datasets" / "jeepney"
RAW = ROOT / "raw"

FREE = re.compile(r"^(cc0|public domain|pd|cc by(-sa)? [1-4]\.0|cc by(-sa)? 2\.[05]|cc by(-sa)? 3\.0)", re.I)


def get(url):
    """GET with Wikimedia's etiquette: one request at a time, a pause between
    requests, and a back-off that honors Retry-After when rate limited."""
    for attempt in range(8):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            time.sleep(1.0)
            return data
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504):
                raise
            wait = int(e.headers.get("Retry-After") or 0) or 5 * (attempt + 1)
            print(f"  HTTP {e.code}, waiting {wait} s")
            time.sleep(wait)
        except urllib.error.URLError:
            time.sleep(5 * (attempt + 1))
    raise RuntimeError(f"gave up on {url}")


def api(**params):
    params.update(format="json", formatversion="2", maxlag="5")
    return json.loads(get(API + "?" + urllib.parse.urlencode(params)))


# Commons search over the whole "Jeepneys" category tree (deepcategory), minus
# the subcategories that are not photos of classic jeepneys from the outside.
QUERY = (
    'deepcategory:Jeepneys filetype:bitmap '
    '-deepcategory:"Jeepney interiors" -deepcategory:"Modern jeepneys" '
    '-deepcategory:"Jeepney Modernization Program" -deepcategory:"Jeepneys in Taiwan" '
    '-deepcategory:"Multicab" -deepcategory:"Jeepney drivers" -deepcategory:"Jeepney passengers"'
)


def strip(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def search_pages(limit):
    """Search results with their image info, 50 per request (the API's cap with thumbnails)."""
    rows, cont = [], {}
    while len(rows) < limit:
        d = api(action="query", generator="search", gsrsearch=QUERY, gsrnamespace="6", gsrlimit="50",
                prop="imageinfo", iiprop="url|size|mime|extmetadata", iiurlwidth="960", **cont)
        for p in d.get("query", {}).get("pages", []):
            if "imageinfo" not in p:
                continue
            ii = p["imageinfo"][0]
            md = ii.get("extmetadata", {})
            rows.append({
                "title": p["title"],
                "page": ii["descriptionurl"],
                "thumb": ii.get("thumburl"),
                "width": ii["width"],
                "height": ii["height"],
                "mime": ii["mime"],
                "author": strip(md.get("Artist", {}).get("value")),
                "license": strip(md.get("LicenseShortName", {}).get("value")),
            })
        print(f"  {len(rows)} results")
        if "continue" not in d:
            break
        cont = {k: v for k, v in d["continue"].items()}
    return rows


def cmd_list(limit=1600):
    rows = search_pages(limit)
    keep = [r for r in rows if r["mime"] == "image/jpeg" and r["width"] >= 800 and r["thumb"]
            and FREE.search(r["license"] or "")]
    print(f"{len(rows)} files, {len(keep)} freely licensed JPEGs at least 800 px wide")
    ROOT.mkdir(parents=True, exist_ok=True)
    (ROOT / "candidates.json").write_text(json.dumps(keep, indent=1), encoding="utf-8")


# The site's own sample photos (and the rest of their upload series) stay out
# of the dataset, so Part 4 can test the trained model on photos it never saw.
EXCLUDE = re.compile(r"welcome rotonda|kapampangan pedestrians crossing", re.I)


def series(title):
    """Uploaders post numbered series of near-identical shots ("... 01.jpg",
    "... 02.jpg"). Taking one photo per series keeps near-duplicates from
    landing in both the training and the validation set."""
    t = re.sub(r"\.(jpe?g)$", "", title.removeprefix("File:"), flags=re.I)
    t = re.sub(r"[\s_\-]*\(?\d+\)?$", "", t)
    t = re.sub(r"^\d+(jf)?", "", t)
    return t.strip().lower()


def cmd_download(n):
    cands = json.loads((ROOT / "candidates.json").read_text(encoding="utf-8"))
    rng = random.Random(106)  # fixed seed: the same selection every run
    groups = {}
    for c in cands:
        if not EXCLUDE.search(c["title"]):
            groups.setdefault(series(c["title"]), []).append(c)
    picks = [rng.choice(sorted(g, key=lambda c: c["title"])) for _, g in sorted(groups.items())]
    rng.shuffle(picks)
    print(f"{len(cands)} candidates in {len(groups)} series, taking {min(n, len(picks))}")
    RAW.mkdir(parents=True, exist_ok=True)
    rows = []
    for i, c in enumerate(picks[:n]):
        name = f"jeep_{i:04d}.jpg"
        dest = RAW / name
        if not dest.exists():
            dest.write_bytes(get(c["thumb"]))
        rows.append({"file": name, "title": c["title"], "author": c["author"],
                     "license": c["license"], "source": c["page"]})
        if i % 25 == 0:
            print(f"{i + 1}/{n}")
    with open(ROOT / "sources.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"downloaded {len(rows)} images to {RAW}")


if __name__ == "__main__":
    if sys.argv[1] == "list":
        cmd_list()
    else:
        cmd_download(int(sys.argv[2]))
