# What the engine may learn from

Checked on 1 January 2027, on the source's own page unless marked *unverified*.

- Only a **yes** row may train or ship. **Unclear** counts as no until somebody gets a written answer.
- The product sells, so "non-commercial", "research only" and "no derivatives" all mean no.
- CC BY asks for credit: every source used is named on the product's credits page.
- Ready-made weights follow the licence of the data that trained them, not only the licence of their code.
- Nothing from this page is committed here.

## Guitar

| Source | Licence | String labels | Commercial training | Used for |
|---|---|---|---|---|
| [GuitarSet](https://zenodo.org/records/3371780), 3 h acoustic | CC BY 4.0 | yes | **yes** | strings, chords, clean notes |
| [Guitar-TECHS](https://zenodo.org/records/14963133), 5 h electric: direct signal, amp, rooms | CC BY 4.0 | yes | **yes** | strings, palm mutes, bends, harmonics |
| [EGFxSet](https://zenodo.org/records/7044411), every note of a 22-fret guitar, 12 effects | CC BY 4.0 | yes, in the file name | **yes** | string colour, single notes |
| [EGSet12](https://zenodo.org/records/11406378), 12 electric solos, 6 min | CC BY 4.0 | yes | **yes** | checking while building |
| [EG-IPT](https://zenodo.org/records/15205644), 28 h of single notes through a 5150 and a Mesa 4x12 | CC BY 4.0 | the string, says its paper; files not checked | **yes** | real high-gain sound, techniques |
| [EGDB-PG](https://zenodo.org/records/19789500), 2 h of playing through 256 amp presets | CC BY 4.0 | not stated on the page | **yes**, with a doubt: see below | distorted notes |
| [GuitarJam](https://huggingface.co/datasets/Julian-br/GuitarJam), 2.5 h clean direct signal | CC0 | none | **yes** | sound without labels |
| [AG-PT-set](https://zenodo.org/records/10159492), 16 h acoustic techniques | CC BY 4.0 | not stated | **yes** | techniques |
| [EGDB](https://ss12f32v.github.io/Guitar-Transcription/), the original | none given | yes | unclear | nothing |
| [SynthTab](https://github.com/yongyizang/SynthTab) | the licence file says CC BY, the README says CC BY-NC | yes | unclear | nothing |
| [GOAT](https://zenodo.org/records/15690894) | CC BY-NC 4.0, on request | yes | no | nothing |
| [DadaGP](https://github.com/dada-bots/dadaGP) | on request, "for research purposes" | yes | no | nothing |
| [IDMT-SMT-Guitar](https://zenodo.org/records/7544110) | CC BY-NC-ND 4.0 | yes | no | nothing |
| [GAPS](https://zenodo.org/records/13962271) | CC BY-NC-SA 4.0 | no | no | nothing |

**The doubt on EGDB-PG.** Its authors publish the sound under CC BY, but the original EGDB, which it is made from, gives no licence, and the 240 tabs played are not ours to copy. Train on the sound; never show or ship those tabs.

**Notes missing from Guitar-TECHS labels.** Six P2 scale recordings have struck notes that no label mentions, on empty places of their half-second grid. Found in the direct signal alone, without our model: loudness rises by more than 6 dB, the sound has one clear pitch, and the note is no more than 15 dB under the usual note. In `G` those pitches continue the scale.

| Recording | Labels | Struck without a label |
|---|---|---|
| `P2_scales` G | 223 | 58 |
| `P2_scales` D | 217 | 40 |
| `P2_scales` A | 233 | 29 |
| `P2_scales` E | 242 | 18 |
| `P2_scales` B | 255 | 13 |
| `P2_scales` Gb | 256 | 10 |

The other six P2 scales have 3 to 6 each, and the twelve P1 scales have one in all. Development scores are given with and without the six. Labels are not repaired. `P2_techniques` Bendings has 22 labels for 174 seconds and at least 11 struck places without one, so its score says little. To repeat: `training/unlabelled.py`.

## Lowered tunings

Real guitars tuned down, to test how the app chooses a tuning. Nothing found under a usable licence has both a lowered tuning and string or fret labels: these recordings test the tuning, not the strings.

| Source | Tunings | Length | String and fret labels | Licence | Usable |
|---|---|---|---|---|---|
| [Guitar riffs in Drop C and D Standard](https://archive.org/details/riff-c-a-120-04-audio-audio-02) | drop C, and D standard by the title | 13 min, 46 short files; the first is drums | none | CC0 | **yes** |
| [Surplus Stems](https://archive.org/search?query=title%3A%22surplus+stems%22), 99 songs | by the title: D# 27 songs, C 19, A# 9, E 1, none given 43 | 3 h with a letter, 2 h with a direct signal | none | "royalty free for personal or commercial use", Public Domain Mark | **yes**, with a doubt: see below |
| [Skaro's Decay](https://archive.org/details/DX-SkarosDecay), full mixes with synths | drop B | 52 min | none | CC BY 4.0 | **yes**, as hard mixes only |
| [Mors Geometrica](https://archive.org/details/DX-MorsGeometrica), by the same musician, full mixes | drop C | 59 min | none | CC BY 4.0 | **yes**, as hard mixes only |
| [Cold Space](https://archive.org/details/DX-ColdSpace), same musician | drop C | 55 min | none | CC BY 4.0 | no: built on the riffs of a known album |
| [GOAT](https://arxiv.org/abs/2509.22655) | drop D, half a step and a whole step down | 44 min | yes | CC BY-NC 4.0, on request | no |
| EG-IPT, GuitarJam, AG-PT-set | not stated on their pages | – | see above | see above | not for this |
| [Geoff's Guitar DI](https://github.com/gwaggott/geoffs-guitar-di), single notes with palm mutes | E standard | 366 samples | string and note | CC BY 4.0 | yes, for string colour |

**What the sound says.** Checked on the 46 riff files and on 75 seconds of 12 Surplus Stems songs. The lowest note is C2 in the first 30 riff files; the last 16 show nothing below D2, but hold few low notes, so their D standard is likely, not proven. In Surplus Stems it is the letter of the title in 11 songs, A#1, C2, D#2 or E2; the twelfth, marked C, stops at F2. So the letter gives the lowest string, not the whole tuning: only four songs say more, songs 2, 3 and 4 "C standard" and song 5 "A# standard".

**The doubt on Surplus Stems.** The uploader gives no name, and the Public Domain Mark is a label, not a licence. The permission is the sentence on each page. Use them to test; get a written answer before training on them.

**How the app does on them**, choosing the tuning by itself. One uploader per source, so this is two sources, not 83 guitars.

| Recordings | Whole tuning right | Lowest string right |
|---|---|---|
| Drop C riffs, 28 (a 29th file is silent) | 26 | 26 |
| Surplus Stems songs 2 to 5, C and A# standard | 0: a dropped tuning each time | 4 |
| Other D#, C and A# songs, odd numbers, 26 | not known | 17 |
| The same, even numbers, 25, run once at the end | not known | 16 |

In four of the 51 other songs (9, 12, 34 and 36) the app hears the right low note for more than 900 frames, then throws nearly all of it away as an echo an octave under the real note. That check also protects a standard guitar from false low notes, and on amplified guitars the level of the low note does not tell the two apart. The check stays. Both halves are now seen: a fix needs other recordings for its final test.

**What the check protects.** Bass notes from Slakh (28 to 34 on the MIDI scale are mostly slowed from higher ones), an octave under standard guitars of training players (GuitarSet and P1), 30 seconds each. Guitars wrongly given another tuning:

| Recordings | With the check | Without it, low notes over 1.4 % of the sound |
|---|---|---|
| GuitarSet, clean, with bass, 50 | 0 | 27 |
| GuitarSet, distorted by a modelled amplifier, with bass, 50 | 3 | 43 |
| GuitarSet, distorted the same way, no bass, 10 | 1 | 3 |
| P1, clean or amplified, with bass, 100 | 3 | 3 |

Ten guitar clips per player group, five bass levels each. Letting a low note through when it alone fills 10 % of the sound kept these figures, but on 15 other guitar clips with a loud bass it added an error, and it found one more of 120 slowed recordings. Not worth it.

## Drums, bass and mixes

| Source | Licence | String labels | Commercial training | Used for |
|---|---|---|---|---|
| [Groove (GMD)](https://magenta.tensorflow.org/datasets/groove), 13.6 h of drums | CC BY 4.0 | – | **yes** | drums behind the guitar |
| [E-GMD](https://magenta.tensorflow.org/datasets/e-gmd), 444 h on 43 kits | CC BY 4.0 | – | **yes** | the same, more kits |
| [StemGMD](https://zenodo.org/records/7860223), isolated drums, 1.1 TB unpacked | CC BY 4.0 | – | **yes** | too big for now |
| [Slakh2100](https://zenodo.org/records/4599666), synthesised mixes | CC BY 4.0 | no | **yes**, with a doubt | bass and keys behind the guitar |
| [MusicNet](https://zenodo.org/records/5120004), classical | CC BY 4.0 | no | **yes** | nothing: no guitar with distortion |
| [Lakh MIDI](https://colinraffel.com/projects/lmd/) | *unverified* | no | unclear: notes of other people's songs | nothing |
| [MUSDB18](https://sigsep.github.io/datasets/musdb.html) | "can only be used for academic purposes" | – | no | nothing |
| [MoisesDB](https://github.com/moises-ai/moises-db) | CC BY-NC-SA 4.0 | – | no | nothing |
| [MAESTRO](https://magenta.tensorflow.org/datasets/maestro) | CC BY-NC-SA 4.0 | – | no | nothing |
| Cambridge-MT and Telefunken multitracks | *unverified* | – | unclear | nothing |

**The doubt on Slakh.** The sound is CC BY, but it plays Lakh MIDI files, many of them copies of known songs. Use its bass as background only. The bass notes used so far come from a [copy of its test part](https://huggingface.co/datasets/tvergho/slakh) that states no licence of its own; for testing only.

## Amps and cabinets

| Source | Licence | String labels | Commercial training | Used for |
|---|---|---|---|---|
| Our own distortion, written in code | ours | – | **yes** | any number of high-gain tones |
| [Darwin's Cat cabinets](https://darwinscat.com/sound-utils/cabinet-ir-utility), 69 cabinets, 10 for metal, computed rather than recorded | CC BY 4.0, "in commercial and closed-source products too" | – | **yes** | the cabinet after the distortion |
| [Neural Amp Modeler](https://github.com/sdatkinson/neural-amp-modeler), the code | MIT | – | **yes** | making our own captures |
| [NAM_models](https://github.com/pelennor2170/NAM_models), amp captures | GPL v3 | – | unclear | nothing |
| [TONE3000](https://www.tone3000.com/terms) captures | no bulk download, no commercial distribution without permission | – | no | nothing |
| [ToneTwist](https://github.com/mcomunita/tonetwist-afx-dataset) amp recordings | CC BY-NC 4.0 on the amps checked | – | no | nothing |
| [Freesound](https://freesound.org/help/faq/) | per sound: CC0 and CC BY yes, CC BY-NC no | – | sound by sound | nothing yet |

## Ready-made weights

| Weights | Licence | Trained on | May ship |
|---|---|---|---|
| [Basic Pitch](https://github.com/spotify/basic-pitch) | Apache 2.0 | includes MAESTRO and MedleyDB, both non-commercial | unclear: compare against it, do not ship it |
| [TabCNN + GuitarProFX](https://zenodo.org/records/11406378) | CC BY 4.0 | DadaGP tabs, research only | unclear |
| [Noise2Fret](https://github.com/RiccardoVib/Noise2Fret) | MIT, no weights found | GuitarSet, GOAT | the code yes, weights trained on GOAT no |
| [TART](https://arxiv.org/abs/2609.11904) | release not found | GAPS, GOAT, SynthTab, DadaGP and others | no |
| [MT3](https://github.com/magenta/mt3) | Apache 2.0 | includes MAESTRO | unclear |
| [YourMT3](https://huggingface.co/mimbres/YourMT3) | Apache 2.0 on the weights, GPL 3 on the code | *unverified* | unclear |
| [Demucs](https://github.com/facebookresearch/demucs) and community BS-Roformer | MIT code | MUSDB18 and 800 private songs; often undisclosed for BS-Roformer | unclear |

So the engine trains its own weights from scratch, on the **yes** rows.
