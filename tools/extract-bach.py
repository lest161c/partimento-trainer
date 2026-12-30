"""Bach chorales from the Bach Chorales Figured Bass dataset (MusicXML, CC BY 4.0) as JSON in the format of src/library/bach.js.

python3 -I tools/extract-bach.py <folder musicXML_master> <output folder> [bwv_269.ly]
Takes the four sung voices, not the continuo. Repeats are written once. A line ends with the note under a fermata in the soprano;
where the file has no fermata the ends are given in LIST. Stops if the voices are not equally long or a length cannot be written.
"""
import json, sys, xml.etree.ElementTree as E
from fractions import Fraction as F

# BWV: id, title, tune, key, ends of lines in quarters (None: fermatas)
LIST = {
  '244.54': ('o-haupt', 'O Haupt voll Blut und Wunden', 'H. L. Hassler', 'F major', None),
  '244.62': ('wenn-ich-einmal', 'Wenn ich einmal soll scheiden', 'H. L. Hassler', 'A minor', None),
  '244.44': ('befiehl-du', 'Befiehl du deine Wege', 'H. L. Hassler', 'D major', None),
  '244.40': ('bin-ich-gleich', 'Bin ich gleich von dir gewichen', 'J. Schop', 'A major', None),
  '244.03': ('herzliebster-jesu', 'Herzliebster Jesu', 'J. Crüger', 'B minor', None),
  '244.10': ('ich-bins', "Ich bin's, ich sollte büßen", 'traditional', 'Ab major', None),
  '244.25': ('was-mein-gott-will', 'Was mein Gott will', 'C. de Sermisy', 'B minor', None),
  '245.40': ('ach-herr', 'Ach Herr, lass dein lieb Engelein', 'traditional', 'Eb major', None),
  '245.26': ('in-meines-herzens', 'In meines Herzens Grunde', 'M. Teschner', 'Eb major', None),
  '245.05': ('dein-will-gescheh', 'Dein Will gescheh', 'traditional', 'D minor', None),
  '248.05': ('wie-soll-ich', 'Wie soll ich dich empfangen', 'H. L. Hassler', 'A minor', None),
  '248.12': ('brich-an', 'Brich an, o schönes Morgenlicht', 'J. Schop', 'G major', None),
  '248.33': ('ich-will-dich', 'Ich will dich mit Fleiß bewahren', 'J. G. Ebeling', 'G major', None),
  '248.59': ('ich-steh', 'Ich steh an deiner Krippen hier', 'traditional', 'G major', None),
  '140.07': ('wachet-auf', 'Wachet auf (Gloria sei dir gesungen)', 'P. Nicolai', 'Eb major', [20, 44, 64, 80, 96, 108, 118, 126]),
  '36.08': ('nun-komm', 'Nun komm, der Heiden Heiland', 'M. Luther', 'B minor', None),
  '36.04': ('wie-schoen-leuchtet', 'Wie schön leuchtet der Morgenstern', 'P. Nicolai', 'D major', None),
  '104.06': ('allein-gott', 'Allein Gott in der Höh', 'N. Decius', 'A major', None),
  '252': ('nun-danket', 'Nun danket alle Gott', 'J. Crüger', 'G major', [8, 16, 24, 32, 40]),
  '250': ('was-gott-tut', 'Was Gott tut, das ist wohlgetan', 'S. Gastorius', 'G major', None),
  '93.07': ('wer-nur', 'Wer nur den lieben Gott lässt walten', 'G. Neumark', 'C minor', None),
  '64.08': ('jesu-meine-freude', 'Jesu, meine Freude (Gute Nacht, o Wesen)', 'J. Crüger', 'E minor', None),
  '137.05': ('lobe-den-herren', 'Lobe den Herren', 'traditional', 'C major', [15, 21, 30]),
}
# Slips of the sources: (BWV, voice, quarter): (its note, the right note). BWV 140: seen in the Bach-Gesellschaft print, vol. 28, p. 284.
# BWV 269: two other editions agree against the source.
FIXES = {('140.07', 'B', 13): ('Bb2', 'C3'), ('140.07', 'B', 82): ('D3', 'G3'), ('269', 'T', 32): ('A3', 'B3')}
def fix(bwv, v, notes):
  at, out = F(0), []
  for n, d, t in notes:
    wrong, right = FIXES.pop((bwv, v, at), (n, n))
    if n != wrong: raise SystemExit(f'{bwv} {v} {at}: {n}, not {wrong}')
    out.append((right, d, t)); at += d
  return out
