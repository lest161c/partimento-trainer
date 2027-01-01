// Closes by manner, as data: rhythm and contour of the melody around a cadence, and what the left hand does after the arrival. Types abstracted from the
// literature, none is a passage of a piece; what was read and counted, and what is our own decision: docs/FIGURATION-SOURCES.md, "Closes".
//
// Melody: `degree/length` in quarters, degrees of the scale of the close; 5, = an octave lower, 1' = higher, #4 = chromatic, r = rest, * = the time that is left.
// `n-1` = a step below the next main note after the close, `n+2` = two steps above. `|` parts the last chords before the arrival; their lengths are the lengths
// that these chords get where the harmony may be moved.
// before: [weight, place of the arrival in the bar, text, when?]   after: [weight, text, when?]   bass: [text] in steps above the root of the last chord; `n` = the next bass note.
// when: rich = for a phrase that returns with ornaments; major, minor; slow, quick = by tempo.
const line = (w, late, text, when = '') => ({ w, late, text, when }), tail = (w, text, when = '') => ({ w, text, when });

// ---------------------------------------------------------------- romantic
const nocturne = {
  c: {
    full: [ // a run falls over a long dominant; the tonic comes in the middle of the bar, or on the first beat after a dotted step
      line(5, 3, '3/1.5 | 7,/.5 5/.75 4/.25 3/.25 2/.25 4/.25 2/.25 1/.25 7,/.25'), line(4, 3, '3/1 5/.5 | 5/.5 6/.5 4/.5 3/.25 2/.25 1/.25 7,/.25 2/.5'),
      line(4, 0, '3/1 5/.5 | 2/2.5 1/.5'), line(3, 0, '5/1 3/.5 | 5/1.5 4/.5 2/.5 7,/.5'), line(3, 3, '3/1 1/.5 | 2/1 5/.5 4/.75 3/.25 2/.5'), line(2, 0, '1/1 3/.5 | 4/2 3/.25 2/.25 1/.25 2/.25'),
      line(5, 3, '3/1 5/.5 | 2/.5 5/.5 #4/.25 4/.25 3/.25 b3/.25 2/.25 1/.25 7,/.25 2/.25', 'rich major'), line(5, 3, '3/1 5/.5 | 7,/.5 5/.5 6/.125 5/.125 4/.125 3/.125 2/.125 1/.125 7,/.125 1/.125 2/.5 4/.25 2/.25', 'rich'),
      line(5, 3, '3/1 5/.5 | 5/.75 6/.25 5/.25 #4/.25 5/.25 4/.25 3/.25 2/.25 1/.25 7,/.25', 'rich'), line(5, 3, "3/1.5 | 5/.5 7/.5 6/.25 #5/.25 6/.25 4/.25 2/.25 1/.25 7,/.25 2/.25", 'rich major'), line(5, 0, '3/1 5/.5 | 5/.5 6/.25 5/.25 4/.25 3/.25 4/.5 2/.5 7,/.25 2/.25', 'rich'),
      line(4, 0, '5/1 3/.5 | 2/.5 5/.5 4/.5 6/.125 5/.125 4/.125 3/.125 2/.125 1/.125 7,/.125 1/.125 2/.5', 'rich')],
    half: [line(3, 0, '6/1 4/.5'), line(2, 0, '1/1 3/.25 2/.25'), line(1, 0, '4/1 2/.5')],
    after: [tail(4, '1/1.5 r/* n-1/.5'), tail(3, '1/1 r/* n-2/.5 n-1/.5'), tail(2, '2/.5 1/1.5 r/* n+1/.5'), tail(2, '1/1.5 r/* 1/.5 n-1/.5'), tail(1, '3/1.5 r/* n+1/.5'), tail(3, '1/2.5 r/* 5,/.5 1/.5 5/.5'), tail(3, '1/3 r/* n-1/.5'), tail(2, '1/4.5 r/* n-1/.5')],
    stay: [tail(3, '1/1 7,/1 r/* n-1/.5'), tail(3, '5/2 r/* n+1/.5'), tail(2, '3/1 2/1.5 r/* n-1/.5')],
    last: [tail(3, '1/*'), tail(3, '2/1 1/*'), tail(3, '1/1.5 5/1 3/.5 1/*'), tail(3, "1/.5 3/.5 5/.5 1'/*"), tail(2, '4/1 3/.5 1/*'), tail(2, '2/1.5 1/*')],
  },
  4: {
    full: [
      line(4, 0, '3/1 | 2/2.5 1/.5'), line(4, 2, '3/1 5/1 | 2/.5 5/.5 4/.25 3/.25 2/.25 7,/.25'), line(3, 0, '5/2 | 5/.75 4/.25 2/1'), line(3, 0, '3/1 | 4/1.5 3/.5 2/.5 7,/.5'), line(2, 2, '3/2 | 2/1.75 1/.25'),
      line(4, 2, '3/1 | 7,/.5 5/.5 6/.125 5/.125 4/.125 3/.125 2/.125 1/.125 7,/.125 2/.125', 'rich'), line(3, 0, '3/1 | 2/.5 5/.5 #4/.25 4/.25 3/.25 b3/.25 2/.25 1/.25 7,/.25 2/.25', 'rich major')],
    half: [line(3, 0, '6/1.5 5/.5'), line(2, 0, '4/1 6/.5 4/.5'), line(1, 0, '1/.5 2/.5')],
    after: [tail(4, '1/1 r/* n-1/.5'), tail(3, '1/1.5 r/* n-2/.5 n-1/.5'), tail(2, '2/.5 1/1 r/* n+1/.5')],
    stay: [tail(3, '1/1 7,/1 r/* n-1/.5'), tail(3, '5/2 r/* n+1/.5'), tail(2, '3/1 2/1 r/* n-1/.5')],
    last: [tail(3, '1/*'), tail(3, '2/1 1/*'), tail(3, '1/1 5/.5 3/.5 1/*'), tail(2, '4/1 3/1 1/*')],
  },
};
nocturne[3] = {
  full: [line(3, 0, '3/1 | 2/1.5 1/.5'), line(3, 0, '5/1 | 5/.5 4/.5 2/.5 7,/.5'), line(3, 0, '3/.5 5/.5 | 4/.75 3/.25 2/1'), line(3, 0, '3/1 | 2/.5 5/.5 4/.25 3/.25 2/.25 7,/.25', 'rich')],
  half: nocturne[4].half, after: [tail(3, '1/1 r/* n-1/.5'), tail(2, '2/.5 1/1 r/* n-1/.5')], stay: [tail(2, '1/1 7,/1 r/* n-1/.5'), tail(2, '5/1.5 r/* n+1/.5')], last: [tail(2, '1/*'), tail(3, '2/1 1/*'), tail(2, '1/1 3/1 1/*')],
};
const song = { // broad six-four and dominant, the third kept over the dominant, sighs into the tonic; the accompaniment closes the phrase
  4: {
    full: [line(6, 0, '6/.5 | 3/.5 | 2/1 4/.5 2/.5'), line(6, 0, '4/.5 | 5/.5 | 5,/1 4/.5 2/.5'), line(6, 0, '6/.5 | 5/.5 | 5/1 4/.5 2/.5'), line(6, 0, '1/.5 | 3/.5 | 2/1.5 1/.5'), line(5, 0, '4/.5 | 3/.5 | 3/1.5 2/.5'), line(5, 2, '3/2 | 2/1.5 1/.5'), line(5, 2, '5/1 3/1 | 2/1 4/.5 2/.5'), line(4, 2, '5/1.5 3/.5 | 5,/1 3/.5 2/.5'), line(4, 2, '1/1 3/1 | 5/1 2/1'), line(4, 2, '3/1 5/1 | 4/1.5 2/.5'), line(2, 0, '3/2 | 2/1.5 1/.5'), line(4, 0, '3/1 | 2/.5 5/1 4/.5 2/1'), line(3, 0, '1/1 3/1 | 3/1.5 2/.5'), line(2, 0, '5/1 | 4/1.5 3/.5 2/.5 1/.5'), line(3, 2, '3/1 | 2/1 4/.5 2/.5'), line(4, 0, '5/1.5 3/.5 | 5,/1 3/1'), line(3, 0, '3/1 | 5/2 2/1'), line(3, 0, '3/1 1/1 | 5,/.5 4/.5 3/.5 2/.5'),
      line(4, 0, '3/1 | 2/.5 5/.5 4/.5 3/.5 2/.5 1/.5', 'rich')],
    half: [line(3, 0, '6/1.5 5/.5'), line(3, 0, '4/1 6/1'), line(2, 0, '6/1 4/.5 2/.5'), line(1, 0, '1/.5 2/.5')],
    after: [tail(4, '1/1 r/* n-1/.5'), tail(4, '2/1 1/1 r/* n-1/.5'), tail(3, '1/1.5 r/* n-2/.5 n-1/.5'), tail(2, '1/1.5 n-1/.5'), tail(1, '3/1 1/1 r/* n+1/.5')],
    stay: [tail(4, '1/1 7,/1.5 r/* n-1/.5'), tail(3, '5/3 r/* n+1/.5'), tail(2, '3/1 2/2 r/* n+1/.5'), tail(2, '6/.5 5/2 r/* n-1/.5')],
    last: [tail(3, '2/1 1/*'), tail(3, '1/*'), tail(3, '1/1 3/1 1/*'), tail(2, '4/1 3/1 1/*'), tail(2, '2/1.5 1/*')], fresh: true,
  },
  3: {
    full: [line(3, 0, '3/2 | 2/.75 1/.25'), line(3, 0, '3/1 | 4/1 2/1'), line(3, 0, '5/1 | 5/.5 4/.5 3/.5 2/.5'), line(2, 0, '5/1.5 3/.5 | 2/1')],
    half: [line(2, 0, '6/.75 5/.25'), line(2, 0, '6/.5 4/.5'), line(2, 0, '6/1.5 5/.5')], after: [tail(3, '1/1 r/* n-1/.5'), tail(3, '2/1 1/1 r/* n-1/.5'), tail(2, '1/1.5 r/* n-2/.5 n-1/.5')],
    stay: [tail(3, '1/1 7,/1.5 r/* n-1/.5'), tail(2, '5/2 r/* n+1/.5')], last: [tail(3, '2/1 1/*'), tail(2, '1/*'), tail(2, '1/1 3/1 1/*')],
  },
  c: nocturne.c,
};
const waltz = { // running eighths with leaps over a whole bar of dominant, one short note on the first beat, then room for the upbeat
  3: {
    full: [line(5, 0, '6/.5 4/.5 | 3/1 2/1'), line(2, 0, '6/.5 4/.5 | 2/1'), line(5, 0, '1/.5 3/.5 | 4/.5 6/.5 | 5/.5 2/.5'), line(5, 0, '3/.5 5/.5 | 4/1 | 2/.5 7,/.5'), line(5, 0, '5/.5 #4/.5 | 6/.5 4/.5 | 2/1'), line(5, 0, "1'/.5 5/.5 | 6/.5 4/.5 | 5/.5 2/.5"), line(5, 0, '3/.5 1/.5 | 6,/.5 1/.5 | 7,/.5 2/.5'), line(2, 0, '5/.5 3/.5 | 6/1 | 5/1'), line(4, 0, '5/.5 3/.5 | 4/1 | 2/1'), line(4, 0, '3/1 | 4/.5 6/.5 | 5/.25 4/.25 2/.5'), line(4, 0, '4/.5 6/.5 | 5/.5 2/.5'), line(2, 0, '6/1 | 5/.5 2/.5'), line(1, 0, '4/1 | 2/.5 5/.5'), line(4, 0, '1/.5 6,/.5 | 7,/.5 2/.5'), line(4, 0, '4/.5 5/.5 | 7,/.5 2/.5'), line(5, 0, '4/1 | 2/.5 5/.5 4/.5 2/.5'), line(5, 0, '6/1 | 5/.5 4/.5 3/.5 2/.5'), line(5, 0, '4/.5 6/.5 | 5/1.5 2/.5'), line(5, 0, '2/.5 4/.5 | 7,/.5 2/.5 4/.5 2/.5'), line(4, 0, '6/.5 4/.5 | 5/.5 #4/.5 5/.5 2/.5'), line(5, 0, '3/1 | 7,/.5 2/.5 5/.5 4/.5 2/.5 7,/.5'), line(4, 0, '5/1 3/1 | 6/.5 5/.5 4/.5 2/.5 3/.5 2/.5'), line(4, 0, '5/2 | 5,/.5 4/.5 3/.5 2/.5'), line(3, 0, '3/1 | 4/.5 3/.5 #4/.5 5/.5 2/1'), line(4, 0, '3/1 | 5/2 2/1'),
      line(1, 0, '1/.5 3/.5 5/.5 3/.5 | 2/1'), line(1, 0, '3/1 | 3/2 2/1'), line(4, 0, '3/1 | 5/.5 6/.5 #4/.5 5/.5 4/.5 2/.5', 'rich')],
    half: [line(6, 0, '6/2 4/1'), line(6, 0, '4/.5 6/.5 5/.5 4/.5 3/.5 4/.5'), line(6, 0, "6/1 1'/1 6/1"), line(5, 0, "4/.5 6/.5 1'/.5 6/.5 5/.5 6/.5"), line(4, 0, "1'/1.5 7/.5 6/1"), line(4, 0, '1/1 4/1 6/1'), line(2, 0, "6/.5 1'/.5"), line(5, 0, '4/1 6/1 4/1'), line(5, 0, '6/.5 #5/.5 6/.5 5/.5 4/.5 6/.5', 'major'), line(4, 0, '6/1.5 5/.5 4/1'), line(3, 0, '6/.5 4/.5'), line(2, 0, '6/.5 #5/.5 6/.5 4/.5', 'major'), line(1, 0, '1/.5 2/.5'), line(1, 0, '4/.5 5/.5'), line(1, 0, '1/.5 6,/.5'), line(1, 0, '6/1'), line(1, 0, '4/1'), line(1, 0, '1/1')],
    after: [tail(4, '1/1 r/1 n-1/*'), tail(4, '1/1 r/1 n+1/*'), tail(3, '1/1 r/1 5/*'), tail(2, '1/2 n-2/.5 n-1/.5'), tail(1, '1/1 r/*')],
    stay: [tail(4, '5/1 r/1 n+1/*'), tail(3, '1/1 7,/1 r/*'), tail(3, '6/.5 5/1.5 r/*'), tail(2, '3/1 2/1 r/*')],
    last: [tail(3, "1/1 5/1 1'/*"), tail(3, '1/1 r/*'), tail(2, '1/1 3/1 1/*')], hand: 'gap', fresh: true,
  },
};
const mazurka = { // the dotted beat, stress and in a third of the closes the arrival itself on the second beat
  3: {
    full: [line(12, 1, '3/.75 4/.25 5/1 3/1 | 2/1'), line(12, 1, '6/.75 4/.25 | 5/.75 2/.25'), line(10, 1, '1/.75 2/.25 3/1 | 4/.75 2/.25'), line(6, 0, '6/.75 4/.25 | 2/.75 5/.25'), line(6, 0, '3/.75 1/.25 | 4/.75 2/.25'), line(5, 0, '4/.75 6/.25 | 5/.75 2/.25'), line(12, 1, '5/.75 4/.25 3/1 1/1 | 4/.75 2/.25'), line(12, 1, '6/.75 5/.25 4/1 6/1 | 5/.75 2/.25'), line(12, 1, '4/.75 3/.25 4/1 6/1 | 2/1'), line(12, 1, '4/1 | 5/.75 4/.25'), line(12, 1, '6/1 4/1 | 2/.75 5/.25'),
      line(2, 0, '3/.75 4/.25 3/1 | 2/1'), line(5, 0, '5/1 | 5/.75 4/.25 2/1 3/1'), line(1, 0, '3/1 | 5/.5 4/.5 3/.5 5,/.5 4/.5 2/.5'), line(2, 0, '1/.5 3/.5 5/1 | 4/.75 2/.25'), line(3, 0, '3/.75 4/.25 | 5/2 2/1'), line(4, 0, '3/.5 1/.5 | 4/.75 3/.25 2/1 5,/1'), line(3, 0, '3/1 | 5/.75 6/.25 4/.5 #4/.5 5/.5 2/.5', 'rich')],
    half: [line(3, 0, '6/.75 4/.25'), line(3, 0, "6/.75 1'/.25"), line(2, 0, '6/.75 5/.25'), line(2, 0, '4/.75 6/.25'), line(2, 0, '4/.5 6/.5'), line(2, 0, '1/.75 2/.25'), line(2, 0, '6/.75 5/.25 4/1')],
    after: [tail(4, '1/2 n-1/*'), tail(4, '1/1 r/1 n-1/*'), tail(3, '1/*'), tail(3, '1/1 5/.75 n-1/*'), tail(2, '1/.75 3/.25 5/1 r/*'), tail(1, '2/1 1/2'), tail(1, '2/1 1/1 n-1/*'), tail(1, '3/.5 2/.5 1/*'), tail(1, '2/.5 7,/.5 1/1 r/*')],
    stay: [tail(4, '1/1 7,/*'), tail(3, '6/.5 5/.5 5/*'), tail(3, '3/1 2/1 r/*'), tail(1, '5/1 7,/*')],
    last: [tail(4, '1/*'), tail(3, '1/.75 3/.25 1/*'), tail(2, '1/.75 5,/.25 1/*'), tail(2, '2/1 1/*'), tail(1, '3/.5 2/.5 1/*')], hand: 'gap', fresh: true,
  },
};

