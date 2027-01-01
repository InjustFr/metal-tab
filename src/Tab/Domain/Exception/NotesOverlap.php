<?php

declare(strict_types=1);

namespace App\Tab\Domain\Exception;

final class NotesOverlap extends InvalidTab
{
    public function __construct(int $string)
    {
        parent::__construct('tab.notes_overlap', ['string' => $string]);
    }
}