SOLFA = {'do': 'C', 're': 'D', 'mi': 'E', 'fa': 'F', 'sol': 'G', 'la': 'A', 'si': 'B'}
def lily(source, name):
  """One voice of BWV 269 from the Mutopia Project (LilyPond, Italian note names); repeats once."""
  import re
  body = re.search(r'\n%s = .*?\\bar "\|\."' % name, source, re.S)[0]; body = re.sub(r'%.*', '', body); body = re.sub(r'\\(set|clef|key|time|partial|repeat|context|tieUp|voice\w+)[^\n]*', '', body)
  out, last, at, ends = [], F(1), F(0), []
  for step, acc, octave, length, dot, tie, ferm in re.findall(r"(?<![\w\\#])(do|re|mi|fa|sol|la|si)(d|b)?([',]*)(\d+)?(\.?)(~?)(-\\fermata)?(?![\w])", body):
    if length: last = F(4, int(length)) * (F(3, 2) if dot else 1)
    out.append((SOLFA[step] + {'d': '#', 'b': 'b', '': ''}[acc] + str(3 + octave.count("'") - octave.count(',')), last, bool(tie))); at += last
    if ferm: ends.append(at)
  return out, at, ends, '3/4', F(1)
def voice(part):
  div, out, at, fermata, metre, first = 1, [], F(0), [], None, None
  for m in part.findall('measure'):
    begin, here = at, at
    for x in m:
      if x.tag == 'attributes':
        div = int(x.findtext('divisions') or div); t = x.find('time')
        if t is not None:
          new = f"{t.findtext('beats')}/{t.findtext('beat-type')}"
          if metre and new != metre: print('  metre changes to', new, 'at', float(at))
          metre = metre or new
        if x.find('transpose') is not None: raise SystemExit('transposed voice')
      elif x.tag in ('backup', 'forward'): raise SystemExit(x.tag)
      elif x.tag == 'note':
        if x.find('grace') is not None or x.find('chord') is not None or x.findtext('voice', '1') != '1': print('  skipped', [c.tag for c in x][:3], float(at)); continue
        d = F(int(x.findtext('duration')), div); p = x.find('pitch')
        name = 'r'
        if p is not None:
          a = int(p.findtext('alter') or 0); name = p.findtext('step') + ('#' * a if a > 0 else 'b' * -a) + p.findtext('octave')
        tie = any(t.get('type') == 'start' for t in x.findall('tie')); out.append((name, d, tie)); at += d
        if x.find('.//fermata') is not None and not tie: fermata.append(at)
    if first is None: first = at - begin
  return out, at, fermata, metre, first
def text(notes): 
  for n, d, _ in notes:
    if (d * 8).denominator != 1: raise SystemExit(f'length {d}')
  return ' '.join(f"{n}:{float(d):g}{'~' if t else ''}" for n, d, t in notes)
if __name__ == '__main__':
  src, out = sys.argv[1:3]
  if len(sys.argv) > 3:
    ly = open(sys.argv[3], encoding='utf8').read(); v = [lily(ly, n) for n in ('Soprane', 'Alto', 'Tenor', 'Basse')]; v = [(fix('269', n, x[0]), *x[1:]) for n, x in zip('SATB', v)]; ends = v[0][2]
    if len({x[1] for x in v}) != 1: raise SystemExit([float(x[1]) for x in v])
    json.dump({'id': 'aus-meines', 'title': 'Aus meines Herzens Grunde', 'by': 'traditional', 'bwv': '269', 'key': 'G major', 'metre': '3/4', 'up': 1.0, 'phrases': [float(b - a) for a, b in zip([F(0), *ends], ends)], **{n: text(x[0]) for n, x in zip('SATB', v)}, 'source': 'Mutopia Project, bwv_269.ly', 'licence': 'CC0 1.0'}, open(f'{out}/aus-meines.json', 'w'), ensure_ascii=False, indent=1)
  for bwv, (id, title, by, key, ends) in LIST.items():
    root = E.parse(f'{src}/BWV_{bwv}_FB.musicxml').getroot(); names = {p.get('id'): p.findtext('part-name') for p in root.find('part-list').findall('score-part')}
    sung = [p for p in root.findall('part') if names[p.get('id')] == 'Voice']
    print(bwv, title)
    if len(sung) != 4: print('  voices:', len(sung), list(names.values())); continue
    v = [voice(p) for p in sung]; v = [(fix(bwv, n, x[0]), *x[1:]) for n, x in zip('SATB', v)]; total = v[0][1]
    if len({x[1] for x in v}) != 1: print('  unequal', [float(x[1]) for x in v]); continue
    beats, unit = map(int, v[0][3].split('/')); bar = F(4 * beats, unit); up = v[0][4] if v[0][4] < bar else 0
    cuts = sorted({*(map(F, ends) if ends else v[0][2]), total}); 
    lead = v[0][0][0]
    phrases = [float(b - a) for a, b in zip([F(0), *cuts], cuts)]
    print('  ', v[0][3], 'up', float(up), 'phrases', phrases, 'last', [x[0][-1][0] for x in v], '' if not lead[0] == 'r' else 'STARTS WITH REST')
    json.dump({'id': id, 'title': title, 'by': by, 'bwv': bwv.replace('.0', '/').replace('.', '/'), 'key': key, 'metre': v[0][3], 'up': float(up), 'phrases': phrases, **{n: text(x[0]) for n, x in zip('SATB', v)},
      'source': f'BCFB v2.0, BWV_{bwv}_FB.musicxml', 'licence': 'CC BY 4.0'}, open(f'{out}/{id}.json', 'w'), ensure_ascii=False, indent=1)
  if FIXES: raise SystemExit(f'not used: {FIXES}')