// ---------------------------------------------------------------- baroque
const FOOT = { 3: ["1/.5 3/.25 5/.25 1'/*", '1/1 5,/1 1,/1', "1/1 1'/1 1/1", '1/1 5/1 1/1', '1/2 1,/1'], 4: ["1/.25 1'/.25 5/.25 3/.25 1/*", "1/.5 3/.25 5/.25 1'/*", "1/1 1'/.5 5/.5 3/.5 5/.5 1/1", '1/2 1,/*'], c: ["1/.5 3/.5 5/.5 1'/*", "1/1.5 5/1 3/.5 1/*", '1/1 5,/.5 1,/*'] };
const RUN = { 3: ["1/.5 3/.5 5/.5 3/.5 1/1", '1/1 3/.5 1/.5 n+1/*', '1/1 n+4/.5 n+3/.5 n+2/.5 n+1/.5', '1/1 n-4/.5 n-3/.5 n-2/.5 n-1/.5', "1/1 1'/1 n+1/*", '1/2 n+1/*', '1/2 n-1/*'], 4: ['1/2 n+4/.5 n+3/.5 n+2/.5 n+1/.5', '1/2 n-4/.5 n-3/.5 n-2/.5 n-1/.5', "1/1 1'/1 1/1 n+1/*", '1/3 n+1/*', '1/3 n-1/*'], c: ['1/3 n+3/1 n+2/.5 n+1/1 n+1/.5', "1/1.5 1'/1.5 1/1.5 n+1/*", '1/1 n-1/*', '1/1 n+1/*'] };
const suite = { // three-two-one with the tonic heard before the beat; the bass walks on through the last bar
  3: {
    full: [ // hemiola: three times two beats; a long chord before a short six-four and dominant; two beats of dominant
      line(7, 0, '4/1 6/1 | 5/1 3/1 | 2/1.5 1/.5', 'slow'), line(5, 0, '1/1 6/1 | 5/1 3/1 | 2/2', 'slow'), line(8, 0, '6/.5 | 2/1.5 1/.5', 'slow'), line(8, 0, '4/.5 | 7,/1.5 1/.5', 'slow'), line(5, 0, '4/.5 | 2/2', 'slow'), line(7, 0, '6/1 4/1 | 3/.5 | 2/.5', 'slow'), line(6, 0, '4/1 6/1 | 3/.5 | 2/.25 1/.25', 'slow'), line(6, 0, '4/.75 3/.25 4/.5 6/.5 | 2/1', 'slow'), line(6, 0, '6/.5 4/.5 | 2/1.5 1/.5', 'slow'), line(5, 0, '4/1 | 2/1 7,/1', 'slow'),
      line(6, 0, '4/.5 | 2/1 7,/1', 'quick'), line(6, 0, '6/.5 | 2/1.5 1/.5', 'quick'), line(6, 0, '6/.5 | 5/.5 4/.5 3/.5 2/.5', 'quick'), line(5, 0, '4/.5 | 2/2', 'quick'), line(5, 0, '4/.5 | 7,/.5 2/.5 4/.5 2/.5', 'quick'), line(7, 0, '5/1 3/1 | 4/1 6/1 | 2/1 7,/1', 'quick'), line(6, 0, '3/1 1/1 | 4/1 6/1 | 2/1.5 1/.5', 'quick'), line(6, 0, '6/1 4/1 | 2/1', 'quick'), line(6, 0, '4/.5 3/.5 4/.5 6/.5 | 2/.5 1/.5', 'quick'), line(6, 0, '6/.5 4/.5 | 2/1 7,/1', 'quick'), line(6, 0, '6/1 4/1 | 3/.5 | 2/.5', 'quick'),
      line(5, 0, '4/.5 3/.5 | 2/.5 1/.5', 'slow'), line(4, 0, '3/.75 1/.25 | 2/.75 1/.25', 'slow'), line(3, 0, '3/.25 4/.25 5/.25 3/.25 | 2/.75 1/.25', 'slow'), line(4, 0, '3/.5 5/.25 3/.25 | 2/1', 'slow'), line(5, 0, '3/.75 1/.25 | 2/.5 7,/.5', 'slow'), line(4, 0, '4/.5 3/.5 | 2/1', 'slow'), line(3, 0, '4/.5 3/.5 | 2/2', 'slow'), line(1, 0, '1/1 | 7,/.75 1/.25', 'slow'), line(2, 0, '1/1 | 7,/1', 'slow'), line(5, 0, '6/.5 | 3/.5 | 2/1.5 1/.5', 'slow'), line(5, 0, '1/1 | 7,/1.5 1/.5', 'slow'), line(5, 0, '3/1.5 1/.5 | 7,/1', 'slow'), line(5, 0, '1/2 | 7,/1', 'slow'), line(4, 0, '1/.75 2/.25 | 7,/1', 'slow'), line(4, 0, '3/1 | 2/2', 'slow'), line(4, 0, '3/1 | 2/1.5 1/.5', 'slow'), line(4, 0, '3/.5 4/.5 | 5/.25 4/.25 3/.25 2/.25 2/.75 1/.25', 'slow'), line(3, 0, '5/.5 3/.5 | 2/1 3/.5 7,/.5', 'slow'), line(3, 0, '3/.5 4/.5 5/.5 3/.5 | 2/.75 1/.25', 'slow'), line(3, 0, '3/1.5 1/.5 | 2/.5 1/.5', 'slow'),
      line(4, 0, '4/.5 3/.5 | 2/.5 1/.5', 'quick'), line(4, 0, '4/.5 3/.5 | 2/1', 'quick'), line(4, 0, '3/.5 1/.5 | 7,/1', 'quick'), line(4, 0, '2/.5 1/.5 | 7,/1', 'quick'), line(4, 0, '1/.5 3/.5 | 2/.5 7,/.5', 'quick'), line(3, 0, '6/.5 4/.5 | 2/.5 7,/.5', 'quick'), line(3, 0, '2/.5 1/.5 | 7,/.5 1/.5', 'quick'), line(3, 0, '3/1 | 4/.5 2/.5 | 7,/.5 1/.5', 'quick'), line(3, 0, '1/.5 6,/.5 | 2/.5 1/.5', 'quick'), line(3, 0, '6/.5 4/.5 | 2/.5 1/.5', 'quick'), line(3, 0, '1/1.5 3/.5 | 2/.5 1/.5', 'quick'), line(4, 0, '3/.5 1/.5 | 2/.5 3/.5', 'quick'), line(4, 0, '3/1 | 2/1.5 1/.5', 'quick')],
    half: [line(3, 0, '6/.5 4/.5'), line(3, 0, '3/.5 1/.5'), line(3, 0, '1/.75 2/.25', 'slow'), line(2, 0, '1/.5 2/.5'), line(1, 0, '4/.5 3/.25 2/.25', 'slow')],
    after: [tail(4, '1/*'), tail(3, '4/.5 3/.5 1/*', 'slow'), tail(3, '7,/1 1/*', 'slow'), tail(2, '1/.5 5,/.5 3/.5 1/*', 'slow'), tail(3, '2/1 1/*', 'slow'), tail(2, '1/2 n-1/*', 'quick')],
    stay: [tail(3, '7,/*'), tail(4, '1/1 7,/*', 'slow'), tail(3, '3/1 2/*', 'slow'), tail(2, '2/*'), tail(2, '5/1.5 r/*', 'quick'), tail(3, '1/1 7,/*', 'quick')],
    last: [tail(4, '1/*'), tail(3, '4/.5 3/.5 1/*', 'slow'), tail(3, '7,/1 1/*', 'slow'), tail(2, '1/.5 5,/.5 3/.5 1/*', 'slow'), tail(3, '2/1 1/*', 'slow')], foot: FOOT[3], run: RUN[3],
  },
  4: {
    full: [line(7, 0, '6/.5 | 2/1.5 1/.5'), line(7, 0, '4/.5 | 7,/1.5 1/.5'), line(6, 0, '3/.5 | 2/1 1/.5'), line(7, 0, '4/.5 6/.5 4/.5 2/.5 | 3/.5 | 2/.5'), line(7, 0, '6/1 4/1 | 3/.5 | 2/.25 1/.25'), line(6, 0, '4/1 6/.5 4/.5 | 2/.5 1/.5'), line(6, 0, '1/.5 3/.5 | 2/1.5 1/.5'), line(5, 0, '1/1 | 7,/2'), line(6, 0, '6/.5 4/.5 | 2/1 7,/1'), line(6, 2, '6/1 4/.5 6/.5 | 3/.5 | 2/.5'),
      line(2, 0, '1/1 | 7,/.75 1/.25'), line(5, 0, '1/.75 2/.25 | 7,/1'), line(4, 2, '1/.25 7,/.25 1/.25 2/.25 | 7,/1'), line(4, 2, '1/1 | 7,/.5 2/.5'), line(4, 2, '3/.25 1/.25 2/.25 3/.25 | 2/.25 4/.25 2/.25 7,/.25'), line(4, 2, '1/.5 3/.5 | 2/.5 7,/.5'), line(4, 0, '5/.25 4/.25 3/.25 4/.25 | 2/1'), line(4, 0, '3/.25 2/.25 1/.25 3/.25 | 2/1'), line(4, 0, '6/.5 4/.5 | 2/.5 7,/.5'), line(3, 0, '3/.25 2/.25 1/.25 3/.25 | 2/.75 1/.25'), line(3, 2, '3/.25 1/.25 5/.25 3/.25 | 2/.75 1/.25'), line(3, 2, '1/.75 3/.25 | 2/.75 1/.25'), line(3, 0, '5/.25 3/.25 1/.25 3/.25 | 2/.5 7,/.25 1/.25'), line(3, 2, '1/1 | 7,/.25 2/.25 4/.25 2/.25 7,/.75 1/.25'), line(3, 0, '3/.5 1/.5 | 2/.5 1/.5'), line(3, 0, '1/.5 3/.5 | 2/.5 7,/.5'), line(3, 0, '3/.25 4/.25 5/.25 3/.25 | 2/.25 4/.25 3/.25 1/.25 2/.75 1/.25')],
    half: [line(3, 0, '1/.25 6,/.25 1/.25 2/.25'), line(3, 0, '6/.25 5/.25 4/.25 6/.25'), line(2, 0, '4/.5 6/.25 4/.25'), line(2, 0, '1/1 3/.5 1/.5'), line(2, 0, '6/1 4/.5 6/.5'), line(2, 0, '1/.75 2/.25')],
    after: [tail(4, '1/*'), tail(3, "1/1 5,/.25 1/.25 3/.25 5/.25 1/*"), tail(2, '1/1 3/.25 2/.25 1/.25 2/.25 1/*'), tail(1, '1/2 r/*')],
    stay: [tail(3, '7,/*'), tail(3, '1/.75 7,/.25 7,/*'), tail(3, '2/.25 4/.25 3/.25 2/.25 7,/*'), tail(2, '5/2 2/.5 5/.5 7,/*'), tail(2, '2/2 r/*')],
    last: [tail(3, '1/*'), tail(4, '1/1 5,/.25 1/.25 3/.25 5/.25 1/*'), tail(3, '1/.25 7,/.25 1/.25 3/.25 1/*')], foot: FOOT[4], run: RUN[4],
  },
  c: {
    full: [line(4, 0, '3/.5 1/.5 3/.5 | 2/1.5'), line(4, 0, '5/.5 3/.5 1/.5 | 7,/.5 2/.5 7,/.5'), line(4, 3, '6/.5 5/.5 4/.5 | 2/.5 3/.5 7,/.5'), line(2, 0, '3/.5 1/.5 3/.5 | 2/1 1/.5'), line(2, 3, '3/.5 5/.5 3/.5 | 2/1 1/.5'), line(3, 0, '1/1 2/.5 | 7,/1 1/.5'), line(3, 0, '5/1 1/.5 | 4/.5 3/.5 2/.5')],
    half: [line(3, 0, '6/.5 4/.5 6/.5'), line(3, 0, '1/.5 3/.5 1/.5'), line(2, 0, '4/1 2/.5')], after: [tail(4, '1/*'), tail(3, '1/1 5,/.5 3/.5 1/.5 5,/.5 1/*')],
    stay: [tail(3, '7,/*'), tail(3, '5/1 2/.5 7,/*'), tail(2, '2/1 5/.5 2/*')], last: [tail(3, '1/*'), tail(4, '1/.5 5,/.5 3/.5 1/*')], foot: FOOT.c, run: RUN.c,
  },
};
const italian = { // the prepared fourth, long, over the dominant; its third late, with the tonic touched before the beat; dotted in the siciliana
  4: {
    full: [line(5, 0, '1/2 | 7,/2'), line(6, 0, '1/2 | 7,/1'), line(6, 2, '1/1 | 7,/1'), line(6, 2, '3/.5 1/.5 | 7,/1'), line(4, 2, '3/.75 4/.25 | 2/1'), line(3, 2, '3/.5 1/.5 | 7,/.5 2/.5'), line(4, 0, '3/.75 4/.25 3/.25 2/.25 1/.25 3/.25 | 2/1'), line(1, 0, '1/2 | 7,/.75 1/.25'), line(3, 0, '3/1 | 2/2')],
    half: [line(3, 0, '1/1.5 6,/.5'), line(3, 0, '6/.75 4/.25'), line(2, 0, '6/1.5 4/.5')], after: [tail(4, '1/*'), tail(2, '1/1 r/*'), tail(2, '2/1 1/*')], stay: [tail(3, '7,/*'), tail(4, '1/2 7,/*'), tail(2, '2/*')], last: [tail(4, '1/*'), tail(2, '2/1 1/*')], foot: ['1/2 1,/*', "1/1 1'/1 1/*", '1/1 5/1 1/*'], run: RUN[4],
  },
  3: {
    full: [line(5, 0, '1/2 | 7,/1'), line(5, 0, '1/1 | 7,/2'), line(4, 0, '3/.75 2/.25 | 2/1'), line(4, 0, '3/1.5 1/.5 | 2/1'), line(1, 0, '1/1 | 7,/1.5 1/.5')],
    half: [line(2, 0, '1/.75 6,/.25'), line(2, 0, '6/.75 4/.25'), line(2, 0, '1/1.5 2/.5')], after: [tail(4, '1/*'), tail(3, '2/1 1/*')], stay: [tail(3, '7,/*'), tail(4, '1/1 7,/*')], last: [tail(4, '1/*'), tail(2, '2/1 1/*')], foot: FOOT[3], run: RUN[3],
  },
  c: {
    full: [line(6, 3, '3/.75 4/.25 3/.5 | 2/1.5 7,/1.5'), line(8, 0, '6,/1.5 1/.75 2/.25 1/.5 | 1/.75 2/.25 1/.5 | 7,/1.5'), line(7, 0, '4/.75 5/.25 4/.5 2/1.5 | 3/.75 2/.25 1/.5 | 7,/.75 1/.25 2/.5'), line(7, 0, '4/.75 3/.25 2/.5 4/1.5 | 3/1 1/.5 | 2/1.5'), line(6, 3, '1/1.5 | 7,/1 1/.5 2/1.5'), line(5, 0, '6/1.5 4/.75 5/.25 4/.5 | 3/1 1/.5 | 2/1.5'), line(5, 3, '5/.75 4/.25 3/.5 | 4/.75 3/.25 4/.5 2/1.5'), line(5, 0, '1/.75 2/.25 1/.5 | 7,/1.5'), line(5, 0, '3/.75 2/.25 1/.5 | 7,/.75 1/.25 2/.5'), line(5, 3, '3/.75 4/.25 3/.5 | 2/.75 1/.25 2/.5'), line(4, 0, '5/.75 4/.25 3/.5 | 2/1.5'), line(4, 3, '1/1.5 | 7,/.75 1/.25 2/.5'), line(1, 0, '3/.75 2/.25 1/.5 | 2/1 1/.5')],
    half: [line(4, 0, '1/.75 2/.25 1/.5'), line(3, 0, '4/.75 5/.25 4/.5'), line(3, 0, '6/.75 5/.25 4/.5'), line(2, 0, '4/1.5 1/.75 2/.25 1/.5')],
    after: [tail(4, '1/1.5 r/*'), tail(3, '2/1 1/*'), tail(3, '1/.75 2/.25 1/.5 5,/*')], stay: [tail(4, '1/1.5 7,/*'), tail(3, '7,/*'), tail(3, '5/.75 6/.25 5/.5 5/*'), tail(2, '2/*')],
    last: [tail(4, '1/*'), tail(3, '2/1.5 1/*')], foot: ["1/.75 1/.25 5/.5 1'/*", '1/1.5 1,/*', "1/1 5/.5 3/.5 5/.5 1'/*"], run: ["1/1.5 1'/1 n+1/*", ...RUN.c],
  },
};
const galant = { // from the high tonic down through the scale, or a trill on the second degree; sighs at half closes; a light bass that falls an octave
  4: {
    full: [line(5, 0, "1'/.25 7/.25 6/.25 5/.25 | 4/.25 3/.25 2/.5"), line(5, 0, '3/2 | 2/2'), line(4, 2, '3/.5 5/.25 3/.25 | 2/.5 4/.25 2/.25'), line(3, 0, '1/.5 3/.5 | 2/1'), line(3, 0, '1/.25 3/.25 5/.25 3/.25 | 2/1'), line(4, 0, "3/1 | 2/.25 4/.25 6/.25 5/.25 4/.25 3/.25 2/.25 7,/.25", 'rich')],
    half: [line(4, 0, '6/.5 4/.5'), line(3, 0, '1/.5 3/.25 1/.25'), line(3, 0, '6/1 5/.5 4/.5'), line(2, 0, '1/.5 2/.5')], after: [tail(3, '1/2 r/*'), tail(4, '2/.5 1/1.5 r/*'), tail(2, '1/1 r/*'), tail(2, '4/.5 3/1 r/*')],
    stay: [tail(5, '1/1 7,/1 r/*'), tail(4, '3/1 2/1 r/*'), tail(2, '5/1 r/*'), tail(1, '2/*')], last: [tail(3, '1/2 r/*'), tail(4, '2/1 1/1 r/*'), tail(1, '1/*')], foot: ['1/1 5/.5 3/.5 1/1 r/*', '1/1 1,/1 r/*', '1/2 r/*'], run: ["1/1 5/.5 3/.5 1/1 n+1/*", ...RUN[4]],
  },
  3: {
    full: [line(6, 0, '4/.5 | 2/1 7,/1', 'quick'), line(6, 0, '6/.5 | 2/1.5 7,/.5', 'quick'), line(6, 0, '6/.5 | 5/.5 4/.5 3/.5 2/.5', 'quick'), line(9, 0, '6/.5 | 2/2', 'quick'), line(8, 0, '4/.5 | 7,/2', 'quick'), line(9, 0, '4/.5 | 2/2', 'quick'), line(5, 0, '4/.5 | 7,/.5 2/.5 4/.5 2/.5', 'quick'), line(7, 0, '5/1 3/1 | 4/1 6/1 | 2/1 7,/1', 'quick'), line(6, 0, '3/1 1/1 | 6,/1 4/1 | 2/2', 'quick'), line(7, 0, '6/1 4/1 | 2/1', 'quick'), line(6, 0, '4/.5 3/.5 4/.5 6/.5 | 2/1', 'quick'), line(7, 0, '6/.5 4/.5 | 2/1 7,/1', 'quick'), line(5, 0, '4/.5 6/.5 | 5/.5 4/.5 3/.5 2/.5', 'quick'), line(6, 0, '6/1 4/1 | 3/.5 | 2/.5', 'quick'),
      line(5, 0, '1/.5 3/.5 | 4/.25 5/.25 6/.5 | 2/1', 'quick'), line(5, 0, '5/1 | 4/.25 3/.25 4/.5 | 2/1', 'quick'), line(5, 0, '3/.5 1/.5 | 4/.5 6/.25 4/.25 | 2/1', 'quick'), line(4, 0, '3/.25 4/.25 5/.5 | 6/.5 4/.5 | 2/1', 'quick'), line(3, 0, '2/.5 1/.5 | 7,/1', 'quick'), line(5, 0, '4/.5 3/.5 | 2/1', 'quick'), line(5, 0, '6/.5 4/.5 | 2/1', 'quick'), line(4, 0, '6/.5 4/.5 | 2/.5 7,/.5', 'quick'), line(4, 0, '5/.5 3/.5 | 2/1', 'quick'), line(3, 0, '1/1.5 3/.5 | 2/1', 'quick'), line(3, 0, '3/.5 1/.5 | 7,/1', 'quick'), line(5, 0, '4/.5 3/.5 | 2/.5 3/.5', 'quick'), line(4, 0, '1/.5 3/.5 | 2/1 7,/1', 'quick'),
      line(4, 0, "3/.25 5/.25 4/.25 3/.25 | 2/1", 'slow'), line(4, 0, '3/1 | 2/1', 'slow')],
    half: [line(4, 0, '6/.5 4/.5'), line(3, 0, '3/.5 1/.5'), line(2, 0, '1/.5 2/.5')], after: [tail(3, '1/2 r/*'), tail(4, '2/1 1/1 r/*'), tail(2, '1/*'), tail(2, '1/1 r/1 n-1/*')],
    stay: [tail(5, '1/1 7,/1 r/*'), tail(4, '3/1 2/1 r/*'), tail(2, '5/2 r/*'), tail(2, '7,/2 r/*')], last: [tail(3, '1/*'), tail(3, '1/2 r/*'), tail(2, '2/1 1/*')], foot: ['1/1 5,/1 1,/1', "1/1 1'/1 1/1", '1/1 5/1 1/1', '1/1 3/1 1/1'], run: RUN[3],
  },
  c: suite.c,
};

