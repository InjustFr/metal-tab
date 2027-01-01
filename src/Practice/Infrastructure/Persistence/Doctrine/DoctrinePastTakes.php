<?php

declare(strict_types=1);

namespace App\Practice\Infrastructure\Persistence\Doctrine;

use App\Practice\Application\PastTake;
use App\Practice\Application\PastTakes;
use App\Practice\Domain\Take;
use App\Shared\Infrastructure\Persistence\Doctrine\OwnerScope;
use App\Tab\Domain\Tab;
use Symfony\Bridge\Doctrine\Types\UlidType;
use Symfony\Component\Uid\Ulid;

final readonly class DoctrinePastTakes implements PastTakes
{
    public function __construct(private OwnerScope $scope)
    {
    }

    public function newestFirst(Tab $tab): array
    {
        /** @var list<array{id: Ulid, playedAt: \DateTimeImmutable, speed: float, summary: array<string, int|float|null>}> $takes */
        $takes = $this->scope
            ->select(Take::class, 'take', 'take.id, take.playedAt, take.speed, take.summary')
            ->andWhere('take.tab = :tab')
            ->setParameter('tab', $tab->id(), UlidType::NAME)
            ->orderBy('take.playedAt', 'DESC')
            ->addOrderBy('take.id', 'DESC')
            ->getQuery()
            ->getArrayResult();

        return array_map(static fn (array $take): PastTake => new PastTake(...$take), $takes);
    }
}
