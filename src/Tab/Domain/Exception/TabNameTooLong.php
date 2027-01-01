<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class TabNameTooLong extends InvalidTab
{
    public function __construct(int $max)
    {
        parent::__construct('tab.name_too_long', ['max' => $max]);
    }
}
