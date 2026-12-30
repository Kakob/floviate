from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.stage_release import blob_id, stage


def tree(**files):
    return {"truncated": False, "tree": [
        {"path": "web/public/coming-home/" + name, "sha": blob_id(data),
         "type": "blob", "mode": "100644"} for name, data in files.items()]}


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        scratch = TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.site = Path(scratch.name)
        self.dist = self.site / "dist"
        self.dist.mkdir()
        self.page = self.dist / "index.html"
        self.page.write_bytes(b"v1")
        self.old = tree(**{"index.html": b"v1"})
        self.new = tree(**{"index.html": b"v2"})
        self.blob = self.site / blob_id(b"v2")
        self.blob.write_bytes(b"v2")

    def test_plan_apply_and_retry(self):
        audio = self.dist / "sound.mp3"
        audio.write_bytes(b"hosted")
        self.assertEqual(len(stage("player", self.old, self.new, self.site)), 1)
        self.assertEqual(self.page.read_bytes(), b"v1")
        stage("player", self.old, self.new, self.site, self.site)
        self.assertEqual(self.page.read_bytes(), b"v2")
        self.assertEqual(stage("player", self.old, self.new, self.site), [])
        self.assertEqual(audio.read_bytes(), b"hosted")

    def test_drift_and_corruption(self):
        self.blob.write_bytes(b"unexpected")
        with self.assertRaisesRegex(ValueError, "Corrupt"):
            stage("player", self.old, self.new, self.site, self.site)
        self.assertEqual(self.page.read_bytes(), b"v1")
        self.page.write_bytes(b"other")
        with self.assertRaisesRegex(ValueError, "drift"):
            stage("player", self.old, self.new, self.site, self.site)

    def test_reject_unsafe_targets(self):
        for target in ["../outside", ".git/config", "/tmp/file", "a//b", ".openai/hosting.json"]:
            with self.subTest(target=target), self.assertRaises(ValueError):
                stage("player", self.old, tree(**{"index.html": b"v2", target: b"v2"}), self.site)
        self.page.unlink()
        self.page.symlink_to(self.blob)
        with self.assertRaisesRegex(ValueError, "Symlink"):
            stage("player", self.old, self.new, self.site, self.site)

    def test_no_deployment_from_incomplete_tree(self):
        for bad in [dict(self.new, truncated=True), tree()]:
            with self.assertRaises(ValueError):
                stage("player", self.old, bad, self.site, self.site)

    def test_managed_deletion_and_addition(self):
        (self.dist / "old.js").write_bytes(b"old")
        before = tree(**{"index.html": b"v1", "old.js": b"old"})
        after = tree(**{"index.html": b"v1", "sub/new.js": b"v2"})
        stage("player", before, after, self.site, self.site)
        self.assertFalse((self.dist / "old.js").exists())
        self.assertEqual((self.dist / "sub/new.js").read_bytes(), b"v2")
