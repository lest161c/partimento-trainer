# python3 tools/blocks-extract.py <folder of github.com/DCMLab/corelli> > src/sonata/blocks.js
# Writes the chosen passages in our own notation. The choice, the jobs and the chord names are ours; the notes are Corelli's (public domain). The edition itself is not copied.
import csv, sys
from fractions import Fraction as F
base = sys.argv[1]
# id, movement, key, from bar.beat, to bar.beat (the arrival, not included), job, tension 1-5, arrival, chords per beat ('/' = two halves)
PICKS = [
 ('open-falling-fifths', 'op04n02a', 'G minor', (1,0), (4,0), 'open', 2, 'i', 'Gm Eb Cm Ao D7 Gm Cm7 F7 Bb Eb Am7b5 D'),
 ('open-half-close', 'op04n02a', 'G minor', (4,0), (5,2), 'half', 2, 'V', 'Gm Gm/G7 Cm D Cm Cm'),
 ('fonte-deflected', 'op04n02a', 'G minor', (12,0), (14,0), 'chain', 3, 'III', 'Dm Dm G7/Ab Dm7b5/G Cm Cm F7/Gm Cm7/F'),
 ('climb-and-refusal', 'op04n02a', 'G minor', (14,0), (17,2), 'climax', 5, 'i', 'Bb C7/F#o Gm Cm/Ao D7 D7 Gm Gm/G7 Cm/D Cm/Ao D7 Eb/Am7b5 Gm D'),
 ('farewell-low', 'op04n02a', 'G minor', (17,2), (20,0), 'farewell', 1, 'i', 'Gm Eb Eb/Gm Cm/G7 Cm Ao D Gm D D'),
 ('open-grave', 'op03n11a', 'G minor', (1,0), (4,0), 'open', 2, 'V', 'Gm Gm Gm Gm F#o D7 Gm G7 Cm D Cm Cm'),
 ('chain-of-sevenths', 'op03n11a', 'C minor', (11,0), (12,2), 'chain', 4, 'i', 'Fm7 Bb7 Eb Ab Dm7b5 G7'),
 ('high-over-dominant', 'op03n11a', 'G minor', (13,0), (17,0), 'climax', 5, 'i', 'D7 D7 Gm Gm Ao Ao D7 D7 Cm Cm/Ao D7 Gm Ab/D C#o7 Gm D'),
 ('open-sighing', 'op04n05a', 'A minor', (1,0), (4,2), 'open', 2, 'V', 'Am Am Dm Dm E7 Am Bm7b5 E7 Am F/Am Em Em Dm Dm'),
 ('thrice-refused', 'op04n05a', 'A minor', (15,2), (18,0), 'climax', 4, 'i', 'Am Dm/Am E/Am Dm/E F/Am Dm/E F/Am Dm E/Am E'),
 ('period-to-tonic', 'op03n05a', 'D minor', (3,0), (6,0), 'open', 3, 'i', 'Dm Dm/D7 Gm D7 Gm Gm A7 Dm Gm/A7 G#o7/E7 Dm A'),
 ('chain-walking', 'op03n05a', 'A minor', (9,0), (12,0), 'chain', 3, 'i', 'Bb C7 F F G7 A7 Dm Dm E7 F/Am Bm7b5 E'),
 ('neapolitan-close', 'op03n05a', 'D minor', (17,0), (20,0), 'climax', 5, 'i', 'Dm Dm A A Gm Gm/Em7b5 A7 Dm Eb/A7 Bb/Em7b5 Dm A'),
 ('farewell-sevenths', 'op01n11a', 'D minor', (16,0), (18,0), 'farewell', 2, 'i', 'Am Am Gm Gm A7 Dm A A'),
 ('crossed-dominants', 'op04n01a', 'C major', (9,0), (11,2), 'chain', 4, 'V', 'A7 Dm G7 C F Bo E7 Am/Em F D7'),
 ('close-plain', 'op04n01a', 'C major', (13,0), (15,0), 'close', 3, 'I', 'F F/Dm G G/C F/G7 Am/F C G'),
 ('open-echo', 'op04n01a', 'C major', (15,0), (17,2), 'farewell', 2, 'I', 'C G Am C F C F C G G'),
 ('open-to-dominant', 'op01n12a', 'D major', (1,0), (5,0), 'open', 3, 'V', 'D D A A D Bm A F#m7 G Em7 A7 Bm E7 F#m Bm7 E'),
 ('sigh-and-close', 'op01n12a', 'D major', (6,2), (8,2), 'close', 3, 'I', 'A D G C#m7b5 D Bm Em7 A7'),
 ('great-circle', 'op01n12a', 'D major', (11,0), (13,2), 'chain', 4, 'vi', 'Em7 C#o F#7 Bm Em7 A D G C#m7b5 F#'),
 ('close-from-above', 'op01n12a', 'D major', (18,0), (19,2), 'close', 3, 'I', 'G G A7 Bm Em7 A'),
 ('open-seconds', 'op03n02a', 'D major', (1,0), (4,0), 'open', 3, 'V', 'D Bm Bm G Em7 A D D A A Bm G#o'),
 ('climax-by-steps', 'op03n02a', 'D major', (12,2), (17,0), 'climax', 5, 'I', 'Bm Bm/D Em7 A D D Em Em A7 D G G A7 D G G/D Em7 A'),
 ('farewell-by-fourth', 'op03n02a', 'D major', (17,0), (19,0), 'farewell', 1, 'I', 'D D/D7 G G/Em A7 D A A'),
 ('answer-falling-fifths', 'op04n02a', 'Bb major', (7,0), (11,0), 'answer', 3, 'I', 'Bb Gm Eb Cm F7 Bb Eb F7 Bb Bb Eb/Cm F/Dm Gm/Eb Bb Eb/Cm F'),
 ('answer-sighing', 'op04n05a', 'C major', (6,0), (10,0), 'answer', 3, 'I', 'C C F F G7 C Dm7 G7 C C Dm Em F C/Dm C G'),
 ('answer-period', 'op03n05a', 'F major', (12,2), (16,0), 'answer', 3, 'I', 'Bb Bb C C F F Bb Bb/Gm C7 F Bb Bb/F Bb/Gm C'),
 ('open-fanfare', 'op03n03a', 'Bb major', (1,0), (4,2), 'open', 2, 'V', 'Bb Bb Eb Bb Cm7 F7 Bb Bb Bb Bb C7 F Gm7 C'),
 ('open-high', 'op03n01a', 'F major', (1,0), (4,2), 'open', 3, 'I', 'F F C7 F C C F F Bb Bb/Gm C7 Dm/F Gm7 C'),
 ('open-repeated', 'op04n06a', 'E major', (1,0), (6,0), 'open', 2, 'V', 'E E B B/G#m7 A A/F#m7 B7 G#m/E F#m F#m B7 E F#m7 B7 E C#m B B C#m7 F#7'),
 ('open-leaping', 'op04n03a', 'A major', (1,0), (5,0), 'open', 2, 'I', 'A E F#m C#m D A Bm E7 A/F#m E D C#m Bm A Bm7 E'),
 ('open-two-calls', 'op04n04a', 'D major', (1,0), (2,2), 'open', 1, 'I', 'D D G D Em7 A7'),
 ('open-chromatic', 'op01n02a', 'E minor', (1,0), (4,0), 'open', 2, 'V', 'Em Am F#m7b5 B7 Em E/E7 Am E7 Am B Am Am'),
 ('open-falling-sixths', 'op01n06a', 'B minor', (1,0), (4,2), 'open', 3, 'V', 'Bm F# Bm Bm A7 A7 D D/A G G F#m F#m Em Em'),
 ('open-descent', 'op01n10a', 'G minor', (1,0), (4,2), 'open', 2, 'i', 'Gm Gm Cm7 F Bb Eb Am7b5 D Cm Cm D7 Eb Am7b5 D'),
 ('open-rising-suspensions', 'op01n08a', 'C minor', (1,0), (4,0), 'open', 3, 'V', 'Cm Ab G G Cm Cm G G Cm Cm/Gm Fm Fm'),
 ('open-dotted', 'op03n10a', 'A minor', (1,0), (4,2), 'open', 3, 'V', 'Am Am E E Dm G7 C C C A Dm E Dm Dm'),
 ('answer-rocking', 'op04n04a', 'A major', (7,0), (10,2), 'answer', 3, 'I', 'A A D D A A Bm E7 A A D/E7 F#m/Bm7 A E'),
 ('answer-descent', 'op01n10a', 'Bb major', (6,0), (8,2), 'answer', 2, 'I', 'Bb Gm F F Gm7 Cm7 F7 Gm Cm7 F'),
 ('chain-to-the-sixth', 'op04n04a', 'D major', (11,0), (13,2), 'chain', 3, 'vi', 'Em7 A D D A A#o Bm Bm C#m7b5 F#'),
 ('chain-high-falling', 'op03n03a', 'Bb major', (5,0), (9,2), 'chain', 4, 'ii', 'Gm F7 Bb Bb F F#o Gm Gm Dm Dm G7 Cm Fm7 Dm7b5 G7 Cm Dm7b5 G7'),
 ('chain-tenths', 'op03n01a', 'F major', (9,0), (12,2), 'chain', 4, 'vi', 'Gm7 C F F Bb C7 F F G7 A7 Dm Dm Gm/Em7b5 A'),
 ('chain-written-out', 'op01n03a', 'A major', (7,2), (11,2), 'chain', 3, 'vi', 'E E Bm Bm E7 A D G#o A A E E#o F#m F#m/Bm C#/F#m C#'),
 ('chain-evaded', 'op04n10d', 'E minor', (2,0), (6,0), 'chain', 4, 'III', 'Am Am Em Bm C F#o G G D D#o Em Em F#7 Bm/Em Bm F#'),
 ('climb-answering', 'op03n03a', 'Bb major', (10,0), (16,0), 'climax', 5, 'I', 'F7 F Bb Bb Eb C7 F Bb Eb Eb Bb Bb Cm F7 Bb Bb Cm Cm/Eb F7 Bb Eb Eo7 F F'),
 ('climax-over-steps', 'op03n01a', 'F major', (14,2), (17,0), 'climax', 4, 'I', 'Bb C7 F F Bb Bb/Gm C7 Dm/F Gm7 C'),
 ('climax-neapolitan-high', 'op03n07a', 'E minor', (12,0), (18,2), 'climax', 5, 'i', 'B7 Em B Bm E7 Am E E F Dm E7 Am B7 Em F#m7b5 B7 E E Am Am B7 Em F/B7 A#o7 Em B'),
 ('climb-dotted', 'op03n10a', 'E minor', (5,0), (8,0), 'climax', 4, 'i', 'C C E7 Am E E Am Am B7 Am Em B'),
 ('close-in-sighs', 'op04n04a', 'D major', (16,0), (18,0), 'close', 4, 'I', 'Bm Em A7 D G/A7 Bm/Em D A'),
 ('close-climbing', 'op01n03a', 'A major', (12,0), (15,2), 'close', 4, 'I', 'C#m C#m D D A A E E Bm Bm E F#m Bm7 E'),
 ('close-chromatic', 'op01n08a', 'C minor', (13,0), (16,0), 'close', 4, 'i', 'Fm D7 G G7 Cm C7 Fm D7 G Cm G G'),
 ('farewell-by-step', 'op03n01a', 'F major', (17,0), (19,0), 'farewell', 1, 'I', 'F F Bb Bb C7 F C C'),
 ('farewell-plain', 'op01n03a', 'A major', (16,0), (17,2), 'farewell', 1, 'I', 'D Bm E7 A E E'),
 ('farewell-descending', 'op01n06a', 'B minor', (9,0), (11,2), 'farewell', 2, 'i', 'G A7 D D E7 F#7 Bm Bm F# F#'),
 ('farewell-over-two-notes', 'op01n10a', 'G minor', (11,0), (12,2), 'farewell', 2, 'i', 'Cm Am7b5 D7 Gm D D'),
 ('farewell-under-a-held-note', 'op01n02a', 'E minor', (18,0), (19,2), 'farewell', 2, 'i', 'Em Em/E7 Am F#m7b5/Em B B'),
 ('farewell-diminished', 'op03n07a', 'E minor', (19,0), (20,2), 'farewell', 2, 'i', 'Am Am B7 Em B B'),
]
def name(n):
    t, m = int(n['tpc']), int(n['midi']); a = (t + 1) // 7
    return 'FCGDAEB'[(t + 1) % 7] + ('#' * a if a > 0 else 'b' * -a) + str((m - a) // 12 - 1)
g = lambda x: '%g' % round(float(x), 3)
def line(notes, staff, lo, hi):
    out, pos = [], lo
    for n in notes:
        if int(n['staff']) != staff or n.get('gracenote'): continue
        a = F(n['quarterbeats']); b = a + F(n['duration']) * 4
        if b <= lo or a >= hi or a + 0 < pos and a >= lo and out and a < pos: continue
        tie = a < lo or n.get('tied') in ('-1', '0'); a, b = max(a, lo), min(b, hi)
        if a > pos: out.append('r:' + g(a - pos))
        out.append(('-' if tie else '') + name(n) + ':' + g(b - a)); pos = b
    if pos < hi: out.append('r:' + g(hi - pos))
    return ' '.join(out)
print("""// Building blocks: short passages of two upper voices and bass, each chosen for what it does in a piece. Written by tools/blocks-extract.py.
// pitch:quarters, - = held from before, r = rest. chords = one per quarter, / = two halves. to = the notes of the arrival. arrives = its degree in the key given.
// job: open, half (close on the dominant), chain (tightens), climax, close, farewell. tension 1 to 5.
export const BLOCKS = [""")
for id, mv, key, a, b, job, tension, arrives, ch in PICKS:
    notes = list(csv.DictReader(open(f'{base}/notes/{mv}.notes.tsv'), delimiter='\t')); notes.sort(key=lambda n: (F(n['quarterbeats']), -int(n['midi'])))
    bar = {}
    for n in notes: bar.setdefault(int(n['mn']), F(n['quarterbeats']) - F(n['mn_onset']) * 4)
    lo, hi = bar[a[0]] + a[1], bar[b[0]] + b[1]; chords = ch.split()
    if len(chords) != hi - lo: sys.exit(f'{id}: {len(chords)} chords for {hi - lo} beats')
    st = sorted({int(n['staff']) for n in notes})[:3]; rows = [line(notes, s, lo, hi) for s in st]
    to = [line(notes, s, hi, hi + F(1, 2)).split(' ')[0].lstrip('-').split(':')[0] for s in st]
    op, no = int(mv[2:4]), int(mv[5:7])
    print(f"  {{ id: '{id}', from: 'Corelli, op. {op} no. {no}, movement {'abcdef'.index(mv[7]) + 1}, bars {a[0]}-{b[0]}', key: '{key}', job: '{job}', tension: {tension}, arrives: '{arrives}', at: {a[1]}, beats: {hi - lo},\n    S: '{rows[0]}',\n    A: '{rows[1]}',\n    B: '{rows[2]}',\n    to: '{' '.join(to)}', chords: '{ch}' }},")
print('];')
