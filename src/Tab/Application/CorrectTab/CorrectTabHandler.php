<?php

declare(strict_types=1);

namespace App\Tab\Application\CorrectTab;

use App\Tab\Domain\Note;
use App\Tab\Domain\TabRepository;
use App\Tab\Domain\Tuning;
use Psr\Clock\ClockInterface;
use Symfony\Component\Uid\Ulid;

final readonly class CorrectTabHandler
{
    public function __construct(
        private TabRepository $tabs,
        private ClockInterface $clock,
    ) {
    }

    /** @param list<Note> $notes */
    public function __invoke(Ulid $id, Tuning $tuning, array $notes): void
    {
        $this->tabs->get($id)->correct($tuning, $notes, $this->clock->now());
    }
}
