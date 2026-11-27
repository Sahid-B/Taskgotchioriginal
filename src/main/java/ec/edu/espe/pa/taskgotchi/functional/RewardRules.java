package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.entity.Task;
import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;

import java.util.Map;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.IntUnaryOperator;
import java.util.function.Supplier;
import java.util.function.ToIntFunction;

/**
 * Reglas de recompensa expresadas de forma declarativa y funcional.
 * Mantiene exactamente los mismos valores de negocio que la version imperativa.
 */
public final class RewardRules {

    private RewardRules() {
    }

    /** Tabla declarativa de XP por dificultad (sustituye al switch imperativo). */
    private static final Map<TaskDifficulty, Integer> XP_BY_DIFFICULTY = Map.of(
            TaskDifficulty.EASY, 20,
            TaskDifficulty.MEDIUM, 50,
            TaskDifficulty.HARD, 100
    );

    /** Tabla declarativa de monedas por dificultad. */
    private static final Map<TaskDifficulty, Integer> COINS_BY_DIFFICULTY = Map.of(
            TaskDifficulty.EASY, 10,
            TaskDifficulty.MEDIUM, 25,
            TaskDifficulty.HARD, 60
    );

    /** Function: dificultad -> XP. */
    public static final Function<TaskDifficulty, Integer> XP_REWARD =
            difficulty -> XP_BY_DIFFICULTY.getOrDefault(difficulty, 50);

    /** Function: dificultad -> monedas. */
    public static final Function<TaskDifficulty, Integer> COIN_REWARD =
            difficulty -> COINS_BY_DIFFICULTY.getOrDefault(difficulty, 20);

    /** ToIntFunction: lee la dificultad de la tarea y devuelve su XP. */
    public static final ToIntFunction<Task> TASK_XP =
            task -> XP_REWARD.apply(task.getDifficulty());

    /**
     * Composicion con compose(): primero extrae la dificultad de la tarea y
     * luego aplica la funcion de XP (Task -> TaskDifficulty -> XP).
     */
    public static final Function<Task, Integer> TASK_XP_COMPOSED =
            XP_REWARD.compose(Task::getDifficulty);

    /** Composicion con andThen(): XP de la tarea formateado para el log de negocio. */
    public static final Function<TaskDifficulty, String> XP_LABEL =
            XP_REWARD.andThen(xp -> xp + " XP");

    /** Supplier: valor por defecto cuando no hay dificultad definida. */
    public static final Supplier<Integer> DEFAULT_XP = () -> 50;

    /** XP base de un habito cumplido. */
    private static final int HABIT_BASE_XP = 15;
    /** Tope del bono por racha. */
    private static final int MAX_STREAK_BONUS = 50;

    /** IntUnaryOperator: racha -> bono bruto (5 XP por dia). */
    public static final IntUnaryOperator STREAK_BONUS = streak -> streak * 5;

    /** IntUnaryOperator: aplica el tope maximo al bono. */
    public static final IntUnaryOperator CAP_BONUS = bonus -> Math.min(MAX_STREAK_BONUS, bonus);

    /**
     * Composicion de funciones: racha -> bono -> bono acotado -> XP total del habito.
     * Equivale a 15 + min(50, racha * 5).
     */
    public static final IntUnaryOperator HABIT_XP = STREAK_BONUS
            .andThen(CAP_BONUS)
            .andThen(bonus -> HABIT_BASE_XP + bonus);

    /** Monedas fijas por habito cumplido. */
    public static final IntUnaryOperator HABIT_COINS = streak -> 10;

    /**
     * Consumer que asigna de forma declarativa las recompensas a la tarea,
     * segun su dificultad actual.
     */
    public static final Consumer<Task> APPLY_TASK_REWARDS = task -> {
        TaskDifficulty difficulty = task.getDifficulty();
        task.setXpReward(difficulty == null ? DEFAULT_XP.get() : XP_REWARD.apply(difficulty));
        task.setCoinReward(difficulty == null ? 20 : COIN_REWARD.apply(difficulty));
    };

    /** Punto de entrada legible para los servicios. */
    public static void applyTaskRewards(Task task) {
        APPLY_TASK_REWARDS.accept(task);
    }

    public static int habitXp(int currentStreak) {
        return HABIT_XP.applyAsInt(currentStreak);
    }

    public static int habitCoins(int currentStreak) {
        return HABIT_COINS.applyAsInt(currentStreak);
    }
}
