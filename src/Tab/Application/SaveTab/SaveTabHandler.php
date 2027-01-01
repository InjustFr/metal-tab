<?php

declare(strict_types=1);

namespace App\Tab\Application\SaveTab;

use App\Identity\Application\CurrentUser;
use App\Tab\Domain\Note;
use App\Tab\Domain\Tab;
use App\Tab\Domain\TabRepository;
use App\Tab\Domain\Tuning;
use Psr\Clock\ClockInterface;
use Symfony\Component\Uid\Ulid;

final readonly class SaveTabHandler
{
    public function __construct(
        private TabRepository $tabs,
        private CurrentUser $user,
        private ClockInterface $clock,
    ) {
    }

    /** @param list<Note> $notes */
    public function __invoke(string $name, Tuning $tuning, array $notes): Ulid
    {
        $tab = new Tab($this->user->get(), $name, $tuning, $notes, $this->clock->now());
        $this->tabs->add($tab);

        return $tab->id();
    }
}
