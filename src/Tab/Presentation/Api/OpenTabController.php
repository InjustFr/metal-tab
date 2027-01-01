<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Api;

use App\Tab\Domain\TabRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Requirement\Requirement;
use Symfony\Component\Uid\Ulid;

#[Route('/api/tabs/{id}', name: 'api_tab_open', requirements: ['id' => Requirement::ULID], methods: ['GET'], format: 'json')]
final class OpenTabController extends AbstractController
{
    public function __invoke(Ulid $id, TabRepository $tabs): JsonResponse
    {
        $tab = $tabs->get($id);

        return $this->json(['id' => $tab->id(), 'name' => $tab->name(), 'tab' => ['tuning' => $tab->tuning()->pitches, 'notes' => $tab->notes()]]);
    }
}
