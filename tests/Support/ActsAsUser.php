<?php

declare(strict_types=1);

namespace App\Tests\Support;

use App\Identity\Domain\Email;
use App\Identity\Domain\User;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Uid\Ulid;

trait ActsAsUser
{
    protected static function createMember(?string $email = null): User
    {
        $entityManager = self::getContainer()->get(EntityManagerInterface::class);
        $id = strtolower((string) new Ulid());
        $user = User::join($id, Email::of($email ?? \sprintf('%s@metal-tab.test', $id)), TestMoment::get());
        $entityManager->persist($user);
        $entityManager->flush();

        return $user;
    }

    protected static function openTransaction(): void
    {
        $connection = self::getContainer()->get(Connection::class);
        if (!$connection->isTransactionActive()) {
            $connection->beginTransaction();
        }
    }
}
