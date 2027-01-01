<?php

declare(strict_types=1);

namespace App\Practice\Application\RecordTake;

use App\Identity\Application\CurrentUser;
use App\Practice\Domain\ExtraNote;
use App\Practice\Domain\NoteMark;
use App\Practice\Domain\Take;
use App\Practice\Domain\TakeRepository;
use App\Tab\Domain\TabRepository;
use Psr\Clock\ClockInterface;
use Symfony\Component\Uid\Ulid;

final readonly class RecordTakeHandler
{
    public function __construct(
        private TabRepository $tabs,
        private TakeRepository $takes,
        private CurrentUser $user,
        private ClockInterface $clock,
    ) {
    }

    /**
     * @param list<NoteMark>  $marks
     * @param list<ExtraNote> $extras
     */
    public function __invoke(Ulid $tab, float $speed, float $latency, array $marks, array $extras): void
    {
        $this->takes->add(new Take($this->user->get(), $this->tabs->get($tab), $this->clock->now(), $speed, $latency, $marks, $extras));
    }
}
