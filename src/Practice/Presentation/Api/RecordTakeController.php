<?php

declare(strict_types=1);

namespace App\Practice\Presentation\Api;

use App\Practice\Application\RecordTake\RecordTakeHandler;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Requirement\Requirement;
use Symfony\Component\Uid\Ulid;

#[Route('/api/tabs/{id}/takes', name: 'api_take_record', requirements: ['id' => Requirement::ULID], methods: ['POST'], format: 'json')]
final class RecordTakeController extends AbstractController
{
    public function __invoke(Ulid $id, #[MapRequestPayload] TakePayload $payload, RecordTakeHandler $record): Response
    {
        $record($id, $payload->speed, $payload->latency, $payload->marks, $payload->extras);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }
}
