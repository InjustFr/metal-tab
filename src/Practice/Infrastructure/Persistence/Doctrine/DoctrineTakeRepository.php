<?php

declare(strict_types=1);

namespace App\Practice\Infrastructure\Persistence\Doctrine;

use App\Practice\Domain\Take;
use App\Practice\Domain\TakeRepository;
use Doctrine\ORM\EntityManagerInterface;

final readonly class DoctrineTakeRepository implements TakeRepository
{
    public function __construct(private EntityManagerInterface $entityManager)
    {
    }

    public function add(Take $take): void
    {
        $this->entityManager->persist($take);
    }
}
