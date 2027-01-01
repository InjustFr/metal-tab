<?php

declare(strict_types=1);

namespace App\Tests\Functional\Tab\Presentation\Api;

use App\Identity\Infrastructure\Security\SecurityUser;
use App\Tests\Support\Json;
use App\Tests\Support\SavesTabs;
use Doctrine\DBAL\Connection;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\Clock\Test\ClockSensitiveTrait;

final class TabApiTest extends WebTestCase
{
    use ClockSensitiveTrait;
    use SavesTabs;

    public function testASavedTabOpensAsItWasSaved(): void
    {
        $client = self::signedInClient();
        $id = self::saveRiff($client);

        $client->jsonRequest('GET', '/api/tabs/'.$id);

        self::assertResponseIsSuccessful();
        self::assertEquals(['id' => $id, 'name' => 'Riff', 'tab' => self::RIFF], self::answer($client));
    }

    public function testMyTabsListTheLastCorrectedFirst(): void
    {
        $client = self::signedInClient();
        $first = self::saveRiff($client, 'First');
        $second = self::saveRiff($client, 'Second');
        $client->jsonRequest('GET', '/api/tabs');
        self::assertSame([$second, $first], array_column(self::answer($client), 'id'));

        self::mockTime('+1 minute');
        $client->jsonRequest('PUT', '/api/tabs/'.$first, ['tuning' => [64, 59, 55, 50, 45, 40], 'notes' => []]);
        self::assertResponseStatusCodeSame(204);
        $client->jsonRequest('GET', '/api/tabs');

        $cards = self::answer($client);
        self::assertSame([$first, $second], array_column($cards, 'id'));
        self::assertSame(['First', [64, 59, 55, 50, 45, 40], 0], [Json::at($cards, 0, 'name'), Json::at($cards, 0, 'tuning'), Json::at($cards, 0, 'noteCount')]);
        self::assertSame(2, Json::at($cards, 1, 'noteCount'));
    }

    public function testATabIsRenamed(): void
    {
        $client = self::signedInClient();
        $id = self::saveRiff($client);

        $client->jsonRequest('PUT', '/api/tabs/'.$id.'/name', ['name' => 'Chorus']);
        self::assertResponseStatusCodeSame(204);

        $client->jsonRequest('GET', '/api/tabs/'.$id);
        self::assertSame('Chorus', Json::string(self::answer($client), 'name'));
    }

    public function testADeletedTabIsGoneWithItsTakes(): void
    {
        $client = self::signedInClient();
        $id = self::saveRiff($client);
        $client->jsonRequest('POST', '/api/tabs/'.$id.'/takes', ['speed' => 1, 'latency' => 0, 'marks' => [], 'extras' => []]);

        $client->jsonRequest('DELETE', '/api/tabs/'.$id);
        self::assertResponseStatusCodeSame(204);

        $client->jsonRequest('GET', '/api/tabs/'.$id);
        self::assertResponseStatusCodeSame(404);
        self::assertSame(0, self::getContainer()->get(Connection::class)->fetchOne('SELECT COUNT(*) FROM take'));
    }

    /** @param array<string, mixed> $payload */
    #[DataProvider('tabRequests')]
    public function testATabIsPrivateToItsMaker(string $method, string $path, array $payload): void
    {
        $client = self::signedInClient();
        $id = self::saveRiff($client);
        $client->loginUser(SecurityUser::fromUser(self::createMember()));

        $client->jsonRequest($method, '/api/tabs/'.$id.$path, $payload);
        self::assertResponseStatusCodeSame(404);

        $client->jsonRequest('GET', '/api/tabs');
        self::assertSame([], self::answer($client));
    }

    /** @return iterable<string, array{string, string, array<string, mixed>}> */
    public static function tabRequests(): iterable
    {
        yield 'open' => ['GET', '', []];
        yield 'correct' => ['PUT', '', self::RIFF];
        yield 'rename' => ['PUT', '/name', ['name' => 'Mine']];
        yield 'delete' => ['DELETE', '', []];
        yield 'list takes' => ['GET', '/takes', []];
        yield 'record a take' => ['POST', '/takes', ['speed' => 1, 'latency' => 0, 'marks' => [], 'extras' => []]];
    }

    public function testAnImpossibleTabIsRefusedInTheLanguageOfThePlayer(): void
    {
        $client = self::signedInClient();

        $client->jsonRequest('POST', '/api/tabs', ['name' => 'Riff', 'tuning' => [64], 'notes' => []], ['HTTP_ACCEPT_LANGUAGE' => 'fr']);

        self::assertResponseStatusCodeSame(422);
        self::assertSame('Un accordage a de 6 à 8 cordes.', Json::string(self::answer($client), 'detail'));
    }

    public function testAMalformedNoteIsRefused(): void
    {
        $client = self::signedInClient();

        $client->jsonRequest('POST', '/api/tabs', ['name' => 'Riff', 'tuning' => [64, 59, 55, 50, 45, 40], 'notes' => [['start' => 'soon']]]);

        self::assertResponseStatusCodeSame(422);
    }
}
