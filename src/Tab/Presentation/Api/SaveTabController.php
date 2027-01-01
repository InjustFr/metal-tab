<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Api;

use App\Tab\Application\SaveTab\SaveTabHandler;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/tabs', name: 'api_tab_save', methods: ['POST'], format: 'json')]
final class SaveTabController extends AbstractController
{
    public function __invoke(#[MapRequestPayload] SaveTabPayload $payload, SaveTabHandler $save): JsonResponse
    {
        return $this->json(['id' => $save($payload->name, $payload->tuning(), $payload->notes())], Response::HTTP_CREATED);
    }
}
