package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;

import java.util.function.Function;

/**
 * Reglas de recompensa como funciones puras: el resultado depende solo de la entrada
 * y no hay efectos secundarios. Las usan TaskServiceImpl y HabitServiceImpl.
 */
public final class RewardRules {

    private static final int XP_PER_STREAK_DAY = 5;
    private static final int MAX_STREAK_BONUS = 50;
    private static final int HABIT_BASE_XP = 15;

    /** XP y monedas de una misión según su dificultad. */
    public static final Function<TaskDifficulty, Reward> TASK_REWARD = difficulty -> switch (difficulty) {
        case EASY -> new Reward(20, 10);
        case MEDIUM -> new Reward(50, 25);
        case HARD -> new Reward(100, 60);
    };

    private static final Function<Integer, Integer> STREAK_BONUS = streak -> streak * XP_PER_STREAK_DAY;
    private static final Function<Integer, Integer> CAP_BONUS = bonus -> Math.min(MAX_STREAK_BONUS, bonus);
    private static final Function<Integer, Integer> ADD_BASE = bonus -> HABIT_BASE_XP + bonus;

    /** Composición de funciones: racha → bonificación → tope de 50 → XP total del hábito. */
    public static final Function<Integer, Integer> HABIT_XP = STREAK_BONUS.andThen(CAP_BONUS).andThen(ADD_BASE);

    private RewardRules() {
    }
}
