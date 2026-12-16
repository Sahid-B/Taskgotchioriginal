package ec.edu.espe.pa.taskgotchi.service.impl;

import ec.edu.espe.pa.taskgotchi.dto.AssistantMessageResponse;
import ec.edu.espe.pa.taskgotchi.dto.DashboardOverviewResponse;
import ec.edu.espe.pa.taskgotchi.dto.DashboardSummaryResponse;
import ec.edu.espe.pa.taskgotchi.dto.PetMessageRequest;
import ec.edu.espe.pa.taskgotchi.dto.ProductivityResponse;
import ec.edu.espe.pa.taskgotchi.dto.WeeklyStatsResponse;
import ec.edu.espe.pa.taskgotchi.service.AiAssistantService;
import ec.edu.espe.pa.taskgotchi.service.DashboardOverviewService;
import ec.edu.espe.pa.taskgotchi.service.DashboardService;
import ec.edu.espe.pa.taskgotchi.service.ProductivityService;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.security.concurrent.DelegatingSecurityContextExecutor;
import org.springframework.stereotype.Service;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.function.Supplier;

/**
 * Reúne todo el panel en una sola petición. Las consultas independientes corren a la vez
 * en el pool de Spring y el hilo de Tomcat queda libre mientras tanto.
 */
@Service
public class DashboardOverviewServiceImpl implements DashboardOverviewService {

    private final DashboardService dashboardService;
    private final ProductivityService productivityService;
    private final AiAssistantService assistantService;
    private final Executor executor;

    public DashboardOverviewServiceImpl(DashboardService dashboardService, ProductivityService productivityService,
                                        AiAssistantService assistantService,
                                        @Qualifier("applicationTaskExecutor") Executor taskExecutor) {
        this.dashboardService = dashboardService;
        this.productivityService = productivityService;
        this.assistantService = assistantService;
        // Copia el usuario autenticado al hilo del pool; sin esto los servicios responderían 401.
        this.executor = new DelegatingSecurityContextExecutor(taskExecutor);
    }

    @Override
    public CompletableFuture<DashboardOverviewResponse> getOverview() {
        CompletableFuture<DashboardSummaryResponse> summary = async(dashboardService::getSummary);
        CompletableFuture<WeeklyStatsResponse> weekly = async(dashboardService::getWeeklyStats);
        CompletableFuture<ProductivityResponse> productivity = async(productivityService::getProductivity);

        // thenCompose(): encadena otra operación asíncrona. El mensaje debe esperar al resumen,
        // porque getSummary() es quien actualiza el desgaste de la mascota en la base de datos.
        // thenApply(): transforma el resultado ya disponible.
        CompletableFuture<String> petMessage = summary
                .thenCompose(ready -> async(() -> assistantService.getPetMessage(new PetMessageRequest("dashboard"))))
                .thenApply(AssistantMessageResponse::message);

        // Aquí join() no bloquea: allOf garantiza que los cuatro ya terminaron.
        return CompletableFuture.allOf(summary, weekly, productivity, petMessage)
                .thenApply(done -> new DashboardOverviewResponse(
                        summary.join(), weekly.join(), productivity.join(), petMessage.join()));
    }

    private <T> CompletableFuture<T> async(Supplier<T> operation) {
        return CompletableFuture.supplyAsync(operation, executor);
    }
}
