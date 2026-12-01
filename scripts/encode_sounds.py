#!/usr/bin/env python3
"""Encodes every extracted sound (extracted/<game>/assets/sounds/*.wav) to Ogg Opus.

The browser loads the .opus file and falls back to the .wav next to it when it cannot
decode Opus (Safari before 18.4), so both stay in the repository. The sounds are 16 kHz
mono; at 48 kbit/s Opus keeps them transparent while cutting the download by about 75%.
Ogg Opus stores the exact sample count, so decoded sounds keep their original length and
looping sounds still loop seamlessly.

Run again after re-extracting the assets:  python scripts/encode_sounds.py
Needs ffmpeg built with libopus.
"""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAMES = ("rescueblade", "bermuda")
BITRATE = "48k"


def sound_files(root: Path = ROOT) -> list[Path]:
    files: list[Path] = []
    for game in GAMES:
        files.extend(sorted((root / "extracted" / game / "assets" / "sounds").glob("*.wav")))
    return files


def encode(wav: Path, force: bool = False) -> bool:
    out = wav.with_suffix(".opus")
    if not force and out.exists() and out.stat().st_mtime >= wav.stat().st_mtime:
        return False
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y", "-i", str(wav),
            "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
            "-c:a", "libopus", "-b:a", BITRATE, "-vbr", "on", "-application", "audio",
            str(out),
        ],
        check=True,
    )
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--force", action="store_true", help="re-encode files that are already up to date")
    args = parser.parse_args()
    files = sound_files()
    done = sum(encode(f, args.force) for f in files)
    wav_bytes = sum(f.stat().st_size for f in files)
    opus_bytes = sum(f.with_suffix(".opus").stat().st_size for f in files)
    print(f"{done} of {len(files)} sounds encoded; {wav_bytes / 1e6:.1f} MB WAV -> {opus_bytes / 1e6:.1f} MB Opus")
    return 0


if __name__ == "__main__":
    sys.exit(main())
