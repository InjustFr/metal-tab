<?php

declare(strict_types=1);

namespace App\Practice\Presentation\Api;

use App\Practice\Domain\ExtraNote;
use App\Practice\Domain\NoteMark;
use Symfony\Component\Validator\Constraints as Assert;

final readonly class TakePayload
{
    private const int MAX_NOTES = 20000;

    /**
     * @param list<NoteMark>  $marks
     * @param list<ExtraNote> $extras
     */
    public function __construct(
        public float $speed,
        public float $latency,
        #[Assert\Count(max: self::MAX_NOTES)]
        public array $marks,
        #[Assert\Count(max: self::MAX_NOTES)]
        public array $extras,
    ) {
    }
}
