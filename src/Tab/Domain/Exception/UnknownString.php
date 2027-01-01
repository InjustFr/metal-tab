<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class UnknownString extends InvalidTab
{
    public function __construct(int $string)
    {
        parent::__construct('tab.unknown_string', ['string' => $string]);
    }
}
