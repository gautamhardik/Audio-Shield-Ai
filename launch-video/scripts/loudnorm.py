"""Two-pass loudnorm: measure, then apply with the measured values (-14 LUFS, -1 dBTP)."""

import json
import re
import subprocess
import sys

TARGET = "I=-14:TP=-1:LRA=11"


def ffmpeg(*args: str) -> str:
    return subprocess.run(
        ["ffmpeg", "-hide_banner", *args], capture_output=True, text=True, check=True
    ).stderr


def main(src: str, dst: str) -> None:
    measured = ffmpeg("-i", src, "-af", f"loudnorm={TARGET}:print_format=json", "-f", "null", "-")
    j = json.loads(re.findall(r"\{[^{}]*\}", measured)[-1])
    af = (
        f"loudnorm={TARGET}:measured_I={j['input_i']}:measured_TP={j['input_tp']}"
        f":measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}"
        f":offset={j['target_offset']}:linear=true"
    )
    ffmpeg("-v", "error", "-y", "-i", src, "-af", af, "-ar", "48000", dst)
    check = ffmpeg("-i", dst, "-af", "ebur128=peak=true", "-f", "null", "-")
    loudness = re.findall(r"I:\s+(-?[\d.]+) LUFS", check)[-1]
    peak = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", check)[-1]
    print(f"measured input {j['input_i']} LUFS -> output {loudness} LUFS, true peak {peak} dBTP")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
