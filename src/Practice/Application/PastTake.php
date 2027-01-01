<?php

declare(strict_types=1);

namespace App\Practice\Application;

use Symfony\Component\Uid\Ulid;

final readonly class PastTake
{
    /** @param array<string, int|float|null> $summary */
    public function __construct(
        public Ulid $id,
        public \DateTimeImmutable $playedAt,
        public float $speed,
        public array $summary,
    ) {
    }
}
