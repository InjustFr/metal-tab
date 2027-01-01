<?php

declare(strict_types=1);

namespace App\Tests\Functional\Identity\Presentation\Web;

use App\Identity\Domain\Language;
use App\Identity\Domain\User;
use App\Identity\Infrastructure\Security\SecurityUser;
use App\Shared\Presentation\LocaleListener;
use App\Tests\Support\Json;
use App\Tests\Support\SignsInClient;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\BrowserKit\Cookie;

final class LanguageTest extends WebTestCase
{
    use SignsInClient;

    public function testPageTitleFollowsTheAcceptedLanguage(): void
    {
        $client = self::signedInClient();

        $client->request('GET', '/tabs', server: ['HTTP_ACCEPT_LANGUAGE' => 'fr-FR,fr;q=0.9']);
        self::assertPageTitleSame('Mes tabs · Metal Tab');

        $client->request('GET', '/tabs', server: ['HTTP_ACCEPT_LANGUAGE' => 'en-GB,en;q=0.9']);
        self::assertPageTitleSame('My tabs · Metal Tab');
    }

    public function testLocaleCookieWinsOverTheAcceptedLanguage(): void
    {
        $client = self::signedInClient();
        $client->getCookieJar()->set(new Cookie(LocaleListener::COOKIE, 'fr'));

        $client->request('GET', '/tabs', server: ['HTTP_ACCEPT_LANGUAGE' => 'en']);

        self::assertPageTitleSame('Mes tabs · Metal Tab');
    }

    public function testSavedLanguageWinsOverCookieAndAcceptedLanguage(): void
    {
        $client = self::createClient();
        $user = self::createMember();
        $user->speak(Language::French);
        self::getContainer()->get(EntityManagerInterface::class)->flush();
        $client->loginUser(SecurityUser::fromUser($user));
        $client->getCookieJar()->set(new Cookie(LocaleListener::COOKIE, 'en'));

        $client->request('GET', '/tabs', server: ['HTTP_ACCEPT_LANGUAGE' => 'en']);

        self::assertPageTitleSame('Mes tabs · Metal Tab');
    }

    public function testChooseLanguageStoresItForTheSignedInUser(): void
    {
        $client = self::createClient();
        $user = self::createMember();
        $client->loginUser(SecurityUser::fromUser($user));

        $client->jsonRequest('PUT', '/api/me/language', ['language' => 'fr']);
        self::assertResponseStatusCodeSame(204);

        $entityManager = self::getContainer()->get(EntityManagerInterface::class);
        $entityManager->clear();
        self::assertSame(Language::French, $entityManager->find(User::class, $user->id())?->language());

        $client->request('GET', '/tabs');
        self::assertPageTitleSame('Mes tabs · Metal Tab');
    }

    public function testChooseLanguageRejectsAnUnknownLanguage(): void
    {
        $client = self::signedInClient();

        $client->jsonRequest('PUT', '/api/me/language', ['language' => 'de'], ['HTTP_ACCEPT_LANGUAGE' => 'fr']);

        self::assertResponseStatusCodeSame(422);
        self::assertSame('Langue inconnue.', Json::string(Json::decode((string) $client->getResponse()->getContent()), 'violations', 0, 'title'));
    }

    public function testSignedOutApiAnswerFollowsTheAcceptedLanguage(): void
    {
        $client = self::createClient();

        $client->jsonRequest('GET', '/api/tabs', server: ['HTTP_ACCEPT_LANGUAGE' => 'fr']);

        self::assertResponseStatusCodeSame(401);
        self::assertSame('Votre session a expiré, reconnectez-vous.', Json::string(Json::decode((string) $client->getResponse()->getContent()), 'detail'));
    }

    public function testCrossSiteRefusalFollowsTheLocaleCookie(): void
    {
        $client = self::signedInClient();
        $client->getCookieJar()->set(new Cookie(LocaleListener::COOKIE, 'fr'));

        $client->jsonRequest('POST', '/api/tabs', ['name' => 'Riff', 'tuning' => [64, 59, 55, 50, 45, 40], 'notes' => []], ['HTTP_SEC_FETCH_SITE' => 'cross-site', 'HTTP_ACCEPT_LANGUAGE' => 'en']);

        self::assertResponseStatusCodeSame(403);
        self::assertSame('Requête refusée', Json::string(Json::decode((string) $client->getResponse()->getContent()), 'title'));
    }
}
