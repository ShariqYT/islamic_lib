plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Release signing + versioning are environment-driven so no credentials are
// ever committed (same variables as before):
//   ANDROID_KEYSTORE_PATH / ANDROID_KEYSTORE_PASSWORD /
//   ANDROID_KEY_ALIAS / ANDROID_KEY_PASSWORD
//   ISLAMICLIB_VERSION_CODE / ISLAMICLIB_VERSION_NAME
//   ISLAMICLIB_WEB_URL   production origin baked into the Online Library
//   ISLAMICLIB_WEB_HOST  production host for https deep links
val keystorePath = System.getenv("ANDROID_KEYSTORE_PATH")
val siteUrl = System.getenv("ISLAMICLIB_WEB_URL") ?: "https://islamiclib.example"
val siteHost = System.getenv("ISLAMICLIB_WEB_HOST")
    ?: siteUrl.removePrefix("https://").removePrefix("http://").substringBefore("/").substringBefore(":")

android {
    namespace = "app.islamiclib.player"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.islamiclib.player"
        minSdk = 23
        targetSdk = 35
        versionCode = System.getenv("ISLAMICLIB_VERSION_CODE")?.toIntOrNull() ?: 1
        versionName = System.getenv("ISLAMICLIB_VERSION_NAME") ?: "0.1.0"
        manifestPlaceholders["appHost"] = siteHost
        buildConfigField("String", "SITE_URL", "\"$siteUrl\"")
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
    }
}

dependencies {
    implementation("androidx.recyclerview:recyclerview:1.3.2")
    // Media3 ExoPlayer + MediaSession: background playback, lock-screen and
    // notification controls via a foreground MediaSessionService.
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-session:1.5.1")
}
