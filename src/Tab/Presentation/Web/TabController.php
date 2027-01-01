<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Web;

use App\Shared\Presentation\Web\VuePage;
use App\Tab\Domain\TabRepository;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Requirement\Requirement;
use Symfony\Component\Uid\Ulid;

#[Route('/tabs/{id}', name: 'tab', requirements: ['id' => Requirement::ULID], methods: ['GET'])]
final class TabController
{
    public function __invoke(Ulid $id, TabRepository $tabs, VuePage $page): Response
    {
        return $page->render('Studio', 'tab', ['tabId' => (string) $tabs->get($id)->id()]);
    }
}
