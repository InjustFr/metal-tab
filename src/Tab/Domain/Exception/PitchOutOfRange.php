<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class PitchOutOfRange extends InvalidTab
{
    public function __construct(int $max)
    {
        parent::__construct('tab.pitch_out_of_range', ['max' => $max]);
    }
}
