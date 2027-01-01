<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Api;

use App\Tab\Domain\Note;
use App\Tab\Domain\Tuning;
use Symfony\Component\Validator\Constraints as Assert;

final readonly class TabPayload
{
    public const int MAX_NOTES = 20000;

    /**
     * @param list<int>         $tuning
     * @param list<NotePayload> $notes
     */
    public function __construct(
        public array $tuning,
        #[Assert\Count(max: self::MAX_NOTES)]
        public array $notes,
    ) {
    }

    public function tuning(): Tuning
    {
        return new Tuning($this->tuning);
    }

    /** @return list<Note> */
    public function notes(): array
    {
        return array_map(static fn (NotePayload $note): Note => $note->note(), $this->notes);
    }
}
