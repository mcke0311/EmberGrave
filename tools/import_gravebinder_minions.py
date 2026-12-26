"""Register Gravebinder and Wildkeeper turntables. Use --check for a read-only audit."""
import json
import sys
from pathlib import Path

from PIL import Image
from import_prop_interactions import sha, write

ROOT = Path(__file__).resolve().parents[1]
ROLES = ("skel_warrior", "skel_mage", "bone_golem", "reaper", "wolf", "boar", "hawk", "bear", "ent")


def install(entries, maps):
    layouts = json.loads((ROOT / "assets/sprites_src/summons/layout.json").read_text())
    for role in ROLES:
        src = f"assets/sprites/packed/actors/summons/{role}.webp"
        file = ROOT / src
        layout = layouts[role]
        rects, ratio = layout["frameRects"], layout["pixelRatio"]
        if len(rects) != 240 or not 1 <= ratio <= 2:
            raise ValueError(f"Invalid {role} turntable layout")
        with Image.open(file) as sheet:
            packed_size = [2048, max(y + h for _, y, _, h, *_ in rects)]
            if sheet.size != tuple(packed_size) or sheet.height > 2040 or sheet.mode != "RGBA":
                raise ValueError(f"Rebake {role} with node tools/bake_gravebinder_minions.cjs")
            # Check decoded frames too, including the gutters for scaled filtering.
            alpha = sheet.getchannel("A")
            for i, (x, y, w, h, ax, ay) in enumerate(rects):
                if x < 0 or y < 0 or x + w > sheet.width or y + h > sheet.height:
                    raise ValueError(f"{role} frame {i} is outside its sheet")
                if not (0 <= 64*ratio-ax <= 128*ratio-w and 0 <= 99*ratio-ay <= 136*ratio-h):
                    raise ValueError(f"{role} frame {i} is off its original canvas")
                if any(x < a+c and a < x+w and y < b+d and b < y+h for a, b, c, d, *_ in rects[:i]):
                    raise ValueError(f"Overlapping {role} frame {i}")
                box = alpha.crop((x, y, x + w, y + h)).getbbox()
                if box != (2, 2, w-2, h-2):
                    raise ValueError(f"Blank or clipped {role} frame {i}: {box}")
        key = f"actor.summon.{role}"
        entries[key] = dict(src=src, revision=sha(file)[:12], bundle="actors", kind="atlas",
                            cols=16, rows=15, cell=[128, 136], anchor=[64, 99], stepsPerPose=6,
                            frameRects=rects, pixelRatio=ratio, packedSize=packed_size)
        maps["summons"][role] = key


if __name__ == "__main__":
    path = ROOT / "js/sprite_manifest.js"
    text = path.read_text(encoding="utf-8")
    at = text.index("{")
    manifest = json.loads(text[at:].strip().removesuffix(";"))
    coverage = ROOT / "assets/sprites/coverage.json"
    report = json.loads(coverage.read_text())
    install(manifest["entries"], manifest["maps"])
    report["assetCount"] = len(manifest["entries"])
    report["summons"] = sorted(manifest["maps"]["summons"])
    if "--check" in sys.argv:
        if manifest != json.loads(text[at:].strip().removesuffix(";")) or report != json.loads(coverage.read_text()):
            raise ValueError("Sprite registration is stale. Run python tools/import_gravebinder_minions.py")
    else:
        write(path, text[:at] + json.dumps(manifest, indent=2, sort_keys=True) + ";\n")
        write(coverage, json.dumps(report, indent=2) + "\n")
    print(f"Verified {len(ROLES)} companions, {len(ROLES) * 240} frames and their runtime registration.")
