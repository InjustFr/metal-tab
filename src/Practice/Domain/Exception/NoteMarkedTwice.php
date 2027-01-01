<?php

declare(strict_types=1);

namespace App\Practice\Domain\Exception;

final class NoteMarkedTwice extends InvalidTake
{
    public function __construct(int $note)
    {
        parent::__construct('practice.note_marked_twice', ['note' => $note]);
    }
}
