// Standalone Java consumer: compiles against the engine JAR alone, without Android.
import fr.labinpocket.engine.LipEngine;

public final class LipEngineExample {
    public static void main(String[] args) {
        double taken = LipEngine.volumeToTakeMillilitres(1.0, 0.1, 100.0);
        if (Math.abs(taken - 10.0) > 1e-9) throw new AssertionError("Unexpected engine value: " + taken);
        System.out.println("Java consumer OK: lip-engine " + LipEngine.VERSION);
    }
}
