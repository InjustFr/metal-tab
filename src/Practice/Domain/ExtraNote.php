<?php

declare(strict_types=1);

namespace App\Practice\Domain;

final readonly class ExtraNote
{
    public function __construct(
        public float $start,
        public int $pitch,
        public float $confidence,
    ) {
    }

    /** @return array<string, mixed> */
    public function values(): array
    {
        return ['start' => $this->start, 'pitch' => $this->pitch, 'confidence' => $this->confidence];
    }
}
