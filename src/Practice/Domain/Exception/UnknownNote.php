<?php

declare(strict_types=1);

namespace App\Practice\Domain\Exception;

final class UnknownNote extends InvalidTake
{
    public function __construct(int $note)
    {
        parent::__construct('practice.unknown_note', ['note' => $note]);
    }
}
