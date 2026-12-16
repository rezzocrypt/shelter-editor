"""Convert atlas PNGs to WebP."""

from pathlib import Path
import sys

from PIL import Image


def main() -> None:
    directory = Path(sys.argv[1])
    files = sorted(directory.glob("*.png"))
    for source in files:
        target = source.with_suffix(".webp")
        with Image.open(source) as image:
            image.save(target, "WEBP", quality=90, method=4)
        print(f"  {source.name} -> {target.name}")


if __name__ == "__main__":
    main()
