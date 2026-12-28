// Standalone Java consumer: compile against only the published engine JAR, with no Android SDK.
// Values here are verification fixtures; this example is not included in the engine artifact.
import fr.labinpocket.engine.AttenuationInput;
import fr.labinpocket.engine.FiberTrip;
import fr.labinpocket.engine.LipEngine;
import fr.labinpocket.engine.Photon;
import fr.labinpocket.engine.PhotonInput;
import fr.labinpocket.engine.PowerTransfer;
import fr.labinpocket.engine.Refraction;
import fr.labinpocket.engine.RefractionQuantity;

public final class LipEngineExample {
    private static void close(double expected, double actual) {
        if (!Double.isFinite(actual) || Math.abs(expected - actual) > Math.abs(expected) * 1e-12 + 1e-30) {
            throw new AssertionError("Unexpected engine value: " + actual + " != " + expected);
        }
    }

    public static void main(String[] args) {
        close(30.0, LipEngine.powerDbm(1000.0));
        close(0.1, LipEngine.powerMilliwatts(-10.0));
        if (LipEngine.powerDbm(0.0) != Double.NEGATIVE_INFINITY) throw new AssertionError("Zero-power limit");

        PowerTransfer transfer = LipEngine.attenuation(AttenuationInput.TRANSMISSION_PERCENT, 10.0);
        close(10.0, transfer.getAttenuationDb());
        close(90.0, transfer.getLostPercent());

        Photon photon = LipEngine.photon(PhotonInput.VACUUM_WAVELENGTH_METRES, 1550e-9);
        close(193414489032258.06, photon.getFrequencyHertz());
        close(1.2815779723541474e-19, photon.getEnergyJoules());
        close(1550e-9, LipEngine.photon(PhotonInput.ENERGY_JOULES, photon.getEnergyJoules()).getWavelengthMetres());

        Refraction reflection = LipEngine.refraction(1.5, 1.0, 60.0);
        if (!reflection.getTotalInternalReflection() || reflection.getTransmittedDegrees() != null) {
            throw new AssertionError("Total reflection must have no transmitted angle");
        }
        close(2.0, LipEngine.solveRefraction(RefractionQuantity.TRANSMITTED_INDEX, 1.0, Double.NaN, 90.0, 30.0));

        close(1.5e-6, LipEngine.fiberTransitSeconds(299.792458, 1.5));
        close(3e-6, LipEngine.fiberTransitSeconds(299.792458, 1.5, FiberTrip.ROUND_TRIP));
        close(299.792458, LipEngine.fiberLengthMetres(3e-6, 1.5, FiberTrip.ROUND_TRIP));
        close(1.5, LipEngine.fiberGroupIndex(299.792458, 3e-6, FiberTrip.ROUND_TRIP));

        try {
            LipEngine.photon(PhotonInput.ENERGY_JOULES, 0.0);
            throw new AssertionError("Invalid energy was accepted");
        } catch (IllegalArgumentException expected) {
            // The documented input-error contract is available to an ordinary JVM caller.
        }
        System.out.println("lip-engine " + LipEngine.VERSION + ": Java consumer passed, no Android runtime.");
    }
}
