<?php

declare(strict_types=1);

namespace App\Tests\Functional\Tab\Presentation\Web;

use App\Identity\Infrastructure\Security\SecurityUser;
use App\Tests\Support\Json;
use App\Tests\Support\SavesTabs;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class PagesTest extends WebTestCase
{
    use SavesTabs;

    public function testAVisitorOpensTheHomePageWithoutSigningIn(): void
    {
        $client = self::createClient();

        $client->request('GET', '/');

        self::assertResponseIsSuccessful();
        self::assertSelectorNotExists('#app-session');
        self::assertSame('Studio', $client->getCrawler()->filter('[data-controller]')->attr('data-symfony--ux-vue--vue-component-value'));
    }

    public function testATabPageOpensForItsMakerOnly(): void
    {
        $client = self::signedInClient();
        $id = self::saveRiff($client);

        $client->request('GET', '/tabs/'.$id);
        self::assertResponseIsSuccessful();
        self::assertSame(['tabId' => $id], Json::decode((string) $client->getCrawler()->filter('[data-controller]')->attr('data-symfony--ux-vue--vue-props-value')));

        $client->loginUser(SecurityUser::fromUser(self::createMember()));
        $client->request('GET', '/tabs/'.$id);
        self::assertResponseStatusCodeSame(404);
    }
}
