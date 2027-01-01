<?php

declare(strict_types=1);

namespace App\Tab\Application\DeleteTab;

use App\Tab\Domain\TabRepository;
use Symfony\Component\Uid\Ulid;

final readonly class DeleteTabHandler
{
    public function __construct(private TabRepository $tabs)
    {
    }

    public function __invoke(Ulid $id): void
    {
        $this->tabs->remove($this->tabs->get($id));
    }
}
