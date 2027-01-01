<?php

declare(strict_types=1);

namespace App\Tab\Domain;

use App\Identity\Domain\User;
use App\Tab\Domain\Exception\NotesOverlap;
use App\Tab\Domain\Exception\TabNameRequired;
use App\Tab\Domain\Exception\TabNameTooLong;
use App\Tab\Domain\Exception\UnknownString;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UlidType;
use Symfony\Component\Uid\Ulid;

/** @phpstan-type NoteShape array{start: float|int, end: float|int, string: int, fret: int, palmMuted: bool, bend: float|int, confidence: float|int} */
#[ORM\Entity]
class Tab
{
    private const int NAME_MAX_LENGTH = 120;

    #[ORM\Id]
    #[ORM\Column(type: UlidType::NAME, unique: true)]
    private Ulid $id;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\Column(length: self::NAME_MAX_LENGTH)]
    private string $name;

    /** @var list<int> */
    #[ORM\Column(type: 'json')]
    private array $tuning;

    /** @var list<NoteShape> */
    #[ORM\Column(type: 'json')]
    private array $notes;

    #[ORM\Column]
    private int $noteCount;

    #[ORM\Column(type: 'datetime_immutable')]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(type: 'datetime_immutable')]
    private \DateTimeImmutable $updatedAt;

    /** @param list<Note> $notes */
    public function __construct(User $owner, string $name, Tuning $tuning, array $notes, \DateTimeImmutable $now)
    {
        $this->id = new Ulid();
        $this->owner = $owner;
        $this->createdAt = $now;
        $this->rename($name);
        $this->correct($tuning, $notes, $now);
    }

    public function rename(string $name): void
    {
        $name = trim($name);
        if ('' === $name) {
            throw new TabNameRequired();
        }
        if (mb_strlen($name) > self::NAME_MAX_LENGTH) {
            throw new TabNameTooLong(self::NAME_MAX_LENGTH);
        }

        $this->name = $name;
    }

    /** @param list<Note> $notes */
    public function correct(Tuning $tuning, array $notes, \DateTimeImmutable $now): void
    {
        usort($notes, static fn (Note $a, Note $b): int => $a->start <=> $b->start);
        $this->refuseUnplayable($tuning, $notes);

        $this->tuning = $tuning->pitches;
        $this->notes = array_map(static fn (Note $note): array => $note->values(), $notes);
        $this->noteCount = \count($notes);
        $this->updatedAt = $now;
    }

    public function id(): Ulid
    {
        return $this->id;
    }

    public function name(): string
    {
        return $this->name;
    }

    public function tuning(): Tuning
    {
        return new Tuning($this->tuning);
    }

    /** @return list<Note> */
    public function notes(): array
    {
        return array_map(static fn (array $note): Note => new Note(...$note), $this->notes);
    }

    public function noteCount(): int
    {
        return $this->noteCount;
    }

    /** @param list<Note> $notes */
    private function refuseUnplayable(Tuning $tuning, array $notes): void
    {
        $ends = [];
        foreach ($notes as $note) {
            if (!$tuning->hasString($note->string)) {
                throw new UnknownString($note->string);
            }
            if ($note->start < ($ends[$note->string] ?? 0)) {
                throw new NotesOverlap($note->string);
            }
            $ends[$note->string] = $note->end;
        }
    }
}
