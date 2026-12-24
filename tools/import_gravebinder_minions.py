"""Register the finished turntable renders. Run with --check for a read-only audit."""
import json
import sys
from pathlib import Path

from PIL import Image
from import_prop_interactions import sha, write

ROOT = Path(__file__).resolve().parents[1]
ROLES = ("skel_warrior", "skel_mage", "bone_golem", "reaper")


def install(entries, maps):
    for role in ROLES:
        src = f"assets/sprites/packed/actors/summons/{role}.webp"
        file = ROOT / src
        with Image.open(file) as sheet:
            if sheet.size != (2048, 2040) or sheet.mode != "RGBA":
                raise ValueError(f"Rebake {role} with node tools/bake_gravebinder_minions.cjs")
            # Check decoded frames too, including the gutters for scaled filtering.
            alpha = sheet.getchannel("A")
            for i in range(240):
                x, y = i % 16 * 128, i // 16 * 136
                box = alpha.crop((x, y, x + 128, y + 136)).getbbox()
                if not box or min(box[:2]) < 2 or box[2] > 126 or box[3] > 134:
                    raise ValueError(f"Blank or clipped {role} frame {i}: {box}")
        key = f"actor.summon.{role}"
        entries[key] = dict(src=src, revision=sha(file)[:12], bundle="actors", kind="atlas",
                            cols=16, rows=15, cell=[128, 136], anchor=[64, 99], stepsPerPose=6)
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
    print("Verified 4 Gravebinder companions, 960 frames and their runtime registration.")
