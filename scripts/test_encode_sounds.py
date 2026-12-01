import unittest

from encode_sounds import sound_files


class EncodedSoundsTest(unittest.TestCase):
    def test_every_sound_has_an_opus_copy(self):
        files = sound_files()
        self.assertTrue(files, "no extracted sounds found")
        missing = [str(f) for f in files if not f.with_suffix(".opus").is_file()]
        self.assertEqual(missing, [], "run: python scripts/encode_sounds.py")


if __name__ == "__main__":
    unittest.main()
