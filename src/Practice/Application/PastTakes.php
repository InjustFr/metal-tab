<?php

declare(strict_types=1);

namespace App\Practice\Application;

use App\Tab\Domain\Tab;

interface PastTakes
{
    /** @return list<PastTake> */
    public function newestFirst(Tab $tab): array;
}
