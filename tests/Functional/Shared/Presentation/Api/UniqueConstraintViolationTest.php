<?php

declare(strict_types=1);

namespace App\Tests\Functional\Shared\Presentation\Api;

use App\Tests\Support\FailOnResponse;
use App\Tests\Support\Json;
use App\Tests\Support\SignsInClient;
use Doctrine\DBAL\Driver\AbstractException;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use PHPUnit\Framework\Attributes\TestWith;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class UniqueConstraintViolationTest extends WebTestCase
{
    use SignsInClient;

    #[TestWith(['fr', 'Conflit', 'Cet élément existe déjà : rechargez la page et réessayez.'])]
    #[TestWith(['en', 'Conflict', 'This item already exists: reload the page and try again.'])]
    public function testADuplicateAnswersA409WithATranslatedDetail(string $language, string $title, string $detail): void
    {
        $client = self::signedInClient();

        $client->jsonRequest('GET', '/api/tabs', server: ['HTTP_ACCEPT_LANGUAGE' => $language, FailOnResponse::FAILURE => new \RuntimeException('flush failed', 0, self::violation())]);

        self::assertResponseStatusCodeSame(409);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        self::assertSame(['title' => $title, 'status' => 409, 'detail' => $detail], Json::decode((string) $client->getResponse()->getContent()));
    }

    private static function violation(): UniqueConstraintViolationException
    {
        $driver = new class('duplicate key value violates unique constraint', '23505') extends AbstractException {
        };

        return new UniqueConstraintViolationException($driver, null);
    }
}
