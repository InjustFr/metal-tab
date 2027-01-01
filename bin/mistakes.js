const ALTERED_SHARE = 0.1;
const KINDS = ['shift', 'fret', 'remove', 'add'];
const SAME_MOMENT = 0.1;

export function createRandom(seed) {
    let state = seed + 1;
    return () => {
        state = (state * 48_271) % 2_147_483_647;
        return state / 2_147_483_647;
    };
}

function between(random, low, high) {
    return low + random() * (high - low);
}

function momentsOf(notes) {
    return notes.reduce((moments, note) => {
        const last = moments.at(-1);
        if (last && note.start - last[0].start <= 0.05) {
            last.push(note);
        } else {
            moments.push([note]);
        }
        return moments;
    }, []);
}

const pitchOf = (tuning, { string, fret }) => tuning[string - 1] + fret;

function shifted(moment, before, after, random) {
    const size = between(random, 0.08, 0.2) * (random() < 0.5 ? -1 : 1);
    const room = size < 0 ? moment[0].start - before : after - moment[0].start;
    const move = Math.abs(size) < room * 0.6 ? size : -size;
    const otherRoom = move < 0 ? moment[0].start - before : after - moment[0].start;
    return Math.abs(move) < otherRoom * 0.6
        ? moment.map((note) => ({ ...note, start: note.start + move, end: note.end + move, mistake: move < 0 ? 'late' : 'early' }))
        : moment;
}

function refretted(moment, random) {
    const chosen = Math.floor(random() * moment.length);
    const change = (1 + Math.floor(random() * 4)) * (random() < 0.5 ? -1 : 1);
    return moment.map((note, index) => (index === chosen
        ? { ...note, fret: note.fret + change < 0 ? note.fret - change : note.fret + change, mistake: 'wrong' }
        : note));
}

function withAdded(moment, after, random) {
    const start = moment[0].start + (after - moment[0].start) / 2;
    return after - moment[0].start < 0.3
        ? moment
        : [...moment, { ...moment[0], start, end: start + 0.1, fret: Math.floor(random() * 13), mistake: 'missed' }];
}

export function withMistakes({ tuning, notes }, random) {
    const moments = momentsOf([...notes].sort((a, b) => a.start - b.start));
    const removed = [];
    const altered = moments.flatMap((moment, index) => {
        if (random() >= ALTERED_SHARE) {
            return moment;
        }
        const before = moments[index - 1]?.[0].start ?? -1;
        const after = moments[index + 1]?.[0].start ?? moment[0].start + 1;
        const kind = KINDS[Math.floor(random() * KINDS.length)];
        if (kind === 'shift') {
            return shifted(moment, before, after, random);
        }
        if (kind === 'fret') {
            return refretted(moment, random);
        }
        if (kind === 'add') {
            return withAdded(moment, after, random);
        }
        removed.push({ start: moment[0].start, pitch: pitchOf(tuning, moment[0]) });
        return moment.slice(1);
    });
    return { tab: { tuning, notes: altered.sort((a, b) => a.start - b.start) }, removed };
}

export function countMarks({ tab, removed }, { marks, extras }, count) {
    marks.forEach(({ noteIndex, mark, unsure }) => {
        const { mistake } = tab.notes[noteIndex];
        const verdict = unsure ? 'unsure' : mark;
        count(mistake ? `${mistake} → ${verdict}` : `played right → ${verdict}`);
    });
    const caught = removed.filter(({ start, pitch }) =>
        extras.some((extra) => extra.pitch === pitch && Math.abs(extra.start - start) <= SAME_MOMENT));
    caught.forEach(() => count('extra → extra'));
    removed.slice(caught.length).forEach(() => count('extra → nothing'));
    Array.from({ length: extras.length - caught.length }).forEach(() => count('nothing → extra'));
}

export function coachSummary(counts) {
    const sum = (test) => Object.entries(counts).filter(([name]) => test(...name.split(' → '))).reduce((total, [, value]) => total + value, 0);
    const isMistake = (truth) => !['played right', 'nothing'].includes(truth);
    const caught = (truth, verdict) => isMistake(truth) && !['right', 'nothing', 'unsure'].includes(verdict);
    const falseMark = (truth, verdict) => !isMistake(truth) && !['right', 'unsure'].includes(verdict);
    const mistakes = sum(isMistake);
    const right = sum((truth) => truth === 'played right');
    return {
        mistakes,
        caught: sum(caught) / mistakes,
        unsureMistakes: sum((truth, verdict) => isMistake(truth) && verdict === 'unsure') / mistakes,
        falseMarksPer100: (100 * sum(falseMark)) / right,
        unsurePer100: (100 * sum((truth, verdict) => truth === 'played right' && verdict === 'unsure')) / right,
    };
}
