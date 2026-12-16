package ec.edu.espe.pa.taskgotchi.functional;

import ec.edu.espe.pa.taskgotchi.entity.TaskDifficulty;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RewardRulesTest {

    @Test
    void taskRewardDependsOnDifficulty() {
        assertEquals(new Reward(20, 10), RewardRules.TASK_REWARD.apply(TaskDifficulty.EASY));
        assertEquals(new Reward(50, 25), RewardRules.TASK_REWARD.apply(TaskDifficulty.MEDIUM));
        assertEquals(new Reward(100, 60), RewardRules.TASK_REWARD.apply(TaskDifficulty.HARD));
    }

    @ParameterizedTest
    @CsvSource({"1,20", "3,30", "10,65", "11,65", "100,65"})
    void habitXpGrowsWithStreakUpToTheCap(int streak, int expectedXp) {
        assertEquals(expectedXp, RewardRules.HABIT_XP.apply(streak));
    }
}
