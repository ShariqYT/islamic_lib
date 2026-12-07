const fs = require("fs");
const path = require("path");

const root = process.cwd();
const driveRoot = path.parse(root).root.split(path.sep).join("/");
const shortStage = `${driveRoot}il-cxx`;

// 1. Restore factory-exact modulesV2.cmake (67 bytes) so expo-modules-core uses prebuilt .so binaries
const mv2 = path.join(root, "node_modules/expo-modules-core/android/cmake/modulesV2.cmake");
if (fs.existsSync(mv2)) {
  fs.writeFileSync(mv2, "add_subdirectory(${EXPO_MODULES_V2_CPP_DIR} expo-modules-v2-build)\n");
}

// 2. Strip CONFIGURE_DEPENDS from unpacked expo-modules-v2-cpp inside build.gradle (outside SOURCE_ROOTS)
const emBg = path.join(root, "node_modules/expo-modules-core/android/build.gradle");
if (fs.existsSync(emBg)) {
  let s = fs.readFileSync(emBg, "utf8");
  if (!s.includes("stripConfigureDependsV2")) {
    s = s.replace(
      "it.into(expoModulesV2CppDir)",
      'it.into(expoModulesV2CppDir)\n  it.doLast { stripConfigureDependsV2: def f = new File(expoModulesV2CppDir, "CMakeLists.txt"); if (f.exists()) f.text = f.text.replace("CONFIGURE_DEPENDS", "") }'
    );
    fs.writeFileSync(emBg, s);
  }
}

// 3. Inject CMAKE_OBJECT_PATH_MAX 170 and remove CONFIGURE_DEPENDS in RN / SafeArea / Screens CMake files
const cmakeFiles = [
  "node_modules/react-native/ReactAndroid/cmake-utils/ReactNative-application.cmake",
  "node_modules/react-native-safe-area-context/android/src/main/jni/CMakeLists.txt",
  "node_modules/react-native-screens/android/src/main/jni/CMakeLists.txt",
];
for (const rel of cmakeFiles) {
  const cf = path.join(root, rel);
  if (fs.existsSync(cf)) {
    let s = fs.readFileSync(cf, "utf8");
    s = s.replace(/CONFIGURE_DEPENDS/g, "");
    if (!s.includes("CMAKE_OBJECT_PATH_MAX")) {
      s = "set(CMAKE_OBJECT_PATH_MAX 170)\n" + s;
    }
    fs.writeFileSync(cf, s);
  }
}

// 4. Repair & configure android/app/build.gradle with short CMake staging directory
const appBg = path.join(root, "android/app/build.gradle");
if (fs.existsSync(appBg)) {
  let s = fs.readFileSync(appBg, "utf8");
  // Remove any previous injected buildStagingDirectory line(s) or broken leftovers
  s = s
    .split(/\r?\n/)
    .filter((line) => !line.includes("buildStagingDirectory") && !line.includes("il-cxx") && !line.includes("X:/.c"))
    .join("\n");
  // Also clean up any stray extra "} }" left behind on a line after android {
  s = s.replace(/android\s*\{\s*(\}\s*\}\s*)+/g, "android {\n");
  s = s.replace(
    /android\s*\{/,
    `android {\n    externalNativeBuild { cmake { buildStagingDirectory = file('${shortStage}') } }`
  );
  fs.writeFileSync(appBg, s);
}

// 5. Clean stale CMake caches so fresh short paths are used
const staleDirs = [
  shortStage,
  path.join(root, "android/app/.cxx"),
  path.join(root, "android/app/build/generated/autolinking"),
  path.join(root, "node_modules/expo-modules-core/android/.cxx"),
  path.join(root, "node_modules/expo-modules-core/android/build/expo-modules-v2-cpp"),
];
for (const p of staleDirs) {
  if (fs.existsSync(p)) {
    fs.rmSync(p, { recursive: true, force: true });
  }
}

console.log(`    Configured CMake staging at ${shortStage} + CMAKE_OBJECT_PATH_MAX=170`);
