<?php

declare(strict_types=1);

namespace App\Tests\Functional\Tab\Application;

use App\Identity\Infrastructure\Security\SecurityUser;
use App\Shared\Domain\Exception\NotFound;
use App\Tab\Application\DeleteTab\DeleteTabHandler;
use App\Tests\Support\ActsAsUser;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;
use Symfony\Component\Security\Core\Authentication\Token\UsernamePasswordToken;
use Symfony\Component\Uid\Ulid;

final class UnknownTabTest extends KernelTestCase
{
    use ActsAsUser;

    public function testATabThatDoesNotExistIsRefused(): void
    {
        self::openTransaction();
        self::getContainer()->get(TokenStorageInterface::class)->setToken(new UsernamePasswordToken(SecurityUser::fromUser(self::createMember()), 'main'));
        $id = new Ulid();

        $this->expectExceptionObject(new NotFound('tab', (string) $id));

        self::getContainer()->get(DeleteTabHandler::class)($id);
    }
}
