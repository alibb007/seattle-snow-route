"""Tree heights for the county on squares of about 4 m. Usage: build_canopy.py <folder with the six .tif files> <out.npy>
Meta and World Resources Institute, High Resolution Canopy Height Maps (1 m, CC BY 4.0). The files are Web Mercator: one pixel is 1.194 units, but only 0.81 m on the ground here."""
import sys
import numpy as np, rasterio
from concurrent.futures import ProcessPoolExecutor
D, OUT = sys.argv[1:3]; N = 65536; K = 4; R0 = 1.1943285669558747; X0, Y0 = -13697515.468703585, 6105178.323193598
GRID = {'021230021': (0, 0), '021230030': (0, 1), '021230031': (0, 2), '021230023': (1, 0), '021230032': (1, 1), '021230033': (1, 2)}
def one(q):
    out = np.zeros((N // K, N // K), 'uint8')
    with rasterio.open(f'{D}/{q}.tif') as r:
        for y in range(0, N, 2048): a = r.read(1, window=((y, y + 2048), (0, N))); a[a == 255] = 0; out[y // K:(y + 2048) // K] = np.rint(a.reshape(2048 // K, K, N // K, K).astype('uint16').sum((1, 3)) / K / K)
    return q, out
if __name__ == '__main__':
    Z = np.zeros((2 * N // K, 3 * N // K), 'uint8')
    with ProcessPoolExecutor(3) as ex:
        for q, a in ex.map(one, GRID): i, j = GRID[q]; Z[i * N // K:(i + 1) * N // K, j * N // K:(j + 1) * N // K] = a; print(q, a.mean().round(2), a.max(), flush=True)
    np.save(OUT, Z)
