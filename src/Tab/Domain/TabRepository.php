<?php

declare(strict_types=1);

namespace App\Tab\Domain;

use Symfony\Component\Uid\Ulid;

interface TabRepository
{
    public function add(Tab $tab): void;

    public function get(Ulid $id): Tab;

    public function remove(Tab $tab): void;
}
