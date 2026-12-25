"""Makes the sounds of the reactions (js/react.js): small ducks on the water, from scratch.
   python3 docs/sounds/ducks.py <new folder>   (needs numpy)
Uses the tools and the room of make.py."""
import os, sys
import numpy as np
import make as m
R = m.R
def quack(pitch, seconds, bend=.18, open_=1., rasp=.35, dip=0.):
    """A reed that buzzes, through a bill that opens and shuts"""
    n = int(seconds * R); u = np.arange(n) / n
    f = pitch * (1 + bend * np.exp(-((u - .22) / .2) ** 2) - bend * .9 * u + dip * np.sin(np.pi * u)) * (1 + .012 * m.low(m.rng.standard_normal(n), 60) / .05)
    phase = np.cumsum(f) / R
    x = sum(np.sin(2 * np.pi * k * phase + k * k * .3) / k ** .75 for k in range(1, 22))
    x *= 1 + rasp * np.sin(np.pi * phase * 2 / 3)
    x = sum(m.shape(x, lambda h, c=c, w=w: 1 / (1 + ((h - c) / w) ** 2)) * a for c, w, a in ((900 * open_, 190, 1), (1750 * open_, 300, .75), (2900, 480, .22)))
    return x / np.abs(x).max() * np.minimum(1, u * seconds / .012) * np.minimum(1, (1 - u) * seconds / .05) ** 1.3
def drop(hz, seconds=.09, rise=.7):  # a drop into the water: a small bubble that rings upwards
    n = int(seconds * R); t = np.arange(n) / R; return np.sin(2 * np.pi * np.cumsum(hz * (1 + rise * t / seconds)) / R) * np.exp(-t / (seconds * .3)) * np.minimum(1, t / .002)
def splash(seconds=.4):
    n = int(seconds * R); t = np.arange(n) / R; x = m.band(n, 350, 2400) * np.exp(-t / (seconds * .22)) * np.minimum(1, t / .006); x /= np.abs(x).max()
    return m.mix([(0, x, .8)] + [(m.rng.uniform(.05, .32), drop(m.rng.uniform(500, 1300), m.rng.uniform(.05, .1)), m.rng.uniform(.15, .4)) for _ in range(9)])
r = m.rng.uniform
SOUNDS = dict(
    hello=(2, lambda: m.mix([(0, quack(300 * r(.97, 1.03), .13), .8), (.19, quack(335 * r(.97, 1.03), .19, .24), 1)])),
    ouch=(2, lambda: m.mix([(0, quack(430 * r(.97, 1.03), .24, .34, 1.12, .5), 1), (.02, m.paper(.12, 500, 2200), .12)])),
    oops=(2, lambda: m.mix([(0, splash(), 1), (.4, drop(520 * r(.95, 1.05), .1), .5), (.55, drop(700 * r(.95, 1.05), .09), .35)])),
    think=(2, lambda: quack(225 * r(.97, 1.03), .36, .05, .72, .18, .16)),
    game=(1, lambda: m.mix([(0, quack(300, .15), .85), (.21, quack(262, .17), .75), (.46, quack(318, .22, .2), .9), (.47, quack(262, .22, .2), .6)])),
    wow=(2, lambda: quack(285 * r(.97, 1.03), .42, -.3, 1., .25, .25)),
    haha=(2, lambda: m.mix([(.125 * i + r(0, .01), quack((350 - 14 * i) * r(.98, 1.02), .085, .2), 1 - .11 * i) for i in range(6)])))
if __name__ == '__main__':
    os.makedirs(sys.argv[1])
    for name, (n, one) in SOUNDS.items():
        for i in range(n): m.write(f'{sys.argv[1]}/duck-{name}-{i + 1}.wav', m.prompt(m.finish(m.AIR(one()), -27)))
