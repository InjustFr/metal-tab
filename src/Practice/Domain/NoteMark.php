<?php

declare(strict_types=1);

namespace App\Practice\Domain;

final readonly class NoteMark
{
    public function __construct(
        public int $noteIndex,
        public Mark $mark,
        public bool $unsure,
        public ?float $deviationMs,
        public ?int $heardPitch,
        public ?int $heardString,
        public float $confidence,
    ) {
    }

    /** @return array<string, mixed> */
    public function values(): array
    {
        return ['noteIndex' => $this->noteIndex, 'mark' => $this->mark, 'unsure' => $this->unsure, 'deviationMs' => $this->deviationMs, 'heardPitch' => $this->heardPitch, 'heardString' => $this->heardString, 'confidence' => $this->confidence];
    }
}
