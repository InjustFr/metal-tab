<?php

declare(strict_types=1);

namespace App\Tab\Domain;

use App\Tab\Domain\Exception\PitchOutOfRange;
use App\Tab\Domain\Exception\StringCountOutOfRange;

final readonly class Tuning
{
    private const int MIN_STRINGS = 6;
    private const int MAX_STRINGS = 8;
    private const int HIGHEST_PITCH = 127;

    /** @param list<int> $pitches */
    public function __construct(public array $pitches)
    {
        if (\count($pitches) < self::MIN_STRINGS || \count($pitches) > self::MAX_STRINGS) {
            throw new StringCountOutOfRange(self::MIN_STRINGS, self::MAX_STRINGS);
        }
        if (min($pitches) < 0 || max($pitches) > self::HIGHEST_PITCH) {
            throw new PitchOutOfRange(self::HIGHEST_PITCH);
        }
    }

    public function hasString(int $string): bool
    {
        return isset($this->pitches[$string - 1]);
    }
}
