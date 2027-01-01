<?php

declare(strict_types=1);

namespace App\Tab\Application;

interface TabCards
{
    /** @return list<TabCard> */
    public function newestFirst(): array;
}
