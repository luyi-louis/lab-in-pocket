import java.security.MessageDigest
import java.util.zip.ZipFile
import org.gradle.api.publish.maven.tasks.PublishToMavenRepository
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("org.jetbrains.kotlin.jvm")
    `java-library`
    `maven-publish`
}

group = "fr.labinpocket"
version = "0.17.1"

kotlin {
    jvmToolchain(21)
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}
java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
    withSourcesJar()
}

dependencies {
    implementation(kotlin("stdlib"))
    testImplementation("junit:junit:4.13.2")
}

tasks.jar {
    manifest { attributes("Automatic-Module-Name" to "fr.labinpocket.engine", "Implementation-Version" to project.version) }
}

val engineJar = tasks.named<Jar>("jar")
val compileJvmConsumer by tasks.registering(JavaCompile::class) {
    group = "verification"
    description = "Compile an external Java caller with the engine JAR as its only compile dependency."
    dependsOn(engineJar)
    source(fileTree("examples/jvm") { include("*.java") })
    classpath = files(engineJar.flatMap { it.archiveFile })
    destinationDirectory.set(layout.buildDirectory.dir("consumer/classes"))
    javaCompiler.set(javaToolchains.compilerFor { languageVersion.set(JavaLanguageVersion.of(21)) })
    options.release.set(17)
    options.encoding = "UTF-8"
}
val runJvmConsumer by tasks.registering(JavaExec::class) {
    group = "verification"
    description = "Run the external caller with the JAR and its declared Kotlin runtime, without Android."
    dependsOn(compileJvmConsumer)
    classpath = files(compileJvmConsumer.flatMap { it.destinationDirectory }, engineJar.flatMap { it.archiveFile }) + configurations.runtimeClasspath.get()
    mainClass.set("LipEngineExample")
    javaLauncher.set(javaToolchains.launcherFor { languageVersion.set(JavaLanguageVersion.of(21)) })
}
val verifyJvmBoundary by tasks.registering {
    group = "verification"
    description = "Reject Android/UI classes or dependencies in the reusable engine artifact."
    dependsOn(engineJar)
    inputs.file(engineJar.flatMap { it.archiveFile })
    inputs.files(configurations.runtimeClasspath)
    val report = layout.buildDirectory.file("reports/jvm-boundary.txt")
    outputs.file(report)
    doLast {
        val artifact = engineJar.get().archiveFile.get().asFile
        val forbidden = listOf("android/", "androidx/", "org/json/", "fr/labtools/app/ui/", "fr/labtools/app/tickets/")
        val classes = ZipFile(artifact).use { archive ->
            archive.entries().asSequence().filter { it.name.endsWith(".class") }.map { entry ->
                val bytes = archive.getInputStream(entry).use { it.readBytes() }
                val constants = String(bytes, Charsets.ISO_8859_1)
                check(forbidden.none { it in entry.name || it in constants }) { "Platform/UI dependency in ${entry.name}" }
                val major = (bytes[6].toInt() and 255) * 256 + (bytes[7].toInt() and 255)
                check(major <= 61) { "${entry.name} requires a JVM newer than Java 17" }
                entry.name
            }.toList()
        }
        check("fr/labinpocket/engine/LipEngine.class" in classes) { "Public entry point absent" }
        val dependencies = configurations.runtimeClasspath.get().resolvedConfiguration.resolvedArtifacts.map { it.moduleVersion.id }
        check(dependencies.all { it.group in setOf("org.jetbrains.kotlin", "org.jetbrains") }) { "Unexpected runtime dependencies: $dependencies" }
        val digest = MessageDigest.getInstance("SHA-256").digest(artifact.readBytes()).joinToString("") { "%02x".format(it) }
        val output = report.get().asFile
        output.parentFile.mkdirs()
        output.writeText("JAR: ${artifact.name}\nSHA-256: $digest\nClasses: ${classes.size}\nBytecode: Java 17 or earlier\nNo Android, AndroidX, JSON platform or shell references found in class constants.\nRuntime: ${dependencies.joinToString()}\n")
        logger.lifecycle("JVM boundary checked: {} classes, no Android/UI dependency; {}", classes.size, output)
    }
}
tasks.check { dependsOn(verifyJvmBoundary, runJvmConsumer) }

publishing {
    publications {
        create<MavenPublication>("lipEngine") {
            from(components["java"])
            artifactId = "lip-engine"
            pom {
                name.set("lab-in-pocket calculation engine")
                description.set("Pure JVM laboratory calculations with explicit units and domains; no Android or proprietary data.")
            }
        }
    }
    repositories {
        maven { name = "lipLocal"; url = uri(layout.buildDirectory.dir("repository")) }
    }
}
tasks.register("publishLocal") {
    group = "publishing"
    description = "Verify and publish the JAR, source JAR and POM into this module's build/repository."
    dependsOn(tasks.check, "publishLipEnginePublicationToLipLocalRepository")
}
tasks.withType<PublishToMavenRepository>().configureEach { dependsOn(tasks.check) }
