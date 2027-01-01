<?php

declare(strict_types=1);

namespace App\Tests\Functional\Identity\Application;

use App\Identity\Application\SignIn\SignInHandler;
use App\Identity\Domain\Exception\EmailAlreadyUsed;
use App\Identity\Domain\Exception\InvalidEmail;
use App\Identity\Domain\User;
use App\Identity\Domain\UserRepository;
use App\Tests\Support\ActsAsUser;
use Doctrine\ORM\EntityManagerInterface;
use Mossyleaf\SignIn\Application\SignIn;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;

final class AccountUseCasesTest extends KernelTestCase
{
    use ActsAsUser;

    protected function setUp(): void
    {
        self::openTransaction();
    }

    public function testAFirstSignInMakesAUser(): void
    {
        $user = $this->signIn(new SignIn('account-1', 'Robin@Example.com', 'Robin'));

        self::assertSame('robin@example.com', $user->email());
    }

    public function testAnAccountWithoutEmailCannotJoin(): void
    {
        $this->expectExceptionObject(new InvalidEmail(''));

        $this->signIn(new SignIn('account-1', null));
    }

    public function testTheAccountIsFoundAgainAfterItsEmailChanges(): void
    {
        $first = $this->signIn(new SignIn('account-1', 'robin@example.com'));

        $again = $this->signIn(new SignIn('account-1', 'lou@example.com', emailVerified: true));

        self::assertSame($first->id()->toBase32(), $again->id()->toBase32());
        self::assertSame('lou@example.com', $again->email());
    }

    public function testAnUnverifiedEmailChangeLeavesTheStoredEmail(): void
    {
        $this->signIn(new SignIn('account-1', 'robin@example.com'));

        $again = $this->signIn(new SignIn('account-1', 'lou@example.com'));

        self::assertSame('robin@example.com', $again->email());
    }

    public function testAnUnverifiedEmailDoesNotLockOutItsVerifiedOwner(): void
    {
        self::openTransaction();
        $squatter = $this->signIn(new SignIn('account-1', 'first@example.com'));
        $this->signIn(new SignIn('account-1', 'owner@example.com'));

        $owner = $this->signIn(new SignIn('account-2', 'owner@example.com', 'Owner', emailVerified: true));

        self::assertNotEquals($squatter->id(), $owner->id());
    }

    public function testAnUnverifiedFirstSignInDoesNotLockOutTheVerifiedOwnerOfItsAddress(): void
    {
        self::openTransaction();
        $squatter = $this->signIn(new SignIn('account-1', 'owner@example.com'));

        $owner = $this->signIn(new SignIn('account-2', 'owner@example.com', 'Owner', emailVerified: true));

        self::assertNotEquals($squatter->id(), $owner->id());
        self::assertSame('owner@example.com', $owner->email());
        self::assertNull($this->signIn(new SignIn('account-1', 'owner@example.com'))->email());
    }

    public function testAVerifiedAccountKeepsItsAddressAgainstANewVerifiedAccount(): void
    {
        self::openTransaction();
        $this->signIn(new SignIn('account-1', 'owner@example.com', emailVerified: true));

        $this->expectExceptionObject(new EmailAlreadyUsed('owner@example.com'));

        $this->signIn(new SignIn('account-2', 'owner@example.com', emailVerified: true));
    }

    public function testAnEmailAlreadyLinkedToAnotherAccountIsRefused(): void
    {
        $this->signIn(new SignIn('account-1', 'robin@example.com'));

        $this->expectExceptionObject(new EmailAlreadyUsed('robin@example.com'));

        $this->signIn(new SignIn('account-2', 'robin@example.com'));
    }

    public function testAnAccountCannotTakeTheEmailOfAnotherUser(): void
    {
        $this->signIn(new SignIn('account-1', 'robin@example.com', emailVerified: true));
        $this->signIn(new SignIn('account-2', 'fern@example.com'));

        $this->expectExceptionObject(new EmailAlreadyUsed('robin@example.com'));

        $this->signIn(new SignIn('account-2', 'robin@example.com', emailVerified: true));
    }

    private function signIn(SignIn $command): User
    {
        $user = self::getContainer()->get(SignInHandler::class)($command);
        self::getContainer()->get(EntityManagerInterface::class)->clear();

        return self::getContainer()->get(UserRepository::class)->get($user->id());
    }
}
