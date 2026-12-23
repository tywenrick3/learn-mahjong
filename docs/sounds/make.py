"""Makes the sounds of Table Sense: every piece worked out as a knock on one wooden table.
   python3 docs/sounds/make.py <new folder>   (needs numpy)
The ones on the site were chosen by ear from a run of this. Another run gives slightly
different takes, so listen before putting them in sounds/table."""
import os, sys, wave
import numpy as np
R = 44100
rng = np.random.default_rng(11)

def write(f, x):
    with wave.open(f, 'w') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
def conv(a, b):
    n = len(a) + len(b) - 1; m = 1 << (n - 1).bit_length(); return np.fft.irfft(np.fft.rfft(a, m) * np.fft.rfft(b, m), m)[:n]
def shape(x, gain):  # filter by a gain for each frequency; padded so nothing wraps round
    n = len(x) + 4096; X = np.fft.rfft(x, n); return np.fft.irfft(X * gain(np.fft.rfftfreq(n, 1 / R)), n)[:len(x)]
def low(x, hz, order=2): return shape(x, lambda f: 1 / np.sqrt(1 + (f / hz) ** (2 * order)))
def high(x, hz): return shape(x, lambda f: (f / hz) ** 2 / (1 + (f / hz) ** 2))
def band(n, lo, hi): return high(low(rng.standard_normal(n), hi), lo)
def mix(parts, length=None):  # parts: (seconds, sound, loudness)
    n = max(int(t * R) + len(x) for t, x, _ in parts); out = np.zeros(max(n, int((length or 0) * R)))
    for t, x, g in parts: i = int(t * R); out[i:i + len(x)] += x * g
    return out
def ear(f):  # how loud each pitch seems (A-weighting)
    f2 = np.maximum(f, 1) ** 2; return 1.2589 * 12194**2 * f2**2 / ((f2 + 20.6**2) * np.sqrt((f2 + 107.7**2) * (f2 + 737.9**2)) * (f2 + 12194**2))
def loud(x, seconds=.05):
    y = shape(np.r_[x, np.zeros(int(seconds * R))], ear) ** 2; k = int(seconds * R); c = np.cumsum(np.r_[0, y]); return 10 * np.log10(max((c[k:] - c[:-k]).max() / k, 1e-12))
def finish(x, level, most=.85):
    x = x * 10 ** ((level - loud(x)) / 20); p = np.abs(x).max()
    if p > most: x = x * most / p
    keep = np.nonzero(np.abs(x) > 2e-4)[0]; x = x[:keep[-1] + 1].copy(); t = min(len(x), int(.012 * R)); x[-t:] *= np.linspace(1, 0, t); return x
def room(seconds, dark, wet):  # the same small room for everything in a set
    n = int(seconds * 1.6 * R); tail = low(rng.standard_normal(n), dark) * np.exp(-np.arange(n) / R * 6.9 / seconds) * np.minimum(1, np.arange(n) / (.012 * R))
    tail *= wet / np.sqrt((tail ** 2).sum()); tail[0] += 1; return lambda x: conv(x, tail)

# how loud each kind of moment is
LEVEL = dict(lift=-34, card=-25, cardlift=-34, cardturn=-28, take=-25, peg=-26, disc=-22, stone=-22, chess=-22, tile=-23, draw=-28, tiles=-24, deal=-27, shuffle=-29,
             dice=-23, bounce=-26, hit=-19, gocapture=-19, chesscapture=-19, call=-19, off=-21, turn=-29, win=-22, lose=-25)
def pulse(ms):  # how soft the touch is: a longer one is duller
    ms *= .8; n = max(3, int(ms / 1000 * R)); return np.hanning(n + 2)[1:-1] / np.hanning(n + 2).sum()
def ring(modes, seconds=.4):
    t = np.arange(int(seconds * R)) / R; return sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in modes)
def jitter(modes, by=.015): return [(f * (1 + rng.uniform(-by, by)), a * rng.uniform(.85, 1.15), d) for f, a, d in modes]
WOOD = [(138, .3, .04), (236, .6, .034), (372, 1, .028), (561, .8, .021), (803, .5, .015), (1130, .25, .01)]
def table(ms, amp=1): return conv(ring(jitter(WOOD, .01), .3), pulse(ms)) * amp
THINGS = dict(  # what each piece is made of (pitch, loudness, seconds of ring), how hard it lands, and how much table you hear
    disc=([(760, .9, .017), (1630, .6, .010), (2540, .3, .006)], .7, .55), stone=([(1980, .8, .011), (3050, .55, .008), (4500, .2, .005)], .3, .5),
    chess=([(590, .9, .022), (1130, .6, .013), (1720, .25, .007)], 1.2, .75), tile=([(1290, .8, .012), (2310, .6, .008), (3500, .25, .005)], .4, .4),
    peg=([(640, 1, .024), (1390, .45, .012)], .9, .25), die=([(1520, .8, .009), (2600, .4, .006)], .5, .35))
def knock(thing, hard=1.):
    modes, ms, under = THINGS[thing]; b = conv(ring(jitter(modes), .15), pulse(ms / hard)); t = table(max(ms, 1.2) * 1.4 / hard)
    return mix([(0, b / np.abs(b).max(), 1), (0, t / np.abs(t).max(), under)])
def paper(seconds, lo, hi, peak=.4):  # a brush of paper
    n = int(seconds * R); u = np.arange(n) / n; e = np.where(u < peak, u / peak, (1 - u) / (1 - peak)) ** 1.6; x = band(n, lo, hi) * e * (1 + .35 * low(rng.standard_normal(n), 40) / .04 * 0.05); return x / np.abs(x).max()
