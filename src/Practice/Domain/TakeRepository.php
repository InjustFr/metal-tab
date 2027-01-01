<?php

declare(strict_types=1);

namespace App\Practice\Domain;

interface TakeRepository
{
    public function add(Take $take): void;
}
