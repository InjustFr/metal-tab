<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Api;

use App\Tab\Domain\Note;

final readonly class NotePayload
{
    public function __construct(
        public float $start,
        public float $end,
        public int $string,
        public int $fret,
        public bool $palmMuted,
        public float $bend,
        public float $confidence,
    ) {
    }

    public function note(): Note
    {
        return new Note($this->start, $this->end, $this->string, $this->fret, $this->palmMuted, $this->bend, $this->confidence);
    }
}
