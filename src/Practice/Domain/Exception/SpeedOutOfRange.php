<?php

declare(strict_types=1);

namespace App\Practice\Domain\Exception;

final class SpeedOutOfRange extends InvalidTake
{
    public function __construct(int $max)
    {
        parent::__construct('practice.speed_out_of_range', ['max' => $max]);
    }
}
