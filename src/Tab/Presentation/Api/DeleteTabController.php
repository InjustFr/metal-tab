<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Api;

use App\Tab\Application\DeleteTab\DeleteTabHandler;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Requirement\Requirement;
use Symfony\Component\Uid\Ulid;

#[Route('/api/tabs/{id}', name: 'api_tab_delete', requirements: ['id' => Requirement::ULID], methods: ['DELETE'], format: 'json')]
final class DeleteTabController extends AbstractController
{
    public function __invoke(Ulid $id, DeleteTabHandler $delete): Response
    {
        $delete($id);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }
}
