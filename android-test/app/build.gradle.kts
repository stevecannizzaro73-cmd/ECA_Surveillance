import groovy.json.JsonSlurper

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Numéro de version unique : web/package.json (D-29).
val webPackage = JsonSlurper().parse(rootDir.resolve("../web/package.json")) as Map<*, *>
val appVersion = webPackage["version"] as String
val versionParts = appVersion.split(".").map { it.toInt() }

android {
    namespace = "ch.cannizzaro.ecasurveillance.test"
    compileSdk = 35

    defaultConfig {
        applicationId = "ch.cannizzaro.ecasurveillance.test"
        minSdk = 26
        targetSdk = 34
        versionCode = versionParts[0] * 10000 + versionParts[1] * 100 + versionParts[2]
        versionName = appVersion
    }

    // Clé de signature fournie par la CI (secret GitHub), jamais stockée dans le dépôt.
    // Sans clé : signature de débogage (il faudra désinstaller avant chaque mise à jour).
    val ksFile = System.getenv("ECA_KEYSTORE_FILE")
    signingConfigs {
        if (ksFile != null) {
            create("test") {
                storeFile = file(ksFile)
                storePassword = System.getenv("ECA_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("ECA_KEY_ALIAS")
                keyPassword = System.getenv("ECA_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        getByName("debug") {
            if (ksFile != null) signingConfig = signingConfigs.getByName("test")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core-ktx:1.13.1")
}
