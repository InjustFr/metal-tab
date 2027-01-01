<?php

declare(strict_types=1);

namespace App\Tab\Infrastructure\Persistence\Doctrine;

use App\Shared\Infrastructure\Persistence\Doctrine\OwnerScope;
use App\Tab\Application\TabCard;
use App\Tab\Application\TabCards;
use App\Tab\Domain\Tab;
use Symfony\Component\Uid\Ulid;

final readonly class DoctrineTabCards implements TabCards
{
    public function __construct(private OwnerScope $scope)
    {
    }

    public function newestFirst(): array
    {
        /** @var list<array{id: Ulid, name: string, tuning: list<int>, noteCount: int, updatedAt: \DateTimeImmutable}> $cards */
        $cards = $this->scope
            ->select(Tab::class, 'tab', 'tab.id, tab.name, tab.tuning, tab.noteCount, tab.updatedAt')
            ->orderBy('tab.updatedAt', 'DESC')
            ->addOrderBy('tab.id', 'DESC')
            ->getQuery()
            ->getArrayResult();

        return array_map(static fn (array $card): TabCard => new TabCard(...$card), $cards);
    }
}
