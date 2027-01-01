<?php

declare(strict_types=1);

namespace App\Tests\Support;

use App\Identity\Domain\User;
use App\Identity\Infrastructure\Security\SecurityUser;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;

trait SignsInClient
{
    use ActsAsUser;

    protected static function signedInClient(?User $user = null): KernelBrowser
    {
        $client = self::createClient();
        $client->loginUser(SecurityUser::fromUser($user ?? self::createMember()));

        return $client;
    }
}
