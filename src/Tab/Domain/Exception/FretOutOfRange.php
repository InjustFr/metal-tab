<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class FretOutOfRange extends InvalidTab
{
    public function __construct(int $max)
    {
        parent::__construct('tab.fret_out_of_range', ['max' => $max]);
    }
}
