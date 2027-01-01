<?php

declare(strict_types=1);

namespace App\Tab\Domain;

use App\Tab\Domain\Exception\BendOutOfRange;
use App\Tab\Domain\Exception\ConfidenceOutOfRange;
use App\Tab\Domain\Exception\FretOutOfRange;
use App\Tab\Domain\Exception\NoteWithoutDuration;

final readonly class Note
{
    public const int HIGHEST_FRET = 24;

    public function __construct(
        public float $start,
        public float $end,
        public int $string,
        public int $fret,
        public bool $palmMuted,
        public float $bend,
        public float $confidence,
    ) {
        if ($start < 0 || $end <= $start) {
            throw new NoteWithoutDuration();
        }
        if ($fret < 0 || $fret > self::HIGHEST_FRET) {
            throw new FretOutOfRange(self::HIGHEST_FRET);
        }
        if ($bend < 0) {
            throw new BendOutOfRange();
        }
        if ($confidence < 0 || $confidence > 1) {
            throw new ConfidenceOutOfRange();
        }
    }

    /** @return array{start: float, end: float, string: int, fret: int, palmMuted: bool, bend: float, confidence: float} */
    public function values(): array
    {
        return ['start' => $this->start, 'end' => $this->end, 'string' => $this->string, 'fret' => $this->fret, 'palmMuted' => $this->palmMuted, 'bend' => $this->bend, 'confidence' => $this->confidence];
    }
}
