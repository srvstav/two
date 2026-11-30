"""Build the static Pages atlas using its pinned photo collection."""
import json
import shutil
import sys
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parent
source = root / "src"
upstream = Path(sys.argv[1])
out = root / "dist"
out.mkdir(exist_ok=True)


def copy_tree(directory, target):
    shutil.copytree(directory, target, dirs_exist_ok=True)


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def link(url, label):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def attribution(photo):
    parts = [link(photo["page"], photo["title"]), escape(photo["credit"])]
    if photo.get("licenseUrl"):
        parts.append(link(photo["licenseUrl"], photo["license"]))
    elif photo.get("usage_url"):
        parts.append(link(photo["usage_url"], photo["usage"]))
    if photo.get("changes"):
        parts.append(escape(photo["changes"]))
    return " · ".join(parts)


copy_tree(source, out)
for asset in ("featured", "fonts", "vendor"):
    if (root / asset).exists():
        copy_tree(root / asset, out / asset)
copy_tree(upstream / "photos", out / "photos")
rows = json.loads((upstream / "places.json").read_text())
collections = {}
for directory, label in [("additions", "From orbit"), ("fieldwork", "In the field")]:
    folder = root / directory
    if not (folder / "places.json").exists():
        continue
    new_places = json.loads((folder / "places.json").read_text())
    for row in new_places:
        collections[row["id"]] = label
    rows.extend(new_places)
    copy_tree(folder / "photos", out / "photos")
    copy_tree(folder / "full", out / "full")
if len({row["id"] for row in rows}) != len(rows):
    raise ValueError("Duplicate place ID")

curated = ["exuma-cays", "deadvlei", "quiraing", "aldeyjarfoss", "socotra", "mount-bromo", "lemaire-channel", "betsiboka-delta", "raja-ampat", "plitvice", "guilin", "mu-cang", "huangshan", "taranaki-maunga", "upsala-glacier", "mount-lu", "lake-hazlett", "sundarbans", "manicouagan", "santorini-caldera"]
def rank(row):
    return next((i for i, prefix in enumerate(curated) if row["id"].startswith(prefix)), len(curated))

catalog = []
credits = []
(out / "places").mkdir(exist_ok=True)
for row in sorted(rows, key=rank):
    place_id = row["id"]
    name, separator, area = row["name"].rpartition(", ")
    if not separator:
        name, area = area, row["group"]
    (out / "places" / (place_id + ".json")).write_text(compact(row))
    thumb, = (out / "photos").glob(place_id + "-??????????-320.webp")
    photo_key = thumb.name.removeprefix(place_id + "-").removesuffix("-320.webp")
    item = [place_id, name, area, row["group"], photo_key]
    if place_id in collections:
        item.append(collections[place_id])
    catalog.append(item)
    sources = "<br>".join(attribution(photo) for photo in row["photos"])
    credits.append(f'<li id="{escape(place_id)}"><b>{escape(row["name"])}</b><br>{sources}</li>')

(out / "places.json").write_text(compact(rows))
(out / "catalog.js").write_text("const catalog=" + compact(catalog) + ";")
(out / "credits.html").write_text((source / "credits.html").read_text().replace("<!-- sources -->", "\n".join(credits)))
page = (source / "index.html").read_text().replace("{{count}}", str(len(rows)))
# Keep the photo and its layout discoverable in the first response.
page = page.replace('<link rel="stylesheet" href="earth.css">', "<style>" + (source / "earth.css").read_text() + "</style>")
(out / "index.html").write_text(page)
print(f"Built {len(catalog)} places with {sum(len(r['photos']) for r in rows)} photographs")
