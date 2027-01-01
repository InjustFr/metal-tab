<?php

declare(strict_types=1);

namespace App\Shared\Infrastructure\Persistence\Doctrine;

use App\Identity\Application\CurrentUser;
use App\Identity\Domain\User;
use App\Shared\Domain\Exception\NotFound;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\QueryBuilder;
use Symfony\Bridge\Doctrine\Types\UlidType;
use Symfony\Component\Uid\Ulid;

final readonly class OwnerScope
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private CurrentUser $user,
    ) {
    }

    /** @param class-string $entity */
    public function select(string $entity, string $alias, string $fields): QueryBuilder
    {
        return $this->entityManager->createQueryBuilder()
            ->select($fields)
            ->from($entity, $alias)
            ->where($alias.'.owner = :owner')
            ->setParameter('owner', $this->user->get()->id(), UlidType::NAME);
    }

    /**
     * @template T of object
     *
     * @param class-string<T> $entity
     *
     * @return T
     */
    public function get(string $entity, Ulid $id, string $kind): object
    {
        $found = $this->entityManager->find($entity, $id);
        $owner = null === $found ? null : $this->entityManager->getClassMetadata($entity)->getFieldValue($found, 'owner');

        return null !== $found && $owner instanceof User && $owner->id()->equals($this->user->get()->id()) ? $found : throw new NotFound($kind, (string) $id);
    }
}