def slap(): n = int(.05 * R); x = band(n, 250, 1500) * np.exp(-np.arange(n) / R / .009); t = table(3.4); return mix([(0, paper(.05, 700, 2600, .8), .1), (.036, x / np.abs(x).max(), .75), (.036, t / np.abs(t).max(), .6)])
def tosses(hit, count=2):  # dice: bounces that come closer together
    parts = []
    for _ in range(count):
        t = rng.uniform(0, .05); gap = rng.uniform(.15, .19); g = 1.
        while gap > .022: parts.append((t, hit(), g)); t += gap; gap *= rng.uniform(.58, .7); g *= .62
    return mix(parts)
def handful(hit, count, seconds): return mix([(seconds * (.04 + .92 * u), hit(), (.3 + .7 * rng.random()) * np.sin(np.pi * (.08 + .84 * u))) for u in np.sort(rng.random(count))])
def riffle(): return mix([(.13 * i + rng.uniform(0, .02), paper(.2, 350, 1700, .55), .5 + .5 * np.sin(np.pi * (i + 1) / 13)) for i in range(12)] + [(1.72, slap(), .55)])
def bar(hz, seconds, hard=2.6):  # a wooden bar, like a marimba
    x = conv(ring([(hz, 1, seconds), (hz * 3.98, .16, seconds * .2), (hz * 9.6, .03, .02)], seconds * 5), pulse(hard)); t = table(4); return mix([(0, x, 1), (0, t / np.abs(t).max(), .1)])
D = dict(G3=196., A3=220., B3=246.9, D4=293.7, E4=329.6, G4=392., A4=440., B4=493.9, D5=587.3, E5=659.3, G5=784.)
def tune(play, notes): return mix([(t, play(D[n] * 2), g) for t, n, g in notes])  # an octave up, so that a phone plays it
TURN, WIN, LOSE = [(0, 'D4', .9), (.14, 'G4', .8)], [(0, 'G3', .8), (.17, 'B3', .7), (.34, 'D4', .75), (.55, 'G4', .85), (.55, 'B3', .4), (.92, 'B4', .5), (1.12, 'D5', .4)], [(0, 'B3', .8), (.26, 'A3', .7), (.56, 'E4', .3), (.56, 'G3', .75)]
AIR = room(.32, 2000, .26)
def two(a, b, gap=.055, first=.7): return mix([(0, a, first), (gap, b, 1)])
def build(k, paperback, air, play):
    out = {}; put = lambda name, make, n=3: out.__setitem__(name, [air(make()) for _ in range(n)])
    for thing in ('disc', 'stone', 'chess', 'tile', 'peg'): put(thing, lambda: mix([(0, k(thing), 1), (rng.uniform(.018, .03), k(thing, .8), .22)]) if thing in ('disc', 'tile') else k(thing), 4)
    put('draw', lambda: mix([(0, paper(.07, 500, 1800), .12), (.05, k('tile', .7), 1)])); put('lift', lambda: mix([(0, k('disc', .6), .5), (.01, paper(.08, 400, 1600), .3)]))
    put('card', paperback, 4); put('cardlift', lambda: paper(.16, 450, 2100)); put('cardturn', lambda: mix([(0, paper(.17, 400, 2000, .6), .55), (.15, paperback(), .7)])); put('take', lambda: two(paperback(), paperback(), .1, .8))
    put('dice', lambda: tosses(lambda: k('die'))); put('tiles', lambda: handful(lambda: k('tile', .7), 34, 1.1), 2); put('shuffle', riffle, 1)
    put('hit', lambda: mix([(0, k('disc', 1.2), 1), (.07, k('disc'), .8), (.2, k('disc', .7), .3), (.28, k('disc', .6), .16)])); put('off', lambda: mix([(0, k('disc'), 1), (.12, k('disc', .8), .45), (.19, k('disc', .7), .22), (.235, k('disc', .6), .1)]))
    put('gocapture', lambda: mix([(0, k('stone'), 1)] + [(.13 + .05 * i + rng.uniform(0, .02), k('stone', .7), .4 - .06 * i) for i in range(4)])); put('chesscapture', lambda: two(k('chess', 1.5), k('chess'), .085, .75)); put('call', lambda: mix([(0, k('tile'), .8), (.06, k('tile'), .8), (.125, k('tile', 1.1), 1)]))
    put('deal', lambda: mix([(0, k('tile', .7), 1), (.034, k('tile', .7), .8), (.07, k('tile', .7), .64)])); put('bounce', lambda: k('die'), 5)
    for name, line in (('turn', TURN), ('win', WIN), ('lose', LOSE)): out[name] = [air(tune(play, line))]
    return out
FILE = dict(lift='lift-piece', card='card-table', cardlift='cardlift-paper', cardturn='cardturn-over', take='cardtake-two', peg='peg-wood', disc='place-disc', stone='place-go', chess='place-chess', tile='discard-tile',
            draw='draw-tile', tiles='shuffle-tiles', deal='deal-tiles', shuffle='cardshuffle-hand', dice='dice-throw', bounce='dice-bounce', hit='hit-disc', gocapture='hit-go', chesscapture='hit-capture', call='call-tiles',
            off='off-disc', turn='turn-bars', win='win-bars', lose='lose-bars')
def prompt(x):  # start with the knock, so that it is heard as the piece lands
    i = max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * .1)) - int(.004 * R)); x = x[i:].copy(); n = int(.003 * R); x[:n] *= np.linspace(0, 1, n); return x
if __name__ == '__main__':
    os.makedirs(sys.argv[1])
    for name, clips in build(knock, slap, AIR, lambda hz: bar(hz, .22)).items():
        for i, x in enumerate(clips): x = finish(x, LEVEL[name]); write(f'{sys.argv[1]}/{FILE[name]}-{i + 1}.wav', x if name in ('cardlift', 'shuffle', 'tiles') else prompt(x))
