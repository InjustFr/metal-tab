<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class NoteWithoutDuration extends InvalidTab
{
    public function __construct()
    {
        parent::__construct('tab.note_without_duration');
    }
}
