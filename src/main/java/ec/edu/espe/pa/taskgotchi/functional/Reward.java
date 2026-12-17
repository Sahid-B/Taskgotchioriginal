package ec.edu.espe.pa.taskgotchi.functional;

/** Recompensa inmutable: una vez creada no cambia, así que se puede compartir entre hilos sin riesgo. */
public record Reward(int xp, int coins) {
}
