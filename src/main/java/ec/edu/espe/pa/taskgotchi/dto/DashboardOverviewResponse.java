package ec.edu.espe.pa.taskgotchi.dto;

public record DashboardOverviewResponse(
        DashboardSummaryResponse summary,
        WeeklyStatsResponse weeklyStats,
        ProductivityResponse productivity,
        String petMessage
) {}
