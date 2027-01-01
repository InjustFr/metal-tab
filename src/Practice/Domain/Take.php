<?php

declare(strict_types=1);

namespace App\Practice\Domain;

use App\Identity\Domain\User;
use App\Practice\Domain\Exception\NoteMarkedTwice;
use App\Practice\Domain\Exception\SpeedOutOfRange;
use App\Practice\Domain\Exception\UnknownNote;
use App\Tab\Domain\Tab;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UlidType;
use Symfony\Component\Uid\Ulid;

#[ORM\Entity]
class Take
{
    private const int FASTEST = 2;

    #[ORM\Id]
    #[ORM\Column(type: UlidType::NAME, unique: true)]
    private Ulid $id;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Tab $tab;

    #[ORM\Column(type: 'datetime_immutable')]
    private \DateTimeImmutable $playedAt;

    #[ORM\Column]
    private float $speed;

    #[ORM\Column]
    private float $latency;

    /** @var list<array<string, mixed>> */
    #[ORM\Column(type: 'json')]
    private array $marks;

    /** @var list<array<string, mixed>> */
    #[ORM\Column(type: 'json')]
    private array $extras;

    /** @var array<string, int|float|null> */
    #[ORM\Column(type: 'json')]
    private array $summary;

    /**
     * @param list<NoteMark>  $marks
     * @param list<ExtraNote> $extras
     */
    public function __construct(User $owner, Tab $tab, \DateTimeImmutable $playedAt, float $speed, float $latency, array $marks, array $extras)
    {
        if ($speed <= 0 || $speed > self::FASTEST) {
            throw new SpeedOutOfRange(self::FASTEST);
        }
        $this->refuseForeignMarks($tab, $marks);

        $this->id = new Ulid();
        $this->owner = $owner;
        $this->tab = $tab;
        $this->playedAt = $playedAt;
        $this->speed = $speed;
        $this->latency = $latency;
        $this->marks = array_map(static fn (NoteMark $mark): array => $mark->values(), $marks);
        $this->extras = array_map(static fn (ExtraNote $extra): array => $extra->values(), $extras);
        $this->summary = TakeSummary::of($marks, $extras);
    }

    /** @param list<NoteMark> $marks */
    private function refuseForeignMarks(Tab $tab, array $marks): void
    {
        $marked = [];
        foreach ($marks as $mark) {
            if ($mark->noteIndex < 0 || $mark->noteIndex >= $tab->noteCount()) {
                throw new UnknownNote($mark->noteIndex);
            }
            if (isset($marked[$mark->noteIndex])) {
                throw new NoteMarkedTwice($mark->noteIndex);
            }
            $marked[$mark->noteIndex] = true;
        }
    }
}
