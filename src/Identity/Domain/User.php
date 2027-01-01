<?php

declare(strict_types=1);

namespace App\Identity\Domain;

use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UlidType;
use Symfony\Component\Uid\Ulid;

#[ORM\Entity]
#[ORM\Table(name: 'app_user')]
class User
{
    #[ORM\Id]
    #[ORM\Column(type: UlidType::NAME, unique: true)]
    private Ulid $id;

    #[ORM\Column(length: 180, unique: true, nullable: true)]
    private ?string $email;

    #[ORM\Column]
    private bool $emailVerified = false;

    #[ORM\Column(length: 255, unique: true)]
    private string $accountId;

    #[ORM\Column(type: 'datetime_immutable')]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(length: 2, nullable: true, enumType: Language::class)]
    private ?Language $language = null;

    private function __construct(string $accountId, Email $email, \DateTimeImmutable $now)
    {
        $this->id = new Ulid();
        $this->accountId = $accountId;
        $this->email = $email->value;
        $this->createdAt = $now;
    }

    public static function join(string $accountId, Email $email, \DateTimeImmutable $now): self
    {
        return new self($accountId, $email, $now);
    }

    public function changeEmail(Email $email): void
    {
        $this->email = $email->value;
        $this->emailVerified = true;
    }

    public function hasVerifiedEmail(): bool
    {
        return $this->emailVerified;
    }

    public function releaseEmail(): void
    {
        $this->email = null;
    }

    public function speak(Language $language): void
    {
        $this->language = $language;
    }

    public function language(): ?Language
    {
        return $this->language;
    }

    public function id(): Ulid
    {
        return $this->id;
    }

    public function email(): ?string
    {
        return $this->email;
    }
}
