<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class BendOutOfRange extends InvalidTab
{
    public function __construct()
    {
        parent::__construct('tab.bend_out_of_range');
    }
}
