# Market

Checked on 1 January 2027. Prices are the vendors' own, in US dollars; euros at 0.945 (ECB, 31 December 2026), before VAT.

## Rivals

| | Songsterr Plus | Klangio |
|---|---|---|
| Price | $9.99 a month | $19.99 a month, $99.99 a year, or $4.99 a song |
| Takes | an audio file or a YouTube link | an audio file, a YouTube link or the microphone |
| Free | a 20-second preview; downloads are paid | 30 demos a day, 20 s each (30 s in Rock mode), PDF only |
| Gives | Guitar Pro, MIDI, MusicXML | Guitar Pro, MIDI, MusicXML, PDF |
| Limit | 50 full tabs a month | 50 a month on Pro |
| Metal | bends, slides, palm mutes, two guitars | Rock mode, new model on 25 December 2026: lead and rhythm apart, palm mutes, detuning |
| Published accuracy | none found | none found |

Sources: [Songsterr Plus](https://www.songsterr.com/plus), [Songsterr help](https://www.songsterr.com/help), [Klangio prices](https://klang.io/pricing/), [Klangio terms](https://klang.io/terms/), [Rock mode](https://klang.io/blog/rock-mode-new-model/).

What people say about them:

- Songsterr: a [heise test](https://www.heise.de/en/news/Songsterr-uses-AI-to-create-fairly-accurate-guitar-tabs-from-your-own-recordings-10356152.html) on Metallica riffs found the notes nearly right and distortion no problem. Positions were "not always correct", palm mutes were often missed, guitars got mixed up, and a Slayer solo came out "very different". Players [report](https://forum.bassbuzz.com/t/new-songsterr-ai-is-impressive/70519) the hand sent up the neck for no reason.
- Klangio: a [small test](https://agent-finder.co/reviews/klangio) in August 2026 found it "lost accuracy on distorted electric riffs with heavy palm muting". That was before the new Rock mode.

**So the opening is the right string, palm mutes and honest marking, more than the right note.** Songsterr is strong on notes.

Others:

| Product | What it does | Price |
|---|---|---|
| [Songscription](https://www.songscription.ai/pricing) | audio to tab, Guitar Pro export | 30 s free, then $9.99 a month |
| [Moises](https://moises.ai/pricing/) | splits a song into parts, finds chords | shown after sign-in |
| [Guitar Pro](https://www.guitar-pro.com/) | tab editor; no audio to tab found | not checked |
| Yousician | lessons that listen to you | $15 to $30 a month, *unverified* |
| [Rocksmith+](https://www.ubisoft.com/en-us/game/rocksmith/plus) | plays along and marks you, fixed list of songs, Slayer included | $139.99 a year, *unverified* |
| [Fret Zealot](https://www.fretzealot.com/) | lights on the neck, lessons, "AI listening mode" | $14.99 a month |

None of those we looked at says it makes a tab from your own recording **and** marks you on it note by note.

€50,000 a year is about 420 people paying €9.99 a month, before VAT, fees and costs.

## Running both rivals on ten songs

**Ask first.** Songsterr's [terms](https://www.songsterr.com/terms) forbid using its tabs "to train, fine-tune or evaluate AI models". Klangio's [terms](https://klang.io/terms/) (12.4) allow "private, non-commercial purposes", and commercial use only for "original musical compositions created by the user" from a full, not a demo, transcription: our own songs may fit, which Klangio should confirm. A published comparison needs a written yes from each, or a lawyer's opinion.

1. Write to both and keep the answers.
2. Pick ten recordings we have the right to upload, never seen by the builders.
3. Take one month of Songsterr Plus ($9.99) and one of Klangio Pro in Transcription Studio ($19.99). Ten songs fit in both. Cancel straight away.
4. By hand, upload each file, pick Rock mode at Klangio, export Guitar Pro and MIDI. Count half a day.
5. Line the results up with the recording, then run all three through the scorer of [scoring.md](scoring.md).

Cost: **$29.98, about €28 before VAT, about €34 with it.** Without paying, only previews can be looked at: Klangio gives a PDF, Songsterr gives no download.

A Guitar Pro file follows bars, not the clock. Times must be aligned to the recording the same way for everyone, or the rivals lose points unfairly.

## The state of the art

- [TART](https://arxiv.org/abs/2609.11904) (September 2026) gets **54 %**: string and pitch right, start within 50 ms, averaged over GuitarSet (56.0), EGDB (55.2) and noisy copies of both, on data it never trained on. Clean guitar alone: no high gain, no full mix. Given perfect notes it finds the string 72 % of the time, so missed notes cost 18 points.
- [Noise2Fret](https://arxiv.org/abs/2608.30854) reports 84.5 % on GuitarSet and 79.5 % on GOAT. It trains on the same set it is tested on and is told where notes start, so the two figures cannot be compared.
- No string, fret and start figure was found for Guitar-TECHS, for high-gain guitar or for full mixes.
- Notes only, high gain: [78.9 %](https://arxiv.org/abs/2504.07406) on EGDB-PG, against 84.0 % at low gain.

Our goals of 85 % and 80 % are therefore well above anything published. Passing the rivals is a separate question, and nobody has published their score.

What helped most:

| Trick | Gain |
|---|---|
| Sending other clean guitar recordings through many amps | 54.6 to 78.9 on high-gain notes |
| Setting every clip to the same loudness | 10 to 13 points when data is scarce |
| Choosing strings from the notes **and** the sound | 72, against 67 from notes and 58 from sound |
| Punishing impossible hand positions | 5.5 points on GOAT |
| Fine-tuning a note model with added noise | 75 to 81 on notes |

## What to build

**On 4 processor cores:** one small network, 1 to 3 million weights, run on a fixed-loudness spectrogram. For each string: does a note start, which fret sounds. Then a search for the cheapest hand movement, which already exists in the engine. Train on GuitarSet, Guitar-TECHS and EGFxSet sent through random distortion and cabinets, detuned down to drop A, half of it under drums and bass. Our estimate: one to three days a run.

**With a rented card:** an RTX 3090 costs [$0.50 an hour](https://www.runpod.io/pricing), €0.47. The same run takes a few hours, so 100 hours, **about €50**, buys some 20 tries and room for the 27 GB sample of EGDB-PG. Hours are our estimate, not a measurement. Worth it as soon as a small run on the processor learns at all.

## Law, in short

Facts, not advice. Ask a lawyer before charging.

- France lets a person copy a published work "from a lawful source", strictly for private use and not for a group ([article L122-5, 2°, quoted here](https://consultation.avocat.fr/blog/murielle-isabelle-cahen/article-39789-qu-est-ce-qu-une-copie-privee.html); Légifrance itself could not be opened).
- The EU rule covers copies "made by a natural person for private use and for ends that are neither directly nor indirectly commercial" ([directive 2001/29, article 5(2)(b)](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32001L0029)). The neighbouring rule for paper copies leaves out sheet music.
- A company that stores private copies for people and takes part in making them may fall outside that rule: [VCAST, C-265/16](https://merlin.obs.coe.int/article/8093), about TV recordings. Tabs kept on the player's device are safer than tabs on our server.
- Sharing tabs of known songs needs the publishers. Songsterr [says](https://www.songsterr.com/help) it licenses its tabs from rights holders. In France [SEAM](https://www.seamfrance.fr/) handles photocopies and some digital uses of printed music; whether it covers a product like this is not known.
- Training on lawfully opened works is allowed unless the owner has reserved it ([directive 2019/790, article 4](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0790)). Songsterr [has](https://www.songsterr.com/ai.txt).

So: no public library, no shared tab of somebody else's song, no fetching from YouTube. Each player brings a recording they own.
