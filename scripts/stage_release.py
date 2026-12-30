"""Compare two GitHub trees with a fresh Site checkout, then stage verified blobs.
No network, credentials, build commands or publication. Dry run unless --blobs is set.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re

PREFIX = {"landing": "landing/", "player": "web/public/coming-home/"}
REQUIRED = {"landing": "app/page.tsx", "player": "index.html"}


def index(tree, site):
    if tree.get("truncated") is not False:
        raise ValueError("Incomplete GitHub tree")
    files = {}
    prefix = PREFIX[site]
    for item in tree["tree"]:
        path = item["path"]
        if not path.startswith(prefix) or item["type"] == "tree":
            continue
        name = path[len(prefix):]
        if (not re.fullmatch(r"[A-Za-z0-9_.@/()\[\] -]+", name)
                or any(part in ("", ".", "..") or part.lower().startswith((".git", ".openai", ".env"))
                       for part in name.split("/") if part != ".gitignore")
                or item["type"] != "blob" or item["mode"] not in ("100644", "100755")
                or not re.fullmatch("[a-f0-9]{40}", item["sha"]) or name in files):
            raise ValueError("Invalid source entry: " + path)
        files[name] = (item["sha"], item["mode"])
    if REQUIRED[site] not in files:
        raise ValueError("Missing entry point for " + site)
    return files


def blob_id(data):
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def stage(site, before, after, checkout, blobs=None):
    old, new = index(before, site), index(after, site)
    root = checkout / "dist" if site == "player" else checkout
    if not root.is_dir() or root.is_symlink():
        raise ValueError("Expected a real checkout directory")
    changes = []
    for name in sorted(old.keys() | new.keys()):
        path = root
        for part in name.split("/"):
            path = path / part
            if path.is_symlink():
                raise ValueError("Symlink: " + name)
        actual = None
        if path.exists():
            actual = (blob_id(path.read_bytes()), "100755" if path.stat().st_mode & 0o100 else "100644")
        if actual == new.get(name):
            continue
        if actual != old.get(name):
            raise ValueError("Site drift: " + name)
        if site == "landing" and (not name.startswith(("app/", "public/", "components/"))
                                  or name.startswith(("app/api/", "app/chatgpt-auth."))):
            raise ValueError("Requires separate deployment review: " + name)
        if any(p.startswith(".") for p in name.split("/")):
            raise ValueError("Hidden file: " + name)
        sha, mode = new.get(name, (None, None))
        changes.append({"path": PREFIX[site] + name, "sha": sha, "mode": mode})
    if blobs is not None:
        # Validate every input before mutating the scratch checkout.
        pending = []
        for change in changes:
            sha = change["sha"]
            data = None
            if sha is not None:
                source = blobs / sha
                if source.is_symlink() or not source.is_file():
                    raise ValueError("Missing regular blob: " + sha)
                data = source.read_bytes()
                if blob_id(data) != sha:
                    raise ValueError("Corrupt blob: " + sha)
            pending.append((root / change["path"][len(PREFIX[site]):], data, change["mode"]))
        for path, data, mode in pending:
            if data is None:
                path.unlink()
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(data)
                path.chmod(int(mode[-3:], 8))
    return changes


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", choices=PREFIX)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("checkout", type=Path)
    parser.add_argument("--blobs", type=Path, help="Directory of raw blobs named by Git SHA. Enables staging.")
    args = parser.parse_args()
    print(json.dumps(stage(args.site, json.loads(args.before.read_text()), json.loads(args.after.read_text()),
                           args.checkout, args.blobs), indent=2))
