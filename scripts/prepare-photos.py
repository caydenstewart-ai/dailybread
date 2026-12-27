"""Regenerate the responsive images from the repository originals with Pillow 13."""

import io
import json
import subprocess
from pathlib import Path
from PIL import Image

dist = Path("dist")
output = dist / "photos"
output.mkdir(exist_ok=True)
catalogue = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import { products } from './dist/data/catalogue.js'; "
    "console.log(JSON.stringify([...new Set(products.flatMap(({images = []}) => images))]));",
]))
plan = {}
for filename in catalogue:
    plan[filename] = {160, 400}

plan.update({
    "founders-group.jpg": {440, 720, 1120},
    "catering-sandwich-trays.jpg": {480, 720, 1040, 1440},
    "catering-bagged-orders.jpg": {480, 720, 1080, 1440},
    "catering-pastry-picnic.jpg": {360},
})
for filename in ("photo-d86f44a26593.jpg", "photo-150f8b6aff66.jpg", "photo-945c071a7567.jpg"):
    plan.setdefault(filename, set()).update((480, 720))

def resized(image, width):
    return image.resize((width, round(image.height * width / image.width)), Image.Resampling.LANCZOS)

manifest = {}
for name, widths in sorted(plan.items()):
    file = dist / name
    image = Image.open(file)
    profile = image.info.get("icc_profile")
    widths.add(image.width)
    candidates = []
    for width in sorted(widths):
        if width > image.width or (width != image.width and width >= image.width * 0.95):
            continue
        result = io.BytesIO()
        resized(image, width).save(result, format="WEBP", quality=88, method=6, icc_profile=profile)
        keep_original = file.stat().st_size < 50_000 or result.tell() > file.stat().st_size * 0.75
        if width == image.width and keep_original:
            candidates.append((name, width))
        else:
            path = output / f"{file.stem}-{width}.webp"
            path.write_bytes(result.getvalue())
            candidates.append((path.relative_to(dist).as_posix(), width))
    manifest[name] = [image.width, image.height, ", ".join(f"{path} {width}w" for path, width in candidates)]

for file, widths, quality in [
    ("bakehouse.jpg", (480, 720, 800, 960, 1200, 1570), 68),
    ("catering-sandwich-trays.jpg", (480, 720, 960, 1440), 73),
]:
    original = Image.open(dist / file)
    for width in widths:
        candidate = output / f"{Path(file).stem}-{width}.avif"
        resized(original, width).save(candidate, format="AVIF", quality=quality, speed=5,
                                      subsampling="4:2:0", icc_profile=original.info.get("icc_profile"))
        print(candidate, candidate.stat().st_size)

(dist / "data" / "photo-sources.js").write_text(
    "// Responsive derivatives of the original storefront photography.\n"
    "// Each record contains the original width, height and responsive candidates.\n"
    "export const photoSources = {\n"
    + "".join(f"  {json.dumps(name)}: {json.dumps(item)},\n" for name, item in manifest.items())
    + "};\n"
)
