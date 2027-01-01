<?php

declare(strict_types=1);

namespace App\Tab\Application\RenameTab;

use App\Tab\Domain\TabRepository;
use Symfony\Component\Uid\Ulid;

final readonly class RenameTabHandler
{
    public function __construct(private TabRepository $tabs)
    {
    }

    public function __invoke(Ulid $id, string $name): void
    {
        $this->tabs->get($id)->rename($name);
    }
}
