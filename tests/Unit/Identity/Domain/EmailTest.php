<?php

declare(strict_types=1);

namespace App\Tests\Unit\Identity\Domain;

use App\Identity\Domain\Email;
use App\Identity\Domain\Exception\EmailTooLong;
use App\Identity\Domain\Exception\InvalidEmail;
use PHPUnit\Framework\TestCase;

final class EmailTest extends TestCase
{
    public function testAnAddressIsKeptInLowerCaseWithoutSpaces(): void
    {
        self::assertSame('fern@moss.test', Email::of(' Fern@Moss.test ')->value);
    }

    public function testAnAddressWithoutDomainIsRefused(): void
    {
        $this->expectException(InvalidEmail::class);

        Email::of('fern');
    }

    public function testAnAddressLongerThanItsColumnIsRefused(): void
    {
        $label = str_repeat('a', 60);

        $this->expectException(EmailTooLong::class);

        Email::of("fern@$label.$label.$label.test");
    }
}