// ---------------------------------------------------------------- renaissance and impressionist
const old = { // the discant clausula: tonic held over the dominant, leading note, tonic; note against note at the end
  4: { full: [line(5, 0, '1/2 | 7,/2'), line(4, 0, '2/1 1/1 | 7,/2'), line(3, 0, '1/1 | 7,/2'), line(5, 0, '1/2 | 7,/1'), line(4, 0, '1/1 | 7,/.25 6,/.25 7,/.5'), line(3, 0, '1/1.5 2/.5 | 7,/1'), line(3, 0, '2/.5 1/.5 | 7,/1')], half: [line(2, 0, '1/1.5 2/.5'), line(2, 0, '4/.5 2/.5')], after: [tail(4, '1/*'), tail(2, '1/3 n-1/*')], stay: [tail(3, '7,/*'), tail(2, '2/*'), tail(2, '5/*')], last: [tail(1, '1/*')] },
  3: { full: [line(5, 0, '1/1 | 7,/2'), line(3, 0, '1/2 2/1 | 1/1 | 7,/2'), line(5, 0, '1/2 | 7,/1'), line(4, 0, '1/1.5 7,/.5 | 7,/1'), line(4, 0, '2/.5 1/.5 | 7,/1')], half: [line(2, 0, '1/.5 2/.5'), line(2, 0, '4/.5 2/.5')], after: [tail(4, '1/*'), tail(2, '1/2 n-1/*')], stay: [tail(3, '7,/*'), tail(2, '2/*')], last: [tail(1, '1/*')] },
  c: { full: [line(4, 0, '1/3 | 7,/1.5'), line(4, 0, '1/1 2/.5 | 7,/1 1/.5'), line(3, 0, '2/1 1/.5 | 7,/1.5')], half: [line(2, 0, '1/1 2/.5')], after: [tail(4, '1/*')], stay: [tail(3, '7,/*'), tail(2, '2/*')], last: [tail(1, '1/*')] },
};
const ortiz = { ...old, 4: { ...old[4], full: [...old[4].full, line(5, 0, '1/1 | 7,/.25 1/.25 7,/.25 1/.25 7,/.25 1/.25 6,/.25 7,/.25'), line(4, 0, '1/.25 2/.25 1/.25 7,/.25 | 7,/.25 6,/.25 7,/.5'), line(4, 0, '3/.5 2/.25 1/.25 | 7,/.25 1/.25 6,/.25 7,/.25')] }, 3: { ...old[3], full: [...old[3].full, line(5, 0, '1/1 | 7,/.25 1/.25 6,/.25 7,/.25'), line(4, 0, '1/2 | 7,/.25 1/.25 6,/.25 7,/.25'), line(3, 0, '1/.5 3/.25 2/.25 | 7,/.25 6,/.25 7,/.5')] } };
const quiet = { // no rhetoric: the last chord comes without a leading figure and is touched again
  4: { full: [line(3, 0, '2/3'), line(3, 0, '5/2'), line(2, 2, '2/2')], half: [], after: [tail(3, '1/2 r/*'), tail(3, '5/1 1/*')], stay: [], last: [tail(3, '3/2 1/*'), tail(3, '5/2 1/*')] },
  3: { full: [line(3, 0, '2/3'), line(3, 0, '5/2')], half: [], after: [tail(3, '1/2 r/*'), tail(3, '5/1 1/*')], stay: [], last: [tail(3, '3/1 1/*'), tail(3, '5/1 1/*')] },
  c: { full: [line(3, 0, '2/3'), line(3, 0, '5/2 2/1')], half: [], after: [tail(3, '1/1.5 r/*'), tail(3, '5/1 1/*')], stay: [], last: [tail(3, '5/1.5 1/*')] },
};

