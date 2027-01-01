<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class TabNameRequired extends InvalidTab
{
    public function __construct()
    {
        parent::__construct('tab.name_required');
    }
}
