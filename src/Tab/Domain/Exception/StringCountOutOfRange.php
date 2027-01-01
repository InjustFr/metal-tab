<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class StringCountOutOfRange extends InvalidTab
{
    public function __construct(int $min, int $max)
    {
        parent::__construct('tab.string_count_out_of_range', ['min' => $min, 'max' => $max]);
    }
}
