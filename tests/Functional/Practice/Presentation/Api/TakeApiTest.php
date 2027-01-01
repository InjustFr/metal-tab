<?php

declare(strict_types=1);

namespace App\Tests\Functional\Practice\Presentation\Api;

use App\Tests\Support\Json;
use App\Tests\Support\SavesTabs;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class TakeApiTest extends WebTestCase
{
    use SavesTabs;

    public function testRecordedTakesAreListedNewestFirstWithTheirMarksCounted(): void
    {
        $client = self::signedInClient();
        $id = self::saveRiff($client);
        $extra = ['start' => 0.5, 'pitch' => 52, 'confidence' => 0.9];
        self::record($client, $id, 0.5, [self::mark(0, 'right'), self::mark(1, 'late')], [$extra]);
        self::record($client, $id, 1, [self::mark(0, 'right')], []);

        $client->jsonRequest('GET', '/api/tabs/'.$id.'/takes');

        $takes = self::answer($client);
        self::assertEquals([1, 0.5], array_column($takes, 'speed'));
        self::assertEquals(['right' => 1, 'early' => 0, 'late' => 1, 'wrong' => 0, 'missed' => 0, 'unsure' => 0, 'extra' => 1, 'share' => 0.5], Json::at($takes, 1, 'summary'));
        self::assertNotFalse(strtotime(Json::string($takes, 0, 'playedAt')));
    }

    public function testTheMarksAreKeptAsTheyWereHeard(): void
    {
        $client = self::signedInClient();
        $id = self::saveRiff($client);
        self::record($client, $id, 1, [self::mark(1, 'late')], []);

        $marks = self::getContainer()->get(Connection::class)->fetchOne('SELECT marks FROM take');

        self::assertIsString($marks);
        self::assertEquals([self::mark(1, 'late')], Json::decode($marks));
    }

    public function testAnUnknownMarkIsRefused(): void
    {
        $client = self::signedInClient();
        $id = self::saveRiff($client);

        $client->jsonRequest('POST', '/api/tabs/'.$id.'/takes', ['speed' => 1, 'latency' => 0, 'marks' => [self::mark(0, 'sloppy')], 'extras' => []]);

        self::assertResponseStatusCodeSame(422);
    }

    /**
     * @param list<array<string, mixed>> $marks
     * @param list<array<string, mixed>> $extras
     */
    private static function record(KernelBrowser $client, string $id, float $speed, array $marks, array $extras): void
    {
        $client->jsonRequest('POST', '/api/tabs/'.$id.'/takes', ['speed' => $speed, 'latency' => 0.08, 'marks' => $marks, 'extras' => $extras]);
        self::assertResponseStatusCodeSame(204);
    }

    /** @return array<string, mixed> */
    private static function mark(int $note, string $mark): array
    {
        return ['noteIndex' => $note, 'mark' => $mark, 'unsure' => false, 'deviationMs' => 62.5, 'heardPitch' => 52, 'heardString' => null, 'confidence' => 0.9];
    }
}
