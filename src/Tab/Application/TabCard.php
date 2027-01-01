<?php

declare(strict_types=1);

namespace App\Tab\Application;

use Symfony\Component\Uid\Ulid;

final readonly class TabCard
{
    /** @param list<int> $tuning */
    public function __construct(
        public Ulid $id,
        public string $name,
        public array $tuning,
        public int $noteCount,
        public \DateTimeImmutable $updatedAt,
    ) {
    }
}