// How a formula may be changed from piece to piece (close-vary.js).
for (const set of Object.values(nocturne)) set.ops = ['dot', 'turn', 'pass', 'third', 'swap'];
for (const set of Object.values(song)) set.ops = ['dot', 'pass', 'third', 'below', 'swap'];
for (const set of Object.values(waltz)) set.ops = ['third', 'swap', 'pass'];
for (const set of Object.values(mazurka)) set.ops = ['dot', 'turn', 'swap'];
for (const set of Object.values(suite)) set.ops = ['dot', 'even', 'turn', 'below', 'pass', 'swap'];
for (const set of Object.values(italian)) set.ops = ['dot', 'even', 'turn', 'pass', 'swap'];
for (const set of Object.values(galant)) set.ops = ['pass', 'third', 'swap', 'turn', 'below'];
for (const set of Object.values(old)) set.ops = ['pass', 'swap'];
/** How often the melody takes which last step into the tonic; counted in Chopin and in Grieg, with fewer leaps from the fifth than the waltzes have. */
const ends = (seven, two, three, one, five) => [{ step: 6, weight: seven }, { step: 1, weight: two }, { step: 2, weight: three }, { step: 0, weight: one }, { step: 4, weight: five }];
for (const [set, list] of [[nocturne, ends(30, 26, 14, 6, 30)], [song, ends(18, 24, 12, 22, 30)], [waltz, ends(38, 18, 18, 4, 22)], [mazurka, ends(28, 24, 26, 8, 14)]]) for (const m of Object.values(set)) m.ends = list;
waltz[3].roomy = true;
/** Which closes belong to a manner. A prelude in broken chords closes in its own figure and has none. */
export const CLOSES = {
  chopin: nocturne, chopin_waltz: waltz, chopin_mazurka: mazurka, mendelssohn: song, french: suite, bach: suite, corelli: italian, naples: italian, galant, ortiz, diruta: ortiz, ren_dance: old, debussy: quiet, satie: quiet, ravel: quiet, bach_prelude: null,
};
/** For figures chosen without a manner. */
export const NEUTRAL = { baroque: { 4: italian[4], 3: suite[3], c: italian.c }, romantic: song, renaissance: old, impressionist: quiet };
