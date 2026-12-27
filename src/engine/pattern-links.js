// Changes of key beyond the plain common chord. Table name: "<new mode>:<degree of the old tonic in the new key>:<old mode>".
// All degrees are those of the NEW key, also in the first chord, which is the old tonic. Ids begin with the means (shared/modulations.js).
// Notation as in pattern-data.js; content and sources: SPEC-MODULATIONS.md.
const FIVE = ['1 1 1 1 4', '2 1 2 1 3'], FOUR = ['2 1 1 4', '1 1 1 3'], THREE = ['2 2 4', '2 1 3'], TWO = ['4 4', '3 3'], SUSPENDED = ['2 1 1 4', '3 2 1 3'];
const link = (id, events, [d, t], extra = {}) => ({ id, events, d, t, ...extra });
const TABLES = {
  // ---- to a close relative, old tonic diatonic in the new key
  'major:4:major': [ // I to V, IV to I
    link('prinner', '4(6* 1 4) 3(5* 1) 2(4* 7) 1(3* 1 5)', ['2 1 1 4', '3 2 1 3'], { fixed: true }),
    link('risingfour', '4(1* 4 6) #4(1* 2 6) 5(7* 2 5) 1(1* 3 5)', FOUR),
    link('tenorclausula', '4(1* 4 6) 2(1* 4 6) ~(7* 4) 1(1* 3 5)', SUSPENDED), link('bassclausula', '4(1* 4 6) 5(1* 2 5) ~(7* 2 5) 1(1* 3 5)', SUSPENDED),
    link('modal', '4(1* 4 6) b7(b7* 2 4) +1(1* 3 5)', THREE), link('eleventh', '4(1* 4 6) 5(1* 4 6) 1(1* 3 5)', THREE)],
  'major:5:major': [ // I to IV, V to I
    link('mutation', '5(5* 7 2) 4(6* 1 4) 5(5* 7 2) 1(5* 1 3)', FOUR), link('cantizans', '5(5* 7 2) 7(5* 2) 1(5* 1 3)', THREE),
    link('modal', '5(5* 7 2) b7(4* 2 b7) +1(5* 3 1)', THREE), link('eleventh', '5(5* 7 2) ~(6* 4 1) 1(5* 1 3)', THREE)],
  'major:6:minor': [ // vi to I, i to III
    link('cantizans', '6(1* 3 6) 7(2* 5) 1(3* 1 5)', THREE), link('tenorclausula', '6(1* 3 6) 2(1* 4 6) ~(7* 4) 1(1* 3 5)', SUSPENDED),
    link('bassclausula', '6(1* 3 6) 5(1* 2 5) ~(7* 2 5) 1(1* 3 5)', SUSPENDED), link('direct', '6(3* 6 1) 1(3* 1 5)', TWO),
    link('risingfour', '6(3* 6 1) #4(1* 2 6) 5(7* 2 5) 1(1* 3 5)', FOUR),
    link('modal', '6(3* 1 6) +b7(4* 2 b7) +1(5* 3 1)', THREE), link('planing', '6(3* 1 6) +b7(4* 2 b7) -6(3* 1 6) +b7(4* 2 b7) +1(5* 3 1)', FIVE), link('eleventh', '6(1* 3 6) 5(1* 4 6) 1(1* 3 5)', THREE)],
  'major:3:minor': [ // iii to I, i to VI
    link('fifths', '3(5* 7 3) +6(5* 1 3?) -2(4* 1 6?) +5(4* 7 2?) 1(3* 1 5)', FIVE), link('cantizans', '3(5* 7 3) 7(5* 2) 1(5* 1 3)', THREE),
    link('direct', '3(5* 7 3) 1(5* 1 3)', TWO), link('modal', '3(5* 7 3) b7(4* 2 b7) +1(5* 3 1)', THREE),
    link('planing', '3(7* 5 3) -2(6* 4 2) -1(5* 3 1)', THREE), link('eleventh', '3(5* 7 3) 5(4* 6 1) 1(3* 1 5)', THREE)],
  'major:2:minor': [ // ii to I, i to VII
    link('fonte', '2(4* 6 2) 7(4* 5 2) 1(3* 1 5)', THREE, { fixed: true }), link('fifths', '2(2* 4 6) 5(2* 4 7) +1(1* 3 5) +4(1* 3 6?) 5(7* 2 5) 1(1* 3 5)', ['1 1 1 1 4 4', '1 1 1 1 2 3']),
    link('cantizans', '2(2* 4 6) 7(2* 5) 1(3* 1 5)', THREE), link('modal', '2(4* 6 2) b7(4* 2 b7) +1(5* 3 1)', THREE),
    link('planing', '2(6* 4 2) +3(7* 5 3) -2(6* 4 2) -1(5* 3 1)', FOUR), link('eleventh', '2(2* 4 6) 5(1* 4 6) 1(1* 3 5)', THREE)],
  'minor:3:major': [ // I to vi, III to i
    link('fifths', '3(5* 7 3) +6(5* 1 3?) -2(4* 1 6?) +5(4* #7 2?) 1(3* 1 5)', FIVE), link('phrygianhalf', '3(3* 5 7) 6(4* 1) 5(5* #7 2) 1(5* 1 3)', FOUR),
    link('leadingseventh', '3(5* 7 3) -#7(6* 2 4) 1(5* 1 3)', THREE), link('direct', '3(5* 7 3) 1(5* 1 3)', TWO),
    link('neapolitan', '3(3* 5 7) 4(b2* 4 6) 5(1* 3 5) ~(#7* 2 5) 1(1* 3 5)', FIVE), link('modal', '3(5* 7 3) 7(4* 2 7) +1(5* 3 1)', THREE)],
  'minor:6:major': [ // I to iii, VI to i
    link('fifths', '6(1* 3 6) 2(1* 4 6?) +5(#7* 4 2?) 1(1* 3 5)', ['1 1 2 4', '1 1 1 3']), link('leadingseventh', '6(6* 1 3) 4(6* #7 2) 3(5* 1)', THREE),
    link('bassclausula', '6(1* 3 6) 5(1* 2 5) ~(#7* 2 5) 1(1* 3 5)', SUSPENDED), link('phrygianclausula', '6(1* 3 6) b2(7* 4) 1(1* 3 5)', THREE), link('direct', '6(3* 6 1) 1(3* 1 5)', TWO),
    link('aug6', '6(3* 1 6) ~(3* 1 #4) 5(3* 1 5) ~(2* #7 5) 1(1* 3 5)', FIVE), link('neapolitan', '6(1* 3 6) 4(b2* 4 6) 5(1* 3 5) ~(#7* 2 5) 1(1* 3 5)', FIVE),
    link('modal', '6(3* 1 6) +7(4* 2 7) +1(5* 3 1)', THREE)],
  'minor:7:major': [ // I to ii, V to vi, VII to i
    link('monte', '7(4* 2 7) #7(4* 2 5) 1(3* 1 5)', ['3 1 4', '2 1 3'], { fixed: true }), link('fifths', '7(2* 4 7) +3(2* 5 7?) -6(1* 5 3?) +2(1* 4 6?) -5(#7* 4 2?) 1(1* 3 5)', ['2 1 1 2 2 4', '1 1 1 2 1 3']),
    link('phrygianhalf', '7(4* 2 7) 6(4* 1) 5(5* #7 2) 1(5* 1 3)', FOUR), link('leadingseventh', '7(7* 2 4) #7(6* 2 4) 1(5* 1 3)', THREE), link('modal', '7(4* 2 7) +1(5* 3 1)', TWO)],
  'minor:4:minor': [ // i to v, iv to i
    link('risingfour', '4(1* 4 6) #4(1* 2 #6) 5(#7* 2 5) 1(1* 3 5)', FOUR), link('phrygianhalf', '4(4* 1 6) 6(4* 1) 5(5* #7 2) 1(5* 1 3)', FOUR), link('leadingseventh', '4(6* 1 4) -#7(6* 2 4) 1(5* 1 3)', THREE),
    link('tenorclausula', '4(1* 4 6) 2(1* 4 6) ~(#7* 4) 1(1* 3 5)', SUSPENDED), link('bassclausula', '4(1* 4 6) 5(1* 2 5) ~(#7* 2 5) 1(1* 3 5)', SUSPENDED),
    link('phrygianclausula', '4(1* 4 6) b2(7* 4) 1(1* 3 5)', THREE), link('neapolitan', '4(1* 4 6) ~(b2* 4 6) 5(1* 3 5) ~(#7* 2 5) 1(1* 3 5)', FIVE), link('modal', '4(1* 4 6) 7(7* 2 4) +1(1* 3 5)', THREE)],
  'minor:5:minor': [ // i to iv, v to i
    link('phrygianhalf', '5(5* 7 2) 6(4* 1) 5(5* #7 2) 1(5* 1 3)', FOUR),
    link('modal', '5(5* 7 2) 7(4* 2 7) +1(5* 3 1)', THREE)],
  // ---- the same tonic in the other mode
  'minor:1:major': [link('parallel', '1(5* 1 #3) 5(5* #7 2) 1(5* 1 3)', THREE)],
  'major:1:minor': [link('parallel', '1(5* 1 b3) 5(5* 7 2) 1(5* 1 3)', THREE)],
  // ---- up a step between two keys away from home: IV to V, VI to VII
  'major:b7:major': [link('monte', 'b7(4* 2 b7) 7(4* 2 5) 1(3* 1 5)', ['3 1 4', '2 1 3'], { fixed: true }), // also I to II
    link('planing', 'b7(4* 2 b7) -b6(b3* 1 b6) +b7(4* 2 b7) +1(5* 3 1)', FOUR), link('wholetone', 'b7(4* 2 b7) 5(b3* 7 5) 1(3* 1 5)', THREE), link('eleventh', 'b7(4* 2 b7) 5(4* 6 1) 1(3* 1 5)', THREE)],
  'major:2:major': [link('planing', '2(6* #4 2) +3(7* #5 3) -2(6* #4 2) -1(5* 3 1)', FOUR), link('wholetone', '2(2* #4 6) 5(b3* 7 5) 1(3* 1 5)', THREE), link('eleventh', '2(2* #4 6) 5(1* 4 6) 1(1* 3 5)', THREE)], // I to flat VII
  // ---- a major third apart
  'major:3:major': [ // I to flat VI, III to I
    link('mediant', '3(3* #5 7) 1(3* 1 5)', TWO), link('mixture', '3(#5* 3 7) ~(5* 3 7) 4(4* 6 1) 5(4* 7 2) 1(3* 1 5)', FIVE), link('augmented', '3(7* 3 #5) ~(1* 3 #5) 1(1* 3 5)', THREE),
    link('planing', '3(7* #5 3) -2(6* #4 2) -1(5* 3 1)', THREE), link('wholetone', '3(3* #5 7) 5(b3* 7 5) 1(3* 1 5)', THREE), link('eleventh', '3(3* #5 7) 5(4* 6 1) 1(3* 1 5)', THREE)],
  'major:b6:major': [ // I to III, flat VI to I
    link('mediant', 'b6(1* b3 b6) 1(1* 3 5)', TWO), link('aug6', 'b6(b3* 1 b6) ~(b3* 1 #4) 5(3* 1 5) ~(2* 7 5) 1(1* 3 5)', FIVE), link('mixture', 'b6(1* b3 b6) 4(1* 4 b6) 5(7* 2 5) 1(1* 3 5)', FOUR),
    link('augmented', 'b6(b3* 1 b6) ~(3* 1 b6) 1(3* 1 5)', THREE), link('planing', 'b6(b3* 1 b6) +b7(4* 2 b7) +1(5* 3 1)', THREE), link('wholetone', 'b6(b3* 1 b6) 5(b3* 7 5) 1(3* 1 5)', THREE), link('eleventh', 'b6(1* b3 b6) 5(1* 4 6) 1(1* 3 5)', THREE)],
  // ---- a minor third apart
  'major:6:major': [ // I to flat III, VI to I
    link('mediant', '6(3* 6 #1) 1(3* 1 5)', TWO), link('dim7', '6(3* #1 6) 7(4* 2 b6) 1(3* 1 5)', THREE, { fixed: true }), link('mixture', '6(#1* 3 6) ~(1* 3 6) 2(1* 4 6) 5(7* 4 2) 1(1* 3 5)', FIVE),
    link('planing', '6(3* #1 6) +b7(4* 2 b7) +1(5* 3 1)', THREE), link('eleventh', '6(3* #1 6) 5(4* 6 1) 1(3* 1 5)', THREE)],
  'major:b3:major': [ // I to VI, flat III to I
    link('mediant', 'b3(5* b7 b3) 1(5* 1 3)', TWO), link('dim7', 'b3(5* b7 b3) -7(4* 2 b6) 1(3* 1 5)', THREE, { fixed: true }), link('mixture', 'b3(5* b7 b3) 4(4* 1 b6) 5(4* 7 2) 1(3* 1 5)', FOUR),
    link('planing', 'b3(b7* 5 b3) -b2(b6* 4 b2) -1(5* 3 1)', THREE), link('eleventh', 'b3(5* b7 b3) 5(4* 6 1) 1(3* 1 5)', THREE)],
  'minor:#6:minor': [link('dim7', '#6(#3* 1 #6) #7(4* 2 6) 1(3* 1 5)', THREE, { fixed: true })], // i to iii
  'minor:3:minor': [link('dim7', '3(b5* 7 3) -#7(4* 2 6) 1(3* 1 5)', THREE, { fixed: true })], // iii to i
  // ---- a semitone and a tritone apart
  'major:7:major': [link('aug6', '7(#2* 7 #4) -5(2* 7 4) 1(1* 3 5)', THREE), link('planing', '7(#4* #2 7) +1(5* 3 1)', TWO)], // I to flat II
  'major:7:minor': [link('aug6', '7(2* 7 #4) -5(2* 7 4) 1(1* 3 5)', THREE)], // i to flat II
  'major:b2:major': [link('neapolitan', 'b2(b2* 4 b6) 5(1* 3 5) ~(7* 2 5) 1(1* 3 5)', FOUR), link('planing', 'b2(b6* 4 b2) -1(5* 3 1)', TWO)],
  'minor:b2:major': [link('neapolitan', 'b2(b2* 4 6) 5(1* 3 5) ~(#7* 2 5) 1(1* 3 5)', FOUR)],
  'major:b5:major': [link('wholetone', 'b5(b2* b7 b5) 5(b3* 7 5) 1(3* 1 5)', THREE)], // I to sharp IV
  'major:#4:major': [link('wholetone', '#4(#4* #6 #1) 5(b3* 7 5) 1(3* 1 5)', THREE)],
};
export const LINKS = Object.fromEntries(Object.entries(TABLES).map(([table, list]) => {
  const mode = table.split(':')[0];
  return [table, list.map(({ events, ...v }) => ({ ...v, major: mode === 'major' ? events : null, minor: mode === 'minor' ? events : null }))];
}));
