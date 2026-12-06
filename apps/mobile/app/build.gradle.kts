plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Release signing + versioning are environment-driven; no credentials are
// committed. This app is offline-only and has no website URL configuration.
//   ANDROID_KEYSTORE_PATH / ANDROID_KEYSTORE_PASSWORD /
//   ANDROID_KEY_ALIAS / ANDROID_KEY_PASSWORD
//   ISLAMICLIB_VERSION_CODE / ISLAMICLIB_VERSION_NAME
val keystorePath = System.getenv("ANDROID_KEYSTORE_PATH")

android {
    namespace = "app.islamiclib.player"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.islamiclib.player"
        minSdk = 23
        targetSdk = 35
        versionCode = System.getenv("ISLAMICLIB_VERSION_CODE")?.toIntOrNull() ?: 1
        versionName = System.getenv("ISLAMICLIB_VERSION_NAME") ?: "0.1.0"
    }

    signingConfigs {
        if (keystorePath != null) {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("ANDROID_KEY_ALIAS")
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
                    ?: System.getenv("ANDROID_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (keystorePath != null) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        buildConfig = true
        viewBinding = true
        compose = true
    }
}

dependencies {
    implementation("androidx.recyclerview:recyclerview:1.3.2")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    // Material Components: MaterialCardView, MaterialAlertDialog, Material
    // slider and switch widgets for a production-grade UI.
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.8.7")
    // Media3 ExoPlayer + MediaSession: background playback, lock-screen and
    // notification controls via a foreground MediaSessionService.
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-session:1.5.1")
    // Jetpack Compose — the immersive now-playing surface (artwork stage,
    // live visualizer, equalizer console, zen mode).
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.9.3")
    debugImplementation("androidx.compose.ui:ui-tooling")
}
