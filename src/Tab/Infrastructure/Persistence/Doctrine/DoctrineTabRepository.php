<?php

declare(strict_types=1);

namespace App\Tab\Infrastructure\Persistence\Doctrine;

use App\Shared\Infrastructure\Persistence\Doctrine\OwnerScope;
use App\Tab\Domain\Tab;
use App\Tab\Domain\TabRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Uid\Ulid;

final readonly class DoctrineTabRepository implements TabRepository
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private OwnerScope $scope,
    ) {
    }

    public function add(Tab $tab): void
    {
        $this->entityManager->persist($tab);
    }

    public function get(Ulid $id): Tab
    {
        return $this->scope->get(Tab::class, $id, 'tab');
    }

    public function remove(Tab $tab): void
    {
        $this->entityManager->remove($tab);
    }
}
