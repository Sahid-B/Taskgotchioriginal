package ec.edu.espe.pa.taskgotchi.service;

import ec.edu.espe.pa.taskgotchi.dto.DashboardOverviewResponse;

import java.util.concurrent.CompletableFuture;

public interface DashboardOverviewService {
    CompletableFuture<DashboardOverviewResponse> getOverview();
}
