plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "fr.labtools.app"
    compileSdk = 37
    defaultConfig {
        applicationId = "fr.labtools.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 21
        versionName = "0.17.1"
        buildConfigField("String", "RELEASE_DATE", "\"2026-12-28\"")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { compose = true; buildConfig = true }
    lint { abortOnError = true; checkReleaseBuilds = true }
}

dependencies {
    implementation(project(":lip-android"))
    implementation(project(":ticket-engine"))
    implementation("androidx.activity:activity-compose:1.13.0")
    implementation(platform("androidx.compose:compose-bom:2026.09.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    testImplementation("junit:junit:4.13.2")
}

base { archivesName = "lab-in-pocket-${android.defaultConfig.versionName}" }
