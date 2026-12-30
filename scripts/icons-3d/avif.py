"""Encode the original RGBA frames with Pillow's libavif, without a WebP round trip."""
import sys
from PIL import Image

dest, size, count = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
frames = [Image.frombytes("RGBA", (size, size), sys.stdin.buffer.read(size*size*4))
          for _ in range(count)]
durations = [round((i+1)*1000/30)-round(i*1000/30) for i in range(count)]
frames[0].save(dest, save_all=True, append_images=frames[1:], duration=durations,
               quality=72, speed=7, max_threads=4, loop=0)
with Image.open(dest) as result:
    assert result.n_frames == count and result.mode == "RGBA"
