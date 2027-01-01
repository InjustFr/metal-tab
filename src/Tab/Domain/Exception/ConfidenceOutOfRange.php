<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class ConfidenceOutOfRange extends InvalidTab
{
    public function __construct()
    {
        parent::__construct('tab.confidence_out_of_range');
    }
}
