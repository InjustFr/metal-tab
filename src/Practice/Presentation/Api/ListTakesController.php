<?php

declare(strict_types=1);

namespace App\Practice\Presentation\Api;

use App\Practice\Application\PastTakes;
use App\Tab\Domain\TabRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Requirement\Requirement;
use Symfony\Component\Uid\Ulid;

#[Route('/api/tabs/{id}/takes', name: 'api_take_list', requirements: ['id' => Requirement::ULID], methods: ['GET'], format: 'json')]
final class ListTakesController extends AbstractController
{
    public function __invoke(Ulid $id, TabRepository $tabs, PastTakes $takes): JsonResponse
    {
        return $this->json($takes->newestFirst($tabs->get($id)));
    }
}
