"""Copy only indexed sources and a private Chroma snapshot, never sessions or cached answers."""
from pathlib import Path
import json
import shutil
import tempfile

root = Path(__file__).resolve().parents[1]
runtime = root / ".runtime/career"
runtime.mkdir(parents=True, exist_ok=True)
if (runtime/"data").exists() or (runtime/"chroma").exists():
    raise SystemExit("Career data already exists. Refusing to replace it.")
with tempfile.TemporaryDirectory(dir=runtime) as tmp:
    out = Path(tmp)
    manifest = Path("data/ukm_ftsm/ingestion_manifest.json")
    (out/manifest.parent).mkdir(parents=True)
    if (root/manifest).exists() and (root/"chroma_db_ftsm/chroma.sqlite3").exists():
        shutil.copy2(root/manifest,out/manifest)
        for key in json.loads((root/manifest).read_text(encoding="utf8"))["documents"]:
            if not key.startswith("file:data/ukm_ftsm/"):
                continue
            path=Path(key[5:])
            if ".." in path.parts or not (root/path).is_file():
                continue
            (out/path.parent).mkdir(parents=True,exist_ok=True)
            shutil.copy2(root/path,out/path)
        shutil.copytree(root/"chroma_db_ftsm",out/"chroma")
    else:
        (out/"chroma").mkdir()
        print("No snapshot available. Starting with an empty index.")
    (out/"chroma").rename(runtime/"chroma")
    (out/"data").rename(runtime/"data")
