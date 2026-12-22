"""PNG renders -> WebP for the site:  python tools/render3d/to_web.py <render folder>
Fades the floor shadow to nothing near the picture edge, so no box shows on tinted backgrounds."""
import sys, pathlib
from PIL import Image, ImageChops
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parents[2] / "assets/photos/intro/3d"
out.mkdir(parents=True, exist_ok=True)
for f in sorted(src.glob("*.png")):
    im = Image.open(f).convert("RGBA"); w, h = im.size; m = 0.09 * min(w, h)
    ramp = lambda n: [min(1, min(i + .5, n - i - .5) / m) for i in range(n)]
    rx, ry = Image.new("L", (w, 1)), Image.new("L", (1, h))
    rx.putdata([int(255 * v) for v in ramp(w)]); ry.putdata([int(255 * v) for v in ramp(h)])
    im.putalpha(ImageChops.multiply(im.getchannel("A"), ImageChops.multiply(rx.resize((w, h)), ry.resize((w, h)))))
    if w == 640:  # particles: round fade of the shadow only (the particle itself is opaque)
        c = Image.new("L", (w, h)); c.putdata([int(255 * max(0, min(1, (.5 - ((x + .5 - w / 2) ** 2 + (y + .5 - h / 2) ** 2) ** .5 / w) / .13))) for y in range(h) for x in range(w)])
        A = im.getchannel("A"); solid = A.point(lambda v: 255 if v > 175 else 0)
        im.putalpha(Image.composite(A, ImageChops.multiply(A, c), solid)); im = im.resize((480, 480), Image.LANCZOS)
    im.save(out / (f.stem + ".webp"), quality=86, method=6)
    print(f.stem, im.size, (out / (f.stem + ".webp")).stat().st_size)
