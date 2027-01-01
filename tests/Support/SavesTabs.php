<?php

declare(strict_types=1);

namespace App\Tests\Support;

use Symfony\Bundle\FrameworkBundle\KernelBrowser;

trait SavesTabs
{
    use SignsInClient;

    private const array RIFF = ['tuning' => [64, 59, 55, 50, 45, 38], 'notes' => [
        ['start' => 0.0, 'end' => 0.25, 'string' => 6, 'fret' => 0, 'palmMuted' => true, 'bend' => 0.0, 'confidence' => 0.5],
        ['start' => 0.25, 'end' => 1.0, 'string' => 5, 'fret' => 12, 'palmMuted' => false, 'bend' => 0.5, 'confidence' => 1.0],
    ]];

    private static function saveRiff(KernelBrowser $client, string $name = 'Riff'): string
    {
        $client->jsonRequest('POST', '/api/tabs', ['name' => $name, ...self::RIFF]);
        self::assertResponseStatusCodeSame(201);

        return Json::string(self::answer($client), 'id');
    }

    /** @return array<mixed> */
    private static function answer(KernelBrowser $client): array
    {
        return Json::decode((string) $client->getResponse()->getContent());
    }
}
