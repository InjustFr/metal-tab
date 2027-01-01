<?php

declare(strict_types=1);

namespace App\Tests\Functional\Shared\Infrastructure\Persistence;

use App\Shared\Application\Transaction;
use App\Shared\Infrastructure\Persistence\Doctrine\RequestTransaction;
use App\Tests\Support\ActsAsUser;
use Doctrine\DBAL\Connection;
use Doctrine\Persistence\ManagerRegistry;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\HttpKernel\HttpKernelInterface;

final class RequestTransactionTest extends KernelTestCase
{
    use ActsAsUser;

    public function testACommitThatFailsIsRolledBackAndRaised(): void
    {
        $container = self::getContainer();
        $connection = $container->get(Connection::class);
        $kernel = $container->get('http_kernel');
        $member = self::createMember();
        $failing = new class implements Transaction {
            public function saveChanges(): void
            {
                throw new \RuntimeException('flush failed');
            }
        };
        $listener = new RequestTransaction($connection, $failing, $container->get(ManagerRegistry::class));
        $request = Request::create('/api/anything', 'POST');
        $listener->begin(new RequestEvent($kernel, $request, HttpKernelInterface::MAIN_REQUEST));
        $connection->executeStatement('UPDATE app_user SET email = ? WHERE id = ?', ['changed@metal-tab.test', $member->id()->toRfc4122()]);

        try {
            $listener->commit(new ResponseEvent($kernel, $request, HttpKernelInterface::MAIN_REQUEST, new Response()));
            self::fail('The commit failure should reach the kernel.');
        } catch (\RuntimeException $failure) {
            self::assertSame('flush failed', $failure->getMessage());
        }

        self::assertFalse($connection->isTransactionActive());
        self::assertSame($member->email(), $connection->fetchOne('SELECT email FROM app_user WHERE id = ?', [$member->id()->toRfc4122()]));
    }
}
