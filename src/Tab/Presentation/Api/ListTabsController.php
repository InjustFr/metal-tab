<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Api;

use App\Tab\Application\TabCards;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/tabs', name: 'api_tab_list', methods: ['GET'], format: 'json')]
final class ListTabsController extends AbstractController
{
    public function __invoke(TabCards $tabs): JsonResponse
    {
        return $this->json($tabs->newestFirst());
    }
}
