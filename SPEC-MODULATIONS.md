# Ways of changing the key: supplement to SPEC.md

SPEC.md 6 knows one way into another key: the common chord. This file adds 28 more, each bound to the languages in which it is usual. The assignment to periods is general textbook knowledge and our own decision, not taken from one source. **[D]** The 18th-century names (Prinner, Fonte, Monte) are those of SPEC.md 4.4.

## 1. The setting

`settings.modulation.means`:

- **absent:** common chords only. Old links and settings files compose exactly the same music as before.
- **`"auto"`:** everything usual in the language up to the difficulty, at least level 2. New exercises start with this. Selected keys that only harder ways reach wait for a higher difficulty, as long as another selected key is within reach.
- **a list of ids:** only these. The settings add a key that the way can reach and raise the number of voices if needed. What does not belong to the language is taken out, with a message. If a chosen way finds no place, `plan.dropped` holds `means:<id>` and the page says so.

If a chosen way cannot make a certain step, for example the way home, another usual way is taken for it.

## 2. The ways

Capital numbers are major keys, small ones minor keys, counted from the home key.

### Baroque and galant

| Way | Id | Level | From major | From minor | What happens |
|---|---|---|---|---|---|
| Common chord | `pivot` | 1 | V vi IV ii iii | III v iv VI VII | The old tonic already belongs to the new key; its dominant follows |
| Modulating Prinner | `prinner` | 2 | V | – | The old 1 is read as 4: bass 4-3-2-1 under 6-5-4-3 of the key of the dominant |
| Fonte | `fonte` | 2 | ii | VII | Down a step, minor to major: 7-1 in the bass under 4-3 |
| Monte | `monte` | 3 | ii | VII | Up a step: the bass rises by semitone into 7-1, the top falls 4-3 |
| Raised 4 in the bass | `risingfour` | 2 | V vi IV | III v iv | Bass 4, raised 4, 5: a dominant of the dominant opens the door |
| Through falling fifths | `fifths` | 2 | vi iii ii | III VI VII | A chain of sevenths by falling fifths runs into the new key |
| Phrygian half cadence | `phrygianhalf` | 2 | vi ii | III VII v iv | Lowered 6 with a sixth falls to 5 of the new minor key, then its tonic |
| Diminished seventh on the new 7 | `leadingseventh` | 3 | vi iii ii | III VI VII v iv | The new leading note in the bass carries a diminished seventh |
| Minore, maggiore | `parallel` | 2 | i | I | The tonic stays, major and minor change places; the common dominant stands between |

### Renaissance

| Way | Id | Level | From major | From minor | What happens |
|---|---|---|---|---|---|
| Common chord | `pivot` | 1 | V vi IV ii iii | III v iv VI VII | The old tonic already belongs to the new key; its dominant follows |
| Tenor clausula | `tenorclausula` | 1 | V IV vi | III v iv | The bass falls 2 to 1 of the new key under a 7-6 suspension |
| Bass clausula | `bassclausula` | 1 | V IV vi iii | III v iv VI | The bass leaps 5 to 1 of the new key under a 4-3 suspension |
| Soprano clausula in the bass | `cantizans` | 2 | V IV vi ii iii | III VI VII | The bass itself rises 7 to 1 of the new key, with a sixth |
| Phrygian clausula | `phrygianclausula` | 2 | iii | v iv VI | The bass falls a semitone into the new tonic, the top rises a whole tone: no leading note |
| Soft hexachord | `mutation` | 2 | V IV | – | A flat enters: the old 7 is lowered and becomes the new 4 |
| New phrase, new key | `direct` | 1 | vi iii | III VI | After a cadence the next phrase simply begins a third away |

### Romantic

| Way | Id | Level | From major | From minor | What happens |
|---|---|---|---|---|---|
| Common chord | `pivot` | 1 | V vi IV ii iii | III v iv VI VII | The old tonic already belongs to the new key; its dominant follows |
| Raised 4 in the bass | `risingfour` | 2 | V vi IV | III v iv | Bass 4, raised 4, 5: a dominant of the dominant opens the door |
| Through falling fifths | `fifths` | 2 | vi iii ii | III VI VII | A chain of sevenths by falling fifths runs into the new key |
| Diminished seventh on the new 7 | `leadingseventh` | 3 | vi iii ii | III VI VII v iv | The new leading note in the bass carries a diminished seventh |
| Minore, maggiore | `parallel` | 2 | i | I | The tonic stays, major and minor change places; the common dominant stands between |
| Common tone, third apart | `mediant` | 2 | ♭VI III ♭III VI | – | One note stays and is heard anew: the next tonic lies a third away |
| German sixth reinterpreted | `aug6` | 3 | ♭II III ♭VI iii | ♭II VI | A dominant seventh and a German sixth sound alike: each may resolve as the other |
| Diminished seventh reinterpreted | `dim7` | 4 | ♭III VI ♯IV III ♭VI iii | iii VI | A diminished seventh has four possible leading notes: it leaves by another one than it seemed to have |
| Neapolitan pivot | `neapolitan` | 3 | ♭II iii vi | ♭II III iv v VI | A major chord on the lowered 2 of the new key, then six-four and dominant |
| Through the minor | `mixture` | 3 | ♭VI III ♭III VI | – | A chord borrowed from the minor of the old or the new key belongs to both |
| Augmented triad | `augmented` | 4 | III ♭VI | – | One note of the tonic slides a semitone; the augmented chord opens on another side |
| Deceptive entry | `deceptive` | 2 | ♭VI III iii | VI | Six-four and dominant promise the old tonic; the bass steps up a semitone instead, and that is the new one |
| Sliding dominants | `slide` | 3 | ♭III VI vi III ♭VI ♭II | III ♭II | One dominant seventh slides into another: bass or middle voices move by semitone, the rest stays |
| Chain of thirds | `thirds` | 3 | III ♭VI ♭II | ♭II | Triads a third apart follow each other until one of them is the new tonic |
| Dominant pedal home | `retransition` | 2 | all | all | Only the way back: it stands on 5 with growing tension until the beginning returns |

