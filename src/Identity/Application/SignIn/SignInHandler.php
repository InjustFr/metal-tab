<?php

declare(strict_types=1);

namespace App\Identity\Application\SignIn;

use App\Identity\Domain\Email;
use App\Identity\Domain\Exception\EmailAlreadyUsed;
use App\Identity\Domain\Exception\InvalidEmail;
use App\Identity\Domain\User;
use App\Identity\Domain\UserRepository;
use App\Shared\Application\Transaction;
use Mossyleaf\SignIn\Application\SignIn;
use Psr\Clock\ClockInterface;

final readonly class SignInHandler
{
    public function __construct(
        private UserRepository $users,
        private ClockInterface $clock,
        private Transaction $transaction,
    ) {
    }

    public function __invoke(SignIn $command): User
    {
        $user = $this->users->findByAccountId($command->accountId);

        if (null === $user || ($command->emailVerified && null !== $command->email)) {
            $email = Email::of($command->email ?? throw new InvalidEmail(''));
            $this->claim($email, $user, $command->emailVerified);
            $user ??= $this->join($command->accountId, $email);

            if ($command->emailVerified) {
                $user->changeEmail($email);
            }
            $this->transaction->saveChanges();
        }

        return $user;
    }

    private function claim(Email $email, ?User $claimant, bool $verified): void
    {
        $holder = $this->users->findByEmail($email->value);
        if (null === $holder || $holder === $claimant) {
            return;
        }
        if (!$verified || $holder->hasVerifiedEmail()) {
            throw new EmailAlreadyUsed($email->value);
        }

        $holder->releaseEmail();
        $this->transaction->saveChanges();
    }

    private function join(string $accountId, Email $email): User
    {
        $user = User::join($accountId, $email, $this->clock->now());
        $this->users->add($user);

        return $user;
    }
}
