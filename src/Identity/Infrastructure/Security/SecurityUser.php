<?php

declare(strict_types=1);

namespace App\Identity\Infrastructure\Security;

use App\Identity\Domain\Language;
use App\Identity\Domain\User;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Uid\Ulid;

final readonly class SecurityUser implements UserInterface
{
    private function __construct(
        public Ulid $id,
        public ?string $email,
        public ?Language $language,
    ) {
    }

    public static function fromUser(User $user): self
    {
        return new self($user->id(), $user->email(), $user->language());
    }

    public function getUserIdentifier(): string
    {
        return $this->id->toBase32();
    }

    public function getRoles(): array
    {
        return ['ROLE_USER'];
    }
}