**With weight [D].** A short link enters and leaves a key without anybody noticing. Romantic pieces therefore also have longer variants of the same ways, up to three bars:

- `_broad`: the same chords in twice the time, so that the pivot is heard as what it was before it becomes something else.
- `_twice`: the ambiguous chord comes twice. The first time it resolves as expected, back to the old tonic; the second time it opens the other door (`aug6`, `dim7`).
- `mediant_held`: between the two tonics their common note sounds alone.
- `retransition_*`: the way to a held 5, over which the tension grows until the seventh chord; it ends open, and the returning theme brings the tonic. `_turn`: an approach chord leans on 5 (raised 4 or lowered 6 in the bass, or the minor subdominant). The others go to 5 more directly, with the harmonies closer together towards the end: `_climb` lets the top rise 1 2 3 4, `_ninth` passes the dominant ninth and the diminished seventh, `_chroma` (major) climbs over the augmented dominant, `_straight` steps from the old tonic at once onto 5. A few pairs of keys leave out a shape that cannot be voiced cleanly (`ROUGH`).

### Impressionist

| Way | Id | Level | From major | From minor | What happens |
|---|---|---|---|---|---|
| Common chord | `pivot` | 1 | V vi IV ii iii | III v iv VI VII | The old tonic already belongs to the new key; its dominant follows |
| Common tone, third apart | `mediant` | 2 | ♭VI III ♭III VI | – | One note stays and is heard anew: the next tonic lies a third away |
| Gliding chords | `planing` | 1 | vi ii iii ♭III ♭VI III VI II ♭VII ♭II | VI VII III | The whole tonic chord glides by steps until another one is the tonic |
| Lowered 7 to 1 | `modal` | 1 | V IV vi ii iii | III v iv VI VII | The new tonic is reached from the chord a whole tone below it, without a leading note |
| Dominant eleventh | `eleventh` | 2 | V vi IV ii iii ♭III ♭VI III VI II ♭VII | III VI VII | The subdominant chord over the new 5, then the new tonic |
| Whole-tone dominant | `wholetone` | 4 | II ♭VII ♭VI III ♯IV | – | An augmented dominant belongs to the whole-tone scale, not to a key: it can open in several directions |

Further conditions: the Prinner only leads out of the home key. "Minore, maggiore", "New phrase, new key" and "Common tone, third apart" follow a cadence.

## 3. Remote keys

The Renaissance keeps to the five related keys. The other languages may also change between major and minor on the same tonic. Romantic and impressionist pieces reach keys a third or a semitone away, the impressionist ones also keys a whole tone away; both may reach the tritone, the romantic ones by the fourth side of the diminished seventh (`FAR_BY_LANGUAGE` in `src/shared/modulations.js`). Keys with more than seven signs are not offered. After a change of key by "Next key" the same limit holds.

## 4. Patterns (`src/engine/pattern-links.js`)

A variant is named `"<new mode>:<degree of the old tonic in the new key>:<old mode>/<id>"`, for example `major:3:major/mediant` from C to A flat. The first chord is always the old tonic, spelled in the new key, and it stays plain. `EXAMPLES.md` shows all patterns.

A link may end on the tonic of the new key or, like the dominant pedal, on its 5. In forms a romantic link has two or three frame bars, in all other languages two. A pattern may be bound to some of the languages of its way (`languages`).

## 5. Check (`src/check/rules/modulation.js`)

The rule `modulation_means` looks at the sounding notes. Each way has something that must be heard: a 7-6 suspension over 2 falling to 1 for the tenor clausula, a chord that sounds like a dominant seventh for the German sixth, all four notes of the diminished seventh. It also reports a way outside its language and a chosen way that is missing. The table `EVIDENCE` lists every condition.
